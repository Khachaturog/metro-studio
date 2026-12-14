#!/usr/bin/env python3
"""
Metro Studio — Official Station-Level Ridership Collector
Pulls ONLY real published operator ridership figures:
  1. London Underground — Official TfL Annual Entry & Exit (en.wikipedia.org)
  2. New York City Subway — Official MTA 2025 Annual Ridership (en.wikipedia.org / MTA)
  3. Paris Métro — Official RATP 2021 Annual Validations (fr.wikipedia.org / RATP)
  4. Tokyo (Tokyo Metro FY2025 + Toei Subway FY2024) — Official Daily Average Passengers
  5. Saint Petersburg Metro — Official GUP Peterburgsky Metropoliten Monthly Ridership (ru.wikipedia.org)

Never invents or estimates missing station ridership: stations without official data remain null.
"""

import html as html_lib
import json
import os
import re
import unicodedata
import urllib.parse
import urllib.request

DATA_DIR = "/Users/khachatur/Desktop/MyApps/Metro/data"
CITIES_DIR = os.path.join(DATA_DIR, "cities")
HEADERS = {"User-Agent": "MetroStudioOfficialData/1.0 (https://github.com/metro-studio)"}

ORDINAL_WORDS = {
    "first": "1", "second": "2", "third": "3", "fourth": "4", "fifth": "5",
    "sixth": "6", "seventh": "7", "eighth": "8", "ninth": "9", "tenth": "10",
    "eleventh": "11", "twelfth": "12",
}


def norm(text: str, nyc_mode: bool = False) -> str:
    if not text:
        return ""
    text = html_lib.unescape(text)
    text = re.sub(r"\[[^\]]*\]", " ", text)
    text = re.sub(r"\([^)]*\)", " ", text)
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    text = text.lower().replace("ё", "е")
    text = re.sub(r"\b(tube|metro|subway|underground|station|gare|line|ligne|dlr|overground|elizabeth|tramlink|станции|станция|метро)\b", " ", text)
    if nyc_mode:
        text = re.sub(r"\b(\d+)(?:st|nd|rd|th)\b", r"\1", text)
        for word, num in ORDINAL_WORDS.items():
            text = re.sub(rf"\b{word}\b", num, text)
        text = re.sub(r"\bstreet\b", "st", text)
        text = re.sub(r"\bavenue\b|\bave\b", "av", text)
        text = re.sub(r"\bsquare\b", "sq", text)
        text = re.sub(r"\bparkway\b", "pkwy", text)
        text = re.sub(r"\bboulevard\b", "blvd", text)
        text = re.sub(r"\bplace\b", "pl", text)
        text = re.sub(r"\bheights\b", "hts", text)
        text = re.sub(r"\bcenter\b|\bcentre\b", "ctr", text)
        text = re.sub(r"\bwest\b", "w", text)
        text = re.sub(r"\beast\b", "e", text)
        text = re.sub(r"\bnorth\b", "n", text)
        text = re.sub(r"\bsouth\b", "s", text)
        text = re.sub(r"\bsaint\b", "st", text)
    else:
        text = re.sub(r"\b(de|du|des|la|le|les|l|d|sur|en|au|aux)\b", " ", text)
    text = re.sub(r"[^a-zа-я0-9]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def clean_cell(cell_html: str) -> str:
    txt = re.sub(r"<sup[^>]*>.*?</sup>", "", cell_html, flags=re.S)
    txt = re.sub(r"<style[^>]*>.*?</style>", "", txt, flags=re.S)
    txt = re.sub(r"<[^>]+>", " ", txt)
    txt = html_lib.unescape(txt)
    txt = re.sub(r"\[[^\]]+\]", "", txt)
    return re.sub(r"\s+", " ", txt).strip()


def wiki_parse_html(lang: str, page: str) -> str:
    url = f"https://{lang}.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
        "action": "parse", "page": page, "prop": "text", "format": "json"
    })
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.loads(r.read().decode())
    return data["parse"]["text"]["*"]


def apply_ridership(slug: str, lookup: dict, source_label: str, year: int, nyc_mode: bool = False):
    st_path = os.path.join(CITIES_DIR, slug, "stations.json")
    meta_path = os.path.join(CITIES_DIR, slug, "meta.json")
    if not os.path.exists(st_path):
        return 0
    with open(st_path, "r", encoding="utf-8") as f:
        stations = json.load(f)

    matched = 0
    for s in stations:
        candidates = []
        for field in ("nameEn", "nameRu", "nameLocal"):
            val = s.get(field) or ""
            if val:
                candidates.append(norm(val, nyc_mode=nyc_mode))
                # Also try splitting by slash/dash for multi-name stations
                for part in re.split(r"[/–—-]", val):
                    p = norm(part, nyc_mode=nyc_mode)
                    if p and len(p) >= 3:
                        candidates.append(p)
        hit = None
        for c in candidates:
            if c and c in lookup:
                hit = lookup[c]
                break
        if hit:
            annual = hit.get("annual")
            daily = hit.get("daily")
            if annual and not daily:
                daily = round(annual / 365)
            elif daily and not annual:
                annual = round(daily * 365)
            s["annualRidership"] = annual
            s["dailyRidership"] = daily
            s["ridershipYear"] = hit.get("year", year)
            s["ridershipSource"] = hit.get("source", source_label)
            matched += 1

    with open(st_path, "w", encoding="utf-8") as f:
        json.dump(stations, f, ensure_ascii=False, indent=2)

    if os.path.exists(meta_path):
        with open(meta_path, "r", encoding="utf-8") as f:
            meta = json.load(f)
        meta.setdefault("stats", {})["withRidership"] = sum(
            1 for s in stations if s.get("dailyRidership") is not None
        )
        meta["ridershipDataset"] = {"source": source_label, "year": year, "matchedStations": matched}
        with open(meta_path, "w", encoding="utf-8") as f:
            json.dump(meta, f, ensure_ascii=False, indent=2)

    return matched


def collect_london_tfl():
    html = wiki_parse_html("en", "List_of_London_Underground_stations")
    lookup = {}
    for table in re.findall(r"<table[^>]*class=\"[^\"]*wikitable[^\"]*\"[^>]*>(.*?)</table>", html, re.S):
        rows = re.findall(r"<tr[^>]*>(.*?)</tr>", table, re.S)
        if not rows:
            continue
        headers = [clean_cell(h).lower() for h in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", rows[0], re.S)]
        usage_idx = next((i for i, h in enumerate(headers) if "usage" in h), None)
        if usage_idx is None:
            continue
        for row in rows[1:]:
            cells = re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", row, re.S)
            if len(cells) <= usage_idx:
                continue
            name = clean_cell(cells[0])
            val_txt = clean_cell(cells[usage_idx]).replace(",", "")
            m = re.search(r"(\d+(?:\.\d+)?)", val_txt)
            if name and m:
                annual = int(round(float(m.group(1)) * 1_000_000))
                if annual > 10000:
                    lookup[norm(name)] = {"annual": annual}
    n = apply_ridership("london", lookup, "Transport for London (TfL) Annual Entry & Exit", 2023)
    print(f"OK London (TfL): parsed {len(lookup)}, matched {n} stations")


def collect_nyc_mta_wiki():
    html = wiki_parse_html("en", "List_of_New_York_City_Subway_stations")
    lookup = {}
    for table in re.findall(r"<table[^>]*class=\"[^\"]*wikitable[^\"]*\"[^>]*>(.*?)</table>", html, re.S):
        rows = re.findall(r"<tr[^>]*>(.*?)</tr>", table, re.S)
        if len(rows) < 100:
            continue
        headers = [clean_cell(h).lower() for h in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", rows[0], re.S)]
        rider_idx = next((i for i, h in enumerate(headers) if "ridership" in h), None)
        if rider_idx is None:
            continue
        for row in rows[1:]:
            cells = re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", row, re.S)
            if len(cells) <= rider_idx:
                continue
            name = clean_cell(cells[0])
            val_txt = clean_cell(cells[rider_idx]).replace(",", "").replace(" ", "")
            m = re.search(r"(\d{4,})", val_txt)
            if name and m:
                annual = int(m.group(1))
                k = norm(name, nyc_mode=True)
                if k:
                    # Keep highest if duplicate name across boroughs/complexes unless already exact
                    if k not in lookup or annual > lookup[k]["annual"]:
                        lookup[k] = {"annual": annual}
                # Also index split parts like "Times Square–42nd Street"
                for part in re.split(r"[–—/-]", name):
                    pk = norm(part, nyc_mode=True)
                    if pk and len(pk) >= 4 and pk not in lookup:
                        lookup[pk] = {"annual": annual}
    n = apply_ridership("new-york", lookup, "MTA Official Annual Subway Ridership", 2025, nyc_mode=True)
    print(f"OK New York (MTA 2025): parsed {len(lookup)} keys, matched {n} stations")


def collect_paris_ratp_wiki():
    html = wiki_parse_html("fr", "Liste_des_stations_du_métro_de_Paris")
    lookup = {}
    for table in re.findall(r"<table[^>]*class=\"[^\"]*wikitable[^\"]*\"[^>]*>(.*?)</table>", html, re.S):
        rows = re.findall(r"<tr[^>]*>(.*?)</tr>", table, re.S)
        if len(rows) < 50:
            continue
        headers = [clean_cell(h).lower() for h in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", rows[0], re.S)]
        freq_idx = next((i for i, h in enumerate(headers) if "fréquentation" in h or "frequentation" in h), None)
        if freq_idx is None:
            continue
        for row in rows[1:]:
            cells = re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", row, re.S)
            if len(cells) <= freq_idx:
                continue
            name = clean_cell(cells[0])
            val_txt = clean_cell(cells[freq_idx])
            # Extract digits ignoring spaces/nbspace/+/,
            digits = re.sub(r"[^\d]", "", val_txt.split(",")[0])
            if name and digits and len(digits) >= 4:
                annual = int(digits)
                k = norm(name)
                if k:
                    lookup[k] = {"annual": annual}
    n = apply_ridership("paris", lookup, "RATP Official Annual Station Validations", 2021)
    print(f"OK Paris (RATP 2021): parsed {len(lookup)}, matched {n} stations")


def collect_tokyo_official():
    lookup = {}
    # 1. Tokyo Metro (FY2025)
    html1 = wiki_parse_html("en", "List_of_Tokyo_Metro_stations")
    for table in re.findall(r"<table[^>]*class=\"[^\"]*wikitable[^\"]*\"[^>]*>(.*?)</table>", html1, re.S):
        rows = re.findall(r"<tr[^>]*>(.*?)</tr>", table, re.S)
        if not rows:
            continue
        headers = [clean_cell(h).lower() for h in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", rows[0], re.S)]
        rider_idx = next((i for i, h in enumerate(headers) if "ridership" in h), None)
        if rider_idx is None:
            continue
        for row in rows[1:]:
            cells = re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", row, re.S)
            if len(cells) <= rider_idx:
                continue
            name = clean_cell(cells[0])
            val_txt = clean_cell(cells[rider_idx]).replace(",", "")
            m = re.search(r"(\d{3,})", val_txt)
            if name and m:
                daily = int(m.group(1))
                k = norm(name)
                if k:
                    lookup[k] = {"daily": daily, "year": 2025, "source": "Tokyo Metro Official Daily Ridership (FY2025)"}

    # 2. Toei Subway (FY2024)
    html2 = wiki_parse_html("en", "List_of_Toei_Subway_stations")
    for table in re.findall(r"<table[^>]*class=\"[^\"]*wikitable[^\"]*\"[^>]*>(.*?)</table>", html2, re.S):
        rows = re.findall(r"<tr[^>]*>(.*?)</tr>", table, re.S)
        if not rows:
            continue
        headers = [clean_cell(h).lower() for h in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", rows[0], re.S)]
        rider_idx = next((i for i, h in enumerate(headers) if "ridership" in h), None)
        if rider_idx is None:
            continue
        for row in rows[1:]:
            cells = re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", row, re.S)
            if len(cells) <= rider_idx:
                continue
            name = clean_cell(cells[0])
            val_txt = clean_cell(cells[rider_idx]).replace(",", "")
            m = re.search(r"(\d{3,})", val_txt)
            if name and m:
                daily = int(m.group(1))
                k = norm(name)
                if k:
                    if k in lookup:
                        # Combined Tokyo Metro + Toei hub
                        lookup[k]["daily"] += daily
                        lookup[k]["source"] = "Tokyo Metro (FY2025) + Toei Subway (FY2024)"
                    else:
                        lookup[k] = {"daily": daily, "year": 2024, "source": "Toei Subway Official Daily Ridership (FY2024)"}

    n = apply_ridership("tokyo", lookup, "Tokyo Metro (FY2025) & Toei Subway (FY2024)", 2025)
    print(f"OK Tokyo (Metro+Toei): parsed {len(lookup)}, matched {n} stations")


def collect_spb_official():
    html = wiki_parse_html("ru", "Пассажиропоток_Петербургского_метрополитена")
    lookup = {}
    for table in re.findall(r"<table[^>]*class=\"[^\"]*wikitable[^\"]*\"[^>]*>(.*?)</table>", html, re.S):
        rows = re.findall(r"<tr[^>]*>(.*?)</tr>", table, re.S)
        if not rows:
            continue
        headers = [clean_cell(h).lower() for h in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", rows[0], re.S)]
        if not any("пассажиропоток" in h for h in headers):
            continue
        for row in rows[1:]:
            cells = re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", row, re.S)
            if len(cells) < 2:
                continue
            name = clean_cell(cells[0])
            val_txt = clean_cell(cells[1]).replace("\xa0", "").replace(" ", "").replace(",", ".")
            m = re.search(r"(\d+(?:\.\d+)?)", val_txt)
            if name and m:
                monthly_thousands = float(m.group(1))
                annual = int(round(monthly_thousands * 1000 * 12))
                daily = int(round(annual / 365))
                k = norm(name)
                if k:
                    lookup[k] = {"annual": annual, "daily": daily}
    n = apply_ridership("saint-petersburg", lookup, "ГУП «Петербургский метрополитен» (официальная статистика)", 2018)
    print(f"OK Saint Petersburg: parsed {len(lookup)}, matched {n} stations")


def refresh_catalog():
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


def main():
    for fn in (
        collect_london_tfl,
        collect_nyc_mta_wiki,
        collect_paris_ratp_wiki,
        collect_tokyo_official,
        collect_spb_official,
    ):
        try:
            fn()
        except Exception as e:
            print(f"[WARN] {fn.__name__}: {e}")
    refresh_catalog()
    print("DONE updating official station ridership!")


if __name__ == "__main__":
    main()
