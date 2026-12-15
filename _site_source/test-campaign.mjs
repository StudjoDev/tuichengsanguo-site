import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const script = readFileSync('assets/campaign.js','utf8');
const origin = 'https://tuichengsanguo.com';
for (const dir of ['','en/','ja/','ko/','zh-hans/','es/','th/','pt-br/']) {
  const html = readFileSync(dir+'index.html','utf8');
  assert(html.includes('campaign.js'));
  for (const source of ['x','unknown','']) {
    const links = [...html.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*>/g)].map(([tag,url])=>({
      href:new URL(url.replaceAll('&amp;','&'),origin+'/'+dir).href,
      hasAttribute:key=>tag.includes(key+'=')
    }));
    const before = links.map(a=>a.href);
    const search = source ? '?utm_source='+source+'&utm_campaign=shu12&utm_medium=organic_social&private=secret' : '';
    runInNewContext(script,{URL,URLSearchParams,location:{origin,search},document:{documentElement:{lang:html.match(/<html lang="([^"]+)/)[1]},querySelectorAll:()=>links}});
    const seen = new Set();
    links.forEach(({href},i)=>{
      const u=new URL(href);
      assert(!href.includes('secret'));
      if(source!=='x'||u.pathname.includes('privacy')) assert.equal(href,before[i]);
      else if(u.hostname==='apps.apple.com') {assert.equal(u.searchParams.get('ct'),'intl18_x_shu12');seen.add('ios')}
      else if(u.hostname==='play.google.com') {assert.equal(new URLSearchParams(u.searchParams.get('referrer')).get('utm_campaign'),'intl18_x_shu12');seen.add('play')}
      else if(links[i].hasAttribute('hreflang')) {assert.equal(u.searchParams.get('utm_source'),'x');seen.add('language')}
      else assert.equal(href,before[i]);
    });
    if(source==='x') assert.equal(seen.size,3);
  }
}
console.log('8 languages x 3 campaign states passed');
