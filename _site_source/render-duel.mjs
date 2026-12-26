// Link unfurlers read HTML without running the game challenge script.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {messages} from '../duel/messages.mjs';
const template=readFileSync(new URL('duel.html',import.meta.url),'utf8');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const path=key=>key==='zh'?'/duel/':'/duel/'+key+'/';
const full=key=>'https://tuichengsanguo.com'+path(key);
const ids=['lang','alternate','third','fourth','fifth','sixth','seventh'];
const entries=Object.entries(messages);
const alternates=entries.map(([k,m])=>`<link rel="alternate" hreflang="${m.locale}" href="${full(k)}">`).join('\n');
for(const [key,m] of entries){
 const title=escape(m.home+' · '+m.title);
 const description=escape(m.headline+' '+m.start+' '+m.tell);
 const meta=`<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${full(key)}">
${alternates}
<link rel="alternate" hreflang="x-default" href="${full('en')}">
<meta property="og:type" content="website">
<meta property="og:url" content="${full(key)}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="https://tuichengsanguo.com/assets/og.jpg">
<meta name="twitter:card" content="summary_large_image">`;
 const links=entries.filter(([k])=>k!==key).map(([k,c],i)=>
  `<a id="${ids[i]}" href="${path(k)}" hreflang="${c.locale}" lang="${c.locale}">${escape(c.label)}</a>`).join('\n');
 let page=template.replace('lang="zh-Hant"', 'lang="'+m.locale+'"').replace('<!-- metadata -->',meta)
  .replace('<!-- languages -->',links).replace('href="/">推城三國', 'href="'+(key==='zh'?'/':'/'+key+'/')+'">'+escape(m.home))
  .replace('id="current">繁體中文','id="current">'+escape(m.label));
 for(const id of ['stage','headline','start','intro','how','invite','accept','respond','tell','camp','make','disclaimer','nextStage','routeTip','copy','copyMessage','share','target']){
  const pattern=new RegExp('(id="'+id+'"[^>]*>)<');
  if(!pattern.test(page))throw Error('Missing '+id);
  page=page.replace(pattern,(_,tag)=>tag+escape(m[id==='target'?'goal':id])+'<');
 }
 if(!['zh','en'].includes(key))page=page.replaceAll('intl18_duel_home','intl18_duel_home_'+key.replace('-','_'));
 page=page.replace('&amp;referrer=', '&amp;hl='+m.play+'&amp;referrer=');
 const dir=new URL('..'+path(key),import.meta.url);
 const dest=new URL('index.html',dir);
 if(process.argv.includes('--check')){
  if(readFileSync(dest,'utf8')!==page)throw Error('Regenerate '+dest.pathname);
 }else{
  mkdirSync(dir,{recursive:true});
  writeFileSync(dest,page);
 }
}
