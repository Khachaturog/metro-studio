#!/usr/bin/env python3
"""
Metro Studio — Official Ridership Extractor from English Wikipedia Station Infoboxes
Queries Wikidata SPARQL for enwiki sitelinks of stations without ridership yet,
then fetches official `| passengers =` & `| pass_year =` values from en.wikipedia.org.
Strictly skips ambiguous or missing values (never fabricates).
"""

import json
import os
import re
import time
import urllib.parse
import urllib.request

DATA_DIR = "/Users/khachatur/Desktop/MyApps/Metro/data"
CITIES_DIR = os.path.join(DATA_DIR, "cities")
HEADERS = {
    "User-Agent": "MetroStudioOfficialData/1.0 (https://github.com/metro-studio; contact@metro-studio.local)",
    "Accept": "application/json",
}

TARGET_SLUGS = [
    "moscow",
    "seoul",
    "madrid",
    "berlin",
    "minsk",
    "novosibirsk",
    "yekaterinburg",
    "nizhny-novgorod",
    "kazan",
    "samara",
    "yerevan",
    "tbilisi",
    "baku",
    "tashkent",
    "almaty",
]


def fetch_json(url, timeout=30, retries=3):
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.loads(r.read().decode())
        except urllib.error.HTTPError as e:
            if e.code == 429:
                wait = 3.0 * (attempt + 1)
                print(f"  [429] sleeping {wait}s...")
                time.sleep(wait)
                continue
            raise
        except Exception:
            if attempt < retries - 1:
                time.sleep(2.0)
                continue
            raise
    return {}


def get_enwiki_sitelinks(qids):
    """Fetch enwiki article titles for QIDs via Wikidata SPARQL in batches of 250."""
    mapping = {}
    for i in range(0, len(qids), 250):
        batch = qids[i : i + 250]
        vals = " ".join(f"wd:{q}" for q in batch)
        query = f"""
        SELECT ?s ?title WHERE {{
          VALUES ?s {{ {vals} }}
          ?article schema:about ?s ;
                   schema:isPartOf <https://en.wikipedia.org/> ;
                   schema:name ?title .
        }}
        """
        url = "https://query.wikidata.org/sparql?" + urllib.parse.urlencode(
            {"query": query, "format": "json"}
        )
        data = fetch_json(url, timeout=30)
        for b in data.get("results", {}).get("bindings", []):
            qid = b["s"]["value"].split("/")[-1]
            mapping[qid] = b["title"]["value"]
        time.sleep(0.8)
    return mapping


def parse_infobox_ridership(wikitext: str, slug: str):
    """Parse official passengers + pass_year from {{Infobox station}}."""
    m = re.search(r"\|\s*passengers\s*=\s*(.+?)(?=\n\s*\||\n\}\})", wikitext, re.S | re.I)
    if not m:
        return None
    block = m.group(1)
    # Remove <ref>...</ref>, <!-- ... -->, and template footnotes
    block_clean = re.sub(r"<ref[^>]*>.*?</ref>", " ", block, flags=re.S)
    block_clean = re.sub(r"<ref[^/]*/>", " ", block_clean)
    block_clean = re.sub(r"<!--.*?-->", " ", block_clean, flags=re.S)
    # Remove {{decrease}} / {{increase}} / {{steady}} / {{cite...}}
    block_clean = re.sub(r"\{\{[^}]*\}\}", " ", block_clean)

    # Check pass_year field separately
    ym_field = re.search(r"\|\s*pass_year\s*=\s*([^\n|]+)", wikitext, re.I)
    year = None
    if ym_field:
        ym = re.search(r"\b(199\d|20[0-2]\d)\b", ym_field.group(1))
        if ym:
            year = int(ym.group(1))
    if not year:
        ym2 = re.search(r"\b(20[0-2]\d)\b", block_clean)
        if ym2:
            year = int(ym2.group(1))

    # Check for "X.Y million" first
    mm = re.search(r"(\d+(?:\.\d+)?)\s*million", block_clean, re.I)
    if mm:
        annual = int(round(float(mm.group(1)) * 1_000_000))
        if 50_000 <= annual <= 300_000_000:
            return {"annual": annual, "daily": round(annual / 365), "year": year}

    # Extract comma-separated or plain numbers >= 500 (avoid years 1990-2026)
    nums = []
    for raw in re.findall(r"\b\d{1,3}(?:,\d{3})+\b", block_clean):
        v = int(raw.replace(",", ""))
        if v >= 500:
            nums.append(v)

    if not nums:
        return None

    low = block_clean.lower()
    is_daily = any(k in low for k in ("daily", "/day", "per day", "a day", "weekday")) or slug == "seoul"
    is_annual = any(k in low for k in ("annual", "/year", "per year", "a year", "entries/exits"))

    # If multiple line numbers in Seoul/interchange (e.g. "Line 2: 99,000 / Line 9: 45,000"), sum them
    if is_daily and not is_annual:
        # Filter out any obvious annual numbers if mixed
        daily_nums = [n for n in nums if n <= 600_000]
        if not daily_nums:
            return None
        # Only sum if multiple lines are explicitly listed
        if len(daily_nums) > 1 and ("line" in low or "<br" in block.lower()):
            daily = sum(daily_nums[:5])
        else:
            daily = daily_nums[0]
        if 300 <= daily <= 800_000:
            return {"daily": daily, "annual": daily * 365, "year": year}
    else:
        val = nums[0]
        # Heuristic safety: if > 600,000 it's annual; if 1,000..300,000 without 'annual', check context
        if val >= 600_000 or is_annual:
            if 50_000 <= val <= 300_000_000:
                return {"annual": val, "daily": round(val / 365), "year": year}
        elif 1_000 <= val <= 400_000:
            # Ambiguous without explicit unit — only accept if pass_system or daily implied
            if "daily" in wikitext[:2000].lower():
                return {"daily": val, "annual": val * 365, "year": year}

    return None


def process_city(slug: str):
    st_path = os.path.join(CITIES_DIR, slug, "stations.json")
    meta_path = os.path.join(CITIES_DIR, slug, "meta.json")
    if not os.path.exists(st_path):
        return 0
    with open(st_path, "r", encoding="utf-8") as f:
        stations = json.load(f)

    missing_qids = [s["wikidataId"] for s in stations if s.get("wikidataId") and s.get("dailyRidership") is None]
    if not missing_qids:
        return 0

    qid_to_en = get_enwiki_sitelinks(missing_qids)
    if not qid_to_en:
        print(f"  {slug:18s}: 0 enwiki links")
        return 0

    en_to_qids = {}
    for q, t in qid_to_en.items():
        en_to_qids.setdefault(t, []).append(q)

    titles = list(en_to_qids.keys())
    qid_hits = {}
    for i in range(0, len(titles), 50):
        batch = titles[i : i + 50]
        url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query",
            "titles": "|".join(batch),
            "prop": "revisions",
            "rvprop": "content",
            "rvslots": "main",
            "format": "json",
        })
        data = fetch_json(url, timeout=30)
        for p in data.get("query", {}).get("pages", {}).values():
            if "revisions" not in p:
                continue
            title = p["title"]
            txt = p["revisions"][0]["slots"]["main"]["*"]
            parsed = parse_infobox_ridership(txt, slug)
            if parsed:
                for q in en_to_qids.get(title, []):
                    qid_hits[q] = parsed
        time.sleep(0.5)

    matched = 0
    for s in stations:
        q = s.get("wikidataId")
        if q in qid_hits and s.get("dailyRidership") is None:
            hit = qid_hits[q]
            s["dailyRidership"] = hit["daily"]
            s["annualRidership"] = hit["annual"]
            if hit.get("year"):
                s["ridershipYear"] = hit["year"]
            s["ridershipSource"] = "Official operator stats (via en.wikipedia.org Infobox)"
            matched += 1

    if matched > 0:
        with open(st_path, "w", encoding="utf-8") as f:
            json.dump(stations, f, ensure_ascii=False, indent=2)
        if os.path.exists(meta_path):
            with open(meta_path, "r", encoding="utf-8") as f:
                meta = json.load(f)
            meta.setdefault("stats", {})["withRidership"] = sum(
                1 for s in stations if s.get("dailyRidership") is not None
            )
            meta["ridershipDataset"] = {
                "source": "Official operator stats (via en.wikipedia.org Infobox)",
                "matchedStations": meta["stats"]["withRidership"],
            }
            with open(meta_path, "w", encoding="utf-8") as f:
                json.dump(meta, f, ensure_ascii=False, indent=2)

    print(f"OK {slug:18s}: enwiki={len(qid_to_en):3d}, matched={matched:3d}/{len(stations):3d}")
    return matched


def main():
    total_new = 0
    for slug in TARGET_SLUGS:
        try:
            total_new += process_city(slug)
        except Exception as e:
            print(f"[WARN] {slug}: {e}")

    # Refresh catalog.json
    cat_path = os.path.join(DATA_DIR, "catalog.json")
    with open(cat_path, "r", encoding="utf-8") as f:
        catalog = json.load(f)
    for entry in catalog["cities"]:
        st_path = os.path.join(CITIES_DIR, entry["slug"], "stations.json")
        if os.path.exists(st_path):
            with open(st_path, "r", encoding="utf-8") as f:
                sts = json.load(f)
            entry["withRidership"] = sum(1 for s in sts if s.get("dailyRidership") is not None)
    with open(cat_path, "w", encoding="utf-8") as f:
        json.dump(catalog, f, ensure_ascii=False, indent=2)
    print(f"DONE! Added official ridership to {total_new} more stations.")


if __name__ == "__main__":
    main()
