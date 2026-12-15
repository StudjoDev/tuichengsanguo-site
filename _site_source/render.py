#!/usr/bin/env python3
"""Render checked-in, crawlable locale pages for this static GitHub Pages site."""

import argparse
from html import escape
import json
from pathlib import Path
import re
from string import Template
from urllib.parse import urlencode

SOURCE = Path(__file__).resolve().parent
ROOT = SOURCE.parent
ORIGIN = "https://tuichengsanguo.com"
PLAY = "https://play.google.com/store/apps/details"
APPLE_ID = "6820594185"


def play_url(locale):
    referrer = urlencode({
        "utm_source": "official_site",
        "utm_medium": "web",
        "utm_campaign": "organic_global_202612",
        "utm_content": locale["lang"],
    })
    return f"{PLAY}?" + urlencode({
        "id": "com.studjo.sanguocats", "hl": locale["play_language"], "referrer": referrer,
    })


def language_links(locales, current):
    links = []
    for item in locales.values():
        marker = ' aria-current="page"' if item["path"] == current else ""
        links.append(
            f'      <a href="{item["path"]}" lang="{item["lang"]}" '
            f'hreflang="{item["lang"]}"{marker}>{escape(item["label"])}</a>'
        )
    return "\n".join(links)


def root_block(page, name, content):
    pattern = re.compile(fr"(<!-- {name}:start -->\n).*?(\n<!-- {name}:end -->)", re.DOTALL)
    updated, count = pattern.subn(lambda m: m[1] + content + m[2], page)
    if count != 1:
        raise ValueError(f"{name} needs one marker pair in index.html, found {count}")
    return updated


def render():
    locales = json.loads((SOURCE / "locales.json").read_text())
    default = locales["en"]["path"]
    alternate_links = [
        f'<link rel="alternate" hreflang="{item["lang"]}" href="{ORIGIN}{item["path"]}">'
        for item in locales.values()
    ]
    alternate_links.append(f'<link rel="alternate" hreflang="x-default" href="{ORIGIN}{default}">')
    alternates = "\n".join(alternate_links)
    template = Template((SOURCE / "landing.html").read_text())
    outputs = {}
    for slug, locale in locales.items():
        path = locale["path"]
        if path == "/":
            page = (ROOT / "index.html").read_text()
            page = root_block(page, "locale-alternates", alternates)
            outputs["index.html"] = root_block(page, "language-links", language_links(locales, path))
            continue
        feature_items = "\n".join(
            f"      <article><h3>{escape(title)}</h3><p>{escape(text)}</p></article>"
            for title, text in locale["features"]
        )
        fields = {key: escape(value, quote=True) for key, value in locale.items() if isinstance(value, str)}
        fields.update(
            challenge=('<a href="/duel/?lang=en" style="display:block;text-align:center;color:#f4d48e;background:#271a10;padding:16px;font-weight:700">Shu 1-1 · Challenge a friend to defend the camp →</a>' if slug == 'en' else ''),
            slug=slug, alternates=alternates, url=ORIGIN + path,
            title=escape(f'{locale["name"]} | {locale["genre"]}', quote=True),
            play_url=escape(play_url(locale), quote=True),
            apple_url=f'https://apps.apple.com/{locale["apple_store"]}/app/id{APPLE_ID}',
            feature_items=feature_items, language_links=language_links(locales, path),
        )
        outputs[f"{slug}/index.html"] = template.substitute(fields)

    page_paths = [item["path"] for item in locales.values()] + ["/support.html", "/privacy.html"]
    urls = "\n".join(f"  <url><loc>{ORIGIN}{path}</loc></url>" for path in page_paths)
    outputs["sitemap.xml"] = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "\n</urlset>\n"
    )
    outputs["robots.txt"] = f"User-agent: *\nAllow: /\n\nSitemap: {ORIGIN}/sitemap.xml\n"
    return outputs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    stale = []
    for relative, content in render().items():
        destination = ROOT / relative
        if args.check:
            if not destination.is_file() or destination.read_text(encoding="utf-8") != content:
                stale.append(relative)
        else:
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_text(content, encoding="utf-8")
    if stale:
        parser.exit(1, "Regenerate: " + ", ".join(stale) + "\n")


if __name__ == "__main__":
    main()
