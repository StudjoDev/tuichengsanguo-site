// Offline smoke test. Intercept every request before it can leave this fixture.
// Never read from or write to the system clipboard, or visit a live store.
const {chromium,webkit} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const facts = require('./press.json');
const locales = require('./locales.json');
const root = path.resolve(__dirname, '..');
const output = process.env.PRESS_SHOTS;
const http = require('node:http');
let origin;
const types = {
  '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.zip':'application/zip','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp',
};
const server = http.createServer((req,res)=>{
  const u=new URL(req.url,origin);
  const filename=path.resolve(root,'.'+u.pathname);
  const type=types[path.extname(filename)];
  if (req.method!=='GET' || u.origin!==origin || !/^\/(press|assets)\/[A-Za-z0-9_./-]+$/.test(u.pathname) ||
      !type || !filename.startsWith(root+path.sep) || !fs.existsSync(filename) ||
      !fs.realpathSync(filename).startsWith(root+path.sep) || !fs.statSync(filename).isFile()) {
    res.writeHead(404).end();
    return;
  }
  const content=fs.readFileSync(filename);
  res.writeHead(200,{'Content-Type':type,'Content-Length':content.length});
  res.end(content);
});
const folders = Object.fromEntries(Object.entries(locales).map(([slug,v])=>[slug,v.path.slice(1)]));
assert.equal(Object.keys(folders).length,8);
const sizes = [[320,640],[360,640],[390,844],[590,1280],[740,390],[768,1024],[1024,768],[1280,800],[1440,960],[1920,1080]];
const errors = [];
const pack = fs.readFileSync(path.join(root,'press','tuicheng-sanguo.zip'));
function asset(lang) {
  return lang === 'zh-hant' ? 'shot-battle.webp' : 'global-battle-'+lang+'.webp';
}
function checkUrl(link, host, id) {
  const u = new URL(link);
  assert.equal(u.protocol,'https:');
  assert.equal(u.hostname,host);
  assert(u.href.includes(id));
}
async function offline(context) {
  await context.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.origin === origin) return route.continue();
    errors.push(u.hostname+u.pathname);
    return route.abort();
  });
}
async function inspect(page, lang, folder) {
  const source = facts[lang], data = locales[lang];
  await page.goto(origin+'/press/'+folder+'index.html');
  assert.equal(await page.locator('html').getAttribute('lang'),data.lang);
  assert.equal(await page.locator('h1').count(), 1);
  assert.equal(await page.locator('#description').textContent(),source.intro);
  assert.equal(await page.locator('.bar nav [aria-current]').textContent(),data.label);
  assert.equal(await page.locator('link[rel="alternate"]').count(), 8);
  assert.equal(await page.locator('nav summary').textContent(),data.label);
  const links = await page.locator('.stores a').evaluateAll(els=>els.map(e=>e.href));
  checkUrl(links[0],'apps.apple.com','/'+data.apple_store+'/app/id6820594185');
  checkUrl(links[1],'play.google.com','id=com.studjo.sanguocats&hl='+data.play_language);
  assert.equal(await page.getByRole('heading',{name:data.name,level:1}).count(),1);
  const demo=page.locator('.trial');
  assert.equal(await demo.locator('h2').textContent(),source.demoTitle);
  assert.equal(await demo.locator('.trial-note').textContent(),source.demoNote);
  assert.equal(await demo.locator('a').getAttribute('href'),'/play/?lang='+data.lang+'&via=press');
  assert.equal(await demo.locator('img').getAttribute('alt'),source.demoAlt);
  assert.equal(await demo.locator('img').evaluate(e=>e.src),origin+'/assets/hulao-'+lang+'.jpg');
  const coverage=page.locator('.coverage a');
  assert.deepEqual(await coverage.evaluateAll(els=>els.map(e=>e.href)),[
    'https://taptested.currenture.com/reviews/tuicheng-sanguo/',
    'https://reviews.handdaily.com/games/tuicheng-sanguo/',
  ]);
  assert.equal(await page.locator('.coverage a[hreflang="en"][rel="noreferrer"]').count(),2);
  assert.equal(await page.locator('.coverage img,.coverage iframe').count(),0);
  assert.equal(await page.locator('#coverage').innerText(),facts[lang].coverage);
  const text = await page.locator('body').innerText();
  assert(text.includes(['es','pt-br'].includes(lang)?'IA':'AI') && text.includes('36') && text.includes('32'));
  assert(!/測試用|無內購|no in-app purchases|課金なし|supply_|frame_jade|TestFlight|\.ap[p]le\.test/i.test(text));
  assert.equal(await page.locator('audio,video,iframe,form').count(),0);
  assert.equal(await page.locator('a[href^="mailto:"]').getAttribute('href'),'mailto:support@tuichengsanguo.com');
  for (const [w,h] of sizes) {
    await page.setViewportSize({width:w,height:h});
    await page.evaluate(async()=> {
      for (const img of document.querySelectorAll('img[src]')) img.loading='eager';
      await Promise.all([...document.querySelectorAll('img[src]')].map(i=>i.decode()));
      await document.fonts.ready;
    });
    if(output && [390,1280].includes(w)) {
      const dims=await demo.locator('img').evaluate(e=>[e.naturalWidth,e.naturalHeight]);
      assert.deepEqual(dims,[1280,720]);
      await demo.screenshot({path:path.join(output,lang+'-'+w+'-trial.png'),animations:'disabled'});
      await page.locator('.coverage').screenshot({path:path.join(output,lang+'-'+w+'-press.png'),animations:'disabled'});
      await page.evaluate(()=>window.scrollTo(0,0));
    }
    const toggle=page.locator('nav summary');
    await toggle.focus();
    await page.keyboard.press('Enter');
    const menu=page.locator('nav details > div');
    assert(await menu.isVisible());
    assert(await menu.evaluate(e=>{
      const box=e.getBoundingClientRect();
      return box.left>=0 && box.right<=innerWidth+1 && box.bottom<=innerHeight+1 &&
        [...e.querySelectorAll('a')].every(a=>a.offsetHeight>=44);
    }),lang+' language chooser '+w);
    await page.keyboard.press('Escape');
    assert(!await menu.isVisible());
    assert(await toggle.evaluate(e=>document.activeElement===e));
    const review = await page.evaluate(()=>{
      const bad = [];
      const el = document.documentElement;
      if (el.scrollWidth>el.clientWidth+1) bad.push('overflow '+el.scrollWidth);
      for (const item of document.querySelectorAll('a,button,select,h1,h2,.question,figcaption')) {
        const box = item.getBoundingClientRect();
        if (!box.width) continue;
        if (box.left < -1 || box.right > el.clientWidth+1) bad.push('clipped '+item.textContent.trim());
        if (item.matches('a,button,select') && box.height<43.9) bad.push('short '+item.textContent.trim());
      }
      const visible = [...document.querySelectorAll('.actions a,.bar a,.bar summary,.stores a')].map(e=>({...e.getBoundingClientRect().toJSON(),label:e.textContent.trim()})).filter(r=>r.width>0);
      for (let i=0; i<visible.length; i++) for (const b of visible.slice(i+1)) {
        const a=visible[i];
        if (Math.min(a.right,b.right)>Math.max(a.left,b.left)+.5 &&
            Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+.5) bad.push('overlap '+a.label+' / '+b.label);
      }
      return bad;
    });
    assert.deepEqual(review,[],lang+' '+w+' '+JSON.stringify(review));
    if(output && [360,390,768,1440,1920].includes(w)) {
      if(w===390) await page.screenshot({path:path.join(output,lang+'-390-top.png'),animations:'disabled'});
      await page.screenshot({path:path.join(output,lang+'-'+w+'.png'),fullPage:w!==1920,animations:'disabled'});
    }
  }
  await page.setViewportSize({width:390,height:844});
  await page.locator('#copy').click();
  assert.equal(await page.evaluate(()=>window.fixtureCopied),source.intro);
  assert.equal(await page.locator('#feedback').textContent(),source.done);
  await page.evaluate(()=>{ window.copyDisabled = true });
  await page.locator('#copy').click();
  assert.equal(await page.evaluate(()=>String(window.getSelection())),source.intro);
  assert.equal(await page.locator('#feedback').textContent(),source.fail);
  const preview = page.locator('dialog');
  for (const k of Object.keys(locales)) {
    await page.locator('select').selectOption(k);
    const f = page.locator('figure[data-name=battle]');
    const url = origin+'/assets/'+asset(k);
    await f.locator('img').evaluate(i=>i.decode());
    assert.equal(await f.locator('img').evaluate(i=>i.src),url);
    assert((await f.locator('img').getAttribute('alt')).endsWith(locales[k].label));
    const actual = await f.locator('img').evaluate(i=>[i.naturalWidth,i.naturalHeight]);
    assert.equal(await f.locator('figcaption span').textContent(),actual.join(' × ')+' · WEBP');
    assert.deepEqual(await f.locator('a').evaluateAll(ls=>ls.map(l=>l.href)),[url,url]);
    await f.locator('.image').click();
    assert(await preview.isVisible());
    assert.equal(await preview.locator('img').evaluate(i=>i.src),url);
    assert.equal(await preview.locator('a').evaluate(i=>i.href),url);
    assert(await preview.locator('button').evaluate(e=>e===document.activeElement));
    const fits = await preview.evaluate(e=>e.scrollWidth<=e.clientWidth+1 && e.scrollHeight<=e.clientHeight+1);
    assert(fits,lang+' dialog overflow '+k);
    await page.keyboard.press('Escape');
    assert(!await preview.isVisible());
    assert(await f.locator('.image').evaluate(e=>e===document.activeElement));
  }
  await page.setViewportSize({width:740,height:360});
  for(const trigger of await page.locator('figure .image').all()){
    await trigger.click();
    assert(await preview.isVisible());
    assert.equal(await preview.locator('a').evaluate(e=>e.href),await trigger.evaluate(e=>e.href));
    await preview.locator('button').click();
    assert(!await preview.isVisible());
  }
  const buttons = page.locator('a[href$=".zip"]');
  assert.equal(await buttons.count(),2);
  console.log(lang+' interactions passed');
  const event = page.waitForEvent('download');
  await buttons.first().click();
  const download = await event;
  assert.equal(download.suggestedFilename(),'tuicheng-sanguo.zip');
  assert(fs.readFileSync(await download.path()).equals(pack));
  await download.delete();
  assert.equal(await buttons.last().evaluate(e=>e.href),await buttons.first().evaluate(e=>e.href));
  for (const [k,dir] of Object.entries(folders)) {
    const a = page.locator('nav a[lang="'+locales[k].lang+'"]');
    assert.equal(await a.evaluate(e=>e.href),origin+'/press/'+dir+'index.html');
  }
  console.log(lang+' passed '+sizes.length+' layouts, 8 languages, 7 images, modal keyboard, copy and fallback, ZIP');
}
(async()=>{
  if(output) fs.mkdirSync(output,{recursive:true});
  const browser=process.argv.includes('--webkit') ? await webkit.launch() : await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-background-networking']});
  try {
    await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
    origin='http://127.0.0.1:'+server.address().port;
    const context=await browser.newContext({acceptDownloads:true,serviceWorkers:'block',reducedMotion:'reduce'});
    await offline(context);
    await context.addInitScript(()=>{
      Object.defineProperty(navigator,'clipboard',{value:{
        writeText: async v=>{if (window.copyDisabled) throw Error('disabled'); window.fixtureCopied=v}
      }});
    });
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    for(const [lang, folder] of Object.entries(folders)) await inspect(page,lang,folder);
    await context.close();
    const noscript=await browser.newContext({javaScriptEnabled:false,serviceWorkers:'block'});
    await offline(noscript);
    const basic=await noscript.newPage();
    for(const dir of Object.values(folders)) {
      await basic.goto(origin+'/press/'+dir+'index.html');
      assert.equal(await basic.locator('a[download]:visible').count(),9);
      assert(!await basic.locator('#copy').isVisible());
      assert(!await basic.locator('#switcher').isVisible());
      assert(await basic.locator('#description').isVisible());
      assert(await basic.locator('.trial .launch').isVisible());
      await basic.locator('nav summary').click();
      assert.equal(await basic.locator('nav a:visible').count(),8);
    }
    await noscript.close();
    assert.deepEqual(errors,[]);
    console.log('No-script fallbacks passed. No external traffic.');
  } finally { server.close(); await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
