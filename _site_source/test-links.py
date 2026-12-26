"""Check public routes, campaign buttons and internal assets in the release tree."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin,urlparse,parse_qs,unquote
from xml.etree.ElementTree import parse
import json
root = Path(__file__).resolve().parent.parent
locales=json.loads((root/'_site_source/locales.json').read_text())
origin = 'https://tuichengsanguo.com'
class Page(HTMLParser):
    def __init__(self,path):
        super().__init__()
        self.links=[]
        self.ids=set()
        self.feed((root/path.lstrip('/')).read_text())
    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs)
        if 'id' in attrs:
            assert attrs['id'] not in self.ids, attrs['id']
            self.ids.add(attrs['id'])
        for name in ['href','src','poster']:
            if attrs.get(name): self.links.append((tag,attrs[name]))
def file_for(path):
    return path+'index.html' if path.endswith('/') else path
paths={urlparse(n.text).path for n in parse(root/'sitemap.xml').iterfind('.//{*}loc')}
expected={v['path'] for v in locales.values()}|{'/play/','/support.html','/privacy.html'}
expected.update('/'+prefix+v['path'] for prefix in ['guide','help','duel','press'] for v in locales.values())
demo_paths={'/play/'+lang+'.html' for lang in [*locales,'ms','id','vi']}
assert len(demo_paths)==11
expected.update(demo_paths)
assert paths==expected,(paths-expected,expected-paths)
pages={file_for(path):Page(file_for(path)) for path in paths}
for locale in locales.values():
    path=locale['path']
    target='/press'+path
    assert target in {href for _, href in pages[file_for(path)].links}, (path,target)
    assert ('a','/play/'+locale['lang'].lower()+'.html?via=press') in pages[file_for(target)].links
stores=assets=0
for path,page in pages.items():
    seen=set()
    for tag,link in page.links:
        u=urlparse(urljoin(origin+path,link))
        if u.hostname=='play.google.com':
            assert parse_qs(u.query)['id']==['com.studjo.sanguocats'], link
            seen.add('android')
            stores+=1
        if u.hostname=='apps.apple.com':
            assert u.path.rstrip('/').endswith('/id6820594185'), link
            seen.add('ios')
            stores+=1
        if u.hostname=='tuichengsanguo.com':
            f=file_for(unquote(u.path))
            assert (root/f.lstrip('/')).is_file(), (path, link, f)
            if u.fragment and f in pages:
                assert unquote(u.fragment) in pages[f].ids, (path,link)
            assets+=1
    if path == '/play/index.html' or path in demo_paths:
        # The demo populates both store links on language selection.
        assert {'play', 'apple', 'language', 'panel'} <= page.ids
        assert ('script','game.js') in page.links
        slug = 'en' if path=='/play/index.html' else Path(path).stem
        raw = (root/path[1:]).read_text()
        assert f'property="og:image" content="{origin}/assets/hulao-{slug}.jpg"' in raw, path
        assert f'name="twitter:image" content="{origin}/assets/hulao-{slug}.jpg"' in raw, path
        assert (root/'assets'/f'hulao-{slug}.jpg').is_file(), path
        assert {('link',origin+r) for r in demo_paths} <= set(page.links)
    elif not path.startswith('/help/') and path not in ['/support.html','/privacy.html']:
        assert seen=={'android','ios'},path
assert any(link=='https://gamebus.app/new/studjo-sanguocats' for _, link in pages['/ko/index.html'].links)
print(len(pages),'pages,',assets,'internal links and assets,',stores,'links to verified app IDs')
