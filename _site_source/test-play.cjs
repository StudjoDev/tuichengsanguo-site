// Serve the published bytes locally. No production sessions, store opens or shares.
const {chromium, webkit} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const origin = 'https://tuichengsanguo.com';
const locales = require('./locales.json');
const channels = ['x','youtube','ig','fb','threads','unknown','bluesky','reddit'];
const expected = ['x','yt','ig','fb','threads','site','bsky','reddit'];
const tags = { 'zh-Hant':'tw','zh-Hans':'zh', en:'en', ko:'ko', ja:'ja', es:'es', 'pt-BR':'br', th:'th', vi:'vi', ms:'ms', id:'id'};
const sizes = [[360,640],[390,844],[590,1280],[844,390],[800,600]];
const errors=[];
const engine=process.argv.includes('--webkit')?webkit:chromium;
async function save(page, label) {
  if(process.env.TRIAL_SHOTS) await page.screenshot({path:path.join(process.env.TRIAL_SHOTS,engine.name()+'-'+label+'.png')});
}
async function launch(browser,locale){
  const page=await browser.newPage({locale,viewport:{width:360,height:640},hasTouch:true,isMobile:true,serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(5200);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    // The TW homepage requests Google Fonts. Serve the system fallback
    // offline. The game itself must not load *any* third-party resource.
    if(url.origin==='https://fonts.googleapis.com'&&url.pathname==='/css2'
       &&new URL(route.request().frame().url()).pathname==='/'){
      return route.fulfill({body:'',contentType:'text/css'});
    }
    const file=path.resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
    if(url.origin!==origin||!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file)){
      errors.push(url.pathname);return route.abort();
    }
    return route.fulfill({path:file});
  });
  return page;
}
async function ready(page,lang){
  await page.locator('#load').waitFor({state:'hidden'});
  assert.equal(await page.locator('html').getAttribute('lang'),lang);
  assert.equal(await page.locator('#language option').count(),11);
  assert(!await page.locator('#panel').isVisible());
  assert(await page.locator('#pause .platforms').isVisible());
  assert.match(await page.locator('#pause').getAttribute('aria-label'),/^iOS \/ Android · .+/);
  assert(await page.locator('header').evaluate(el=>el.scrollWidth<=el.clientWidth+1),lang);
  assert.equal(await page.locator('[data-kind]:enabled').count(),3);
  assert.equal(await page.locator('video,audio,iframe').count(),0);
  const bad=await page.locator('[data-kind],#pause,#language').evaluateAll(buttons=>buttons.filter(b=>{
    const r=b.getBoundingClientRect();
    return r.width<32||r.height<32||r.bottom>innerHeight+2||r.right>innerWidth+2||r.x<0||r.y<0;
  }).map(b=>[b.id||b.dataset.kind,JSON.stringify(b.getBoundingClientRect())]));
  assert.deepEqual(bad,[],lang+' '+JSON.stringify(page.viewportSize())+' '+JSON.stringify(bad));
}
async function panel(page,src,lang){
  assert(await page.locator('#panel[open]').isVisible());
  assert.equal(await page.locator('#resume:focus').count(),1);
  const campaign='intl18_try_'+src+'_'+tags[lang];
  const ios=new URL(await page.locator('#apple').getAttribute('href'));
  const gp=new URL(await page.locator('#play').getAttribute('href'));
  assert.equal(ios.origin+ios.pathname,'https://apps.apple.com/app/id6820594185');
  assert.equal(ios.searchParams.get('ct'),campaign);
  assert.equal(gp.origin+gp.pathname,'https://play.google.com/store/apps/details');
  assert.equal(gp.searchParams.get('id'),'com.studjo.sanguocats');
  assert.equal(gp.searchParams.get('referrer'),'utm_source='+src+'&utm_medium=playable&utm_campaign='+campaign);
  assert.equal(await page.locator('#panel').evaluate(m=>m.scrollWidth<=m.clientWidth+1),true);
  assert(!/beat=|injected|private/.test(ios.href+gp.href));
  if(['vi','ms','id'].includes(lang)){
    assert.equal(gp.searchParams.get('hl'),lang);
    assert.match(await page.locator('[data-t=mission]').innerText(),/chưa|belum/);
  }
}
async function regionalLinks(browser) {
  for(const [locale,lang] of [['yue-HK','zh-Hant'],['zh-HK','zh-Hant'],['ms-MY','ms'],['en-MY','en']]){
    const page=await launch(browser,locale);
    try{
      await page.goto(origin+'/play/?via=fb&private=injected#beat=39');
      await ready(page,lang);
      assert.match(await page.locator('#intro').innerText(),/39/);
      await save(page,locale+'-entry');
      await page.locator('#pause').tap();
      await panel(page,'fb',lang);
      await page.waitForFunction(()=>document.querySelector('.download img').naturalWidth>0,null,{timeout:5200});
      await save(page,locale+'-stores');
      // A shared page wins over the browser, and the explicit language wins over both.
      await page.goto(origin+'/play/ja.html?via=yt');
      await ready(page,'ja');
    }finally{await page.close()}
  }
  const page=await launch(browser,'en-MY');
  try{
    for(const [tag,lang] of [['zh-Hant-SG','zh-Hant'],['zh-Hans-HK','zh-Hans'],['yue-Hant-HK','zh-Hant'],['ms_MY','ms'],['zh-SG','zh-Hans'],['in-ID','id'],['zhunknown','ja']]){
      await page.goto(origin+'/play/ja.html?via=yt&lang='+tag);
      await ready(page,lang);
      await page.locator('#pause').tap();
      await panel(page,'yt',lang);
    }
  }finally{await page.close()}
}
async function entry(browser) {
  const page=await launch(browser);
  for(const [index,{lang,path:home}] of Object.values(locales).entries()){
    const [width,height]=sizes[index%sizes.length];
    await page.setViewportSize({width,height});
    await page.goto(origin+home+'?utm_source='+channels[index]+'&utm_medium=organic_social&utm_campaign=shu12&private=injected');
    const target=page.locator('#trial-link');
    assert.equal(await target.count(),1);
    const rect=await target.boundingBox();
    assert(rect.height>=44&&rect.x>=0&&rect.x+rect.width<=width+1);
    const via=expected[index];
    const dest=origin+'/play/'+lang.toLowerCase()+'.html'+(via==='site'?'':'?via='+via);
    assert.equal(await target.getAttribute('href').then(x=>new URL(x,origin).href),dest);
    if(lang==='zh-Hant'){
      // On compact TW phones both badges must stay together and the
      // demo must be selectable without first scrolling past the fold.
      const app=await page.locator('.hero .download-row a').first().boundingBox();
      const google=await page.locator('.hero .download-row a').last().boundingBox();
      assert(Math.abs(app.y-google.y)<2 && rect.y+rect.height<=height);
    }
    if(['en','zh-Hant'].includes(lang))await save(page,'home-'+lang);
    await target.tap();
    await page.waitForURL(dest);
    await ready(page,lang);
    if(['en','ja','zh-Hant'].includes(lang))await save(page,'start-'+lang);
    await page.locator('[data-kind=shu_spear]').tap();
    assert.equal(await page.locator('#game').getAttribute('data-phase'),'fight');
    assert(!await page.locator('#pause .platforms').isVisible());
    assert(!/iOS/.test(await page.locator('#pause').getAttribute('aria-label')));
    await page.locator('#pause').tap();
    await panel(page,via,lang);
    await page.locator('#resume').tap();
    assert(!await page.locator('#panel').isVisible());
  }
  // Match referral tags passed from the eight landing pages. Never carry
  // click identifiers into the demo or store link.
  for(const [home,lang,query,via] of [
    ['ko/','ko','utm_source=gamebus&utm_medium=referral&utm_campaign=ko','gamebus'],
    ['','zh-Hant','utm_source=gamemint&utm_medium=referral&utm_campaign=launch','gamemint'],
    ['en/','en','utm_source=pixelpicked&utm_medium=referral&utm_campaign=tactics','pixelpicked'],
    ['en/','en','utm_source=discord&utm_medium=referral&utm_campaign=tactics','discord'],
    ['en/','en','utm_source=gamesgg&utm_medium=referral&utm_campaign=en&click=injected','press'],
    ['es/','es','utm_source=gamerfocus&utm_medium=referral&utm_campaign=intl18_gamerfocus_es','press'],
    ['','zh-Hant','utm_source=fb&utm_medium=organic_social&utm_campaign=lubu&fbclid=injected','fb'],
    ['','zh-Hant','utm_source=ig&utm_medium=social&utm_content=link_in_bio&fbclid=injected','ig']
  ]){
    await page.goto(origin+'/'+home+'?'+query);
    assert.equal(new URL(await page.locator('#trial-link').getAttribute('href'),origin).href,
      origin+'/play/'+lang.toLowerCase()+'.html?via='+via);
  }
  const namedSources=['press','rocket','loadmy','radar','playnewt','slowden','guassia','yokily','gameloop','gamebus','gamemint','pixelpicked','discord','baha','medium'];
  for(const [src,expectedVia] of [...namedSources.map(x=>[x,x]),['fb&via=ig','site'],['fb&via=fb','site'],['rocket-other','site'],['playnewt-plus','site'],['guassia-fake','site'],['gamebus2','site'],['gamemint-test','site'],['pixelpicked0','site'],['discord-plus','site']]){
    await page.setViewportSize({width:800,height:600});
    await page.goto(origin+'/play/?lang=ja&via='+src+'&private=injected');
    await ready(page,'ja');
    await page.locator('#pause').tap();
    await panel(page,expectedVia,'ja');
    assert.equal(await page.locator('meta[property="og:image"]').getAttribute('content'),origin+'/assets/hulao-en.jpg');
  }
  for(const lang of Object.keys(tags)){
    await page.setViewportSize({width:320,height:568});
    await page.goto(origin+'/play/?lang='+lang+'&via=yt&private=injected');
    await ready(page,lang);
    await page.locator('#pause').tap();
    await panel(page,'yt',lang);
    const portrait=page.locator('.download img');
    assert.equal(await portrait.getAttribute('src'),'art/recruit.webp');
    await portrait.scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>document.querySelector('.download img').naturalWidth>0);
    if(lang==='ms')await save(page,'full-game-ms');
    await page.locator('#resume').tap();
    assert.equal(await page.locator('#game').getAttribute('data-phase'),'ready');
  }
  for(const lang of Object.keys(tags)){
    const slug=lang.toLowerCase();
    const url=origin+'/play/'+slug+'.html';
    await page.goto(url+'?via=friend&private=injected#beat=39');
    await ready(page,lang);
    assert.match(await page.locator('#intro').innerText(),/39/);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),url);
    assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'),url);
    assert.equal(await page.locator('meta[name="twitter:image"]').getAttribute('content'),origin+'/assets/hulao-'+slug+'.jpg');
    await page.locator('#pause').tap();
    await panel(page,'friend',lang);
  }
  for(const [via,lang] of [['baha','zh-Hant'],['medium','en']]){
    await page.goto(origin+'/play/'+lang.toLowerCase()+'.html?via='+via+'#beat=39');
    await ready(page,lang);
    assert.match(await page.locator('#intro').innerText(),/39/);
    await page.locator('#pause').tap();
    await panel(page,via,lang);
  }
  await page.goto(origin+'/play/ja.html?via=friend');
  await ready(page,'ja');
  await page.locator('#pause').tap();
  await panel(page,'site','ja');
  await page.goto(origin+'/play/ja.html?lang=es&via=x#beat=37');
  await ready(page,'es');
  await page.locator('#pause').tap();
  await panel(page,'x','es');
  await page.close();
}
async function fallback(browser){
  const p=await launch(browser);
  await p.route('**/art/recruit.webp',r=>r.abort());
  await p.goto(origin+'/play/?lang=vi&via=yt');
  await ready(p,'vi');
  await p.locator('#pause').tap();
  await panel(p,'yt','vi');
  await p.locator('#resume').tap();
  await p.locator('[data-kind=shu_spear]').tap();
  assert.equal(await p.locator('#game').getAttribute('data-phase'),'fight');
  await p.route('**/art/brand.webp',r=>r.abort());
  await p.goto(origin+'/play/?lang=id&via=yt');
  await p.locator('#again').waitFor({state:'visible'});
  await p.locator('#pause').tap();
  await panel(p,'yt','id');
  await p.locator('#resume').tap();
  assert(await p.locator('#again').isVisible());
  await p.close();
}
async function fight(browser){
  const p=await launch(browser);
  await p.clock.install({time:new Date('2026-12-26T00:00:00Z')});
  await p.clock.pauseAt(new Date('2026-12-26T00:00:02Z'));
  await p.goto(origin+'/play/?lang=en&via=friend#beat=45');
  await ready(p,'en');
  await p.clock.runFor(400);
  const target=await p.locator('#intro').innerText();
  assert.match(target,/45/);
  let next=1;
  for(let i=0;i<84;i++){
    if(await p.locator('[data-kind]').nth(next-1).getAttribute('aria-disabled')==='false'){
      await p.keyboard.press(String(next));
      next=next%3+1;
    }
    await p.clock.runFor(750);
    if(await p.locator('#panel[open]').count()) break;
  }
  assert.equal(await p.locator('#game').getAttribute('data-phase'),'win');
  await panel(p,'friend','en');
  assert(await p.locator('#challenge').isVisible());
  await save(p,'win-en');
  await p.keyboard.press('Enter');
  assert.equal(await p.locator('#game').getAttribute('data-phase'),'ready');
  assert(await p.locator('#pause .platforms').isVisible());
  await p.close();
}
(async()=>{
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{executablePath:process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE});
  try{
    await regionalLinks(browser);
    await entry(browser);
    await fallback(browser);
    if(engine===chromium)await fight(browser);
    assert.deepEqual(errors,[]);
    console.log(engine.name()+': 8 official links, 11 static cards and legacy locales, 6 sizes, touch pause/resume, both stores, missing art'+(engine===chromium?', keyboard win & replay':'')+' OK');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
