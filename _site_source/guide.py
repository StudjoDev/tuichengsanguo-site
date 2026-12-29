"""Static, deep-linkable campaign and recruitment guide."""
from html import escape
import json
from pathlib import Path
from urllib.parse import urlencode

SOURCE = Path(__file__).resolve().parent
ROSTER = json.loads((SOURCE/'roster.json').read_text())
COPY = {
 'zh-hant': ('32 位武將招募攻略', '開局加入', '標示「{trial}」的武將，先通關並看完登場短篇，再到「{heroes}」點頭像挑戰。守住我方營寨，擊敗敵將就能招募他。挑戰時敵營無法攻破。'),
 'zh-hans': ('32 位武将招募攻略', '开局加入', '标有“{trial}”的武将，先通关并看完登场短篇，再到“{heroes}”点头像挑战。守住己方营寨，击败敌将就能招募他。挑战时敌营无法攻破。'),
 'en': ('How to recruit all 32 heroes', 'Starting heroes', 'For heroes marked “{trial}”, clear the stage and finish their introduction. Tap their portrait in {heroes}. Defend your camp and defeat the hero. The enemy camp cannot be destroyed during a trial.'),
 'ja': ('全32武将を仲間にする方法', '開幕時の仲間', '「{trial}」とある武将は、指定ステージをクリアして登場エピソードを見たあと、「{heroes}」で顔アイコンをタップ。自陣を守りながら相手の武将を倒すと仲間になります。挑戦中は敵陣を破壊できません。'),
 'ko': ('무장 32명 등용 가이드', '시작 무장', '「{trial}」이 표시된 무장은 해당 스테이지와 등장 이야기를 마친 뒤 「{heroes}」에서 초상화를 누르세요. 아군 진지를 지키며 적장을 쓰러뜨리면 동료가 됩니다. 도전 중에는 적 진지를 파괴할 수 없어요.'),
 'th': ('วิธีรับขุนพลทั้ง 32 คน', 'ขุนพลเริ่มต้น', 'หากมีคำว่า «{trial}» ให้ผ่านด่านและดูเรื่องราวเปิดตัวให้จบ แล้วแตะรูปขุนพลใน «{heroes}» ป้องกันค่ายของเราและเอาชนะขุนพลเพื่อรับเข้าทีม ระหว่างการท้าประลองจะทำลายค่ายศัตรูไม่ได้'),
 'es': ('Cómo reclutar a los 32 héroes', 'Héroes iniciales', 'Para los héroes con «{trial}», supera la fase y completa su presentación. Toca su retrato en «{heroes}». Defiende tu campamento y derrota al héroe para reclutarlo. Durante la prueba no puedes destruir el campamento enemigo.'),
 'pt-br': ('Como recrutar os 32 heróis', 'Heróis iniciais', 'Para os heróis com “{trial}”, vença a fase e assista à apresentação. Toque no retrato em “{heroes}”. Defenda seu acampamento e derrote o herói para recrutá-lo. Durante o desafio, o acampamento inimigo é indestrutível.')
}

# Keep these verbs short enough to compare both routes before scrolling on a phone.
EXAMPLES = {
    'zh-hant': ('打贏招募挑戰', '首勝直接加入'),
    'zh-hans': ('打赢招募挑战', '首胜直接加入'),
    'en': ('Win his recruit trial', 'Joins on first clear'),
    'ja': ('登用挑戦で勝利', '初クリアで加入'),
    'ko': ('등용 도전에서 승리', '첫 승리 시 합류'),
    'th': ('ชนะการท้าประลอง', 'เข้าทีมเมื่อผ่านครั้งแรก'),
    'es': ('Gana el duelo', 'Se une al ganar la fase'),
    'pt-br': ('Vença o duelo', 'Entra na primeira vitória'),
}


ACTIONS = {
    'zh-hant': ('複製攻略連結','已複製'), 'zh-hans': ('复制攻略链接','已复制'),
    'en': ('Copy guide link','Link copied'), 'ja': ('攻略リンクをコピー','コピーしました'),
    'ko': ('공략 링크 복사','복사 완료'), 'th': ('คัดลอกลิงก์คู่มือ','คัดลอกแล้ว'),
    'es': ('Copiar enlace de la guía','Enlace copiado'), 'pt-br': ('Copiar link do guia','Link copiado')
}


AUTO = {
    'zh-hant':'首次通關直接加入', 'zh-hans':'首次通关直接加入',
    'en':'Joins automatically on first clear', 'ja':'初回クリアで仲間に加入',
    'ko':'첫 클리어 시 자동 합류', 'th':'เข้าทีมทันทีเมื่อผ่านด่านครั้งแรก',
    'es':'Se une al superar la fase por primera vez', 'pt-br':'Entra na equipe na primeira vitória',
}

SHARE = {
    'zh-hant': ('分享攻略', '通過 {stage} 並看完登場短篇，再挑戰{hero}。'),
    'zh-hans': ('分享攻略', '通过 {stage} 并看完登场短篇，再挑战{hero}。'),
    'en': ('Share guide', 'Clear {stage}, finish the intro scene, then challenge {hero} for recruitment.'),
    'ja': ('攻略を共有', '{stage}をクリアして登場シーンを見たら、{hero}の登用に挑戦。'),
    'ko': ('공략 공유', '{stage} 클리어 후 등장 장면을 보고 {hero} 등용에 도전하세요.'),
    'th': ('แชร์คู่มือ', 'ผ่านด่าน {stage} ดูฉากเปิดตัวให้จบ แล้วท้าสู้เพื่อรับ {hero} เข้าทีม'),
    'es': ('Compartir guía', 'Supera {stage}, termina la escena de presentación y desafía a {hero} para reclutarlo.'),
    'pt-br': ('Compartilhar guia', 'Vença a fase {stage}, assista à apresentação e desafie {hero} para o recrutamento.'),
}


# A fragment identifies the selected hero in the browser only. Every preview
# therefore describes the guide as a whole and gives both recruitment paths.
PREVIEW = {
    'zh-hant': '怎麼招募{zhaoyun}和{lvbu}？通過{zhao_stage}、看完登場短篇，再打贏{zhaoyun}的招募挑戰。{lvbu}則在{lu_stage} 首勝後自動加入。查詢全部 32 位武將的加入條件。',
    'zh-hans': '怎么招募{zhaoyun}和{lvbu}？通过{zhao_stage}、看完登场短篇，再打赢{zhaoyun}的招募挑战。{lvbu}则在{lu_stage} 首次获胜后自动加入。查看全部 32 位武将的加入条件。',
    'en': 'Clear {zhao_stage}, finish the intro, then beat {zhaoyun} in his recruit trial. {lvbu} joins automatically on your first win in {lu_stage}. Find all 32 generals.',
    'ja': '{zhaoyun}を仲間にするには、{zhao_stage}をクリアし、登場シーンを見てから登用挑戦で勝利。{lvbu}は{lu_stage}の初回クリアで加入します。武将全32人の加入条件を紹介。',
    'ko': '{zhao_stage} 클리어 후 등장 장면을 보고 {zhaoyun} 등용 도전에서 승리하세요. {lvbu}는 {lu_stage} 첫 승리 시 자동으로 합류합니다. 장수 32명의 합류 조건을 확인하세요.',
    'th': 'ผ่านด่าน {zhao_stage} ดูฉากเปิดตัวแล้วเอาชนะ{zhaoyun}ในการท้าประลองเพื่อรับเข้าทีม ส่วน{lvbu}จะเข้าทีมอัตโนมัติเมื่อชนะด่าน {lu_stage} ครั้งแรก ดูเงื่อนไขของขุนพลทั้ง 32 คน',
    'es': 'Supera {zhao_stage}, ve la presentación y vence a {zhaoyun} en su prueba de recluta. {lvbu} se une al ganar {lu_stage} por primera vez. Guía de los 32 generales.',
    'pt-br': 'Vença {zhao_stage}, assista à apresentação e derrote {zhaoyun} no desafio de recruta. {lvbu} entra na primeira vitória em {lu_stage}. Guia dos 32 generais.',
}


def guide(slug, locales, origin, play):
    loc = locales[slug]
    def path(key):
        return '/guide' + locales[key]['path']
    title, start, intro = COPY[slug]
    text = {k:escape(v) for k,v in ROSTER['text'][slug].items()}
    name = escape(loc['name'])
    description = intro.format(**text)
    def stage_name(hero):
        route, number = ROSTER['gates'][hero].split('-', 1)
        return text[route] + ' ' + number
    if 'zhaoyun' in ROSTER['joins'] or ROSTER['joins'].get('lvbu') != ROSTER['gates']['lvbu']:
        raise ValueError('Review recruitment examples before publishing')
    preview = PREVIEW[slug].format(zhao_stage=stage_name('zhaoyun'), lu_stage=stage_name('lvbu'), **text)
    examples = ''.join(
        f'<a href="#{hero}"><img src="/assets/portrait-{hero}.png" width="64" height="64" alt="">'
        f'<strong>{text[hero]}</strong><span>{stage_name(hero)}</span>'
        f'<span>{escape(action)} <i aria-hidden="true">↓</i></span></a>'
        for hero, action in zip(('zhaoyun', 'lvbu'), EXAMPLES[slug], strict=True)
    )
    headline = f"{name} | {title} · {text['zhaoyun']} · {text['lvbu']}"
    card = f"{origin}/assets/recruit-{slug}.jpg"
    copy, done = ACTIONS[slug]
    share, challenge = SHARE[slug]
    url = origin + path(slug)
    alternates = '\n'.join(f'<link rel="alternate" hreflang="{v["lang"]}" href="{origin}{path(k)}">' for k,v in locales.items())
    languages = '\n'.join(f'<a hreflang="{v["lang"]}" lang="{v["lang"]}" href="{path(k)}">{v["label"]}</a>' for k,v in locales.items())
    links = []
    sections = []
    groups = {}
    for hero, gate in ROSTER['gates'].items():
        steps = ''
        if gate.startswith('intro:'):
            message = f'{text[gate.split(":")[1]]} · {text[hero]} · {start}'
        else:
            faction, number = gate.split('-', 1)
            stage = text[faction]+' '+number
            if hero in ROSTER['joins']:
                message = f'{stage} · {text[hero]} · {AUTO[slug]}'
            else:
                message = challenge.format(stage=stage, hero=text[hero])
                steps = f' data-route="{text["heroes"]} → {text[hero]} → {text["openTrial"]} → {text["startTrial"]}"'
        groups.setdefault(gate, []).append(f'<a data-tip="{message}"{steps} id="{hero}" href="#{hero}">{text[hero]}</a>')
    for gate in ROSTER['rewards']:
        groups.setdefault(gate, [])
    for route, lead in ROSTER['leads'].items():
        links.append(f'<a href="#{route}">{text[route]}</a>')
        core = ' · '.join(groups['intro:' + route])
        groups.setdefault(route+'-1-1', [])
        rows = []
        for gate, members in sorted(groups.items()):
            if gate.startswith(route + '-'):
                label = ' · '.join(members) if members else text[gate+'-title']
                if members:
                    automatic = [h in ROSTER['joins'] for h,g in ROSTER['gates'].items() if g == gate]
                    assert len(set(automatic)) == 1, 'Mixed unlock types need individual labels'
                    label += f' <small>({AUTO[slug] if automatic[0] else text["trial"]})</small>'
                # Use the labels on the victory screen and the preparation screen.
                onward = (f'<p class="onward"><span>{text["first"]} 1-1</span> <span>→ {text["next12"]}</span> <span>→ {text["deploy12"]}</span></p>'
                          if gate == 'shu-1-1' else '')
                reward = ''
                if gate in ROSTER['rewards']:
                    reward = f'<p class="reward"><strong>{text["first"]} · {text[gate+"-name"]}</strong> <span>{text[gate+"-effect"]}</span></p>'
                rows.append(f'<div class="stage" id="{gate}"><h3><b>{gate.split("-",1)[1]}</b> {label}</h3><p>{text[gate]}</p>{onward}{reward}</div>')
        sections.append(f'''<section id="{route}">
<img src="/assets/hero-{lead}.webp" loading="{"eager" if route == "shu" else "lazy"}" alt="">
<h2>{text[route]}</h2><p>{start}</p><div class="core">{core}</div>
{"".join(rows)}
</section>''')
    campaign = 'intl18_roster_' + slug.replace('-','_')
    apple = f'https://apps.apple.com/{loc["apple_store"]}/app/id6820594185?' + urlencode(dict(pt=126354169,ct=campaign,mt=8))
    page = f'''<!doctype html>
<html lang="{loc['lang']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="apple-itunes-app" content="app-id=6820594185">
<title>{headline}</title>
<meta name="description" content="{preview}">
<link rel="canonical" href="{url}">
{alternates}
<link rel="alternate" hreflang="x-default" href="{origin}{path('en')}">
<meta property="og:image" content="{card}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{preview}">
<meta property="og:type" content="website">
<meta property="og:locale" content="{loc['og_locale']}">
<meta property="og:site_name" content="{name}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{card}">
<meta name="twitter:image:alt" content="{preview}">
<meta property="og:title" content="{headline}">
<meta property="og:description" content="{preview}">
<meta property="og:url" content="{url}">
<link rel="stylesheet" href="/assets/global-landing.css">
<link rel="stylesheet" href="/assets/guide.css?v=3">
<script type="module" src="/assets/campaign-entry.mjs?v=4"></script>
<script type="module" src="/assets/guide.js?v=3"></script>
</head>
<body>
<header class="wrap header-content"><a class="brand" hreflang="{loc['lang']}" href="{loc['path']}"><img src="/assets/icon-256.png" width="40" height="40" alt="">{name}</a><a href="#languages">{loc['label']} ↓</a></header>
<main class="wrap">
<h1>{title}</h1>
<div class="examples">{examples}</div>
<div class="stores"><a class="store store-play" href="{escape(play(loc,campaign))}">Google Play ↗</a><a class="store store-apple" href="{escape(apple)}">App Store ↗</a></div>
<a id="trial-link" href="/play/{slug}.html"><span aria-hidden="true">▶</span> {escape(loc['trial'])}</a>
<nav class="routes">{"".join(links)}</nav>
<p>{description}</p>
<button type="button" id="share" hidden>{share}</button>
<button type="button" id="copy" data-label="{copy}" data-done="{done}" aria-live="polite" hidden></button>
<input readonly hidden id="manual" aria-label="{copy}">
<article>{"".join(sections)}</article>
</main>
<footer class="wrap"><nav id="languages" class="language-list">{languages}</nav></footer>
</body>
</html>
'''
    lang = loc["lang"]
    link = f'<a href="{path(slug)}" hreflang="{lang}" style="display:block;text-align:center;padding:16px;color:#f4d48e;background:#16120e;font-weight:700">{title} →</a>'
    return path(slug), page, link
