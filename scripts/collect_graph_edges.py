#!/usr/bin/env python3
"""
Metro Studio — Official Graph Edges & Lines Collector
Extracts real station-to-station adjacency (Wikidata P197) and official metro lines
with official sRGB colors (Wikidata P465) for all 20 cities in data/cities/.
Computes real Haversine distance in meters between adjacent stations from WGS84 lat/lng.
Never fabricates edges or coordinates.
"""

import json
import math
import os
import time
import urllib.parse
import urllib.request

DATA_DIR = "/Users/khachatur/Desktop/MyApps/Metro/data"
CITIES_DIR = os.path.join(DATA_DIR, "cities")

HEADERS = {
    "User-Agent": "MetroStudioOfficialData/1.0 (https://github.com/metro-studio)",
    "Accept": "application/sparql-results+json, application/json",
}


def haversine_meters(lat1, lng1, lat2, lng2):
    if None in (lat1, lng1, lat2, lng2):
        return None
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)))


def fetch_edges_for_qids(qids):
    """Query Wikidata P197 (adjacent station) + P81 (connecting line) + P465 (sRGB color) in batches."""
    edges_map = {}
    lines_map = {}

    batch_size = 120
    for i in range(0, len(qids), batch_size):
        batch = qids[i : i + batch_size]
        values = " ".join(f"wd:{q}" for q in batch)
        sparql = f"""
        SELECT ?s ?adj ?line ?lineLabelRu ?lineLabelEn ?color WHERE {{
          VALUES ?s {{ {values} }}
          ?s p:P197 ?stmt .
          ?stmt ps:P197 ?adj .
          OPTIONAL {{
            ?stmt pq:P81 ?line .
            OPTIONAL {{ ?line rdfs:label ?lineLabelRu . FILTER(LANG(?lineLabelRu) = "ru") }}
            OPTIONAL {{ ?line rdfs:label ?lineLabelEn . FILTER(LANG(?lineLabelEn) = "en") }}
            OPTIONAL {{ ?line wdt:P465 ?color . }}
          }}
        }}
        """
        url = "https://query.wikidata.org/sparql?format=json&query=" + urllib.parse.quote(sparql)
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=35) as resp:
            data = json.loads(resp.read().decode("utf-8"))

        for row in data.get("results", {}).get("bindings", []):
            s_qid = row["s"]["value"].rsplit("/", 1)[-1]
            adj_qid = row["adj"]["value"].rsplit("/", 1)[-1]
            line_qid = row.get("line", {}).get("value", "").rsplit("/", 1)[-1] or None
            line_ru = row.get("lineLabelRu", {}).get("value")
            line_en = row.get("lineLabelEn", {}).get("value")
            raw_color = row.get("color", {}).get("value")
            color_hex = f"#{raw_color.lstrip('#').upper()}" if raw_color else None

            if line_qid:
                if line_qid not in lines_map:
                    lines_map[line_qid] = {
                        "wikidataId": line_qid,
                        "nameRu": line_ru or line_en or line_qid,
                        "nameEn": line_en or line_ru or line_qid,
                        "color": color_hex,
                    }
                elif color_hex and not lines_map[line_qid]["color"]:
                    lines_map[line_qid]["color"] = color_hex

            # Canonical undirected edge key (sorted QIDs + lineQid)
            a, b = sorted([s_qid, adj_qid])
            key = (a, b, line_qid or "")
            if key not in edges_map:
                edges_map[key] = {
                    "fromQid": a,
                    "toQid": b,
                    "lineQid": line_qid,
                    "lineName": line_ru or line_en,
                    "lineColor": color_hex,
                }
        time.sleep(0.5)

    return list(edges_map.values()), list(lines_map.values())


def main():
    catalog_path = os.path.join(DATA_DIR, "catalog.json")
    with open(catalog_path, "r", encoding="utf-8") as f:
        catalog = json.load(f)

    for entry in catalog["cities"]:
        slug = entry["slug"]
        city_dir = os.path.join(CITIES_DIR, slug)
        st_path = os.path.join(city_dir, "stations.json")
        meta_path = os.path.join(city_dir, "meta.json")
        if not os.path.exists(st_path):
            continue

        with open(st_path, "r", encoding="utf-8") as f:
            stations = json.load(f)

        st_by_qid = {s["wikidataId"]: s for s in stations if s.get("wikidataId")}
        qids = list(st_by_qid.keys())
        if not qids:
            continue

        print(f"==> Graph edges for {slug} ({len(qids)} stations)...", flush=True)
        try:
            raw_edges, lines = fetch_edges_for_qids(qids)
        except Exception as e:
            print(f"   [WARN] {slug}: {e}", flush=True)
            continue

        # Keep edges where both endpoints are in this city's station dataset
        clean_edges = []
        for e in raw_edges:
            sa = st_by_qid.get(e["fromQid"])
            sb = st_by_qid.get(e["toQid"])
            if not sa or not sb:
                continue
            dist = haversine_meters(sa.get("lat"), sa.get("lng"), sb.get("lat"), sb.get("lng"))
            clean_edges.append({
                "fromQid": e["fromQid"],
                "toQid": e["toQid"],
                "fromName": sa.get("nameRu") or sa.get("nameEn"),
                "toName": sb.get("nameRu") or sb.get("nameEn"),
                "lineQid": e["lineQid"],
                "lineName": e["lineName"],
                "lineColor": e["lineColor"],
                "distanceMeters": dist,
            })

        with open(os.path.join(city_dir, "edges.json"), "w", encoding="utf-8") as f:
            json.dump(clean_edges, f, ensure_ascii=False, indent=2)

        with open(os.path.join(city_dir, "lines.json"), "w", encoding="utf-8") as f:
            json.dump(lines, f, ensure_ascii=False, indent=2)

        entry["edgesCollected"] = len(clean_edges)
        entry["linesCollected"] = len(lines)

        if os.path.exists(meta_path):
            with open(meta_path, "r", encoding="utf-8") as f:
                meta = json.load(f)
            meta.setdefault("stats", {})["edgesCollected"] = len(clean_edges)
            meta["stats"]["linesCollected"] = len(lines)
            with open(meta_path, "w", encoding="utf-8") as f:
                json.dump(meta, f, ensure_ascii=False, indent=2)

        print(f"   OK {slug}: {len(clean_edges)} edges, {len(lines)} lines", flush=True)

    catalog["generatedAt"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    with open(catalog_path, "w", encoding="utf-8") as f:
        json.dump(catalog, f, ensure_ascii=False, indent=2)
    print("\nDONE collecting real graph edges & official lines!", flush=True)


if __name__ == "__main__":
    main()
