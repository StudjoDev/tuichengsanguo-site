/* DOM, input and presentation for the offline browser trial. */
(() => {
  'use strict';
  const {Match, STEP, LAST, CAP, cards, units, clamp} = Hulao;
  const $ = id => document.getElementById(id);
  const canvas=$('field'),ctx=canvas.getContext('2d'),game=$('game'),dialog=$('panel');
  const images={},buttons=[...document.querySelectorAll('[data-kind]')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const spriteArt=Sheets.sprites;
  const locked=()=>dialog.open||!loaded;
  let loaded=false,failed=false,match=new Match(),locale='',words,tipUntil=0,override='',lastHint='';
  let clock=0,duelUntil=0,shake=0,particles=[],elapsed=0,frameTime=0;
  const target=GateChallenge.read(location.hash);
  const shareable=GateChallenge.available(Sheets.source,location.origin);
  let best=null,round=0;
  const langTable={
    'zh-Hant':['tw','zh-TW'],'zh-Hans':['zh','zh-CN'],en:['en','en'],ja:['ja','ja'],
    ko:['ko','ko'],es:['es','es'],'pt-BR':['br','pt_BR'],th:['th','th'],
    // The store and trial are localized. The mission still discloses native UI languages.
    vi:['vi','vi'],ms:['ms','ms'],id:['id','id'],
  };
  function language(value) {
    const parts=String(value||'').toLowerCase().split(/[-_]/);
    const base=parts[0];
    // Use written Chinese for Cantonese browsers. Respect an explicit
    // script before falling back to the region, as in the mobile game.
    if(base==='zh'||base==='yue'){
      const script=parts.find(part=>part==='hant'||part==='hans');
      if(script)return script==='hant'?'zh-Hant':'zh-Hans';
      return parts[1]==='cn'||parts[1]==='sg'?'zh-Hans':'zh-Hant';
    }
    if(base==='in')return 'id'; // Legacy Indonesian browser locale.
    if(base==='pt')return 'pt-BR';
    return Object.keys(Translations).find(lang=>base===lang);
  }
  function setLanguage(lang) {
    locale=lang;words=Translations[lang];
    $('language').value=lang;
    document.documentElement.lang=lang;
    document.title=words.title+' · '+words.brand;
    $('languageTag').textContent=words.tag;
    document.querySelectorAll('[data-t]').forEach(el=>el.textContent=words[el.dataset.t]);
    document.querySelectorAll('[data-label]').forEach(el=>el.setAttribute('aria-label',words[el.dataset.label]));
    showGoal();
    $('arena').setAttribute('aria-label',words.title+' · '+words.objective);
    const [short,hl]=langTable[lang];
    // Keep reporting aggregate. Accept only named channels on the official site.
    // Never pass arbitrary query strings to a store or send a background event.
    const origins=new URLSearchParams(location.search).getAll('via');
    const via=origins.length===1 ? origins[0] : null;
    const accepted=['x','note','reddit','threads','yt','fb','ig','tiktok','bsky','press','rocket','loadmy','radar','playnewt','slowden','guassia','yokily','gameloop','gamebus','gamemint','pixelpicked','discord','baha','medium'];
    const src=Sheets.source==='site'&&via==='friend'&&target?'friend':
      Sheets.source==='site'&&accepted.includes(via)?via:Sheets.source;
    let apple='https://apps.apple.com/app/id6820594185';
    let play='https://play.google.com/store/apps/details?id=com.studjo.sanguocats&hl='+hl;
    if(src!=='preview') {
      const campaign='intl18_try_'+src+'_'+short;
      apple+='?pt=126354169&mt=8&ct='+campaign;
      play+='&referrer='+encodeURIComponent('utm_source='+src+'&utm_medium=playable&utm_campaign='+campaign);
    }
    $('apple').href=apple;$('play').href=play;
    tipUntil=duelUntil=0;lastHint='';override='';
    if(loaded)paintUI();else labelMenu();
    if(failed)$('again').textContent=words.fail;
  }
  function showGoal(){
    const info=GateChallenge.challenge(locale,null,target||best);
    document.querySelector('#intro [data-t="objective"]').textContent=info.label||words.objective;
  }
  function resultActions(){
    const won=match.state==='win',n=Math.min(LAST,Math.ceil(match.elapsed));
    const info=GateChallenge.challenge(locale,won?n:null,target||best);
    if(won&&info.text)best=best?Math.min(best,n):n;
    if(info.comparison)$('tip').textContent=info.comparison+' · '+words.won;
    const url=GateChallenge.link(locale,n);
    $('challenge').hidden=!(shareable&&won&&url);
    $('invite').textContent=typeof navigator.share==='function'?info.invite:info.copy;
    $('feedback').textContent='';
    $('manual').hidden=true;
    $('manual').value='';
    $('manual').setAttribute('aria-label',info.copy);
    const current=++round;
    $('challenge').disabled=false;
    $('challenge').onclick=async()=>{
      if(!shareable||!won||!url||!dialog.open||current!==round)return;
      $('challenge').disabled=true;
      const status=await GateChallenge.handoff(navigator,{url,title:words.brand,text:info.text});
      if(current!==round)return;
      $('challenge').disabled=false;
      if(status==='copied')$('feedback').textContent=info.copied;
      else if(status==='select'){
        $('manual').value=url;$('manual').hidden=false;$('manual').focus();$('manual').select();
      }
    };
  }
  for(const [l,text] of Object.entries(Translations))$('language').add(new Option(text.name,l));
  // Old links use ?lang=. Localized HTML also works when a sharing app strips the query.
  const requested=language(new URLSearchParams(location.search).get('lang'))||
    language(document.documentElement.dataset.trialLang);
  setLanguage(requested||(navigator.languages||[navigator.language]).map(language).find(Boolean)||'en');
  $('language').addEventListener('change',e=>setLanguage(e.currentTarget.value));
  const terminal=()=>!['ready','fight'].includes(match.state);
  function panel() {
    if(dialog.open)return;
    const over=terminal(),playing=match.state==='fight',state=match.state;
    game.dataset.phase=state;
    $('heading').textContent=words[over?state:playing?'paused':'title'];
    $('ribbon').textContent=words.brand+' · '+words.trial;
    $('stats').hidden=!over;
    $('spent').textContent=Math.min(LAST,Math.ceil(match.elapsed))+'s';
    $('kills').textContent=match.kills;$('casts').textContent=match.casts;
    $('tip').textContent=words[over?({win:'won',loss:'lost',timeout:'timed'})[state]:'rules'];
    $('restart').hidden=!playing;
    $('resume').textContent=words[over?'retry':playing?'resume':'go'];
    resultActions();
    dialog.showModal();
    dialog.scrollTop=0;
    $('resume').focus({preventScroll:true});
  }
  function restart() {
    round++;showGoal();
    match=new Match();
    particles=[];elapsed=clock=tipUntil=duelUntil=shake=0;lastHint=override='';
    $('duel').classList.remove('show');
    if(dialog.open)dialog.close();
    paintUI();draw();
  }
  $('pause').onclick=panel;
  $('restart').onclick=restart;
  $('resume').onclick=()=>terminal()?restart():dialog.close();
  dialog.addEventListener('cancel',e=>{if(terminal())e.preventDefault();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&match.state==='fight')panel();
    frameTime=0;
  });
  function suggest(){
    const g=match.choice('guanyu');
    if(match.state==='ready')return ['first',0];
    if(g.hero&&!g.why)return ['cast',2];
    if(!g.hero&&!g.why)return ['deploy',2];
    const spearReady=!match.choice('shu_spear').why, bowReady=!match.choice('shu_archer').why;
    if(match.elapsed<6&&!match.living('shu_spear').length&&spearReady)return ['first',0];
    if(match.elapsed<4&&!match.living('shu_archer').length&&bowReady)return ['follow',1];
    if(!g.hero&&g.why==='need'&&(match.living('shu_spear').length||!spearReady))return ['save',-1];
    if(spearReady&&!match.living('shu_spear').length&&match.living('cavalry').length)return ['reinforce',0];
    if(bowReady&&match.food>200&&match.living('shu_archer').length<2)return ['follow',1];
    return ['push',-1];
  }
  function play(i) {
    if(locked()||terminal())return;
    const kind=cards[i],choice=match.choice(kind);
    if(!match.play(kind)) {
      override=choice.why==='need'?words.lack.replace('{n}',Math.ceil(choice.cost-match.food)):
        choice.why==='limit'?words.limit:words.cool+' '+Math.ceil(choice.cd)+'s';
      tipUntil=clock+1.15;
    } else {
      tipUntil=0;
      buttons[i].classList.remove('bump');
      void buttons[i].offsetWidth;
      buttons[i].classList.add('bump');
    }
    drain();paintUI();
  }
  buttons.forEach((b,i)=>b.onclick=()=>play(i));
  document.addEventListener('keydown',e=>{
    if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||dialog.open||e.target===$('language'))return;
    if(['1','2','3'].includes(e.key)){e.preventDefault();play(Number(e.key)-1);}
    if(e.key==='Escape'||e.key.toLowerCase()==='p'){e.preventDefault();panel();}
  });
  function text(el,s){if(el.textContent!==String(s))el.textContent=String(s);}
  function mark(el,attr,value){if(el.getAttribute(attr)!==String(value))el.setAttribute(attr,String(value));}
  function labelMenu(){
    mark($('pause'),'aria-label',match.state==='ready'?'iOS / Android · '+words.menu:words.menu);
  }
  function paintUI(){
    mark(game,'data-phase',match.state);
    labelMenu();
    const time=Math.max(0,Math.ceil(LAST-match.elapsed));
    text($('seconds'),time);
    $('seconds').style.color=time<=10?'#ffa083':'';
    mark($('navIcon'),'d',match.state==='fight'?'M8 6v12M16 6v12':'M5 6h14M5 12h14M5 18h14');
    text($('rice'),Math.floor(match.food+1e-6));
    $('bankFill').style.transform='scaleX('+match.food/CAP+')';
    match.gates.forEach((gate,i)=>{
      const part=gate.hp/gate.max;
      text($(i?'foeHP':'ownHP'),Math.ceil(100*part)+'%');
      $(i?'foeBar':'ownBar').style.transform='scaleX('+part+')';
    });
    const [cue,n]=suggest();
    const line=tipUntil>clock?override:words[cue];
    if(lastHint!==line){text($('hint'),line);lastHint=line;}
    $('duel').classList.toggle('show',duelUntil>clock);
    for(let i=0;i<3;i++){
      const status=match.choice(cards[i]),b=buttons[i],hero=!!status.hero;
      const key=['spear','bow',hero?'ult':'guan'][i];
      const ready=!status.why;
      const food=status.why==='need'||!hero&&ready;
      const label=words[key],countdown=(status.cd||0)>0;
      const cost=food?status.cost:countdown?Math.ceil(status.cd)+'s':ready?words.use:words.limit;
      text(b.querySelector('b'),label);text(b.querySelector('strong'),cost);
      b.querySelector('em img').hidden=!food;
      b.classList.toggle('active',hero);b.classList.toggle('urge',ready&&i===n);
      b.querySelector('i').style.transform='scaleY('+clamp((status.cd||0)/(hero?10:units[cards[i]].cd),0,1)+')';
      mark(b,'aria-label',label+' · '+(food?words.grain+' ':'')+cost);
      mark(b,'aria-disabled',!ready);
    }
  }
  function banner(key,enemy,duration){
    if(reduced.matches)duration=Math.min(duration,1.15);
    $('duel').classList.toggle('red',enemy);
    $('duelArt').src=images[(enemy?'red':'green')+'_icon'].src;
    $('duelText').textContent=words[key];
    duelUntil=clock+duration;
  }
  function sparks(x,y,tint,n,force) {
    if(reduced.matches)return;
    for(let i=0;i<n&&particles.length<150;i++){
      const a=Math.random()*Math.PI*2,mag=(.43+.65*Math.random())*force,limit=.18+Math.random()*.26;
      particles.push({x,y,vx:Math.cos(a)*mag,vy:Math.sin(a)*mag-65,limit,age:0,tint});
    }
  }
  function drain() {
    for(const e of match.events) {
      const u=e.u;
      if(e.type==='spawn'){
        if(u.kind==='lvbu')banner('boss',true,1.3);
        sparks(u.x,3,'#ecd5a8',6,81);
      }
      if(e.type==='windup')banner(u.team===1?'blade':'danger',u.team===-1,u.team===1?1.16:1.73);
      if(e.type==='blast')shake=reduced.matches?0:6;
      if(e.type==='hit') {
        const y=u.kind==='gate'?-80:-units[u.kind].height*.52+u.lane*22;
        sparks(u.x,y,e.heavy?'#fff5ba':'#ffbc54',e.heavy?17:6,e.heavy?286:138);
        if(e.heavy&&!reduced.matches)particles.push({x:u.x,y,text:'−'+e.n,tint:'#fff0a6',limit:.72,age:0,vy:-96,vx:0});
      }
    }
    match.events.length=0;
  }

  // Keep feet stable with the shipped HeroFramePlayer ground anchors. The
  // complete sheets are resized as whole images, retaining all clip anchors.
  const groundX={guanyu:.25,lvbu:-.19};
  let width=0,height=0,scale=1,bottom=0,zoom=1;
  function size(){
    const rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    const dpr=Math.min(2.5,devicePixelRatio||1);
    canvas.width=Math.round(dpr*rect.width);
    canvas.height=Math.round(dpr*rect.height);
    width=rect.width;height=rect.height;
    scale=width/960;
    bottom=height-Math.max(57,Math.min(height*.222,85*scale+70));
    zoom=clamp((bottom-63)/(scale*222),.52,width<540?1.42:1.16);
    if(loaded)draw();
  }
  const lane=u=>u.lane*23*zoom;
  const hpSize=u=>units[u.kind].height*zoom;
  function shadow(x,y,r,color){
    ctx.save();
    ctx.fillStyle='#21131478';ctx.beginPath();ctx.ellipse(x,y,r,r*.245,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
    ctx.restore();
  }
  function unit(u){
    const sheet=spriteArt[u.kind],c=sheet.clips[u.anim];
    const t=match.state==='ready'?(reduced.matches?0:clock):u.clock;
    const idx=Math.floor((t+.00001)/c.dt);
    const id=c.seq[c.loop?idx%c.seq.length:Math.min(c.seq.length-1,idx)];
    const [page,x,y,w,h,ox,oy]=sheet.frames[id];
    const [asset,sw,sh]=sheet.pages[page],img=images[asset];
    const ratioX=img.naturalWidth/sw,ratioY=img.naturalHeight/sh;
    const ready=match.state==='ready';
    const size=hpSize(u)*(ready&&width>=580?.78:1),k=size/sheet.figure;
    const yy=lane(u)+(ready&&width>=580?13*zoom:0),dir=sheet.facing*u.team;
    const ally=u.team>0;
    ctx.save();
    if(!u.hp)ctx.globalAlpha=clamp((1.05-u.clock)*2.45,0,1);
    shadow(u.x,yy,size*.32,ally?'#67d6ad':'#f4835a');
    ctx.save();
    ctx.translate(u.x,yy);
    ctx.scale(dir,1);
    ctx.translate(-(groundX[u.kind]||0)*size,0);
    ctx.drawImage(img,x*ratioX,y*ratioY,w*ratioX,h*ratioY,ox*k,oy*k,w*k,h*k);
    if(u.flash>.04&&!reduced.matches){
      ctx.globalAlpha=u.flash*3;
      ctx.globalCompositeOperation='lighter';
      ctx.drawImage(img,x*ratioX,y*ratioY,w*ratioX,h*ratioY,ox*k,oy*k,w*k,h*k);
    }
    ctx.restore();
    if(u.hp&&match.state==='fight') {
      const boss=u.kind==='lvbu'||u.kind==='guanyu';
      const bw=(boss?101:64)*zoom,bh=(boss?10:7)*Math.max(1,zoom);
      const top=yy-size*1.07-9;
      ctx.fillStyle='#201615ee';ctx.fillRect(u.x-bw/2-2,top-2,bw+4,bh+4);
      ctx.fillStyle=ally?'#65efad':'#ff654a';ctx.fillRect(u.x-bw/2,top,bw*u.hp/u.max,bh);
    }
    ctx.restore();
  }
  function drawGate(g){
    const img=images[g.team===1?'shu':'dong'],h=zoom*191,w=h*img.naturalWidth/img.naturalHeight;
    const x=g.x-g.team*32;
    shadow(x,6,w*.48,'#642c1388');
    ctx.save();
    ctx.translate(x,9);
    if(!g.hp)ctx.rotate(g.team*.22);
    if(g.flash>.03&&!reduced.matches)ctx.translate(-g.team*3,1);
    ctx.drawImage(img,-w/2,-h,w,h);
    ctx.restore();
  }
  function drawShot(p) {
    ctx.save();
    if(p.type==='arrow') {
      const t=p.t/p.span;
      const a=p.lane*23*zoom-87*zoom,b=lane(p.target)-(p.target.kind==='gate'?78:hpSize(p.target)*.48);
      const x=p.x,y=a+(b-a)*t-4*83*t*(1-t)*zoom;
      ctx.translate(x,y);
      ctx.rotate(Math.atan2(b-a-332*(1-2*t)*zoom,p.to-p.from));
      ctx.lineWidth=4;ctx.strokeStyle='#24170d';
      ctx.beginPath();ctx.moveTo(-32,0);ctx.lineTo(0,0);ctx.stroke();
      ctx.lineWidth=2;ctx.strokeStyle='#fff3a4';ctx.stroke();
      ctx.fillStyle='#fff5e3';ctx.beginPath();ctx.moveTo(-7,-6);ctx.lineTo(6,0);ctx.lineTo(-7,6);ctx.fill();
    } else {
      ctx.translate(p.x,-90*zoom);ctx.scale(zoom,zoom);
      for(let i=0;i<3;i++){
        ctx.strokeStyle=['#14784d','#7effbb','#fffdbc'][i];
        ctx.lineWidth=[25,13,6][i];
        ctx.globalAlpha=[.5,.74,1][i];
        ctx.beginPath();ctx.moveTo(-68,-130);
        ctx.quadraticCurveTo(86,3,-65,94);ctx.stroke();
      }
    }
    ctx.restore();
  }
  function draw(){
    ctx.setTransform(canvas.width/width*scale,0,0,canvas.height/height*scale,0,bottom*canvas.height/height);
    ctx.clearRect(0,-bottom/scale,960,height/scale+2);
    ctx.save();
    if(shake>.1)ctx.translate(Math.sin(clock*95)*shake,Math.sin(clock*110)*shake*.6);
    match.gates.forEach(drawGate);
    const boss=match.army.find(u=>u.hp&&u.kind==='lvbu'&&u.anim==='ult'&&!u.hit);
    if(boss){
      ctx.fillStyle='#c7252055';
      ctx.fillRect(boss.x-249,-43*zoom,249,84*zoom);
      ctx.fillStyle='#ffb755';
      ctx.fillRect(boss.x-249,37*zoom,249*Math.min(1,boss.clock/1.75),4);
    }
    [...match.army].sort((a,b)=>a.lane-b.lane).forEach(unit);
    match.shots.forEach(drawShot);
    for(const p of particles) {
      ctx.globalAlpha=clamp((1-p.age/p.limit)*2,0,1);
      ctx.fillStyle=p.tint;
      if(p.text){
        ctx.font='bold 35px system-ui';ctx.textAlign='center';ctx.strokeStyle='#4a1c10';ctx.lineWidth=5;
        ctx.strokeText(p.text,p.x,p.y);ctx.fillText(p.text,p.x,p.y);
      }else {
        ctx.fillRect(p.x,p.y,6,3.5);
      }
    }
    ctx.restore();
  }
  let nextUI=0;
  function frame(now) {
    const dt=frameTime?Math.min(.083,(now-frameTime)/1000):0;
    frameTime=now;
    if(!locked()&&!terminal()&&!document.hidden){
      clock+=dt;
      if(match.state==='fight'){
        elapsed+=dt;
        while(elapsed>=STEP&&!terminal()){
          match.step();drain();elapsed-=STEP;
        }
      }
      for(const p of particles){
        p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
        if(!p.text)p.vy+=dt*440;
      }
      particles=particles.filter(p=>p.age<p.limit);
      shake=Math.max(0,shake-dt*35);
      if(now>=nextUI||terminal()){
        paintUI();nextUI=now+66;
      }
      draw();
      if(terminal())panel();
    }
    requestAnimationFrame(frame);
  }
  async function start(){
    let done=0;
    try{
      // The store portrait loads independently and must never block the fight.
      const required=Sheets.files.filter(name=>name!=='recruit');
      await Promise.all(required.map(async name=>{
        const img=new Image();
        await new Promise((resolve,reject)=>{
          img.onload=resolve;img.onerror=reject;img.src=Sheets.embedded?Sheets.embedded[name]:'art/'+name+'.webp';
        });
        images[name]=img;
        $('load').querySelector('progress').value=(++done)/required.length;
      }));
      loaded=true;$('load').hidden=true;
      buttons.forEach(b=>b.disabled=false);
      new ResizeObserver(size).observe(canvas);
      size();paintUI();requestAnimationFrame(frame);
    }catch{
      failed=true;
      const retry=document.createElement('button');retry.id='again';retry.textContent=words.fail;
      retry.onclick=()=>location.reload();
      $('load').replaceChildren(retry);
    }
  }
  start();
})();
