import {decode,encode} from './code.mjs';
const el=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const en=query.get('lang')==='en';
const fromX=query.get('utm_source')==='x' && query.get('utm_medium')==='organic_social'
 && query.get('utm_campaign')==='shu11';
const direct=fromX?'x':'home';
const socialParams=fromX?'&utm_source=x&utm_medium=organic_social&utm_campaign=shu11':'';
const t=(zh,eng)=>en?eng:zh;
const copy={
 home:['推城三國','Tuicheng Sanguo'],lang:['English','繁體中文'],stage:['蜀軍 · 1-1 涿郡起義','SHU · STAGE 1-1'],
 headline:['能守住幾成營寨？','Can you hold the line?'],
 start:['免費下載《推城三國》，選蜀軍打贏 1-1。','Download Tuicheng Sanguo for free. Pick Shu and win stage 1-1.'],
 intro:['有好友戰帖碼？','Have a friend’s code?'],
 how:['輸入戰帖碼，查看好友的守城成績和出兵提示。','Enter a code to see your friend’s score and a tactical tip.'],
 invite:['戰帖碼','Challenge code'],accept:['接戰','Accept'],
 respond:['發出你的戰帖','Challenge a friend'],
 tell:['填入勝利畫面的營寨剩餘百分比，就能分享你的紀錄。','Enter the camp health shown on your victory screen to share your score.'],
 camp:['營寨剩餘（%）','Camp health left (%)'],make:['產生戰帖','Create link'],copy:['複製挑戰連結','Copy challenge link'],
 disclaimer:['成績由玩家自行填寫，只供好友比拚。戰帖不含個人資料，不會發放遊戲道具。','Scores are self-reported. Links contain no personal details. No in-game items are awarded.']
};
for(const [key,pair] of Object.entries(copy)) el(key).textContent=t(...pair);
document.documentElement.lang=t('zh-Hant','en');
document.title=t('推城三國 · 蜀軍戰帖','Tuicheng Sanguo · Shu Challenge');
el('home').href=t('/','/en/');
el('code').placeholder=encode(80);
el('lang').href=t('?lang=en','?lang=zh')+socialParams;
const goal=t('挑戰目標 80%','Target: 80%');
el('target').textContent=goal;
let target=null;
function attribute(kind){
 const tag='intl18_duel_'+kind;
 const apple=new URL(el('ios').href);
 apple.searchParams.set('ct',tag);
 el('ios').href=apple.href;
 const play=new URL(el('play').href);
 play.searchParams.set('referrer',new URLSearchParams({utm_source:kind==='x'?'x':'duel',utm_medium:kind==='x'?'organic_social':kind==='home'?'web':'referral',utm_campaign:tag}).toString());
 el('play').href=play.href;
}
function accept(value,kind='link') {
 target=decode(value);
 attribute(target===null?direct:kind);
 el('out').hidden=true;
 el('code').value=target===null?'':encode(target);
 el('target').textContent=target===null?goal:t('好友守住 ','Friend held ')+target+'%';
 el('hint').textContent=target===null?t('請確認完整戰帖碼。','Check your code and try again.'):
   target>=80?t('試試滿血通關。約 40 秒後黃巾兵會更密集，提前留糧補前排。','Try for 100%. More Yellow Turbans arrive around 40 seconds in. Save supplies to reinforce your front line.'):
   t('先升一級糧倉，再派張飛頂住前排的黃巾兵。','Upgrade the granary once, then send Zhang Fei to hold off the Yellow Turbans.');
 const hash=target===null?'':'#'+encode(target);
 const current=new URL(location.href);
 const manual=target!==null && kind==='code';
 if(manual)current.searchParams.set('entry','code');
 else current.searchParams.delete('entry');
 history.replaceState(null,'',current.pathname+current.search+hash);
 el('lang').href=t('?lang=en','?lang=zh')+(manual?'&entry=code':'')+(target===null?socialParams:'')+hash;
}
if(location.hash)accept(location.hash.slice(1),query.get('entry')==='code'?'code':'link');
else attribute(direct);
window.addEventListener('hashchange',()=>accept(location.hash.slice(1)));
el('join').onsubmit=e=>{e.preventDefault();accept(el('code').value,'code');el('hint').focus()};
el('score').oninput=()=>{el('out').hidden=true};
el('create').onsubmit=e=>{
 e.preventDefault();
 const score=el('score').valueAsNumber;
 const code=encode(score);
 const url=new URL('/duel/',location.origin);
 if(en)url.searchParams.set('lang','en');
 url.hash=code;
 el('link').value=url.href;
 const delta=score-target;
 const result=target===null?'':delta===0?t('平手！','A tie! '):delta>0?t('領先 ','Ahead by ')+delta+t(' 個百分點。',' points. '):t('還差 ','Behind by ')+(-delta)+t(' 個百分點。',' points. ');
 el('result').textContent=result+t('我的戰帖碼 ','My code ')+code;
 el('copy').textContent=t(...copy.copy);
 el('out').hidden=false;
 el('result').focus();
};
el('copy').onclick=async()=>{
 try {await navigator.clipboard.writeText(el('link').value);el('copy').textContent=t('已複製','Copied')}
 catch {el('link').select();el('copy').textContent=t('請手動複製','Copy selection manually')}
};
