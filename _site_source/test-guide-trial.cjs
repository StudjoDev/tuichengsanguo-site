// Source-tagged, offline test. Never visits a production host or opens a store.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const locales = require('./locales.json');
const roster = require('./roster.json');
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const origin = 'https://tuichengsanguo.com';
const root = path.join(__dirname,'..');
const sizes = [[320,568],[360,640],[390,844],[590,1280],[844,390],[1366,768]];
const codes = {'zh-hant':'tw','zh-hans':'zh','pt-br':'br'};
const shots = process.env.GUIDE_SHOTS;
const errors = [];
async function grab(page,name) {
  if (shots) await page.screenshot({path:path.join(shots,engine.name()+'-'+name+'.png')});
}
async function stores(page, selector, tag) {
  const urls = (await page.locator(selector).evaluateAll(links=>links.map(link=>link.href))).map(u=>new URL(u));
  assert.equal(urls.length,2);
  const apple=urls.find(u=>u.hostname==='apps.apple.com'), play=urls.find(u=>u.hostname==='play.google.com');
  assert(apple.pathname.endsWith('/id6820594185'));
  assert.equal(apple.searchParams.get('ct'),tag);
  assert.equal(play.searchParams.get('id'),'com.studjo.sanguocats');
  assert.equal(new URLSearchParams(play.searchParams.get('referrer')).get('utm_campaign'),tag);
  assert(urls.every(u=>!u.href.includes('injected')));
}
(async()=>{
 const browser=await engine.launch(engine===chromium ? {channel:'chrome',args:['--mute-audio']} :
    {executablePath:process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE});
 try {
  const page=await browser.newPage({isMobile:true,hasTouch:true,serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(4800);
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    const file=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
    if(u.origin!==origin||!file.startsWith(root+path.sep)||!fs.existsSync(file)){
      errors.push(u.pathname); return r.abort();
    }
    return r.fulfill({path:file});
  });
  for(const [slug,loc] of Object.entries(locales)){
    const source=slug==='ja'?'note':'x',topic=source==='note'?'tactics':'shu12';
    const query='?utm_source='+source+'&utm_medium=organic_social&utm_campaign='+topic+'&fbclid=injected';
    const dest=origin+'/guide'+loc.path, storeTag='intl18_'+source+'_'+topic;
    const example=page.locator('.examples a');
    for(const [w,h] of sizes){
      await page.setViewportSize({width:w,height:h});
      await page.goto(dest+query);
      const overflow=await page.evaluate(()=>{
        const mistakes=[];
        for(const a of document.querySelectorAll('.examples a, main > .stores a, #trial-link')){
          const b=a.getBoundingClientRect();
          if(b.height<44||b.left<0||b.right>innerWidth+.5||a.scrollWidth>a.clientWidth+1||
             (innerHeight>=568&&b.bottom>innerHeight)) mistakes.push([a.innerText,b.x,b.y,b.width,b.height]);
        }
        if(document.documentElement.scrollWidth>innerWidth) mistakes.push('oversized');
        return mistakes;
      });
      if(overflow.length) errors.push([slug,w,overflow]);
      for(const [i,id] of ['zhaoyun','lvbu'].entries()){
        const a=example.nth(i), [route,c,s]=roster.gates[id].split('-');
        assert.equal(await a.getAttribute('href'),'#'+id);
        const text=await a.innerText();
        assert(text.includes(roster.text[slug][id])&&text.includes(roster.text[slug][route]+' '+c+'-'+s));
        assert(await a.locator('img').evaluate(img=>img.complete&&img.naturalWidth===192));
      }
      assert.equal(await page.locator('#trial-link').getAttribute('href'),origin+'/play/'+slug+'.html?via='+source);
      if(w===360||w===320||w===1366&&slug==='en'||overflow.length) await grab(page,slug+'-'+w);
    }
    await stores(page,'main > .stores a',storeTag);
    await page.setViewportSize({width:360,height:640});
    for(const id of ['zhaoyun','lvbu']){
      await page.locator('.examples a[href="#'+id+'"]').tap();
      await page.waitForFunction(id=>location.hash==='#'+id && document.querySelector('#manual')?.value.endsWith('#'+id),id);
      assert.equal(await page.locator('.recruit-route').count(),id==='zhaoyun'?1:0);
      await stores(page,'.hero-stores a',storeTag);
      const manual=await page.locator('#manual').inputValue();
      assert.equal(manual,dest+'?via=roster#'+id);
    }
    await page.locator('#trial-link').tap();
    await page.waitForURL(origin+'/play/'+slug+'.html?via='+source);
    await page.waitForSelector('#apple[href]',{state:'attached'});
    assert.equal(await page.locator('html').getAttribute('lang'),loc.lang);
    await stores(page,'#apple,#play','intl18_try_'+source+'_'+(codes[slug]||slug));
    await page.goto(dest+query+'&utm_source=fb');
    assert.equal(new URL(await page.locator('#trial-link').getAttribute('href'),origin).href,origin+'/play/'+slug+'.html');
  }
  // Both store pairs follow the post. Trial installs stay in the language-level bucket.
  await page.goto(origin+'/guide/en/?utm_source=x&utm_medium=organic_social&utm_campaign=recruit_en&fbclid=injected#zhaoyun');
  await stores(page,'main > .stores a','intl18_x_recruit_en');
  await stores(page,'.hero-stores a','intl18_x_recruit_en');
  assert.equal(await page.locator('#trial-link').getAttribute('href'),origin+'/play/en.html?via=x');
  assert.deepEqual(errors,[]);
  console.log(engine.name(),'8 locales, 48 screen sizes, 16 hero jumps, 8 trial routes, 8 conflicting sources passed');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
