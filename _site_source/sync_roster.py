"""Update public guide data from the game's checked-in campaign and translations."""
import json
from pathlib import Path
import re
import sys

here = Path(__file__).resolve().parent
game = Path(sys.argv[1])
stages = (game / 'scripts/data/stages.gd').read_text()
heroes = (game / 'scripts/data/heroes.gd').read_text()
gates = json.loads(stages.split('const HERO_GATES := ', 1)[1].split('\n}', 1)[0] + '}')
# Mirror Game.stage_joins, which grants heroes before the recruitment menu is built.
joins = {}
for stage in json.loads(stages.split('const STAGES := ', 1)[1]):
    for hero in stage.get('joins', []) + [stage.get('unlock')]:
        if hero:
            assert hero not in joins and gates[hero] == stage['id']
            joins[hero] = stage['id']
stages = re.sub(r"(?m)^.*troop_color.*$", "", stages)
routes = json.loads(stages.split('const ROUTES := ', 1)[1].split('\n}', 1)[0] + '}')
names = dict(re.findall(r'^\t"(\w+)":\s*\{.*?"name":\s*"([^"]+)"', heroes, re.M | re.S))
hints = dict(re.findall(r'^\t\t"id": "([a-z]+-\d-\d)".*?"hint": "([^"]+)"', stages, re.M | re.S))
stage_names = dict(re.findall(r'^\t\t"id": "([a-z]+-\d-\d)".*?"name": "([^"]+)"', stages, re.M | re.S))
assert len(stage_names)==36
assert len(gates) == 32 and len(hints) == 36
for route, data in routes.items():
    assert data['core'] == [h for h, gate in gates.items() if gate == 'intro:' + route]
items = (game / 'scripts/data/items.gd').read_text()
sources = json.loads(items.split('const TREASURE_SOURCES := ', 1)[1].splitlines()[0])
treasures = dict(re.findall(r'^\s*"(\w+)": (\{.*\}),?$', items.split('const TREASURES := {')[1].split('\n}')[0], re.M))
rewards = {gate:json.loads(treasures[key]) for gate,key in sources.items()}
assert len(rewards) == 5 and all(row['source'].startswith('首次通關 ') for row in rewards.values())
stops = set(gates.values()) | set(rewards) | {route+'-1-1' for route in routes}
out = dict(rewards=sources, joins=joins, gates=gates, leads={r:d['lead'] for r,d in routes.items()}, text={})
for slug, language in zip('zh-hant zh-hans en ja ko th es pt-br'.split(), 'zh_TW zh_CN en ja ko th es pt_BR'.split()):
    po = (game / f'localization/{language}.po').read_text()
    strings = dict(re.findall(r'^msgid "(.+)"\nmsgstr "(.+)"$', po, re.M))
    def tr(label):
        return label if language == 'zh_TW' else strings[label]
    out['text'][slug] = {**{h:tr(names[h]) for h in gates},
                         **{r:tr(data['name']) for r,data in routes.items()},
                         **{g:tr(hints[g]) for g in sorted(stops) if g in hints},
                         **{g+'-name':tr(row['name']) for g,row in rewards.items()},
                         **{g+'-effect':tr(row['desc']) for g,row in rewards.items()},
                         **{g+'-title':tr(stage_names[g]) for g in sorted(stops) if g in hints and g not in gates.values()},
                         'first':tr('首次通關'),
                         'next12':tr('下一關 %s') % '1-2',
                         'deploy12':tr('%s・%s') % (tr('出戰'), '1-2'),
                         'heroes':tr('武將'), 'trial':tr('招募挑戰'),
                         'openTrial':tr('前往招募挑戰'), 'startTrial':tr('開始挑戰')}
(here/'roster.json').write_text(json.dumps(out, ensure_ascii=False, indent=2)+'\n')
