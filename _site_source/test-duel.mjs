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
 const fields=Object.fromEntries([...page.matchAll(/id="([^"]+)"(?: href="([^"]+)")?/g)].map(([,id,href])=>[id,{focus(){this.focused=true},href:href?.replaceAll('&amp;','&')}]));
 globalThis.document={documentElement:{},getElementById:id=>fields[id]};
 globalThis.location=new URL(path,'https://tuichengsanguo.com/duel/');
 globalThis.history={replaceState(){}};
 globalThis.window={addEventListener(){}};
 await import('../duel/duel.mjs?test='+run++);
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
assert.equal(social.link.value,'https://tuichengsanguo.com/duel/?lang=en#'+encode(75));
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
