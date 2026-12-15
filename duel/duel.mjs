import {decode,encode} from './code.mjs';
const el=id=>document.getElementById(id);
const en=new URLSearchParams(location.search).get('lang')==='en';
const t=(zh,eng)=>en?eng:zh;
const copy={
 home:['推城三國','Tuicheng Sanguo'],lang:['English','繁體中文'],stage:['蜀軍 · 1-1 桃園結義','SHU · STAGE 1-1'],
 headline:['能守住幾成營寨？','Can you hold the line?'],
 intro:['接下好友戰帖','Take a friend’s challenge'],
 how:['輸入戰帖碼，查看好友的守城成績和出兵提示。','Enter a code to see your friend’s score and a tactical tip.'],
 invite:['戰帖碼','Challenge code'],accept:['接戰','Accept'],
 respond:['發出你的戰帖','Challenge a friend'],
 tell:['選蜀軍，打贏 1-1。把結算畫面的營寨剩餘百分比填在下方，邀好友挑戰你的紀錄。','Win Shu 1-1. Enter the percentage of camp health left on the victory screen and send your result to a friend.'],
 camp:['營寨剩餘（%）','Camp health left (%)'],make:['產生戰帖','Create link'],copy:['複製挑戰連結','Copy challenge link'],
 disclaimer:['成績由玩家自行填寫，只供好友比拚。戰帖不含個人資料，不會發放遊戲道具。','Scores are self-reported. Links contain no personal details. No in-game items are awarded.']
};
for(const [key,pair] of Object.entries(copy)) el(key).textContent=t(...pair);
document.documentElement.lang=t('zh-Hant','en');
document.title=t('推城三國 · 蜀軍戰帖','Tuicheng Sanguo · Shu Challenge');
el('home').href=t('/','/en/');
el('code').placeholder=encode(80);
let target=null;
function attribute(kind){
 const tag='intl18_duel_'+kind;
 const apple=new URL(el('ios').href);
 apple.searchParams.set('ct',tag);
 el('ios').href=apple.href;
 const play=new URL(el('play').href);
 play.searchParams.set('referrer',new URLSearchParams({utm_source:'duel',utm_medium:kind==='home'?'web':'referral',utm_campaign:tag}).toString());
 el('play').href=play.href;
}
function accept(value,kind='link') {
 target=decode(value);
 attribute(target===null?'home':kind);
 el('out').hidden=true;
 el('code').value=target===null?'':encode(target);
 el('target').textContent=target===null?'':t('好友守住 ','Friend held ')+target+'%';
 el('hint').textContent=target===null?t('請確認完整戰帖碼。','Check your code and try again.'):
   target>=80?t('挑戰滿血通關。留一隊槍兵的糧，等騎兵出現再派上場。','Aim for a perfect defense. Keep supplies for spearmen until cavalry appear.'):
   t('先守再推。點糧倉增加產量，武將卡變金色時點擊施放奧義。','Build up supplies first. Upgrade your granary and tap a golden general card to unleash an Ultimate.');
 const hash=target===null?'':'#'+encode(target);
 history.replaceState(null,'',location.pathname+location.search+hash);
 el('lang').href=t('?lang=en','?lang=zh')+hash;
}
if(location.hash)accept(location.hash.slice(1));
window.addEventListener('hashchange',()=>accept(location.hash.slice(1)));
el('join').onsubmit=e=>{e.preventDefault();accept(el('code').value,'code')};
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
};
el('copy').onclick=async()=>{
 try {await navigator.clipboard.writeText(el('link').value);el('copy').textContent=t('已複製','Copied')}
 catch {el('link').select();el('copy').textContent=t('請手動複製','Copy selection manually')}
};
