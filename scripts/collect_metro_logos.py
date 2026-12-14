#!/usr/bin/env python3
"""
Download official SVG metro logos for all 20 cities from Wikimedia Commons
into data/logos/<slug>.svg and public/logos/<slug>.svg.
"""

import json
import os
import shutil
import time
import urllib.parse
import urllib.request

ROOT = "/Users/khachatur/Desktop/MyApps/Metro"
DATA_LOGOS = os.path.join(ROOT, "data", "logos")
PUB_LOGOS = os.path.join(ROOT, "public", "logos")
os.makedirs(DATA_LOGOS, exist_ok=True)
os.makedirs(PUB_LOGOS, exist_ok=True)

HEADERS = {"User-Agent": "MetroStudioOfficialData/1.0 (https://github.com/metro-studio)"}

# Official Wikimedia Commons SVG logo filenames per city (with fallback search queries)
LOGO_FILES = {
    "moscow": ["File:MosMetro logo.svg", "File:Moscow metro ring logo.svg"],
    "saint-petersburg": ["File:Saint Petersburg Metro logo.svg", "File:Petersburg Metro logo.svg"],
    "novosibirsk": ["File:Novosibirsk Metro Logo.svg", "File:Novosibirsk metro logo.svg"],
    "nizhny-novgorod": ["File:Nizhny Novgorod Metro logo.svg", "File:NN Metro Logo.svg"],
    "yekaterinburg": ["File:Yekaterinburg Metro Logo.svg", "File:Yekaterinburg metro logo.svg"],
    "samara": ["File:Samara Metro Logo.svg", "File:Samara metro logo.svg"],
    "kazan": ["File:Kazan Metro Logo.svg", "File:Kazan metro logo.svg"],
    "minsk": ["File:Minsk Metro Logo.svg", "File:Minsk metro logo.svg"],
    "yerevan": ["File:Yerevan Metro Logo.svg", "File:Yerevan metro logo.svg"],
    "almaty": ["File:Almaty Metro Logo.svg", "File:Almaty metro logo.svg"],
    "tashkent": ["File:Tashkent Metro Logo.svg", "File:Tashkent metro logo.svg"],
    "tbilisi": ["File:Tbilisi Metro Logo.svg", "File:Tbilisi metro logo.svg"],
    "baku": ["File:Baku Metro Logo.svg", "File:Baku Metro logo.svg"],
    "london": ["File:Underground.svg", "File:London Underground roundel.svg"],
    "tokyo": ["File:Tokyo Metro logo.svg"],
    "paris": ["File:Paris transit icons - Métro.svg", "File:RATP.svg"],
    "berlin": ["File:U-Bahn Berlin logo.svg", "File:U-Bahn.svg"],
    "new-york": ["File:MTA NYC logo.svg", "File:NYCS-bull-trans-M.svg"],
    "madrid": ["File:MetroMadridLogo.svg", "File:Logo Metro de Madrid.svg"],
    "seoul": ["File:Seoul Metro Logo.svg", "File:Seoul Metropolitan Subway logo.svg"],
}

SEARCH_FALLBACK = {
    "moscow": "Moscow Metro logo svg",
    "saint-petersburg": "Saint Petersburg Metro logo svg",
    "novosibirsk": "Novosibirsk Metro logo svg",
    "nizhny-novgorod": "Nizhny Novgorod Metro logo svg",
    "yekaterinburg": "Yekaterinburg Metro logo svg",
    "samara": "Samara Metro logo svg",
    "kazan": "Kazan Metro logo svg",
    "minsk": "Minsk Metro logo svg",
    "yerevan": "Yerevan Metro logo svg",
    "almaty": "Almaty Metro logo svg",
    "tashkent": "Tashkent Metro logo svg",
    "tbilisi": "Tbilisi Metro logo svg",
    "baku": "Baku Metro logo svg",
    "london": "London Underground roundel svg",
    "tokyo": "Tokyo Metro logo svg",
    "paris": "Paris Metro logo svg",
    "berlin": "U-Bahn logo svg",
    "new-york": "MTA NYC logo svg",
    "madrid": "Metro de Madrid logo svg",
    "seoul": "Seoul Metro logo svg",
}


def fetch_json(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode())


def get_svg_url(title):
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
        "action": "query", "titles": title, "prop": "imageinfo",
        "iiprop": "url|mime", "format": "json"
    })
    d = fetch_json(url)
    for p in d.get("query", {}).get("pages", {}).values():
        if "missing" in p:
            continue
        ii = (p.get("imageinfo") or [None])[0]
        if ii and "svg" in (ii.get("mime") or "").lower():
            return ii["url"], p["title"]
    return None, None


def search_svg(q):
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
        "action": "query", "list": "search", "srsearch": q,
        "srnamespace": 6, "srlimit": 8, "format": "json"
    })
    d = fetch_json(url)
    for item in d.get("query", {}).get("search", []):
        t = item["title"]
        if t.lower().endswith(".svg") and "map" not in t.lower() and "line" not in t.lower():
            u, rt = get_svg_url(t)
            if u:
                return u, rt
    return None, None


def main():
    saved = 0
    for slug, candidates in LOGO_FILES.items():
        svg_url, title = None, None
        for cand in candidates:
            try:
                svg_url, title = get_svg_url(cand)
                if svg_url:
                    break
            except Exception:
                pass
            time.sleep(0.25)

        if not svg_url:
            try:
                svg_url, title = search_svg(SEARCH_FALLBACK[slug])
            except Exception:
                pass
            time.sleep(0.35)

        if svg_url:
            try:
                req = urllib.request.Request(svg_url, headers=HEADERS)
                content = urllib.request.urlopen(req, timeout=20).read()
                if b"<svg" in content[:1000].lower() or b"<?xml" in content[:200].lower():
                    p1 = os.path.join(DATA_LOGOS, f"{slug}.svg")
                    p2 = os.path.join(PUB_LOGOS, f"{slug}.svg")
                    with open(p1, "wb") as f:
                        f.write(content)
                    shutil.copy2(p1, p2)
                    saved += 1
                    print(f"OK {slug:18s} <- {title} ({len(content)} bytes)")
                else:
                    print(f"SKIP {slug:18s} (not svg content)")
            except Exception as e:
                print(f"ERR {slug:18s}: {e}")
        else:
            print(f"MISS {slug:18s}")
        time.sleep(0.3)
    print(f"\nDONE! Saved {saved}/20 SVG metro logos.")


if __name__ == "__main__":
    main()
