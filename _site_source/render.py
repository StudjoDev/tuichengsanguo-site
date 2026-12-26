#!/usr/bin/env python3
"""Render checked-in, crawlable locale pages for this static GitHub Pages site."""

import argparse
from guide import guide
from help_page import help_page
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


HOME_CAMPAIGN = "organic_global_202612"


def apple_url(locale, campaign=HOME_CAMPAIGN):
    query = urlencode({"pt":"126354169", "ct":campaign, "mt":"8"})
    return escape(f'https://apps.apple.com/{locale["apple_store"]}/app/id{APPLE_ID}?{query}', quote=True)


def play_url(locale, campaign=HOME_CAMPAIGN):
    referrer = urlencode({
        "utm_source": "official_site",
        "utm_medium": "web",
        "utm_campaign": campaign,
        "utm_content": locale["lang"],
    })
    return f"{PLAY}?" + urlencode({
        "id": "com.studjo.sanguocats", "hl": locale["play_language"], "referrer": referrer,
    })


def invite_note(locale):
    title, hint = map(escape, locale["invite_note"])
    return f'<aside id="friend-note" hidden><strong>{title}</strong> {hint}</aside>'


def trial_link(locale):
    lang = escape(locale["lang"], quote=True)
    return (f'<a id="trial-link" href="/play/{lang.lower()}.html" '
            'style="display:inline-flex;align-items:center;gap:.65rem;min-height:44px;'
            'max-width:100%;width:fit-content;color:#f4d48e;font-size:1rem;font-weight:700;'
            'text-underline-offset:.25em;line-height:1.35">'
            '<svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" '
            'style="flex:none" fill="currentColor"><path d="M4 2v16l14-8z"/></svg>'
            f'<span>{escape(locale["trial"])}</span></a>')


def update_block(locale):
    title, intro, steps, terms = map(escape, locale["update"])
    tag = "intl18_update"
    return f"""<section id="update" aria-labelledby="update-title">
  <div>
    <h2 id="update-title">{title}</h2>
    <p>{intro}</p>
    <strong>{steps}</strong>
    <p>{terms}</p>
  </div>
  <div>
    <a data-update="" href="{apple_url(locale, tag)}">App Store <span aria-hidden="true">↗</span></a>
    <a data-update="" href="{escape(play_url(locale, tag))}">Google Play <span aria-hidden="true">↗</span></a>
  </div>
</section>"""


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
    guides = []
    support = json.loads((SOURCE / 'help.json').read_text())
    if set(support) != set(locales):
        raise ValueError('Missing localized help page')
    help_paths = []
    for slug, locale in locales.items():
        path = locale["path"]
        help_path, help_html, help_link = help_page(slug, locales, support, ORIGIN)
        outputs[help_path.lstrip('/') + 'index.html'] = help_html
        help_paths.append(help_path)
        updates = update_block(locale) + '\n' + help_link
        url, content, link = guide(slug, locales, ORIGIN, play_url)
        guides.append(url)
        outputs[url.lstrip("/") + "index.html"] = content
        if path == "/":
            page = (ROOT / "index.html").read_text()
            page, count = re.subn(
                rf'(<a href=")https://apps\.apple\.com/tw/app/[^"]*id{APPLE_ID}(?:\?[^"]*)?"',
                lambda match: match[1] + apple_url(locale) + '"', page)
            if count != 2:
                raise ValueError("Expected both Traditional Chinese download buttons")
            page = root_block(page, "locale-alternates", alternates)
            page = root_block(page, "guide", link)
            page = root_block(page, "trial", trial_link(locale))
            page = root_block(page, "invite", invite_note(locale))
            page = root_block(page, "update", updates)
            outputs["index.html"] = root_block(page, "language-links", language_links(locales, path))
            continue
        feature_items = "\n".join(
            f"      <article><h3>{escape(title)}</h3><p>{escape(text)}</p></article>"
            for title, text in locale["features"]
        )
        fields = {key: escape(value, quote=True) for key, value in locale.items() if isinstance(value, str)}
        prompt = {'en':'Shu 1-1 · Challenge a friend to defend the camp →',
                  'ja':'蜀 1-1 · 自陣のHPを友達と比べよう →',
                  'zh-hans':'蜀军 1-1 · 和好友比比谁守住更多营寨 →',
                  'ko':'촉 1-1 · 친구와 남은 진영 HP를 비교해 보세요 →',
                  'th':'จ๊ก 1-1 · ท้าเพื่อนมาแข่งกันรักษา HP ค่าย →',
                  'es':'Shu 1-1 · Desafía a un amigo a defender el campamento →',
                  'pt-br':'Shu 1-1 · Desafie um amigo a defender o acampamento →'}[slug]
        fields.update(
            challenge=(f'<a href="/duel/{slug}/" style="display:block;text-align:center;color:#f4d48e;background:#271a10;padding:16px;font-weight:700">{prompt}</a>' if prompt else ''),
            trial_link=trial_link(locale), invite_note=invite_note(locale), update_block=updates, guide=link, slug=slug, alternates=alternates, url=ORIGIN + path,
            title=escape(f'{locale["name"]} | {locale["genre"]}', quote=True),
            directory_link=('<a href="https://gamebus.app/new/studjo-sanguocats" rel="noreferrer nofollow">게임버스에서 게임 소개 보기 ↗</a>\n      ' if slug == "ko" else ""),
            play_url=escape(play_url(locale), quote=True),
            apple_url=apple_url(locale),
            feature_items=feature_items, language_links=language_links(locales, path),
            battle_style='?v=2' if slug in {"ja", "ko", "en"} else "",
            battle_script=('\n<script type="module" src="/assets/battle-guides.mjs?v=1"></script>'
                           if slug in {"ja", "ko", "en"} else ""),
        )
        outputs[f"{slug}/index.html"] = template.substitute(fields)

    page_paths = [item["path"] for item in locales.values()] + ["/support.html", "/privacy.html", "/play/"]
    page_paths.extend(f"/play/{lang}.html" for lang in [*locales, "vi", "ms", "id"])
    page_paths.extend("/press" + locale["path"] for locale in locales.values())
    page_paths.extend(guides)
    page_paths.extend(help_paths)
    page_paths.extend("/duel/" + (slug + "/" if slug != "zh-hant" else "") for slug in locales)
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
