"""Build a standalone, offline-friendly press page from existing public files."""
import argparse
from html import escape
from io import BytesIO
import json
from pathlib import Path
from string import Template
from zipfile import ZIP_STORED, ZipFile, ZipInfo

SOURCE = Path(__file__).resolve().parent
ROOT = SOURCE.parent
ASSETS = ROOT / 'assets'
DEST = ROOT / 'press'
SITE = 'https://tuichengsanguo.com'
TRAILER = 'https://www.youtube.com/watch?v=VOD_95JuIKM'
SHORT = 'https://www.youtube.com/shorts/d73HLjerSuQ'
MAIL = 'support@tuichengsanguo.com'
STUDIO = '嬌滴滴遊戲 (JIAODIDI GAMES)'
PROFILE = 'https://play.google.com/store/apps/dev?id=8747538530971753725'
INFO = json.loads((SOURCE / 'locales.json').read_text(encoding='utf-8'))
COPY = json.loads((SOURCE / 'press.json').read_text(encoding='utf-8'))
TEMPLATE = Template((SOURCE / 'press.html').read_text(encoding='utf-8'))
FOLDERS = {slug: ('' if slug == 'zh-hant' else slug + '/') for slug in INFO}
ART = (('keyart','keyart.webp',1672,941), ('logo','logo.webp',900,299),
       ('icon','icon-256.png',256,256))
EXTRA = (('ult','shot-ult.webp',540,960), ('map','shot-map.webp',540,960),
         ('hero','shot-hero.webp',540,960), ('campaigns','shot-campaigns.webp',540,960),
         ('armory','shot-armory.webp',540,960))


def battle(slug):
    if slug == 'zh-hant':
        return 'shot-battle.webp', 540, 960
    return f'global-battle-{slug}.webp', 480, 1041


def links(slug):
    data = INFO[slug]
    # Link directly to the same game and market as the published landing page.
    # Editorial copies of these links must not be counted as campaign traffic.
    return {
        'studioName': STUDIO, 'studioURL': PROFILE,
        'siteurl': SITE + data['path'], 'trailer': TRAILER, 'short': SHORT, 'mail': MAIL,
        'app': f'https://apps.apple.com/{data["apple_store"]}/app/id6820594185',
        'playstore': 'https://play.google.com/store/apps/details?id=com.studjo.sanguocats&hl=' + data['play_language'],
    }


def sheet(slug):
    c, url, data = COPY[slug], links(slug), INFO[slug]
    fields = [
        data['name'], c['pitch'], c['intro'], c['try'] + '\n' + c['trytext'],
        c['info'] + '\n' + '\n'.join([c['studio']+' · '+STUDIO,
                                        c['platform']+' · iOS / Android',
                                        c['lang']+' · '+c['langs'], c['price']]),
        '\n'.join([url['siteurl'], url['app'], url['playstore'], PROFILE]),
        c['reel'] + '\n' + TRAILER + '\n' + SHORT,
        c['galleryNote']+' '+c['version'], c['credits']+'\n'+c['disclosure'],
        c['contact']+'\n'+MAIL,
    ]
    return ('\n\n'.join(fields)+'\n').encode('utf-8')


def archive():
    # A positive allowlist keeps videos, working files, machine paths, analytics
    # and unrelated projects out of the package. Copy asset bytes verbatim.
    members = {f'text/{slug}.txt': sheet(slug) for slug in FOLDERS}
    for slug in INFO:
        members[f'screens/battle-{slug}.webp'] = (ASSETS / battle(slug)[0]).read_bytes()
    for _, name, _, _ in EXTRA:
        members['screens/'+name] = (ASSETS / name).read_bytes()
    for _, name, _, _ in ART:
        members['art/'+name] = (ASSETS / name).read_bytes()
    buf = BytesIO()
    with ZipFile(buf, 'w', ZIP_STORED) as zf:
        for name, src in sorted(members.items()):
            entry = ZipInfo(name, (2026,12,20,0,0,0))
            entry.external_attr = 0o100644 << 16
            entry.create_system = 3
            zf.writestr(entry, src)
    return buf.getvalue()


def icon(name):
    return f'<svg aria-hidden="true"><use href="#{name}"/></svg>'


def option(lang, current, assets):
    src, width, height = battle(lang)
    label = escape(INFO[lang]['label'])
    selected = ' selected' if lang == current else ''
    return (f'<option value="{lang}" lang="{INFO[lang]["lang"]}" data-src="{assets}/{src}" '
            f'data-width="{width}" data-height="{height}"{selected}>{label}</option>')


def figure(c, assets, details, lang):
    key, name, w, h = details
    src = assets+'/'+name
    label = c[key]
    alt = label + (' · '+escape(INFO[lang]['label']) if key=='battle' else '')
    return f"""
          <figure data-name="{key}">
            <a href="{src}" class="image" aria-label="{c['view']} · {alt}">
              <img loading="lazy" src="{src}" width="{w}" height="{h}" alt="{alt}">
              <span>{icon('zoom')}</span>
            </a>
            <figcaption>
              <strong>{label}</strong>
              <a download href="{src}" aria-label="{c['save']} · {alt}">
                <span>{w} × {h} · {name.split('.')[-1].upper()}</span>{icon('down')}
              </a>
            </figcaption>
          </figure>"""


def render(slug, size):
    info = INFO[slug]
    root = '../' if FOLDERS[slug] else './'
    assets = root+'../assets'
    base = SITE+'/press/'
    c = {k: escape(v) for k,v in COPY[slug].items()}
    name = escape(info['name'])
    if slug == 'zh-hant':
        display = f'<img src="{assets}/logo.webp" width="900" height="299" alt="{name}">'
    else:
        display = name
    switches, alternates = [], []
    for other, folder in FOLDERS.items():
        lang = INFO[other]['lang']
        marker = ' aria-current="page"' if slug==other else ''
        switches.append(f'<a href="{root}{folder}index.html" lang="{lang}" hreflang="{lang}"{marker}>'
                        f'{escape(INFO[other]["label"])}</a>')
        alternates.append(f'<link rel="alternate" hreflang="{lang}" href="{base}{folder}">')
    data = {**c, **{k:escape(v) for k,v in links(slug).items()}}
    data.update(name=name, currentLabel=escape(info['label']), demoFile='hulao-'+slug+'.jpg', demoPath=slug+'.html', lang=info['lang'], langLabel=c['lang'], root=root, assets=assets,
                display=display, canonical=base+FOLDERS[slug], size=f'ZIP · {size / 1000000:.1f} MB',
                switches=''.join(switches), alternates='\n  '.join(alternates),
                choices=''.join(option(k, slug, assets) for k in INFO),
                screenshots=''.join(figure(c, assets, item, slug) for item in
                                    (('battle', *battle(slug)), *EXTRA[:3])),
                branding=''.join(figure(c, assets, item, slug) for item in ART))
    data.update({k+'Icon': icon(v) for k,v in
                 dict(copy='duplicate',close='times',arrow='arrow',down='down',play='play').items()})
    return TEMPLATE.substitute(data).encode('utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    if set(COPY) != set(FOLDERS) or len(INFO)!=8 or any(set(c)!=set(COPY['en']) for c in COPY.values()):
        raise SystemExit('Missing translation or screenshot language')
    package = archive()
    out = {DEST/'tuicheng-sanguo.zip': package}
    out.update({DEST/folder/'index.html': render(slug, len(package)) for slug,folder in FOLDERS.items()})
    for path, contents in out.items():
        if args.check:
            if not path.is_file() or path.read_bytes()!=contents:
                raise SystemExit(f'Stale {path.relative_to(ROOT)}')
        else:
            path.parent.mkdir(exist_ok=True, parents=True)
            path.write_bytes(contents)
    print(f'{len(COPY)} press pages, {len(INFO)} screenshot languages, {len(package)} ZIP bytes')


if __name__ == '__main__':
    main()
