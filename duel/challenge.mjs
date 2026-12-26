import {registeredCampaign} from '../assets/attribution.mjs?v=6';
import {messages} from './messages.mjs?v=12';
import {decode,encode} from './code.mjs';
const el=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const route=key=>key==='zh'?'/duel/':'/duel/'+key+'/';
const selected=query.get('lang')??location.pathname.split('/')[2];
const lang=Object.hasOwn(messages,selected)?selected:'zh';
const copy=messages[lang];
const hit=registeredCampaign(query);
const fromInvite=hit?.search==='via=invite';
let rally=!hit && !location.hash && query.get('via')==='goal';
const direct=hit?'campaign':['zh','en'].includes(lang)?'home':'home_'+lang.replace('-','_');
const socialParams=()=>rally?'&via=goal':hit?'&'+hit.search:'';
for(const key of ['home','share','stage','headline','start','intro','how','invite','accept','respond','tell','camp','make','copyMessage','copy','nextStage','routeTip','disclaimer']){
 el(key).textContent=copy[key];
}
// Explain the two formats from the landing route alone. Never inspect or
// store a private invite code to decide whether to show this guidance.
if(fromInvite)el('how').textContent=copy.inviteHelp;
document.documentElement.lang=copy.locale;
document.title=copy.home+' · '+copy.title;
el('code').placeholder=encode(80);
el('current').textContent=copy.label;
const alternatives=Object.keys(messages).filter(key=>key!==lang);
function languages(extra) {
 alternatives.forEach((key,i)=>{
  const link=el(['lang','alternate','third','fourth','fifth','sixth','seventh'][i]);
  link.textContent=messages[key].label;
  link.lang=link.hreflang=messages[key].locale;
  link.href=route(key)+extra.replace(/^&/,'?');
 });
}
languages(socialParams());
const goal=copy.goal;
el('target').textContent=goal;
let target=null;
function attribute(kind){
 const attributed=kind==='campaign';
 const tag=attributed?hit.tag:'intl18_duel_'+kind;
 const back=attributed?hit.search:kind.startsWith('home')?'':'via=duel_'+kind;
 el('home').href=(lang==='zh'?'/':'/'+lang+'/')+(back?'?'+back:'');
 const apple=new URL(el('ios').href);
 apple.searchParams.set('ct',tag);
 el('ios').href=apple.href;
 const play=new URL(el('play').href);
 play.searchParams.set('hl',copy.play);
 play.searchParams.set('referrer',new URLSearchParams({...(attributed?hit.params:{utm_source:'duel',utm_medium:kind.startsWith('home')?'web':'referral'}),utm_campaign:tag,utm_content:lang}).toString());
 el('play').href=play.href;
}
function accept(value,kind='link') {
 target=decode(value);
 const open=kind==='goal';
 if(open)rally=true;
 attribute(target===null?(rally?'goal':direct):kind);
 el('out').hidden=true;
 el('code').value=target===null?'':encode(target);
 el('target').textContent=target===null?goal:copy.friend+target+'%';
 el('hint').textContent=open?copy.low:target===null?(fromInvite?copy.inviteHelp:copy.invalid):target>=80?copy.high:copy.low;
 const hash=target===null?'':'#'+encode(target);
 // Rebuild from known labels so reload and language changes agree.
 // Never copy unrelated query parameters or an earlier campaign into a score.
 const entry=target===null?socialParams():kind==='code'?'&entry=code':
  kind==='native'?'&via=share':kind==='game'?'&via=game':'';
 history.replaceState(null,'',route(lang)+entry.replace(/^&/,'?')+hash);
 languages(entry+hash);
}
if(location.hash)accept(location.hash.slice(1),query.get('entry')==='code'?'code':query.get('via')==='share'?'native':query.get('via')==='game'?'game':'link');
else {
 attribute(rally?'goal':direct);
 if(rally)el('hint').textContent=copy.low;
}
window.addEventListener('hashchange',()=>accept(location.hash.slice(1)));
function invitation(template,score){
 return template.message.replace('{score}',score).replace('{code}',encode(score));
}
// Only recognize our own complete invitation text. Never follow a pasted URL.
function goalURL(key){
 return 'https://tuichengsanguo.com'+route(key)+'?via=goal';
}
// A share target can include the page title before the message or after
// a leading URL. Accept it once, only in the sender's language. Never
// strip arbitrary prefixes or normalize whitespace inside the URL.
function matchesShare(input,template,link,body,normalize=value=>value){
 const title=template.home+' · '+template.title;
 const same=value=>normalize(value.trim())===normalize(body);
 const matches=value=>(value.startsWith(link) && same(value.slice(link.length))) ||
                      (value.endsWith(link) && same(value.slice(0,-link.length)));
 if(matches(input))return true;
 if(input.startsWith(title) && matches(input.slice(title.length).trimStart()))return true;
 if(!input.startsWith(link))return false;
 const rest=input.slice(link.length).trimStart();
 return rest.startsWith(title) && same(rest.slice(title.length));
}
function pastedGoal(input){
 for(const [key,template] of Object.entries(messages)){
  const url=goalURL(key);
  if(input===url || matchesShare(input,template,url,template.rally))return true;
 }
 return false;
}
function pastedCode(value){
 const input=value.trim();
 if(input.length>600)return '';
 const code=input.match(/SHU-\d{3}-[0-9A-U]/i)?.[0]||'';
 const score=decode(code);
 if(score===null)return '';
 if(input.toUpperCase()===encode(score))return code;
 for(const [key,template] of Object.entries(messages)){
  // Single-line inputs strip line breaks when pasting.
  const compact=text=>text.replace(/\s+/g,'');
  const text=compact(invitation(template,score));
  if(compact(input)===text)return code;
  for(const path of new Set(['/duel/',route(key)])){
   const url=new URL(path,location.origin);
   if(path==='/duel/' && key!=='zh')url.searchParams.set('lang',key);
   const manual=new URL(url);
   manual.searchParams.set('entry','code');
   if(input===manual.href+'#'+encode(score))return code;
   for(const via of ['', 'share', 'game']){
    if(via)url.searchParams.set('via',via);
    // Match only links the site or game can generate. Never navigate to pasted input.
    if(input===url.href+'#'+encode(score))return code;
    if(via==='game')continue;
    // Some share targets put the URL first or strip the fragment.
    // Ignore spacing in the localized prose only, never inside the URL.
    for(const link of [url.href,url.href+'#'+encode(score)]){
     if(matchesShare(input,template,link,text,compact))return code;
    }
   }
  }
 }
 return '';
}
el('join').onsubmit=e=>{
 e.preventDefault();
 const input=el('code').value.trim();
 if(input.length<=600 && pastedGoal(input))accept('','goal');
 else accept(pastedCode(input),'code');
 el('hint').focus();
};
el('score').oninput=()=>{el('out').hidden=true};
let scoreShare;
function supported(payload){
 try {return typeof navigator.share==='function' && (!navigator.canShare || navigator.canShare(payload))}
 catch {return false}
}
el('create').onsubmit=e=>{
 e.preventDefault();
 const score=el('score').valueAsNumber;
 const code=encode(score);
 const url=new URL(route(lang),location.origin);
 url.hash=code;
 el('link').value=url.href;
 url.searchParams.set('via','share');
 scoreShare={title:document.title,text:invitation(copy,score),url:url.href};
 el('share').hidden=!supported(scoreShare);
 const delta=score-target;
 const result=target===null?'':(delta===0?copy.tie:delta>0?copy.ahead:copy.behind).replace('{n}',Math.abs(delta))+' ';
 el('result').textContent=result+copy.mine+' '+code;
 el('copy').textContent=copy.copy;
 el('copyMessage').textContent=copy.copyMessage;
 el('message').hidden=true;
 el('message').value=invitation(copy,score)+'\n'+el('link').value;
 el('out').hidden=false;
 el('result').focus();
};
function copyField(button,field,manual,available=()=>!el('out').hidden){
 el(button).onclick=async()=>{
  const value=el(field).value;
  if(!value||!available())return;
  const current=()=>available() && el(field).value===value;
  try {
   await navigator.clipboard.writeText(value);
   if(current())el(button).textContent=copy.copied;
  }catch{
   if(!current())return;
   el(field).hidden=false;
   el(field).focus();
   el(field).select();
   el(button).textContent=manual;
  }
 };
}
copyField('copy','link',copy.manual);
copyField('copyMessage','message',copy.manualMessage);

// An open target is not a player's result. Never forward the current
// fragment, account, campaign query or the score typed into the form.
el('quick').textContent=copy.quick;
el('quick').hidden=false;
el('quickText').value=copy.rally+'\n'+goalURL(lang);
copyField('quick','quickText',copy.manualMessage,()=>true);

// A player gesture opens the OS picker. Never send or count a share automatically.
if(typeof globalThis.navigator?.share==='function'){
 const quickShare=el('quickShare');
 // Use the same public challenge URL as the clipboard invitation. A
 // resolved picker promise is not proof that a friend received anything.
 const openGoal={title:document.title,text:copy.rally,url:goalURL(lang)};
 if(quickShare)quickShare.hidden=true;
 if(quickShare && supported(openGoal)){
  quickShare.textContent=copy.quickShare;
  quickShare.hidden=false;
  quickShare.onclick=async()=>{
   if(quickShare.disabled)return;
   quickShare.disabled=true;
   try {await navigator.share(openGoal)}
   catch(error){
    if(error?.name!=='AbortError'){
     quickShare.hidden=true;
     el('quick').focus();
    }
   }finally{quickShare.disabled=false}
  };
 }
 const button=el('share');
 button.hidden=false;
 button.onclick=async()=>{
  if(button.disabled || button.hidden || !scoreShare || el('out').hidden)return;
  const payload=scoreShare;
  button.disabled=true;
  try {await navigator.share(payload)}
  catch(error){
   if(error?.name!=='AbortError' && payload===scoreShare && !el('out').hidden){
    button.hidden=true;
    el('copy').focus();
   }
  }finally{button.disabled=false}
 };
}

const menu=el('languageMenu');
window.addEventListener('keydown',event=>{
 if(event.key==='Escape' && menu.open){menu.open=false;el('current').focus()}
});
window.addEventListener('click',event=>{
 if(menu.open && !menu.contains(event.target))menu.open=false;
});
