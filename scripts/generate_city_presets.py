#!/usr/bin/env python3
"""
Metro Studio — Generate Ready-to-Render City Presets for All 20 Cities
Reads verified real-world data from data/cities/<slug>/{meta,stations,edges,lines}.json,
builds connected line topologies, geo-projects stations onto clean SVG canvases,
detects interchanges, and writes:
  - public/presets/<slug>.json (full MetroMapData for each city)
  - public/presets/index.json  (catalog list grouped by region)
  - public/references/<slug>.png (copies verified reference maps)
"""

import json
import math
import os
import re
import shutil

ROOT = "/Users/khachatur/Desktop/MyApps/Metro"
DATA_DIR = os.path.join(ROOT, "data")
CITIES_DIR = os.path.join(DATA_DIR, "cities")
REFS_SRC = os.path.join(DATA_DIR, "references")
PRESETS_OUT = os.path.join(ROOT, "public", "presets")
REFS_OUT = os.path.join(ROOT, "public", "references")

os.makedirs(PRESETS_OUT, exist_ok=True)
os.makedirs(REFS_OUT, exist_ok=True)

FALLBACK_PALETTE = [
    "#E42313", "#0078BF", "#009A49", "#F58220", "#8E479B",
    "#FFD702", "#8D5B2D", "#1EBCEF", "#A1A2A3", "#99CC00",
    "#008080", "#E3007E", "#003688", "#9B0056", "#00782A",
]

REGION_ORDER = {
    "Russia": ("Россия", 1),
    "CIS & Caucasus": ("СНГ и Кавказ", 2),
    "World": ("Крупные города мира", 3),
}

THEME_BY_SLUG = {
    "moscow": "moscow",
    "saint-petersburg": "spb",
    "novosibirsk": "moscow",
    "yekaterinburg": "moscow",
    "nizhny-novgorod": "moscow",
    "kazan": "moscow",
    "samara": "moscow",
    "minsk": "moscow",
    "yerevan": "moscow",
    "tbilisi": "moscow",
    "baku": "moscow",
    "tashkent": "moscow",
    "almaty": "moscow",
    "london": "london",
    "paris": "paris",
    "berlin": "berlin",
    "madrid": "madrid",
    "new-york": "nyc",
    "tokyo": "tokyo",
    "seoul": "seoul",
}


def haversine_m(lat1, lng1, lat2, lng2):
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(min(1.0, math.sqrt(a)))


def extract_badge(name_en: str, name_ru: str, idx: int, slug: str) -> str:
    txt = name_en or name_ru or ""
    # Berlin U1..U9
    m = re.search(r"\b(U\d{1,2})\b", txt)
    if m:
        return m.group(1)
    # Paris 3bis, 7bis
    m = re.search(r"\b(\d{1,2}\s?bis)\b", txt, re.I)
    if m:
        return m.group(1).replace(" ", "")
    # NYC single-letter/number services or Line N
    m = re.search(r"\bLine\s+([A-Z0-9]{1,3})\b", txt, re.I)
    if m:
        return m.group(1).upper()
    m = re.search(r"Линия\s+(\d{1,2})", name_ru or "", re.I)
    if m:
        return m.group(1)
    m = re.search(r"\bM(\d{1,2})\b", txt)
    if m:
        return f"M{m.group(1)}"
    # Tokyo / London named lines -> first 1-2 letters
    if slug in ("tokyo", "london", "new-york"):
        clean = re.sub(r"\b(Line|Subway|Metro|Tokyo|Toei|IND|BMT|IRT|NYC)\b", "", txt, flags=re.I).strip()
        words = [w for w in re.split(r"[\s\-–]+", clean) if w]
        if words:
            if len(words[0]) <= 2 and words[0].isalnum():
                return words[0].upper()
            return (words[0][0] + (words[1][0] if len(words) > 1 else words[0][1:2])).upper()
    return str(idx + 1)


def order_stations_along_line(st_list, adj_map):
    """Order stations into a clean connected chain using real P197 edges + geo fallback."""
    if len(st_list) <= 2:
        return st_list, False

    by_q = {s["wikidataId"]: s for s in st_list}
    qset = set(by_q.keys())

    # Subgraph restricted to this line's stations
    sub_adj = {q: [n for n in adj_map.get(q, []) if n in qset] for q in qset}

    # Pick starting endpoint: degree 1 if exists, else extreme geographic coordinate
    deg1 = [q for q, nb in sub_adj.items() if len(nb) == 1]
    if deg1:
        # Pick westernmost/northernmost endpoint for deterministic orientation
        start = min(deg1, key=lambda q: (by_q[q]["lng"], -by_q[q]["lat"]))
    else:
        start = min(qset, key=lambda q: (by_q[q]["lng"], -by_q[q]["lat"]))

    visited = [start]
    vset = {start}

    while len(visited) < len(st_list):
        cur = visited[-1]
        # Prefer real graph neighbor not yet visited
        unvis_nb = [n for n in sub_adj.get(cur, []) if n not in vset]
        if unvis_nb:
            # Pick nearest real neighbor
            nxt = min(
                unvis_nb,
                key=lambda n: haversine_m(by_q[cur]["lat"], by_q[cur]["lng"], by_q[n]["lat"], by_q[n]["lng"]),
            )
            visited.append(nxt)
            vset.add(nxt)
            continue

        # No unvisited graph neighbor from cur -> try connecting to front if real edge exists
        rem = [q for q in qset if q not in vset]
        front_nb = [n for n in sub_adj.get(visited[0], []) if n not in vset]
        if front_nb:
            nxt = min(
                front_nb,
                key=lambda n: haversine_m(
                    by_q[visited[0]]["lat"], by_q[visited[0]]["lng"], by_q[n]["lat"], by_q[n]["lng"]
                ),
            )
            visited.insert(0, nxt)
            vset.add(nxt)
            continue

        # Fallback: cheapest-insertion across front, back, or any interior gap (prevents hairpin U-turns!)
        best_pos = len(visited)
        best_q = rem[0]
        best_cost = float("inf")
        for cand in rem:
            c_st = by_q[cand]
            # Try prepending at front
            d_front = haversine_m(c_st["lat"], c_st["lng"], by_q[visited[0]]["lat"], by_q[visited[0]]["lng"])
            if d_front < best_cost:
                best_cost, best_pos, best_q = d_front, 0, cand
            # Try appending at back
            d_back = haversine_m(by_q[visited[-1]]["lat"], by_q[visited[-1]]["lng"], c_st["lat"], c_st["lng"])
            if d_back < best_cost:
                best_cost, best_pos, best_q = d_back, len(visited), cand
            # Try inserting inside an existing segment (i -> i+1)
            for idx in range(len(visited) - 1):
                a_st = by_q[visited[idx]]
                b_st = by_q[visited[idx + 1]]
                delta = (
                    haversine_m(a_st["lat"], a_st["lng"], c_st["lat"], c_st["lng"])
                    + haversine_m(c_st["lat"], c_st["lng"], b_st["lat"], b_st["lng"])
                    - haversine_m(a_st["lat"], a_st["lng"], b_st["lat"], b_st["lng"])
                )
                if delta < best_cost:
                    best_cost, best_pos, best_q = delta, idx + 1, cand
        visited.insert(best_pos, best_q)
        vset.add(best_q)

    # Check if loop (start & end are connected by a real edge and len >= 5)
    is_loop = len(visited) >= 5 and (visited[0] in sub_adj.get(visited[-1], []))

    # 2-opt untangle pass for non-loop lines to guarantee zero hairpins/backtracks
    if not is_loop and len(visited) >= 4:
        improved = True
        passes = 0
        while improved and passes < 20:
            improved = False
            passes += 1
            for i in range(len(visited) - 2):
                for j in range(i + 2, len(visited)):
                    a, b = by_q[visited[i]], by_q[visited[i + 1]]
                    c = by_q[visited[j]]
                    d_old = haversine_m(a["lat"], a["lng"], b["lat"], b["lng"])
                    d_new = haversine_m(a["lat"], a["lng"], c["lat"], c["lng"])
                    if j + 1 < len(visited):
                        d_node = by_q[visited[j + 1]]
                        d_old += haversine_m(c["lat"], c["lng"], d_node["lat"], d_node["lng"])
                        d_new += haversine_m(b["lat"], b["lng"], d_node["lat"], d_node["lng"])
                    if d_new + 50 < d_old:
                        visited[i + 1 : j + 1] = reversed(visited[i + 1 : j + 1])
                        improved = True

    return [by_q[q] for q in visited], is_loop


def filter_geo_outliers(stations):
    """Exclude stations with broken/far-away coordinates (> 55 km from city median) so projection stays crisp."""
    valid = [s for s in stations if isinstance(s.get("lat"), (int, float)) and isinstance(s.get("lng"), (int, float))]
    if len(valid) < 5:
        return valid
    lats = sorted(s["lat"] for s in valid)
    lngs = sorted(s["lng"] for s in valid)
    med_lat = lats[len(lats) // 2]
    med_lng = lngs[len(lngs) // 2]

    # Compute distances from median
    dists = sorted(haversine_m(med_lat, med_lng, s["lat"], s["lng"]) for s in valid)
    p95 = dists[int(len(dists) * 0.95)]
    max_allowed = max(25_000.0, min(65_000.0, p95 * 1.45))
    kept = [s for s in valid if haversine_m(med_lat, med_lng, s["lat"], s["lng"]) <= max_allowed]
    return kept if len(kept) >= 4 else valid


def build_city_preset(slug: str, catalog_entry: dict):
    city_dir = os.path.join(CITIES_DIR, slug)
    meta = json.load(open(os.path.join(city_dir, "meta.json"), encoding="utf-8"))
    raw_stations = json.load(open(os.path.join(city_dir, "stations.json"), encoding="utf-8"))
    raw_edges = json.load(open(os.path.join(city_dir, "edges.json"), encoding="utf-8"))
    raw_lines = json.load(open(os.path.join(city_dir, "lines.json"), encoding="utf-8"))

    # Copy reference image to public/references/<slug>.png
    ref_src = os.path.join(REFS_SRC, f"{slug}.png")
    ref_public_url = None
    if os.path.exists(ref_src):
        shutil.copy2(ref_src, os.path.join(REFS_OUT, f"{slug}.png"))
        ref_public_url = f"/references/{slug}.png"

    stations = filter_geo_outliers(raw_stations)
    if not stations:
        return None

    # Canvas size scaled gently by station count
    n_st = len(stations)
    if n_st <= 25:
        width, height, pad = 1100, 760, 120
    elif n_st <= 100:
        width, height, pad = 1450, 1020, 120
    elif n_st <= 260:
        width, height, pad = 1900, 1380, 130
    else:
        width, height, pad = 2400, 1750, 140

    # Geo-projection with cos(lat) aspect ratio preservation
    lats = [s["lat"] for s in stations]
    lngs = [s["lng"] for s in stations]
    min_lat, max_lat = min(lats), max(lats)
    min_lng, max_lng = min(lngs), max(lngs)
    mid_lat = (min_lat + max_lat) / 2.0
    cos_lat = math.cos(math.radians(mid_lat))

    span_x = max((max_lng - min_lng) * cos_lat, 0.01)
    span_y = max(max_lat - min_lat, 0.01)
    usable_w = width - 2 * pad
    usable_h = height - 2 * pad
    scale = min(usable_w / span_x, usable_h / span_y)

    offset_x = pad + (usable_w - span_x * scale) / 2.0
    offset_y = pad + (usable_h - span_y * scale) / 2.0

    def project(lat, lng):
        x = offset_x + (lng - min_lng) * cos_lat * scale
        y = offset_y + (max_lat - lat) * scale
        return round(x), round(y)

    # Build global adjacency from edges.json
    adj_by_line = {}
    adj_global = {}
    for e in raw_edges:
        a, b = e.get("fromQid"), e.get("toQid")
        if not a or not b or a == b:
            continue
        adj_global.setdefault(a, set()).add(b)
        adj_global.setdefault(b, set()).add(a)
        lq = e.get("lineQid")
        if lq:
            adj_by_line.setdefault(lq, {}).setdefault(a, set()).add(b)
            adj_by_line.setdefault(lq, {}).setdefault(b, set()).add(a)

    # Map stations to lines
    line_defs = []
    used_station_qids = set()

    # Deduplicate raw_lines by wikidataId AND normalized nameRu so no line is drawn twice (e.g. Kazan)
    seen_lq = set()
    seen_lname = set()
    clean_lines = []
    for ln in raw_lines:
        lq = ln.get("wikidataId")
        nkey = (ln.get("nameRu") or ln.get("nameEn") or "").strip().lower()
        if (lq and lq in seen_lq) or (nkey and nkey in seen_lname):
            continue
        if lq:
            seen_lq.add(lq)
        if nkey:
            seen_lname.add(nkey)
        clean_lines.append(ln)

    for idx, ln in enumerate(clean_lines):
        lq = ln.get("wikidataId")
        n_ru = (ln.get("nameRu") or "").strip()
        n_en = (ln.get("nameEn") or "").strip()
        match_names = {x.lower() for x in (n_ru, n_en) if x}
        if not match_names:
            continue
        # Collect stations belonging to this line
        st_on_line = []
        for s in stations:
            s_lines = {x.lower() for x in (s.get("lines") or []) if x}
            if s_lines & match_names:
                st_on_line.append(s)
        if len(st_on_line) < 2:
            continue
        line_defs.append((idx, ln, st_on_line))
        for s in st_on_line:
            used_station_qids.add(s["wikidataId"])

    # If some stations had no matching line in lines.json, group them by their line name
    orphan_stations = [s for s in stations if s["wikidataId"] not in used_station_qids]
    if not line_defs and len(stations) >= 2:
        line_defs.append((0, {"wikidataId": "main", "nameRu": "Линия 1", "nameEn": "Line 1", "color": "#E42313"}, stations))
    elif len(orphan_stations) >= 2:
        by_first = {}
        for s in orphan_stations:
            s_lns = [x for x in (s.get("lines") or []) if x]
            ln_name = s_lns[0] if s_lns else "Другие станции"
            by_first.setdefault(ln_name, []).append(s)
        for ln_name, grp in sorted(by_first.items(), key=lambda kv: -len(kv[1])):
            if len(grp) >= 2:
                line_defs.append((len(line_defs), {"wikidataId": f"extra-{len(line_defs)}", "nameRu": ln_name, "nameEn": ln_name, "color": None}, grp))

    # Build MetroLine & MetroStation objects matching src/types/metro.ts (MetroMapData)
    metro_lines = []
    metro_stations_list = []
    metro_stations_dict = {}
    station_instances_by_qid = {}

    for l_idx, (orig_idx, ln, st_on_line) in enumerate(line_defs):
        lq = ln.get("wikidataId") or f"line-{l_idx+1}"
        line_id = f"{slug}-l{l_idx+1}"
        color = ln.get("color") or FALLBACK_PALETTE[l_idx % len(FALLBACK_PALETTE)]
        if not color.startswith("#"):
            color = "#" + color
        name_ru = ln.get("nameRu") or ln.get("nameEn") or f"Линия {l_idx+1}"
        name_en = ln.get("nameEn") or name_ru
        badge = extract_badge(name_en, name_ru, l_idx, slug)

        # Merge line-specific edges + global edges for ordering
        combined_adj = {}
        line_adj = adj_by_line.get(lq, {})
        for s in st_on_line:
            q = s["wikidataId"]
            combined_adj[q] = set(line_adj.get(q, set())) | set(adj_global.get(q, set()))

        ordered, is_loop = order_stations_along_line(st_on_line, combined_adj)
        if any(k in (name_ru + " " + name_en).lower() for k in ("кольцевая", "circle", "circular", "yamanote")):
            if len(ordered) >= 6:
                is_loop = True

        station_ids = []
        for s_idx, s in enumerate(ordered):
            x, y = project(s["lat"], s["lng"])
            # Slight offset if same QID already placed on another line (for visible transfer capsule)
            prev_count = len(station_instances_by_qid.get(s["wikidataId"], []))
            if prev_count > 0:
                angle_off = (prev_count - 1) * (math.pi / 2)
                x += round(math.cos(angle_off) * 14)
                y += round(math.sin(angle_off) * 14)

            st_id = f"{line_id}-s{s_idx+1}"
            # Compass angle: 0° = top, 90° = right, 270° = left
            label_angle = 90 if (s_idx % 2 == 0) else 270
            is_terminal = (not is_loop) and (s_idx == 0 or s_idx == len(ordered) - 1)

            st_obj = {
                "id": st_id,
                "name": s.get("nameRu") or s.get("nameEn") or st_id,
                "nameEn": s.get("nameEn") or s.get("nameRu") or st_id,
                "nameLocal": s.get("nameLocal"),
                "x": x,
                "y": y,
                "labelPosition": "right" if label_angle == 90 else "left",
                "labelAngle": label_angle,
                "status": "construction" if s.get("wikidataId") == "Q2828847" else "active",
                "isTerminal": is_terminal,
                "geo": {"lat": round(s["lat"], 6), "lng": round(s["lng"], 6)},
                "openedYear": s.get("openedYear"),
                "dailyRidership": s.get("dailyRidership"),
                "annualRidership": s.get("annualRidership"),
                "dailyIncoming": s.get("dailyIncoming"),
                "dailyOutgoing": s.get("dailyOutgoing"),
                "ridershipYear": s.get("ridershipYear"),
                "ridershipSource": s.get("ridershipSource"),
            }
            st_obj = {k: v for k, v in st_obj.items() if v is not None}
            metro_stations_list.append(st_obj)
            metro_stations_dict[st_id] = st_obj
            station_ids.append(st_id)
            station_instances_by_qid.setdefault(s["wikidataId"], []).append(st_obj)

        metro_lines.append({
            "id": line_id,
            "code": badge,
            "name": name_ru,
            "nameEn": name_en,
            "color": color,
            "lineType": "circle" if is_loop else "metro",
            "badgeStyle": "ring" if is_loop else ("rounded" if len(badge) > 2 else "circle"),
            "status": "active",
            "isLoop": is_loop,
            "loopShape": "octolinear" if is_loop else None,
            "visible": True,
            "stationIds": station_ids,
        })

    # Build transfers (TransferHub[])
    transfers = []
    used_in_transfer = set()
    for qid, insts in station_instances_by_qid.items():
        if len(insts) >= 2:
            ids = [st["id"] for st in insts]
            transfers.append({"id": f"tr-{len(transfers)+1}", "stationIds": ids, "type": "direct"})
            used_in_transfer.update(ids)

    # Different wikidataIds on different lines within 220m of each other
    line_of_station = {}
    for ln in metro_lines:
        for sid in ln["stationIds"]:
            line_of_station[sid] = ln["id"]

    for i in range(len(metro_stations_list)):
        s1 = metro_stations_list[i]
        if s1["id"] in used_in_transfer:
            continue
        cluster = [s1]
        cluster_lines = {line_of_station.get(s1["id"])}
        g1 = s1.get("geo")
        if not g1:
            continue
        for j in range(i + 1, len(metro_stations_list)):
            s2 = metro_stations_list[j]
            s2_line = line_of_station.get(s2["id"])
            if s2["id"] in used_in_transfer or s2_line in cluster_lines:
                continue
            g2 = s2.get("geo")
            if not g2:
                continue
            if abs(g1["lat"] - g2["lat"]) > 0.003 or abs(g1["lng"] - g2["lng"]) > 0.004:
                continue
            if haversine_m(g1["lat"], g1["lng"], g2["lat"], g2["lng"]) <= 220:
                cluster.append(s2)
                cluster_lines.add(s2_line)
        if len(cluster) >= 2:
            ids = [st["id"] for st in cluster]
            transfers.append({"id": f"tr-{len(transfers)+1}", "stationIds": ids, "type": "direct"})
            used_in_transfer.update(ids)

    theme_id = THEME_BY_SLUG.get(slug, "moscow")
    city_name = meta.get("cityRu") or meta.get("nameRu") or slug
    logo_path = os.path.join(ROOT, "public", "logos", f"{slug}.svg")
    city_logo_url = f"/logos/{slug}.svg" if os.path.exists(logo_path) else None

    preset = {
        "id": f"city-{slug}",
        "sourcePresetId": slug,
        "title": meta.get("nameRu") or city_name,
        "subtitle": f"{len(metro_lines)} линий · {len(metro_stations_list)} станций · реальные геокоординаты",
        "city": city_name,
        "themeId": theme_id,
        "cityLogo": city_logo_url,
        "referenceImage": ref_public_url,
        "gridSize": 20,
        "canvasWidth": width,
        "canvasHeight": height,
        "lines": [{k: v for k, v in ln.items() if v is not None} for ln in metro_lines],
        "stations": metro_stations_dict,
        "transfers": transfers,
        "rivers": [],
        "settings": {
            "showGrid": False,
            "showRiver": False,
            "showLegend": True,
            "showBilingual": n_st <= 150,
            "showStationLabels": True,
            "layoutMode": "geo",
            "labelLanguages": [
                {"lang": "ru", "enabled": True},
                {"lang": "en", "enabled": n_st <= 150},
                {"lang": "local", "enabled": False},
            ],
            "showLineBadges": True,
            "snapToGrid": False,
            "lineWidthScale": 1.0 if n_st <= 120 else 0.78,
            "cornerRadiusScale": 0.9,
            "showReferenceOverlay": False,
            "referenceOpacity": 0.28,
        },
    }
    preset = {k: v for k, v in preset.items() if v is not None}

    out_path = os.path.join(PRESETS_OUT, f"{slug}.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(preset, f, ensure_ascii=False)

    return {
        "slug": slug,
        "nameRu": meta.get("nameRu") or catalog_entry.get("nameRu"),
        "nameEn": meta.get("nameEn") or catalog_entry.get("nameEn"),
        "region": catalog_entry.get("region", "World"),
        "regionRu": REGION_ORDER.get(catalog_entry.get("region", "World"), ("Мир", 3))[0],
        "regionOrder": REGION_ORDER.get(catalog_entry.get("region", "World"), ("Мир", 3))[1],
        "themeId": theme_id,
        "linesCount": len(metro_lines),
        "stationsCount": len(metro_stations_list),
        "transfersCount": len(transfers),
        "withRidership": sum(1 for s in metro_stations_list if s.get("dailyRidership") is not None),
        "referenceUrl": ref_public_url,
        "presetUrl": f"/presets/{slug}.json",
    }


def main():
    catalog = json.load(open(os.path.join(DATA_DIR, "catalog.json"), encoding="utf-8"))
    index_entries = []
    for entry in catalog["cities"]:
        slug = entry["slug"]
        res = build_city_preset(slug, entry)
        if res:
            index_entries.append(res)
            print(
                f"OK {slug:18s} | lines={res['linesCount']:2d} | stations={res['stationsCount']:3d} "
                f"| transfers={res['transfersCount']:3d} | ridership={res['withRidership']:3d}"
            )

    index_entries.sort(key=lambda x: (x["regionOrder"], 0 if x["slug"] == "moscow" else 1, -x["stationsCount"]))
    with open(os.path.join(PRESETS_OUT, "index.json"), "w", encoding="utf-8") as f:
        json.dump({"cities": index_entries}, f, ensure_ascii=False, indent=2)
    print(f"\nDONE! Generated {len(index_entries)} city presets in public/presets/ + copied references to public/references/.")


if __name__ == "__main__":
    main()
