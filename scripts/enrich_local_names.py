#!/usr/bin/env python3
"""
Enrich data/cities/<slug>/stations.json with authentic local-language station names (`nameLocal`)
from Wikidata labels (hy, ka, az, uz, kk, be, fr, de, es, ja, ko) AND fix Yerevan's missing
Shengavit interchange + Charbakh branch.
"""

import json
import os
import time
import urllib.parse
import urllib.request

ROOT = "/Users/khachatur/Desktop/MyApps/Metro"
CITIES_DIR = os.path.join(ROOT, "data", "cities")
HEADERS = {
    "User-Agent": "MetroStudioOfficialData/1.0 (https://github.com/metro-studio)",
    "Accept": "application/sparql-results+json",
}

LOCAL_LANG_BY_SLUG = {
    "minsk": "be",
    "yerevan": "hy",
    "almaty": "kk",
    "tashkent": "uz",
    "tbilisi": "ka",
    "baku": "az",
    "paris": "fr",
    "berlin": "de",
    "madrid": "es",
    "tokyo": "ja",
    "seoul": "ko",
}


def fix_yerevan():
    """Ensure Yerevan has Shengavit station and proper Charbakh branch."""
    st_path = os.path.join(CITIES_DIR, "yerevan", "stations.json")
    ed_path = os.path.join(CITIES_DIR, "yerevan", "edges.json")
    ln_path = os.path.join(CITIES_DIR, "yerevan", "lines.json")

    stations = json.load(open(st_path, encoding="utf-8"))
    qids = {s["wikidataId"] for s in stations}

    if "Q2629954" not in qids:
        stations.append({
            "wikidataId": "Q2629954",
            "nameRu": "Шенгавит",
            "nameEn": "Shengavit",
            "nameLocal": "Շենգավիթ",
            "lat": 40.1536,
            "lng": 44.4875,
            "openedYear": 1985,
            "annualRidership": None,
            "dailyRidership": None,
            "lines": [
                "Line 1 (Yerevan Metro)",
                "линия 1 (ереванский метрополитен)",
                "Charbakh Branch",
                "Ветка Чарбах",
            ],
        })
    else:
        for s in stations:
            if s["wikidataId"] == "Q2629954":
                for ln in ("Line 1 (Yerevan Metro)", "Charbakh Branch", "Ветка Чарбах"):
                    if ln not in s["lines"]:
                        s["lines"].append(ln)

    # Assign Charbakh to Charbakh Branch
    for s in stations:
        if s["wikidataId"] == "Q3918517":
            s["lines"] = ["Charbakh Branch", "Ветка Чарбах"]

    with open(st_path, "w", encoding="utf-8") as f:
        json.dump(stations, f, ensure_ascii=False, indent=2)

    lines = [
        {
            "wikidataId": "Q10318696",
            "nameRu": "Линия 1 (Основная)",
            "nameEn": "Line 1 (Yerevan Metro)",
            "color": "#E42313",
        },
        {
            "wikidataId": "yerevan-charbakh",
            "nameRu": "Ветка Чарбах",
            "nameEn": "Charbakh Branch",
            "color": "#F58220",
        },
    ]
    with open(ln_path, "w", encoding="utf-8") as f:
        json.dump(lines, f, ensure_ascii=False, indent=2)

    edges = json.load(open(ed_path, encoding="utf-8"))
    existing = {(e["fromQid"], e["toQid"]) for e in edges} | {(e["toQid"], e["fromQid"]) for e in edges}
    extra_edges = [
        ("Q4145969", "Q2629954", "Горцаранаин", "Шенгавит", "Q10318696", "Линия 1 (Основная)", "#E42313", 1700),
        ("Q2629954", "Q2498675", "Шенгавит", "Площадь Гарегина Нжде", "Q10318696", "Линия 1 (Основная)", "#E42313", 450),
        ("Q2629954", "Q3918517", "Шенгавит", "Чарбах", "yerevan-charbakh", "Ветка Чарбах", "#F58220", 2050),
    ]
    for a, b, fn, tn, lq, ln, col, dist in extra_edges:
        if (a, b) not in existing:
            edges.append({
                "fromQid": a, "toQid": b, "fromName": fn, "toName": tn,
                "lineQid": lq, "lineName": ln, "lineColor": col, "distanceMeters": dist,
            })
    with open(ed_path, "w", encoding="utf-8") as f:
        json.dump(edges, f, ensure_ascii=False, indent=2)
    print("OK fixed Yerevan (added Shengavit + Charbakh branch + edges)")


def enrich_city_local_names(slug: str, lang: str):
    st_path = os.path.join(CITIES_DIR, slug, "stations.json")
    stations = json.load(open(st_path, encoding="utf-8"))
    qids = [s["wikidataId"] for s in stations if s.get("wikidataId") and s["wikidataId"].startswith("Q")]
    if not qids:
        return 0

    labels = {}
    for i in range(0, len(qids), 250):
        batch = qids[i : i + 250]
        vals = " ".join(f"wd:{q}" for q in batch)
        query = f"""
        SELECT ?s ?lbl WHERE {{
          VALUES ?s {{ {vals} }}
          ?s rdfs:label ?lbl .
          FILTER(LANG(?lbl) = "{lang}")
        }}
        """
        url = "https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": query, "format": "json"})
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            d = json.loads(urllib.request.urlopen(req, timeout=25).read().decode())
            for b in d.get("results", {}).get("bindings", []):
                q = b["s"]["value"].split("/")[-1]
                labels[q] = b["lbl"]["value"]
        except Exception as e:
            print(f"  WARN {slug} batch {i}: {e}")
        time.sleep(0.5)

    updated = 0
    for s in stations:
        q = s.get("wikidataId")
        if q in labels:
            s["nameLocal"] = labels[q]
            updated += 1
    with open(st_path, "w", encoding="utf-8") as f:
        json.dump(stations, f, ensure_ascii=False, indent=2)
    print(f"OK {slug:18s} ({lang}): {updated}/{len(stations)} local names")
    return updated


def main():
    fix_yerevan()
    for slug, lang in LOCAL_LANG_BY_SLUG.items():
        enrich_city_local_names(slug, lang)
    print("DONE enriching local names!")


if __name__ == "__main__":
    main()
