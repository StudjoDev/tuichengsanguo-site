import assert from 'node:assert/strict';
import {encode,decode} from '../duel/code.mjs';
for(let i=0;i<=100;i++) {
 const c=encode(i);
 assert.equal(decode(' '+c.toLowerCase()+' '),i);
 assert.equal(decode(c.slice(0,-1)+(c.endsWith('0')?'1':'0')),null);
}
for(const n of [NaN,-1,5.1,Infinity,101]) assert.throws(()=>encode(n));
for(const s of ['','SHU-101-1','<script>','SHU-0','SHU-001-!','SHU-001-Q?']) assert.equal(decode(s),null);
console.log('All 101 scores, bad checksums, bounds and bad formats passed');

import {readFileSync} from 'node:fs';
const page=readFileSync(new URL('../duel/index.html',import.meta.url),'utf8');
let run=0;
async function visit(path){
 const fields=Object.fromEntries([...page.matchAll(/id="([^"]+)"(?: href="([^"]+)")?/g)].map(([,id,href])=>[id,{select(){this.selected=true},focus(){this.focused=true},href:href?.replaceAll('&amp;','&')}]));
 globalThis.document={documentElement:{},getElementById:id=>fields[id]};
 globalThis.location=new URL(path,'https://tuichengsanguo.com/duel/');
 globalThis.history={replaceState(){}};
 globalThis.window={addEventListener(){}};
 await import('../duel/challenge.mjs?test='+run++);
 return fields;
}
function check(f,source){
 const tag='intl18_duel_'+source;
 assert.equal(new URL(f.ios.href).searchParams.get('ct'),tag);
 assert.equal(new URLSearchParams(new URL(f.play.href).searchParams.get('referrer')).get('utm_campaign'),tag);
}
for(const lang of ['zh','en']){
 const f=await visit('?lang='+lang);
 check(f,'home');
 assert.match(f.target.textContent,/80%/);
 assert.match(f.start.textContent,/免費|free/);
 assert.ok(page.indexOf('id="play"')<page.indexOf('id="create"') && page.indexOf('id="create"')<page.indexOf('id="join"'));
 if(lang==='zh')assert.match(f.stage.textContent,/涿郡起義/);
 f.code.value=encode(79);
 f.join.onsubmit({preventDefault(){}});
 check(f,'code');
 assert.ok(f.hint.focused);
 assert.match(f.target.textContent,/79%/);
 assert.match(f.hint.textContent,/張飛|Zhang Fei/);
 f.score.valueAsNumber=88;
 f.create.onsubmit({preventDefault(){}});
 assert.ok(f.result.focused);
 assert.match(f.result.textContent,/9 /);
 check(await visit(f.lang.href),'code');
 const receiver=await visit(f.link.value);
 check(receiver,'link');
 assert.match(receiver.hint.textContent,/40/);
 check(await visit('?lang='+lang+'#invalid'),'home');
}
console.log('Bilingual hint, manual entry, language switch, shared link and invalid source tests passed');

const x='?lang=en&utm_source=x&utm_medium=organic_social&utm_campaign=shu11';
const social=await visit(x+'&ignored=private-value');
check(social,'x');
for(const id of ['ios','play','lang'])assert.ok(!social[id].href.includes('private-value'));
const params=new URLSearchParams(new URL(social.play.href).searchParams.get('referrer'));
assert.equal(params.get('utm_source'),'x');
assert.equal(params.get('utm_medium'),'organic_social');
social.score.valueAsNumber=75;
social.create.onsubmit({preventDefault(){}});
assert.equal(social.link.value,'https://tuichengsanguo.com/duel/en/#'+encode(75));
check(await visit(social.lang.href),'x');
check(await visit(social.link.value),'link');
check(await visit(x+'#'+encode(0)),'link');
check(await visit(x+'#bad'),'x');
for(const value of ['x','organic_social','shu11'])check(await visit(x.replace(value,'untrusted')),'home');
const manual=await visit(x);
manual.code.value=encode(100);
manual.join.onsubmit({preventDefault(){}});
check(manual,'code');
check(await visit(manual.lang.href),'code');
console.log('Official X is isolated from direct, manual and forwarded score links');

const jp=await visit('?lang=ja&private=ignore');
assert.equal(jp.home.href,'/ja/');
assert.equal(document.documentElement.lang,'ja');
assert.match(jp.camp.textContent,/自陣のHP/);
assert.match(jp.disclaimer.textContent,/配布はありません/);
assert.equal(new URL(jp.play.href).searchParams.get('hl'),'ja-JP');
jp.code.value=encode(86);
jp.join.onsubmit({preventDefault(){}});
check(jp,'code');
for(const [score,expected] of [[0,/あと 86/],[86,/引き分け/],[92,/6ポイント上/]]){
 jp.score.valueAsNumber=score;
 jp.create.onsubmit({preventDefault(){}});
 assert.match(jp.result.textContent,expected);
 assert.equal(jp.link.value,'https://tuichengsanguo.com/duel/ja/#'+encode(score));
}
for(const link of [jp.lang.href,jp.alternate.href]){
 const translated=await visit(link);
 check(translated,'code');
 assert.match(translated.target.textContent,/86%/);
}
const shared=[];
const originalNavigator=Object.getOwnPropertyDescriptor(globalThis,'navigator');
try {
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
  share:async payload=>shared.push(payload)
 }});
 const recipient=await visit(jp.link.value);
 check(recipient,'link');
 assert.match(recipient.target.textContent,/92%/);
 assert.equal(recipient.share.hidden,false);
 recipient.score.valueAsNumber=94;
 recipient.create.onsubmit({preventDefault(){}});
 assert.equal(shared.length,0);
 await recipient.share.onclick();
 assert.deepEqual(shared,[{title:'推城三国 · 蜀の挑戦状',text:'『推城三国』蜀 1-1、陣地の残りは94%！次はあなたの番！\n記録が表示されない場合はこのコードを入力 '+encode(94),url:'https://tuichengsanguo.com/duel/ja/?via=share#'+encode(94)}]);
 navigator.share=async()=>{throw new DOMException('cancel','AbortError')};
 await recipient.share.onclick();
 assert.ok(!recipient.copy.focused);
 navigator.share=async()=>{throw Error('unsupported')};
 await recipient.share.onclick();
 assert.ok(recipient.copy.focused);
 recipient.score.oninput();
 navigator.share=async payload=>shared.push(payload);
 await recipient.share.onclick();
 assert.equal(shared.length,1);
 const shareEntry=await visit(shared[0].url);
 check(shareEntry,'native');
 assert.equal(new URLSearchParams(new URL(shareEntry.play.href).searchParams.get('referrer')).get('utm_content'),'ja');
 for(const id of ['ios','play'])assert.ok(!shareEntry[id].href.includes(encode(94)));
 for(const id of ['lang','alternate'])check(await visit(shareEntry[id].href),'native');
 check(await visit(recipient.link.value),'link');
 check(await visit('?via=share#bad'),'home');
 check(await visit('?lang=ja&via=share'),'home_ja');
 check(await visit(x+'&via=share'),'x');
 const manualAfterShare=await visit(shared[0].url);
 manualAfterShare.code.value=encode(45);
 manualAfterShare.join.onsubmit({preventDefault(){}});
 check(manualAfterShare,'code');
 check(await visit(manualAfterShare.lang.href),'code');
 for(const locale of Object.keys(messages)){
  const sender=await visit('?lang='+locale+'&private=ignore&utm_source=x&utm_medium=organic_social&utm_campaign=shu11');
  sender.score.valueAsNumber=0;
  sender.create.onsubmit({preventDefault(){}});
  await sender.share.onclick();
  const address=new URL(shared.at(-1).url);
  assert.equal(address.hash,'#'+encode(0));
  assert.equal(address.searchParams.get('via'),'share');
  assert.equal(address.pathname,locale==='zh'?'/duel/':'/duel/'+locale+'/');
  assert.ok(!address.href.includes('private') && !address.href.includes('utm_'));
  const receiver=await visit(address.href);
  check(receiver,'native');
  assert.match(receiver.target.textContent,/0%/);
  assert.equal(new URL(receiver.ios.href).pathname,'/app/id6820594185');
  assert.equal(new URL(receiver.play.href).searchParams.get('id'),'com.studjo.sanguocats');
 }
}finally{
 if(originalNavigator)Object.defineProperty(globalThis,'navigator',originalNavigator);
 else delete globalThis.navigator;
}
console.log('Japanese comparison, source preservation, share gesture, cancel and fallback passed');

for(const prefix of ['?via=game','?lang=en&via=game']){
 for(let score=0;score<=100;score++){
  const game=await visit(prefix+'#'+encode(score));
  check(game,'game');
  assert.ok(game.target.textContent.includes(score+'%'));
  for(const id of ['ios','play'])assert.ok(!game[id].href.includes(encode(score)));
  if(score!==80)continue;
  const switches=[game.lang.href,game.alternate.href];
  game.score.valueAsNumber=90;
  game.create.onsubmit({preventDefault(){}});
  assert.equal(new URL(game.link.value).searchParams.has('via'),false);
  check(await visit(game.link.value),'link');
  for(const url of switches)check(await visit(url),"game");
  const manual=await visit(prefix+'#'+encode(score));
  manual.code.value=encode(91);
  manual.join.onsubmit({preventDefault(){}});
  check(manual,'code');
  check(await visit(manual.lang.href),'code');
 }
 check(await visit(prefix+'#bad'),'home');
 check(await visit(prefix),'home');
}
console.log('In-game links, 202 score/locale cases, manual overrides and forwarded scores passed');

import {messages} from '../duel/messages.mjs';
const locales=JSON.parse(readFileSync(new URL('locales.json',import.meta.url),'utf8'));
assert.equal(Object.keys(messages).length,8);
assert.ok(page.indexOf('id="route"')>page.indexOf('id="copyMessage"') && page.indexOf('id="route"')<page.indexOf('id="join"'));
for(const [lang,copy] of Object.entries(messages)){
 const meta=locales[lang==='zh'?'zh-hant':lang];
 const home=readFileSync(new URL('..'+meta.path+'index.html',import.meta.url),'utf8');
 const route='/duel/'+(lang==='zh'?'':lang+'/');
 assert.ok(home.includes('href="'+route+'"'),lang);
 const entry=await visit(route);
 const direct=['zh','en'].includes(lang)?'home':'home_'+lang.replace('-','_');
 check(entry,direct);
 assert.equal(entry.home.href,meta.path);
 assert.equal(document.documentElement.lang,meta.lang);
 assert.equal(new URL(entry.play.href).searchParams.get('hl'),meta.play_language);
 for(const key of Object.keys(messages.zh))assert.ok(copy[key]?.trim(),lang+' '+key);
 check(await visit('?lang='+lang+'&via=game#bad'),direct);
 const game=await visit('?lang='+lang+'&via=game#'+encode(80));
 check(game,'game');
 assert.equal(game.hint.textContent,copy.high);
 for(const [score,key] of [[80,'tie'],[79,'behind'],[82,'ahead']]){
  game.score.valueAsNumber=score;
  game.create.onsubmit({preventDefault(){}});
  assert.equal(game.out.hidden,false);
  assert.equal(game.nextStage.textContent,copy.nextStage);
  assert.match(game.nextStage.textContent,/1-2$/);
  assert.equal(game.routeTip.textContent,copy.routeTip);
  assert.match(game.routeTip.textContent,/ · /);
  assert.ok(!game.message.value.includes(copy.routeTip));
  assert.ok(game.result.textContent.startsWith(copy[key].replace('{n}',Math.abs(score-80))));
 }
 const links=['lang','alternate','third','fourth','fifth','sixth','seventh'];
 const gamePaths=links.map(id=>game[id].href);
 game.code.value=encode(79);
 game.join.onsubmit({preventDefault(){}});
 const targets=new Set();
 for(const [i,id] of links.entries()){
  const next=new URL(game[id].href,location.href).pathname.split('/')[2]||'zh';
  targets.add(next);
  assert.equal(game[id].textContent,messages[next].label);
  const switched=await visit(gamePaths[i]);
  check(switched,'game');
  assert.equal(switched.target.textContent,messages[next].friend+'80%');
  const manual=await visit(game[id].href);
  check(manual,'code');
  assert.equal(manual.hint.textContent,messages[next].low);
  assert.equal(manual.target.textContent,messages[next].friend+'79%');
 }
 assert.deepEqual(targets,new Set(Object.keys(messages).filter(k=>k!==lang)));
}
assert.equal((await visit('?lang=constructor')).home.href,'/');
console.log('Eight landing pages and 56 switches for both game and manual scores passed');

try {
 const writes=[];
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
  share:async payload=>shared.push(payload),clipboard:{writeText:async value=>writes.push(value)}
 }});
 for(const locale of Object.keys(messages))for(const score of [0,1,83,100]){
  const f=await visit('?lang='+locale+'&private=ignore');
  f.score.valueAsNumber=score;
  f.create.onsubmit({preventDefault(){}});
  await f.share.onclick();
  const {title,text,url}=shared.at(-1);
  assert.ok(text.includes(score+'%') && text.includes(encode(score)));
  assert.doesNotMatch(text,/ignore|[{}]/);
  await f.copyMessage.onclick();
  assert.equal(writes.at(-1),text+'\n'+f.link.value);
  await f.copy.onclick();
  assert.equal(writes.at(-1),f.link.value);
  f.score.oninput();
  const count=writes.length;
  await f.copyMessage.onclick();
  assert.equal(writes.length,count);
  const r=await visit('?lang=en');
  for(const payload of [title+'\n'+text+'\n'+url,title+url+text,url+' '+title+' '+text,
    title+text+url.split('#')[0],text,url+'\n'+text,url.split('#')[0]+text,text+' '+url,text+url.split('#')[0],f.message.value.replaceAll('\n','')]){
   r.code.value=payload;
   r.join.onsubmit({preventDefault(){}});
   check(r,'code');
   assert.equal(r.code.value,encode(score));
  }
  for(const bad of [title+title+text+url,title+'x'+text+url,title+text+url+' https://example.org/',
    title+text+url.replace(encode(score),encode(22)),url.replace(encode(score),encode(22))+text,url.replace('https','ht tps')+text,text+url.replace('https','ht tps'),text+encode(22),text+url.split('#')[0]+'#'+encode(22),text+' https://example.org/',text+'SHU-', 'ABCD1234ABCD1234']){
   r.code.value=bad;
   r.join.onsubmit({preventDefault(){}});
   assert.equal(r.code.value,'');
  }
 }
 delete navigator.clipboard;
 const f=await visit('?lang=en');
 f.score.valueAsNumber=83;
 f.create.onsubmit({preventDefault(){}});
 await f.copyMessage.onclick();
 assert.ok(!f.message.hidden && f.message.selected && f.message.focused);
 assert.equal(f.copyMessage.textContent,messages.en.manualMessage);
 f.score.valueAsNumber=100;
 f.create.onsubmit({preventDefault(){}});
 assert.ok(f.message.hidden && !f.message.value.includes(encode(83)));
}finally{
 if(originalNavigator)Object.defineProperty(globalThis,'navigator',originalNavigator);
 else delete globalThis.navigator;
}
console.log('Eight-language invitation, stripped fragment, clipboard denial and conflicting codes passed');

const sitemap=readFileSync(new URL('../sitemap.xml',import.meta.url),'utf8');
for(const [key,m] of Object.entries(messages)){
 const path='/duel/'+(key==='zh'?'':key+'/');
 const html=readFileSync(new URL('..'+path+'index.html',import.meta.url),'utf8');
 const canonical='https://tuichengsanguo.com'+path;
 assert.ok(sitemap.includes('<loc>'+canonical+'</loc>'));
 assert.ok(html.includes('<html lang="'+m.locale+'">'));
 assert.ok(html.includes('rel="canonical" href="'+canonical+'"'));
 assert.ok(html.includes('property="og:title" content="'+m.home+' · '+m.title+'"'));
 assert.ok(html.includes('property="og:description" content="'+m.headline+' '+m.start+' '+m.tell+'"'));
 assert.equal(html.match(/rel="alternate"/g).length,9);
 assert.ok(html.includes('src="/duel/challenge.mjs?'));
 const fields=await visit(path);
 assert.equal(document.documentElement.lang,m.locale);
 const original='https://tuichengsanguo.com/duel/'+(key==='zh'?'':'?lang='+key);
 for(const suffix of ['',key==='zh'?'?via=share':'&via=share']){
  fields.code.value=m.message.replace('{score}',83).replace('{code}',encode(83))+'\n'+original+suffix+'#'+encode(83);
  fields.join.onsubmit({preventDefault(){}});
  check(fields,'code');
  assert.match(fields.target.textContent,/83%/);
 }
}
console.log('8 static previews, sitemap entries and 16 previous-format messages passed');

for(const key of Object.keys(messages)){
 const path='/duel/'+(key==='zh'?'':key+'/')+'?via=invite';
 const f=await visit(path+'&private=secret');
 for(const landing of [f,await visit(f.lang.href),await visit(path+'#bad')]){
  assert.equal(new URL(landing.ios.href).searchParams.get('ct'),'intl18_friend_invite');
  const play=new URLSearchParams(new URL(landing.play.href).searchParams.get('referrer'));
  assert.equal(play.get('utm_campaign'),'intl18_friend_invite');
  assert.equal(play.get('utm_source'),'friend');
  assert.equal(play.get('utm_medium'),'referral');
  assert.ok(landing.home.href.endsWith('?via=invite'));
  for(const id of ['ios','play','lang','home'])assert.ok(!landing[id].href.includes('secret'));
 }
 const sender=await visit(path);
 sender.score.valueAsNumber=78;
 sender.create.onsubmit({preventDefault(){}});
 assert.ok(!sender.link.value.includes('invite'));
 check(await visit(sender.link.value),'link');
 check(await visit(path+'#'+encode(50)),'link');
 const receiver=await visit(path);
 receiver.code.value=encode(70);
 receiver.join.onsubmit({preventDefault(){}});
 check(receiver,'code');
 assert.ok(!receiver.home.href.includes('invite'));
 check(await visit(receiver.lang.href),'code');
}
for(const suffix of ['&via=invite','&entry=code','&utm_source=x'])check(await visit('?via=invite'+suffix),'home');
console.log('Invite attribution across eight challenge pages, language changes and score precedence passed');

for(const path of ['/duel/','/duel/en/','/duel/?lang=ja','/duel/pt-br/']){
 const r=await visit('/duel/ko/');
 const base=new URL(path,'https://tuichengsanguo.com');
 for(const via of ['','share','game']){
  if(via)base.searchParams.set('via',via);
  for(const n of [0,80,100]){
   base.hash=encode(n);
   r.code.value=base.href;
   r.join.onsubmit({preventDefault(){}});
   assert.equal(r.code.value,encode(n));
   check(r,'code');
  }
 }
 const manual=base.href.replace('via=game','entry=code');
 r.code.value=manual;
 r.join.onsubmit({preventDefault(){}});
 assert.equal(r.code.value,encode(100));
 check(r,'code');
 for(const bad of [manual.replace('entry=code','entry=code&entry=code'),
  manual.replace('entry=code','entry=code&token=test'),manual.replace('.com/','.com.example/'),
  manual.replace('entry=code','entry=code&via=game'),base.href.replace('https:', 'http:'),base.href.replace('.com/','.com.example/'),
  base.href.replace('/duel/','/other/'),base.href.replace('via=game','via=game&token=test'),
  base.href+'#'+encode(1),base.href.split('#')[0],base.href.slice(0,-1)+'!']){
  r.code.value=bad;
  r.join.onsubmit({preventDefault(){}});
  assert.equal(r.code.value,'');
 }
}
console.log('Canonical pasted URLs including game and system share, plus malformed inputs passed');

try {
 const writes=[];
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
  clipboard:{writeText:async text=>writes.push(text)}
 }});
 for(const [lang,m] of Object.entries(messages)){
  const path='/duel/'+(lang==='zh'?'':lang+'/');
  const f=await visit(path+'?via=game&ignored=private#'+encode(99));
  f.out.hidden=true;
  f.score.valueAsNumber=91;
  const n=writes.length;
  await f.quick.onclick();
  assert.equal(writes.length,n+1);
  assert.equal(writes[n],m.rally+'\nhttps://tuichengsanguo.com'+path+'?via=goal');
  assert.match(writes[n],/80%/);
  assert.doesNotMatch(writes[n],/SHU-|99|91|private|#/);
  assert.equal(f.quick.textContent,m.copied);
  assert.equal(f.score.valueAsNumber,91);
  check(f,'game');
  const recipient=await visit(path+'?via=goal');
  assert.equal(recipient.target.textContent,m.goal);
  check(recipient,'goal');
  const switchURL=recipient.lang.href;
  recipient.code.value=encode(22);
  recipient.join.onsubmit({preventDefault(){}});
  check(recipient,'code');
  check(await visit(switchURL),'goal');
  check(await visit(path+'?via=goal#'+encode(72)),'link');
 }
 navigator.clipboard.writeText=async()=>{throw new Error('blocked')};
 const manual=await visit('/duel/');
 await manual.quick.onclick();
 assert.ok(manual.quickText.selected && manual.quickText.focused && !manual.quickText.hidden);
 assert.equal(manual.quick.textContent,messages.zh.manualMessage);
} finally {
 if(originalNavigator)Object.defineProperty(globalThis,'navigator',originalNavigator);
 else delete globalThis.navigator;
}
console.log('Eight open challenges, clean links, separate store attribution and manual fallback passed');

// A goal has no sender score. Pasting one replaces stale comparisons without
// turning 80 into the friend's result or forwarding the original campaign.
for(const [sender,source] of Object.entries(messages)){
 const url='https://tuichengsanguo.com/duel/'+(sender==='zh'?'':sender+'/')+'?via=goal';
 const heading=source.home+' · '+source.title;
 for(const [receiver,local] of Object.entries(messages)){
  const path='/duel/'+(receiver==='zh'?'':receiver+'/');
  const f=await visit(path+'?via=invite#'+encode(42));
  for(const value of [heading+'\n'+source.rally+'\n'+url,heading+url+source.rally,url+heading+source.rally,
      url,url+'\n'+source.rally,url+source.rally,source.rally+'\n'+url,source.rally+url]){
   f.code.value=value;
   f.join.onsubmit({preventDefault(){}});
   check(f,'goal');
   assert.equal(f.target.textContent,local.goal);
   assert.equal(f.hint.textContent,local.low);
   assert.equal(f.code.value,'');
   assert.ok(f.out.hidden && f.hint.focused);
   assert.ok(f.lang.href.endsWith('?via=goal'));
   f.score.valueAsNumber=85;
   f.create.onsubmit({preventDefault(){}});
   assert.equal(f.result.textContent,local.mine+' '+encode(85));
  }
  f.code.value=encode(53);
  f.join.onsubmit({preventDefault(){}});
  check(f,'code');
  assert.equal(f.target.textContent,local.friend+'53%');
 }
 for(const value of [heading+url,heading+heading+source.rally+url,heading+source.rally+url+'&private=x',
     url+'#'+encode(99),url+'&private=x',url.replace('.com','.com.example'),
     source.rally.replace('80','90')+'\n'+url,source.rally,url+'?via=goal']){
  const f=await visit('/duel/');
  f.code.value=value;
  f.join.onsubmit({preventDefault(){}});
  check(f,'home');
  assert.equal(f.hint.textContent,messages.zh.invalid);
 }
}
console.log('8×8 cross-language goal pastes, comparison resets, and malformed invitations passed');

for(const [lang,copy] of Object.entries(messages)){
 const path=lang==='zh'?'/duel/':'/duel/'+lang+'/';
 const generic=await visit(path);
 assert(!generic.how.textContent.includes('16'));
 const f=await visit(path+'?via=invite');
 assert.match(f.how.textContent,/SHU-/);
 assert.match(f.how.textContent,/16/);
 for(const input of ['AB01-2345-6789-CDEF','AB0123456789CDEF','https://tuichengsanguo.com/?via=invite 邀請 AB01-2345-6789-CDEF']){
  f.code.value=input;
  f.join.onsubmit({preventDefault(){}});
  assert.equal(f.code.value,'');
  assert.equal(f.hint.textContent,copy.inviteHelp);
  assert(f.out.hidden);
  assert.equal(new URL(f.ios.href).searchParams.get('ct'),'intl18_friend_invite');
  assert.equal(new URLSearchParams(new URL(f.play.href).searchParams.get('referrer')).get('utm_campaign'),'intl18_friend_invite');
  for(const link of [f.home,f.ios,f.play,f.lang])assert(!link.href.includes('AB01'));
 }
 f.code.value=encode(81);
 f.join.onsubmit({preventDefault(){}});
 check(f,'code');
 assert.equal(f.hint.textContent,copy.high);
 assert.equal(f.target.textContent,copy.friend+'81%');
}
console.log('Eight invite handoffs discard private codes and still accept score challenges');

const redditQuery='utm_source=reddit&utm_medium=organic_social&utm_campaign=shu11';
for(const locale of ['zh','en','ja','zh-hans','ko','es','th','pt-br']){
 const path='?lang='+locale+'&'+redditQuery;
 const post=await visit(path+'&private=ignore');
 check(post,'reddit');
 const ref=new URLSearchParams(new URL(post.play.href).searchParams.get('referrer'));
 assert.equal(ref.get('utm_source'),'reddit');
 assert.equal(ref.get('utm_medium'),'organic_social');
 assert.equal(ref.get('utm_content'),locale);
 assert.equal(post.home.href.split('?')[1],redditQuery);
 const switched=post.lang.href;
 post.score.valueAsNumber=80;
 post.create.onsubmit({preventDefault(){}});
 assert.equal(new URL(post.link.value).search,'');
 const forwarded=post.link.value;
 post.code.value=encode(80);
 post.join.onsubmit({preventDefault(){}});
 check(post,'code');
 check(await visit(post.lang.href),'code');
 check(await visit(switched),'reddit');
 check(await visit(forwarded),'link');
 check(await visit(path+'#'+encode(80)),'link');
}
for(const query of [redditQuery+'&utm_source=x',redditQuery.replace('organic_social','referral'),redditQuery.replace('reddit','unknown')])
 check(await visit('?'+query),'home');
console.log('Reddit Shu challenge, eight locales, manual and forwarded scores passed');

try {
 let calls=0,finish;
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
  canShare:payload=>!payload.url.includes('#'+encode(50)),
  share:()=>new Promise(resolve=>{calls++;finish=resolve})
 }});
 const f=await visit('/duel/en/');
 const make=n=>{f.score.valueAsNumber=n;f.create.onsubmit({preventDefault(){}})};
 make(50);
 assert.equal(f.share.hidden,true);
 await f.share.onclick();
 assert.equal(calls,0);
 make(51);
 assert.equal(f.share.hidden,false);
 const pending=f.share.onclick();
 assert.equal(f.share.disabled,true);
 await f.share.onclick();
 assert.equal(calls,1);
 finish();
 await pending;
 assert.equal(f.share.disabled,false);
 navigator.canShare=()=>{throw Error('unsupported')};
 const broken=await visit('/duel/');
 broken.score.valueAsNumber=89;
 broken.create.onsubmit({preventDefault(){}});
 assert.ok(broken.share.hidden && broken.quickShare.hidden && !broken.out.hidden && !broken.quick.hidden);
 assert.ok(broken.message.value.includes(encode(89)));
} finally {
 if(originalNavigator)Object.defineProperty(globalThis,'navigator',originalNavigator);
 else delete globalThis.navigator;
}
console.log('Score-specific sharing, double tap and unavailable picker fallback passed');
