#!/usr/bin/env python3
"""
Apply official Moscow Department of Transport ridership dataset (data.mos.ru #62743)
to /Users/khachatur/Desktop/MyApps/Metro/data/cities/moscow/stations.json.
Matches strictly by (station name, line name) first, then by station name fallback.
Uses the 4 most recent quarters available per station for exact annual & daily averages.
"""

import json
import os
import re

DATA_DIR = "/Users/khachatur/Desktop/MyApps/Metro/data"
RAW_PATH = os.path.join(DATA_DIR, "raw", "moscow_62743_official.json")
STATIONS_PATH = os.path.join(DATA_DIR, "cities", "moscow", "stations.json")
META_PATH = os.path.join(DATA_DIR, "cities", "moscow", "meta.json")
CATALOG_PATH = os.path.join(DATA_DIR, "catalog.json")

QUARTER_ORDER = {"I квартал": 1, "II квартал": 2, "III квартал": 3, "IV квартал": 4}
QUARTER_DAYS = {1: 90, 2: 91, 3: 92, 4: 92}


def norm_ru(s: str) -> str:
    if not s:
        return ""
    s = s.lower().replace("ё", "е")
    s = re.sub(r"\([^)]*\)", " ", s)
    s = re.sub(r"[^a-zа-я0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def norm_line(s: str) -> str:
    s = norm_ru(s)
    s = re.sub(r"\b(линия|line|метро)\b", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def main():
    with open(RAW_PATH, "r", encoding="utf-8") as f:
        rows = json.load(f)

    # Group quarterly records by (station_norm, line_norm)
    by_pair = {}
    by_station = {}
    for r in rows:
        if r.get("is_deleted"):
            continue
        inc = r.get("IncomingPassengers")
        out = r.get("OutgoingPassengers")
        if inc is None or inc <= 0:
            continue
        yr = int(r["Year"])
        q = QUARTER_ORDER.get(r.get("Quarter", ""), 0)
        if not q:
            continue
        st_k = norm_ru(r.get("NameOfStation", ""))
        ln_k = norm_line(r.get("Line", ""))
        rec = (yr, q, int(inc), int(out or 0))
        by_pair.setdefault((st_k, ln_k), []).append(rec)
        by_station.setdefault(st_k, []).append((ln_k, rec))

    def summarize(records):
        # Deduplicate by (year, quarter) keeping max, sort newest first, take up to 4 quarters
        dedup = {}
        for yr, q, inc, out in records:
            key = (yr, q)
            if key not in dedup or inc > dedup[key][0]:
                dedup[key] = (inc, out)
        ordered = sorted(dedup.items(), key=lambda x: x[0], reverse=True)[:4]
        total_inc = sum(v[0] for _, v in ordered)
        total_out = sum(v[1] for _, v in ordered)
        total_days = sum(QUARTER_DAYS[q] for (_, q), _ in ordered)
        latest_year = ordered[0][0][0]
        daily_inc = round(total_inc / total_days)
        daily_out = round(total_out / total_days)
        annual_inc = total_inc if len(ordered) == 4 else round(daily_inc * 365)
        return {
            "annualRidership": annual_inc,
            "dailyRidership": daily_inc,
            "dailyIncoming": daily_inc,
            "dailyOutgoing": daily_out,
            "ridershipYear": latest_year,
            "quartersUsed": len(ordered),
        }

    pair_stats = {k: summarize(v) for k, v in by_pair.items()}

    # Build station-only fallback (using the primary line or highest-traffic entry)
    station_stats = {}
    for st_k, items in by_station.items():
        # Group by line first, then pick line with highest daily traffic for fallback
        per_line = {}
        for ln_k, rec in items:
            per_line.setdefault(ln_k, []).append(rec)
        summaries = [summarize(recs) for recs in per_line.values()]
        summaries.sort(key=lambda x: x["dailyRidership"], reverse=True)
        station_stats[st_k] = summaries[0]

    with open(STATIONS_PATH, "r", encoding="utf-8") as f:
        stations = json.load(f)

    matched_exact = 0
    matched_fallback = 0
    for s in stations:
        st_k = norm_ru(s.get("nameRu", ""))
        st_lines = [norm_line(ln) for ln in s.get("lines", []) if ln]
        hit = None
        for ln_k in st_lines:
            if (st_k, ln_k) in pair_stats:
                hit = pair_stats[(st_k, ln_k)]
                matched_exact += 1
                break
        if not hit and st_k in station_stats:
            hit = station_stats[st_k]
            matched_fallback += 1

        if hit:
            s["annualRidership"] = hit["annualRidership"]
            s["dailyRidership"] = hit["dailyRidership"]
            s["dailyIncoming"] = hit["dailyIncoming"]
            s["dailyOutgoing"] = hit["dailyOutgoing"]
            s["ridershipYear"] = hit["ridershipYear"]
            s["ridershipSource"] = "Портал открытых данных Москвы (data.mos.ru #62743, Дептранс Москвы)"

    with open(STATIONS_PATH, "w", encoding="utf-8") as f:
        json.dump(stations, f, ensure_ascii=False, indent=2)

    total_with = sum(1 for s in stations if s.get("dailyRidership") is not None)
    if os.path.exists(META_PATH):
        with open(META_PATH, "r", encoding="utf-8") as f:
            meta = json.load(f)
        meta.setdefault("stats", {})["withRidership"] = total_with
        meta["ridershipDataset"] = {
            "source": "Портал открытых данных Москвы (data.mos.ru #62743, Дептранс Москвы)",
            "year": 2026,
            "matchedStations": matched_exact + matched_fallback,
            "totalWithRidership": total_with,
        }
        with open(META_PATH, "w", encoding="utf-8") as f:
            json.dump(meta, f, ensure_ascii=False, indent=2)

    with open(CATALOG_PATH, "r", encoding="utf-8") as f:
        catalog = json.load(f)
    for entry in catalog["cities"]:
        if entry["slug"] == "moscow":
            entry["withRidership"] = total_with
    with open(CATALOG_PATH, "w", encoding="utf-8") as f:
        json.dump(catalog, f, ensure_ascii=False, indent=2)

    print(f"OK Moscow (data.mos.ru #62743): exact(station+line)={matched_exact}, fallback={matched_fallback}, total_with_ridership={total_with}/{len(stations)}")
    # Print top 5 busiest stations as sanity check
    top = sorted([s for s in stations if s.get("dailyRidership")], key=lambda x: x["dailyRidership"], reverse=True)[:8]
    print("Top 8 Moscow stations by daily incoming:")
    for s in top:
        print(f"  {s['nameRu']:26s} | daily_in={s['dailyRidership']:7,d} | annual_in={s['annualRidership']:10,d} | yr={s.get('ridershipYear')}")


if __name__ == "__main__":
    main()
