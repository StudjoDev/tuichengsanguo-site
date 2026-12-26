"""Build localized, script-free support pages with labels from the shipping game."""
from html import escape
from pathlib import Path
from string import Template


TEMPLATE = Template(Path(__file__).with_name("help.html").read_text())


def menu(items):
    return "\n".join(
        '        <li>' + ('<span aria-hidden="true" class="menu-icon"></span>' if index == 1 else '')
        + escape(item) + '</li>' for index, item in enumerate(items)
    )


def help_page(slug, locales, copy, origin):
    locale = locales[slug]
    path = '/help' + locale['path']
    strings = copy[slug]
    fields = {key: escape(value, quote=True) for key, value in strings.items() if isinstance(value, str)}
    alternates = []
    languages = []
    for item in locales.values():
        other = '/help' + item['path']
        mark = ' aria-current="page"' if item['path'] == locale['path'] else ''
        alternates.append(f'<link rel="alternate" hreflang="{item["lang"]}" href="{origin}{other}">')
        languages.append(
            f'<a href="{other}" lang="{item["lang"]}" hreflang="{item["lang"]}"'
            f'{mark}>{escape(item["label"])}</a>'
        )
    alternates.append(f'<link rel="alternate" hreflang="x-default" href="{origin}/help/en/">')
    purchase = locale['update'][2].split(" → ")
    if len(purchase) != 4 or len(strings['privacy_path']) != 2:
        raise ValueError(f"Check game menu labels in {slug}")
    fields.update(
        lang=locale['lang'], game=escape(locale['name']), game_home=locale['path'],
        url=origin+path, languages='\n      '.join(languages), alternates='\n'.join(alternates),
        purchase=menu(purchase + [strings['restore_button']]),
        analytics_menu=menu(purchase[:3] + strings['privacy_path']),
    )
    nav = (
        f'<div class="help-link"><a href="{path}#restore">'
        f'{fields["link"]} <span aria-hidden="true">→</span></a></div>'
    )
    return path, TEMPLATE.substitute(fields), nav
