#!/usr/bin/env python3
"""
Second-pass enricher:
1. Collects all metro stations for the 12 cities whose Wikidata items use P361/P137/P131
   instead of P16 (SPb, Novosibirsk, Nizhny Novgorod, Yekaterinburg, Samara, Kazan,
   Minsk, Yerevan, Almaty, Tashkent, Baku, Tokyo).
2. Enriches ridership (patronage P3872) across all cities and updates data/catalog.json.
"""

import json
import os
import re
import time
import urllib.parse
import urllib.request

ROOT = "/Users/khachatur/Desktop/MyApps/Metro"
DATA_DIR = os.path.join(ROOT, "data")
CITIES_DIR = os.path.join(DATA_DIR, "cities")

HEADERS = {
    "User-Agent": "MetroStudioDataCollector/1.0 (https://github.com/metro-studio)",
    "Accept": "application/sparql-results+json, application/json",
}

# Verified City QIDs in Wikidata for reliable geographic metro-station lookup
MISSING_CITIES = [
    ("saint-petersburg", "Q656", "Q250229"),
    ("novosibirsk", "Q883", "Q271574"),
    ("nizhny-novgorod", "Q891", "Q332631"),
    ("yekaterinburg", "Q887", "Q750455"),
    ("samara", "Q894", "Q501937"),
    ("kazan", "Q900", "Q493770"),
    ("minsk", "Q2280", "Q232177"),
    ("yerevan", "Q1953", "Q320348"),
    ("almaty", "Q35493", "Q487586"),
    ("tashkent", "Q269", "Q491885"),
    ("baku", "Q9248", "Q211564"),
    ("tokyo", "Q1490", "Q232297"),
]


def parse_wkt_point(wkt: str):
    m = re.match(r"Point\(([-\d.]+)\s+([-\d.]+)\)", wkt or "")
    if not m:
        return None, None
    return round(float(m.group(2)), 6), round(float(m.group(1)), 6)


def query_by_city_or_network(city_qid: str, network_qid: str):
    sparql = f"""
    SELECT ?station ?stationLabelRu ?stationLabelEn ?coord ?opened ?patronage
           (GROUP_CONCAT(DISTINCT ?lineLabel; separator="|") AS ?lines)
           (SAMPLE(?wikiRu) AS ?articleRu)
           (SAMPLE(?wikiEn) AS ?articleEn)
    WHERE {{
      {{
        ?station wdt:P31 wd:Q928830 ;
                 wdt:P131/wdt:P131* wd:{city_qid} .
      }}
      UNION
      {{
        ?station wdt:P31 wd:Q928830 ;
                 wdt:P361 wd:{network_qid} .
      }}
      UNION
      {{
        ?station wdt:P31 wd:Q928830 ;
                 wdt:P137 wd:{network_qid} .
      }}
      OPTIONAL {{ ?station rdfs:label ?stationLabelRu . FILTER(LANG(?stationLabelRu) = "ru") }}
      OPTIONAL {{ ?station rdfs:label ?stationLabelEn . FILTER(LANG(?stationLabelEn) = "en") }}
      OPTIONAL {{ ?station wdt:P625 ?coord . }}
      OPTIONAL {{ ?station wdt:P1619 ?opened . }}
      OPTIONAL {{ ?station wdt:P3872 ?patronage . }}
      OPTIONAL {{
        ?station wdt:P81 ?line .
        ?line rdfs:label ?lineLabel . FILTER(LANG(?lineLabel) = "en" || LANG(?lineLabel) = "ru")
      }}
      OPTIONAL {{ ?wikiRu schema:about ?station ; schema:isPartOf <https://ru.wikipedia.org/> . }}
      OPTIONAL {{ ?wikiEn schema:about ?station ; schema:isPartOf <https://en.wikipedia.org/> . }}
    }}
    GROUP BY ?station ?stationLabelRu ?stationLabelEn ?coord ?opened ?patronage
    LIMIT 450
    """
    url = "https://query.wikidata.org/sparql?format=json&query=" + urllib.parse.quote(sparql)
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=40) as resp:
        raw = json.loads(resp.read().decode("utf-8"))

    by_qid = {}
    for row in raw.get("results", {}).get("bindings", []):
        qid = row["station"]["value"].rsplit("/", 1)[-1]
        lat, lng = parse_wkt_point(row.get("coord", {}).get("value", ""))
        opened_raw = row.get("opened", {}).get("value", "")
        opened_year = int(opened_raw[:4]) if re.match(r"^\d{4}", opened_raw) else None
        patronage_raw = row.get("patronage", {}).get("value")
        patronage = int(float(patronage_raw)) if patronage_raw else None

        name_ru = row.get("stationLabelRu", {}).get("value", "")
        name_en = row.get("stationLabelEn", {}).get("value", "")
        if not name_ru and not name_en:
            continue

        lines_str = row.get("lines", {}).get("value", "")
        lines_list = sorted({s.strip() for s in lines_str.split("|") if s.strip()})[:6]

        if qid not in by_qid:
            by_qid[qid] = {
                "wikidataId": qid,
                "nameRu": name_ru or name_en,
                "nameEn": name_en or name_ru,
                "lat": lat,
                "lng": lng,
                "openedYear": opened_year,
                "annualRidership": patronage,
                "dailyRidership": round(patronage / 365) if patronage and patronage > 500000 else patronage,
                "lines": lines_list,
                "wikipediaRu": row.get("articleRu", {}).get("value"),
                "wikipediaEn": row.get("articleEn", {}).get("value"),
            }
        else:
            ex = by_qid[qid]
            if ex["lat"] is None and lat is not None:
                ex["lat"], ex["lng"] = lat, lng
            if ex["openedYear"] is None and opened_year is not None:
                ex["openedYear"] = opened_year
            if ex["annualRidership"] is None and patronage is not None:
                ex["annualRidership"] = patronage
                ex["dailyRidership"] = round(patronage / 365) if patronage > 500000 else patronage

    stations = list(by_qid.values())
    stations.sort(key=lambda s: (s["openedYear"] or 9999, s["nameEn"] or s["nameRu"]))
    return stations


def main():
    catalog_path = os.path.join(DATA_DIR, "catalog.json")
    with open(catalog_path, "r", encoding="utf-8") as f:
        catalog = json.load(f)

    by_slug = {c["slug"]: c for c in catalog["cities"]}

    for slug, city_qid, net_qid in MISSING_CITIES:
        print(f"==> Enriching {slug} (city={city_qid}, net={net_qid})...", flush=True)
        try:
            stations = query_by_city_or_network(city_qid, net_qid)
        except Exception as e:
            print(f"   [WARN] {slug}: {e}", flush=True)
            continue

        city_dir = os.path.join(CITIES_DIR, slug)
        st_path = os.path.join(city_dir, "stations.json")
        meta_path = os.path.join(city_dir, "meta.json")

        with open(st_path, "w", encoding="utf-8") as f:
            json.dump(stations, f, ensure_ascii=False, indent=2)

        with_coords = sum(1 for s in stations if s["lat"] is not None)
        with_year = sum(1 for s in stations if s["openedYear"] is not None)
        with_ridership = sum(1 for s in stations if s["dailyRidership"] is not None)

        if os.path.exists(meta_path):
            with open(meta_path, "r", encoding="utf-8") as f:
                meta = json.load(f)
            meta["cityQid"] = city_qid
            meta["stats"] = {
                "stationsCollected": len(stations),
                "withCoordinates": with_coords,
                "withOpenedYear": with_year,
                "withRidership": with_ridership,
            }
            with open(meta_path, "w", encoding="utf-8") as f:
                json.dump(meta, f, ensure_ascii=False, indent=2)

        if slug in by_slug:
            by_slug[slug]["stationsCollected"] = len(stations)
            by_slug[slug]["withCoordinates"] = with_coords
            by_slug[slug]["withRidership"] = with_ridership

        print(
            f"   OK {slug}: {len(stations)} stations ({with_coords} geo, {with_year} years, {with_ridership} ridership)",
            flush=True,
        )
        time.sleep(1.0)

    catalog["generatedAt"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    with open(catalog_path, "w", encoding="utf-8") as f:
        json.dump(catalog, f, ensure_ascii=False, indent=2)
    print("\nDONE enriching all 12 cities!", flush=True)


if __name__ == "__main__":
    main()
