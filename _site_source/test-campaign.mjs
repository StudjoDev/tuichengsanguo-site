import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyCampaign,registeredCampaign} from '../assets/attribution.mjs?v=7';

const origin = 'https://tuichengsanguo.com';
const tip = 'utm_source=x&utm_medium=organic_social&utm_campaign=recruit_en';
const entry = registeredCampaign(new URLSearchParams(tip+'&extra=injected'));
assert.equal(entry.tag,'intl18_x_recruit_en');
assert.equal(entry.search,tip);
for(const bad of [tip.replace('=x','=reddit'),tip.replace('organic_social','referral'),
                  tip+'&utm_source=x',tip+'&utm_campaign=shu12',tip+'&utm_medium=organic_social'])
  assert.equal(registeredCampaign(new URLSearchParams(bad)),undefined);
for (const dir of ['','en/','ja/','ko/','zh-hans/','es/','th/','pt-br/']) {
  const html = readFileSync(dir+'index.html','utf8');
  assert(html.includes('type="module" src="/assets/campaign-entry.mjs?v=4"'));
  for (const source of ['x','unknown','']) {
    const links = [...html.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*>/g)].map(([tag,url])=>({
      href:new URL(url.replaceAll('&amp;','&'),origin+'/'+dir).href,
      hasAttribute:key=>tag.includes(key+'=')
    }));
    const before = links.map(a=>a.href);
    const pressDir = dir;
    assert.deepEqual(before.filter(href=>new URL(href).pathname.startsWith('/press/')), [origin+'/press/'+pressDir]);
    for(const host of ['apps.apple.com','play.google.com']){
      const store=before.map(h=>new URL(h)).filter((u,i)=>u.hostname===host&&!links[i].hasAttribute('data-update'));
      const updates=before.map(h=>new URL(h)).filter((u,i)=>u.hostname===host&&links[i].hasAttribute('data-update'));
      assert.equal(updates.length,1);
      const update=updates[0];
      if(host==='apps.apple.com'){
        assert(update.pathname.endsWith('/id6820594185'));
        assert.equal(update.searchParams.get('pt'),'126354169');
        assert.equal(update.searchParams.get('ct'),'intl18_update');
      }else{
        assert.equal(update.searchParams.get('id'),'com.studjo.sanguocats');
        assert.equal(new URLSearchParams(update.searchParams.get('referrer')).get('utm_campaign'),'intl18_update');
      }
      assert.equal(store.length,dir?1:2);
      for(const u of store){
        if(host==='apps.apple.com'){
          assert(u.pathname.endsWith('/id6820594185'));
          assert.deepEqual([...u.searchParams],[['pt','126354169'],['ct','organic_global_202612'],['mt','8']]);
        }else{
          assert.equal(u.searchParams.get('id'),'com.studjo.sanguocats');
          assert.equal(new URLSearchParams(u.searchParams.get('referrer')).get('utm_campaign'),'organic_global_202612');
        }
      }
    }
    const search = source ? '?utm_source='+source+'&utm_campaign=shu12&utm_medium=organic_social&private=secret' : '';
    applyCampaign({origin,search},{documentElement:{lang:html.match(/<html lang="([^"]+)/)[1]},querySelectorAll:()=>links});
    const seen = new Set();
    links.forEach(({href},i)=>{
      const u=new URL(href);
      assert(!href.includes('secret'));
      if(source!=='x'||u.pathname.includes('privacy')||u.pathname.startsWith('/press/')) assert.equal(href,before[i]);
      else if(u.hostname==='apps.apple.com') {assert.equal(u.searchParams.get('ct'),'intl18_x_shu12');seen.add('ios')}
      else if(u.hostname==='play.google.com') {assert.equal(new URLSearchParams(u.searchParams.get('referrer')).get('utm_campaign'),'intl18_x_shu12');seen.add('play')}
      else if(u.pathname.startsWith('/duel/')) assert.equal(u.search,'?utm_source=x&utm_medium=organic_social&utm_campaign=shu12');
      else if(links[i].hasAttribute('hreflang')) {assert.equal(u.searchParams.get('utm_source'),'x');seen.add('language')}
      else assert.equal(href,before[i]);
    });
    if(source==='x') assert.equal(seen.size,3);
  }
}
console.log('8 languages x 3 campaign states passed');

for(const dir of ['','en/','ja/','ko/','zh-hans/','es/','th/','pt-br/']){
 const html=readFileSync(dir+'index.html','utf8');
 for(const search of ['?via=invite&private=secret','?via=invite&via=invite','?via=invite&utm_source=x','?via=unknown']){
  const links=[...html.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*>/g)].map(([tag,url])=>({
    href:new URL(url.replaceAll('&amp;','&'),origin+'/'+dir).href,hasAttribute:key=>tag.includes(key+'=')
  }));
  const before=links.map(a=>a.href);
  applyCampaign({origin,search},{documentElement:{lang:html.match(/<html lang="([^"]+)/)[1]},querySelectorAll:()=>links});
  const stores=new Set();
  links.forEach(({href},i)=>{
    const u=new URL(href);
    assert(!href.includes('secret'));
    if(!search.includes('private'))assert.equal(href,before[i]);
    else if(u.hostname==='apps.apple.com'){
      assert.equal(u.searchParams.get('ct'),'intl18_friend_invite');stores.add('ios');
    }else if(u.hostname==='play.google.com'){
      const ref=new URLSearchParams(u.searchParams.get('referrer'));
      assert.equal(ref.get('utm_campaign'),'intl18_friend_invite');
      assert.equal(ref.get('utm_source'),'friend');
      assert.equal(ref.get('utm_medium'),'referral');stores.add('play');
    }else if(u.pathname==='/duel/'+dir){
      assert.equal(u.search,'?via=invite');stores.add('duel');
    }else if(u.pathname.startsWith('/press/'))assert.equal(href,before[i]);
    else if(!u.pathname.includes('privacy')&&links[i].hasAttribute('hreflang'))assert.equal(u.search,'?via=invite',href);
    else assert.equal(href,before[i]);
  });
  if(search.includes('private'))assert.equal(stores.size,3);
 }
}
console.log('8 invite landing pages x 4 referral states passed');

for (const key of ['utm_source','utm_campaign','utm_medium']) {
  const query=new URLSearchParams('utm_source=youtube&utm_campaign=tactics&utm_medium=organic_social');
  query.append(key,query.get(key));
  assert.equal(registeredCampaign(query),undefined);
}

const press='?utm_source=press&utm_medium=referral&utm_campaign=launch';
for(const [referrer,source] of [
 ['https://gamemint.tw/game/g-db8ddfa5?private=1','gamemint'],
 ['https://gamemint.tw/','gamemint'],
 ['https://gamemint.tw.example.org/','press'],
 ['https://gamemint.tw@other.example/','press'],
 ['http://gamemint.tw/','press'],['','press'],['invalid','press']
]){
 const links=['https://apps.apple.com/tw/app/id6820594185',
  'https://play.google.com/store/apps/details?id=com.studjo.sanguocats',
  origin+'/duel/',origin+'/ja/'].map(href=>({href,hasAttribute:k=>k==='hreflang'}));
 applyCampaign({origin,search:press},{referrer,documentElement:{lang:'zh-Hant-TW'},querySelectorAll:()=>links});
 const tag='intl18_'+source+'_launch';
 const [apple,play,...internal]=links.map(a=>new URL(a.href));
 assert.equal(apple.searchParams.get('ct'),tag);
 const params=new URLSearchParams(play.searchParams.get('referrer'));
 assert.equal(params.get('utm_campaign'),tag);
 assert.equal(params.get('utm_source'),source);
 for(const url of internal)assert.equal(registeredCampaign(url.searchParams).tag,tag);
 for(const {href} of links)assert.doesNotMatch(href,/private|db8ddfa5|gamemint\.tw/);
}
assert.equal(registeredCampaign(new URLSearchParams(press+'&utm_medium=referral'),'https://gamemint.tw/'),undefined);
assert.equal(registeredCampaign(new URLSearchParams(press.replace('press','gamemint').replace('launch','guide'))),undefined);
console.log('GameMint origin, generic fallback, store labels and internal navigation passed');

const igBio = 'utm_source=ig&utm_medium=social&utm_content=link_in_bio';
const ig = registeredCampaign(new URLSearchParams(igBio+'&fbclid=discard-me&private=discard-me'));
assert.equal(ig?.tag,'intl18_ig_profile');
assert.equal(ig.search,igBio);
assert.deepEqual(ig.params,{utm_source:'ig',utm_medium:'social',utm_campaign:'profile'});
for(const q of [igBio.replace('ig','fb'),igBio.replace('social','referral'),igBio.replace('link_in_bio','other'),
  ...['utm_campaign=profile','via=invite','entry=code','utm_content=link_in_bio','utm_medium=social','utm_source=ig'].map(k=>igBio+'&'+k)]){
  assert.equal(registeredCampaign(new URLSearchParams(q)),undefined,q);
}
console.log('Instagram profile whitelist, conflicting sources and tracking ID removal passed');

for(const kind of ['game','goal','native','code','link']){
 const via='via=duel_'+kind;
 const hit=registeredCampaign(new URLSearchParams(via+'&private=discard-me'));
 assert.equal(hit?.tag,'intl18_duel_'+kind);
 assert.deepEqual(hit.params,{utm_source:'duel',utm_medium:'referral'});
 assert.equal(hit.search,via);
}
for(const extra of ['_unknown','&via=invite','&entry=code','&utm_source=x','&utm_campaign=launch','&utm_medium=referral'])
 assert.equal(registeredCampaign(new URLSearchParams('via=duel_game'+extra)),undefined);

const tactics=press.replace('launch','tactics');
for(const ref of ['https://pixelpicked.com/','https://pixelpicked.com/game/abc?secret=1']){
 const hit=registeredCampaign(new URLSearchParams(tactics),ref);
 assert.equal(hit.tag,'intl18_pixelpicked_tactics');
 assert.equal(hit.search,'utm_source=pixelpicked&utm_medium=referral&utm_campaign=tactics');
 assert.deepEqual(registeredCampaign(new URLSearchParams(hit.search)),hit);
 assert.equal(registeredCampaign(new URLSearchParams(press),ref).tag,'intl18_press_launch');
}
for(const ref of ['http://pixelpicked.com/','https://pixelpicked.com@other.example/','https://gamemint.tw/',''])
 assert.equal(registeredCampaign(new URLSearchParams(tactics),ref).tag,'intl18_press_tactics');
for(const q of [press,tactics.replace('referral','organic_social'),tactics+'&utm_campaign=tactics'])
 assert.equal(registeredCampaign(new URLSearchParams(q.replace('press','pixelpicked'))),undefined);

const busTag = 'intl18_gamebus_ko';
const bus = 'utm_source=gamebus&utm_medium=referral&utm_campaign=ko';
for(const ref of ['https://gamebus.app/','https://gamebus.app/new/studjo-sanguocats?private=secret']){
 const hit = registeredCampaign(new URLSearchParams(),ref);
 assert.equal(hit.tag,busTag);
 assert.equal(hit.search,bus);
 assert.deepEqual(registeredCampaign(new URLSearchParams(hit.search)),hit);
 assert.equal(registeredCampaign(new URLSearchParams('utm_source=x&utm_campaign=lubu&utm_medium=organic_social'),ref).tag,'intl18_x_lubu');
 assert.equal(registeredCampaign(new URLSearchParams('via=invite'),ref).tag,'intl18_friend_invite');
}
for(const ref of ['https://gamebus.app.example/','http://gamebus.app/','https://gamebus.app@evil.example/','https://gamebus.app/new/another-game','???','']){
 assert.equal(registeredCampaign(new URLSearchParams(),ref),undefined);
}
for(const q of ['private=1',bus+'&via=invite',bus+'&entry=a',bus+'&utm_campaign=ko',bus.replace('=ko','=wrong')]){
 assert.equal(registeredCampaign(new URLSearchParams(q),'https://gamebus.app/'),undefined);
}
console.log('GameBus exact host, locale switch, attribution precedence and private input checks passed');

// Every accepted URL maps to exactly one store label across language changes.
for (const [source,lang] of [['gamesgg','en'],['indiegamingnews','en'],['gamizm','en'],
    ['plicy','ja'],['gamerfocus','es'],['algamexpert','en']]) {
  const tag='intl18_'+source+'_'+lang;
  const campaign=source==='gamesgg'?lang:tag;
  const search='utm_source='+source+'&utm_medium=referral&utm_campaign='+campaign;
  const links=['https://apps.apple.com/app/id6820594185','https://play.google.com/store/apps/details?id=com.studjo.sanguocats',
    origin+'/duel/',origin+'/guide/en/',origin+'/ja/','https://example.com/'].map(href=>({href,hasAttribute:k=>k==='hreflang'}));
  const hit=applyCampaign({origin,search:search+'&click=private'},{documentElement:{lang},querySelectorAll:()=>links});
  assert.equal(hit.tag,tag);
  assert.equal(hit.trial,'press');
  assert.equal(hit.search,search);
  const [apple,play,...next]=links.map(a=>new URL(a.href));
  assert.equal(apple.searchParams.get('ct'),tag);
  const params=new URLSearchParams(play.searchParams.get('referrer'));
  assert.deepEqual(Object.fromEntries(params),{utm_source:source,utm_medium:'referral',utm_campaign:tag,utm_content:lang});
  assert.equal(next.pop().href,'https://example.com/');
  for (const url of next) assert.deepEqual(registeredCampaign(url.searchParams),hit);
  for (const bad of [search+'&utm_source='+source,search+'&via=invite',search+'&entry=web',
      search.replace('=referral','=organic_social'),search.replace('='+source+'&','='+source+'.com&'),
      search.replace('='+campaign,'=wrong'),search+'&utm_campaign=en',search+'&utm_medium=other'])
    assert.equal(registeredCampaign(new URLSearchParams(bad)),undefined);
  for (const {href} of links) assert.doesNotMatch(href,/private|click|intl18_intl18/);
}
console.log('6 registered listing pairs across both stores, 3 internal destinations and conflict cases passed');
