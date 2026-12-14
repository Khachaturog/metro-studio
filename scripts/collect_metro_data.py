#!/usr/bin/env python3
"""
Metro Studio — Real-World Transit Data Harvester
Collects structured station data (names RU/EN, exact lat/lng, opening year,
ridership/patronage, connecting lines, Wikipedia links) from Wikidata SPARQL
and downloads high-resolution schematic reference maps from Wikimedia Commons.

Output:
  data/catalog.json
  data/cities/<slug>/meta.json
  data/cities/<slug>/stations.json
  data/references/<slug>.png (and .svg when available)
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
REFS_DIR = os.path.join(DATA_DIR, "references")

os.makedirs(CITIES_DIR, exist_ok=True)
os.makedirs(REFS_DIR, exist_ok=True)

HEADERS = {
    "User-Agent": "MetroStudioDataCollector/1.0 (https://github.com/metro-studio; contact: dev@metro-studio.local)",
    "Accept": "application/sparql-results+json, application/json",
}

CITIES = [
    # === All 7 Russian Metros ===
    {
        "slug": "moscow",
        "nameRu": "Москва",
        "nameEn": "Moscow",
        "country": "Russia",
        "region": "russia",
        "networkQid": "Q5499",
        "systemNameRu": "Московский метрополитен",
        "systemNameEn": "Moscow Metro",
        "openedYear": 1935,
        "officialMapUrl": "https://transport.mos.ru/metro/map",
        "wikiUrl": "https://ru.wikipedia.org/wiki/Список_станций_Московского_метрополитена",
        "commonsQuery": "filetype:svg Moscow Metro map",
        "style": {
            "grid": "octolinear + concentric rings",
            "font": "Moscow Sans",
            "stationMarker": "perpendicular-tick",
            "transferMarker": "white-core-rings-capsule",
        },
    },
    {
        "slug": "saint-petersburg",
        "nameRu": "Санкт-Петербург",
        "nameEn": "Saint Petersburg",
        "country": "Russia",
        "region": "russia",
        "networkQid": "Q250229",
        "systemNameRu": "Петербургский метрополитен",
        "systemNameEn": "Saint Petersburg Metro",
        "openedYear": 1955,
        "officialMapUrl": "https://www.metro.spb.ru/map.html",
        "wikiUrl": "https://ru.wikipedia.org/wiki/Список_станций_Петербургского_метрополитена",
        "commonsQuery": "filetype:svg Saint Petersburg Metro map ru",
        "style": {
            "grid": "octolinear",
            "font": "PT Sans / Helios",
            "stationMarker": "circle-dot",
            "transferMarker": "connected-circles",
        },
    },
    {
        "slug": "novosibirsk",
        "nameRu": "Новосибирск",
        "nameEn": "Novosibirsk",
        "country": "Russia",
        "region": "russia",
        "networkQid": "Q271574",
        "systemNameRu": "Новосибирский метрополитен",
        "systemNameEn": "Novosibirsk Metro",
        "openedYear": 1986,
        "officialMapUrl": "https://www.nsk-metro.ru/",
        "wikiUrl": "https://ru.wikipedia.org/wiki/Список_станций_Новосибирского_метрополитена",
        "commonsQuery": "filetype:svg Novosibirsk Metro map",
        "style": {"grid": "octolinear", "font": "Sans-serif", "stationMarker": "circle", "transferMarker": "connected-circles"},
    },
    {
        "slug": "nizhny-novgorod",
        "nameRu": "Нижний Новгород",
        "nameEn": "Nizhny Novgorod",
        "country": "Russia",
        "region": "russia",
        "networkQid": "Q332631",
        "systemNameRu": "Нижегородский метрополитен",
        "systemNameEn": "Nizhny Novgorod Metro",
        "openedYear": 1985,
        "officialMapUrl": "https://metronn.ru/",
        "wikiUrl": "https://ru.wikipedia.org/wiki/Список_станций_Нижегородского_метрополитена",
        "commonsQuery": "filetype:svg Nizhny Novgorod Metro map",
        "style": {"grid": "octolinear", "font": "Sans-serif", "stationMarker": "circle", "transferMarker": "shared-node"},
    },
    {
        "slug": "yekaterinburg",
        "nameRu": "Екатеринбург",
        "nameEn": "Yekaterinburg",
        "country": "Russia",
        "region": "russia",
        "networkQid": "Q750455",
        "systemNameRu": "Екатеринбургский метрополитен",
        "systemNameEn": "Yekaterinburg Metro",
        "openedYear": 1991,
        "officialMapUrl": "https://metro-ektb.ru/",
        "wikiUrl": "https://ru.wikipedia.org/wiki/Список_станций_Екатеринбургского_метрополитена",
        "commonsQuery": "filetype:svg Yekaterinburg Metro map",
        "style": {"grid": "vertical-linear", "font": "Sans-serif", "stationMarker": "circle", "transferMarker": "none"},
    },
    {
        "slug": "samara",
        "nameRu": "Самара",
        "nameEn": "Samara",
        "country": "Russia",
        "region": "russia",
        "networkQid": "Q501937",
        "systemNameRu": "Самарский метрополитен",
        "systemNameEn": "Samara Metro",
        "openedYear": 1987,
        "officialMapUrl": "https://metrosamara.ru/",
        "wikiUrl": "https://ru.wikipedia.org/wiki/Список_станций_Самарского_метрополитена",
        "commonsQuery": "filetype:svg Samara Metro map",
        "style": {"grid": "octolinear", "font": "Sans-serif", "stationMarker": "circle", "transferMarker": "none"},
    },
    {
        "slug": "kazan",
        "nameRu": "Казань",
        "nameEn": "Kazan",
        "country": "Russia",
        "region": "russia",
        "networkQid": "Q493770",
        "systemNameRu": "Казанский метрополитен",
        "systemNameEn": "Kazan Metro",
        "openedYear": 2005,
        "officialMapUrl": "https://kazanmetro.ru/",
        "wikiUrl": "https://ru.wikipedia.org/wiki/Список_станций_Казанского_метрополитена",
        "commonsQuery": "filetype:svg Kazan Metro map",
        "style": {"grid": "octolinear", "font": "Sans-serif", "stationMarker": "circle", "transferMarker": "none"},
    },
    # === CIS & Caucasus ===
    {
        "slug": "minsk",
        "nameRu": "Минск",
        "nameEn": "Minsk",
        "country": "Belarus",
        "region": "cis",
        "networkQid": "Q232177",
        "systemNameRu": "Минский метрополитен",
        "systemNameEn": "Minsk Metro",
        "openedYear": 1984,
        "officialMapUrl": "https://metropoliten.by/schem/",
        "wikiUrl": "https://ru.wikipedia.org/wiki/Список_станций_Минского_метрополитена",
        "commonsQuery": "filetype:svg Minsk Metro map",
        "style": {"grid": "octolinear", "font": "Sans-serif", "stationMarker": "tick", "transferMarker": "capsule"},
    },
    {
        "slug": "yerevan",
        "nameRu": "Ереван",
        "nameEn": "Yerevan",
        "country": "Armenia",
        "region": "cis",
        "networkQid": "Q320348",
        "systemNameRu": "Ереванский метрополитен",
        "systemNameEn": "Yerevan Metro",
        "openedYear": 1981,
        "officialMapUrl": "https://www.yer-metro.am/",
        "wikiUrl": "https://ru.wikipedia.org/wiki/Список_станций_Ереванского_метрополитена",
        "commonsQuery": "filetype:svg Yerevan Metro map",
        "style": {"grid": "curvilinear", "font": "Armenian Sans", "stationMarker": "circle", "transferMarker": "ring"},
    },
    {
        "slug": "almaty",
        "nameRu": "Алматы",
        "nameEn": "Almaty",
        "country": "Kazakhstan",
        "region": "cis",
        "networkQid": "Q487586",
        "systemNameRu": "Алматинский метрополитен",
        "systemNameEn": "Almaty Metro",
        "openedYear": 2011,
        "officialMapUrl": "https://metroalmaty.kz/",
        "wikiUrl": "https://ru.wikipedia.org/wiki/Список_станций_Алматинского_метрополитена",
        "commonsQuery": "filetype:svg Almaty Metro map",
        "style": {"grid": "octolinear", "font": "Sans-serif", "stationMarker": "circle", "transferMarker": "none"},
    },
    {
        "slug": "tashkent",
        "nameRu": "Ташкент",
        "nameEn": "Tashkent",
        "country": "Uzbekistan",
        "region": "cis",
        "networkQid": "Q491885",
        "systemNameRu": "Ташкентский метрополитен",
        "systemNameEn": "Tashkent Metro",
        "openedYear": 1977,
        "officialMapUrl": "https://tashtrans.uz/",
        "wikiUrl": "https://ru.wikipedia.org/wiki/Список_станций_Ташкентского_метрополитена",
        "commonsQuery": "filetype:svg Tashkent Metro map",
        "style": {"grid": "octolinear", "font": "Sans-serif", "stationMarker": "circle", "transferMarker": "connected-circles"},
    },
    {
        "slug": "tbilisi",
        "nameRu": "Тбилиси",
        "nameEn": "Tbilisi",
        "country": "Georgia",
        "region": "cis",
        "networkQid": "Q37006",
        "systemNameRu": "Тбилисский метрополитен",
        "systemNameEn": "Tbilisi Metro",
        "openedYear": 1966,
        "officialMapUrl": "https://ttc.com.ge/",
        "wikiUrl": "https://ru.wikipedia.org/wiki/Список_станций_Тбилисского_метрополитена",
        "commonsQuery": "filetype:svg Tbilisi Metro map",
        "style": {"grid": "octolinear", "font": "Georgian Sans", "stationMarker": "circle", "transferMarker": "connected-circles"},
    },
    {
        "slug": "baku",
        "nameRu": "Баку",
        "nameEn": "Baku",
        "country": "Azerbaijan",
        "region": "cis",
        "networkQid": "Q211564",
        "systemNameRu": "Бакинский метрополитен",
        "systemNameEn": "Baku Metro",
        "openedYear": 1967,
        "officialMapUrl": "https://metro.gov.az/",
        "wikiUrl": "https://ru.wikipedia.org/wiki/Список_станций_Бакинского_метрополитена",
        "commonsQuery": "filetype:svg Baku Metro map",
        "style": {"grid": "octolinear", "font": "Sans-serif", "stationMarker": "circle", "transferMarker": "connected-circles"},
    },
    # === Major World Metros ===
    {
        "slug": "london",
        "nameRu": "Лондон",
        "nameEn": "London",
        "country": "United Kingdom",
        "region": "world",
        "networkQid": "Q20075",
        "systemNameRu": "Лондонский метрополитен",
        "systemNameEn": "London Underground",
        "openedYear": 1863,
        "officialMapUrl": "https://tfl.gov.uk/maps/track/tube",
        "wikiUrl": "https://en.wikipedia.org/wiki/List_of_London_Underground_stations",
        "commonsQuery": "filetype:svg London Underground map",
        "style": {"grid": "octolinear (Harry Beck)", "font": "Johnston 100", "stationMarker": "tick", "transferMarker": "black-ring-roundel"},
    },
    {
        "slug": "tokyo",
        "nameRu": "Токио",
        "nameEn": "Tokyo",
        "country": "Japan",
        "region": "world",
        "networkQid": "Q232297",
        "systemNameRu": "Токийский метрополитен (Tokyo Metro)",
        "systemNameEn": "Tokyo Metro",
        "openedYear": 1927,
        "officialMapUrl": "https://www.tokyometro.jp/en/subwaymap/",
        "wikiUrl": "https://en.wikipedia.org/wiki/List_of_Tokyo_Metro_stations",
        "commonsQuery": "filetype:svg Tokyo Subway Linemap en",
        "style": {"grid": "soft-octolinear", "font": "Shin Go / Frutiger", "stationMarker": "coded-circle-pill", "transferMarker": "white-capsule"},
    },
    {
        "slug": "paris",
        "nameRu": "Париж",
        "nameEn": "Paris",
        "country": "France",
        "region": "world",
        "networkQid": "Q50716",
        "systemNameRu": "Парижский метрополитен",
        "systemNameEn": "Paris Métro",
        "openedYear": 1900,
        "officialMapUrl": "https://www.ratp.fr/en/plans",
        "wikiUrl": "https://en.wikipedia.org/wiki/List_of_Paris_M%C3%A9tro_stations",
        "commonsQuery": "filetype:svg Paris Metro map",
        "style": {"grid": "geographic-hybrid", "font": "Parisine", "stationMarker": "colored-dot", "transferMarker": "white-pill-black-border"},
    },
    {
        "slug": "berlin",
        "nameRu": "Берлин",
        "nameEn": "Berlin",
        "country": "Germany",
        "region": "world",
        "networkQid": "Q68646",
        "systemNameRu": "Берлинский метрополитен (U-Bahn)",
        "systemNameEn": "Berlin U-Bahn",
        "openedYear": 1902,
        "officialMapUrl": "https://www.bvg.de/en/connections/network-maps-and-routes",
        "wikiUrl": "https://en.wikipedia.org/wiki/List_of_Berlin_U-Bahn_stations",
        "commonsQuery": "filetype:svg Berlin U-Bahn S-Bahn map",
        "style": {"grid": "octolinear + S-Bahn ring", "font": "FF Transit", "stationMarker": "white-circle", "transferMarker": "capsule"},
    },
    {
        "slug": "new-york",
        "nameRu": "Нью-Йорк",
        "nameEn": "New York City",
        "country": "USA",
        "region": "world",
        "networkQid": "Q7733",
        "systemNameRu": "Нью-Йоркский метрополитен",
        "systemNameEn": "New York City Subway",
        "openedYear": 1904,
        "officialMapUrl": "https://new.mta.info/maps",
        "wikiUrl": "https://en.wikipedia.org/wiki/List_of_New_York_City_Subway_stations",
        "commonsQuery": "filetype:svg NYC subway map",
        "style": {"grid": "geographic-schematic", "font": "Helvetica Neue", "stationMarker": "local-black-express-white-dot", "transferMarker": "black-bar-connector"},
    },
    {
        "slug": "madrid",
        "nameRu": "Мадрид",
        "nameEn": "Madrid",
        "country": "Spain",
        "region": "world",
        "networkQid": "Q191987",
        "systemNameRu": "Мадридский метрополитен",
        "systemNameEn": "Madrid Metro",
        "openedYear": 1919,
        "officialMapUrl": "https://www.metromadrid.es/en/travel-in-the-metro/metro-de-madrid-maps",
        "wikiUrl": "https://en.wikipedia.org/wiki/List_of_Madrid_Metro_stations",
        "commonsQuery": "filetype:svg Madrid Metro map",
        "style": {"grid": "strict-90-45-diagram", "font": "Metro Sans", "stationMarker": "square-tick", "transferMarker": "pill"},
    },
    {
        "slug": "seoul",
        "nameRu": "Сеул",
        "nameEn": "Seoul",
        "country": "South Korea",
        "region": "world",
        "networkQid": "Q16950",
        "systemNameRu": "Сеульский метрополитен",
        "systemNameEn": "Seoul Metropolitan Subway",
        "openedYear": 1974,
        "officialMapUrl": "http://www.seoulmetro.co.kr/en/cyberStation.do",
        "wikiUrl": "https://en.wikipedia.org/wiki/List_of_Seoul_Metropolitan_Subway_stations",
        "commonsQuery": "filetype:svg Seoul subway map",
        "style": {"grid": "octolinear + Line 2 ring", "font": "Noto Sans KR", "stationMarker": "coded-circle", "transferMarker": "taegeuk-or-ring"},
    },
]


def parse_wkt_point(wkt: str):
    m = re.match(r"Point\(([-\d.]+)\s+([-\d.]+)\)", wkt or "")
    if not m:
        return None, None
    lng = round(float(m.group(1)), 6)
    lat = round(float(m.group(2)), 6)
    return lat, lng


def query_wikidata_stations(network_qid: str):
    sparql = f"""
    SELECT ?station ?stationLabelRu ?stationLabelEn ?coord ?opened ?patronage
           (GROUP_CONCAT(DISTINCT ?lineLabel; separator="|") AS ?lines)
           (SAMPLE(?wikiRu) AS ?articleRu)
           (SAMPLE(?wikiEn) AS ?articleEn)
    WHERE {{
      ?station wdt:P16 wd:{network_qid} .
      ?station wdt:P31/wdt:P279* wd:Q928830 .
      OPTIONAL {{ ?station rdfs:label ?stationLabelRu . FILTER(LANG(?stationLabelRu) = "ru") }}
      OPTIONAL {{ ?station rdfs:label ?stationLabelEn . FILTER(LANG(?stationLabelEn) = "en") }}
      OPTIONAL {{ ?station wdt:P625 ?coord . }}
      OPTIONAL {{ ?station wdt:P1619 ?opened . }}
      OPTIONAL {{ ?station wdt:P3872 ?patronage . }}
      OPTIONAL {{
        ?station wdt:P81 ?line .
        ?line rdfs:label ?lineLabel . FILTER(LANG(?lineLabel) = "en" || LANG(?lineLabel) = "ru")
      }}
      OPTIONAL {{
        ?wikiRu schema:about ?station ; schema:isPartOf <https://ru.wikipedia.org/> .
      }}
      OPTIONAL {{
        ?wikiEn schema:about ?station ; schema:isPartOf <https://en.wikipedia.org/> .
      }}
    }}
    GROUP BY ?station ?stationLabelRu ?stationLabelEn ?coord ?opened ?patronage
    LIMIT 600
    """
    url = "https://query.wikidata.org/sparql?format=json&query=" + urllib.parse.quote(sparql)
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=35) as resp:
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

        existing = by_qid.get(qid)
        if not existing:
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
            if existing["lat"] is None and lat is not None:
                existing["lat"], existing["lng"] = lat, lng
            if existing["openedYear"] is None and opened_year is not None:
                existing["openedYear"] = opened_year
            if existing["annualRidership"] is None and patronage is not None:
                existing["annualRidership"] = patronage
                existing["dailyRidership"] = round(patronage / 365) if patronage > 500000 else patronage

    stations = list(by_qid.values())
    stations.sort(key=lambda s: (s["openedYear"] or 9999, s["nameEn"] or s["nameRu"]))
    return stations


def fetch_highres_reference(slug: str, commons_query: str):
    out_png = os.path.join(REFS_DIR, f"{slug}.png")
    if os.path.exists(out_png) and os.path.getsize(out_png) > 10000:
        return {"file": f"data/references/{slug}.png", "status": "cached"}

    try:
        api = (
            "https://commons.wikimedia.org/w/api.php?action=query&generator=search"
            f"&gsrnamespace=6&gsrsearch={urllib.parse.quote(commons_query)}"
            "&gsrlimit=5&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=2000&format=json"
        )
        req = urllib.request.Request(api, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=15) as r:
            data = json.loads(r.read().decode("utf-8"))
        pages = data.get("query", {}).get("pages", {})
        for p in pages.values():
            ii = p.get("imageinfo", [{}])[0]
            thumb_url = ii.get("thumburl")
            orig_url = ii.get("url")
            title = p.get("title", "")
            if thumb_url:
                req2 = urllib.request.Request(thumb_url, headers=HEADERS)
                with urllib.request.urlopen(req2, timeout=20) as r2:
                    img = r2.read()
                if len(img) > 8000:
                    with open(out_png, "wb") as f:
                        f.write(img)
                    return {
                        "file": f"data/references/{slug}.png",
                        "commonsTitle": title,
                        "originalSvgUrl": orig_url,
                        "sizeKb": len(img) // 1024,
                    }
    except Exception as e:
        return {"error": str(e)}
    return None


def main():
    catalog = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "purpose": "Canonical real-world metro dataset for Metro Studio & future Mini-Metro simulation game",
        "cities": [],
    }

    for city in CITIES:
        slug = city["slug"]
        print(f"==> Collecting {slug} ({city['networkQid']})...", flush=True)
        city_dir = os.path.join(CITIES_DIR, slug)
        os.makedirs(city_dir, exist_ok=True)

        stations = []
        error_msg = None
        try:
            stations = query_wikidata_stations(city["networkQid"])
        except Exception as e:
            error_msg = str(e)
            print(f"   [WARN] Wikidata error for {slug}: {e}", flush=True)

        ref_info = fetch_highres_reference(slug, city["commonsQuery"])

        with_coords = sum(1 for s in stations if s["lat"] is not None)
        with_ridership = sum(1 for s in stations if s["dailyRidership"] is not None)
        with_year = sum(1 for s in stations if s["openedYear"] is not None)

        meta = {
            **city,
            "stats": {
                "stationsCollected": len(stations),
                "withCoordinates": with_coords,
                "withOpenedYear": with_year,
                "withRidership": with_ridership,
            },
            "referenceMap": ref_info,
            "error": error_msg,
        }

        with open(os.path.join(city_dir, "meta.json"), "w", encoding="utf-8") as f:
            json.dump(meta, f, ensure_ascii=False, indent=2)

        with open(os.path.join(city_dir, "stations.json"), "w", encoding="utf-8") as f:
            json.dump(stations, f, ensure_ascii=False, indent=2)

        catalog["cities"].append({
            "slug": slug,
            "nameRu": city["nameRu"],
            "nameEn": city["nameEn"],
            "country": city["country"],
            "region": city["region"],
            "openedYear": city["openedYear"],
            "stationsCollected": len(stations),
            "withCoordinates": with_coords,
            "withRidership": with_ridership,
            "referenceFile": ref_info.get("file") if isinstance(ref_info, dict) else None,
            "officialMapUrl": city["officialMapUrl"],
            "wikiUrl": city["wikiUrl"],
        })

        print(
            f"   OK {slug}: {len(stations)} stations ({with_coords} geo, {with_year} years, {with_ridership} ridership)",
            flush=True,
        )
        time.sleep(0.8)  # Polite rate limit for Wikidata SPARQL

    with open(os.path.join(DATA_DIR, "catalog.json"), "w", encoding="utf-8") as f:
        json.dump(catalog, f, ensure_ascii=False, indent=2)

    print(f"\nDONE! Catalog written to {os.path.join(DATA_DIR, 'catalog.json')}", flush=True)


if __name__ == "__main__":
    main()
