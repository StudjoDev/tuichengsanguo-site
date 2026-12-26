// All traffic is served from the checkout. No visit to an ad, social platform or store.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const origin = 'https://tuichengsanguo.com';
const cases = [
  ['ja','spears',['zhaoyun'],'登用挑戦'],
  ['ko','guide',['zhaoyun'],'등용 도전'],
  ['en','rivals',['zhugeliang','huangyueying'],'Shu 1-3'],
  ['ja','tactics',['huangzhong'],'蜀 2-2'],
  ['ko','zhouyu',['zhouyu'],'불벽']
];
const devices = [[320,568],[360,640],[390,844],[590,1280],[844,390],[1366,768]];
const make = topic => 'utm_source=x&utm_medium=organic_social&utm_campaign='+topic;
async function prepare(page, errors) {
  page.on('pageerror', e=>errors.push(e.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) { errors.push(url.hostname); return route.abort(); }
    const file = path.resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(process.cwd()+path.sep) || !fs.existsSync(file)) {
      errors.push(url.pathname); return route.abort();
    }
    return route.fulfill({path:file});
  });
  page.setDefaultTimeout(7500);
}
async function tags(page, selector, campaign) {
  const urls = await page.locator(selector).evaluateAll(links=>links.map(l=>l.href));
  assert.equal(urls.length,2);
  const links = urls.map(h=>new URL(h));
  const play = links.find(u=>u.hostname==='play.google.com');
  const apple = links.find(u=>u.hostname==='apps.apple.com');
  assert(apple.pathname.endsWith('/id6820594185'));
  assert.equal(apple.searchParams.get('ct'),campaign);
  assert.equal(apple.searchParams.get('pt'),'126354169');
  assert.equal(play.searchParams.get('id'),'com.studjo.sanguocats');
  assert.equal(new URLSearchParams(play.searchParams.get('referrer')).get('utm_campaign'),campaign);
  assert(!decodeURIComponent(urls.join(' ')).includes('private-token'));
}
async function bounds(page, selector, viewport) {
  const boxes = await page.locator(selector).evaluateAll(links=>links.map(l=>{
    const {x,y,width,height}=l.getBoundingClientRect();
    return {x,y,width,height, hit: l.contains(document.elementFromPoint(x+width/2,y+height/2))};
  }));
  assert(boxes.length > 0);
  for(const b of boxes) {
    assert(b.x>=0 && b.width>=44 && b.height>=44 && b.x+b.width<=page.viewportSize().width+1,JSON.stringify(b));
    if(viewport) assert(b.y>=0 && b.y+b.height<=page.viewportSize().height+1 && b.hit,JSON.stringify(b));
  }
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
  try {
    const errors=[];
    const page=await browser.newPage();
    await prepare(page,errors);
    let total=0, journeys=0;
    for(const [w,h] of devices){
      await page.setViewportSize({width:w,height:h});
      for(const [lang,topic,heroes,needle] of cases){
        const url=origin+'/'+lang+'/?'+make(topic)+'&gclid=private-token&name=private-token';
        await page.goto(url);
        assert(await page.locator('.battle-answer h1').innerText());
        const links=page.locator('.battle-guides a');
        assert.equal(await links.count(),heroes.length,topic+' matching hero links');
        assert((await page.locator('.lead').innerText()).includes(needle));
        for (const lines of await page.locator('.lead span').evaluateAll(nodes=>nodes.map(n=>n.getClientRects().length))) assert.equal(lines,1);
        assert.equal(await page.locator('a[href*="private-token"]').count(),0);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        await bounds(page,'.battle-guides a');
        await bounds(page,'.hero-copy .stores a',h>=568);
        const tag='intl18_x_'+topic;
        await tags(page,'.hero-copy .stores a',tag);
        if(process.env.TIP_SHOTS && [320,360,390,1366].includes(w)){
          await page.screenshot({path:path.join(process.env.TIP_SHOTS,topic+'-'+w+'.png')});
        }
        total++;
        for (let i=0;i<heroes.length;i++){
          const link=links.nth(i);
          const u=new URL(await link.evaluate(a=>a.href));
          assert.equal(u.origin,origin);
          assert.equal(u.pathname,'/guide/'+lang+'/');
          assert.deepEqual(Object.fromEntries(u.searchParams),Object.fromEntries(new URLSearchParams(make(topic))));
          assert.equal(u.hash,'#'+heroes[i]);
          if(w===390){
            await link.focus();
            await page.keyboard.press('Enter');
          } else await link.click();
          await page.waitForURL(u.href);
          await page.waitForLoadState('load');
          assert.equal(await page.locator('section a:target').getAttribute('id'),heroes[i]);
          await tags(page,'.hero-stores a',tag);
          assert((await page.locator('#manual').inputValue()).endsWith('?via=roster#'+heroes[i]));
          assert.equal(await page.locator('a[href*="private-token"]').count(),0);
          if(w===390 && process.env.TIP_SHOTS){
            await page.screenshot({path:path.join(process.env.TIP_SHOTS,topic+'-'+heroes[i]+'-guide.png')});
          }
          await page.goBack({waitUntil:'load'});
          assert.equal(await links.count(),heroes.length);
          journeys++;
        }
      }
    }
    const bare=origin+'/ja/';
    await page.goto(bare);
    const ordinary=await page.locator('.lead').innerText();
    for(const search of [make('spears')+'&utm_source=x',make('spears')+'&utm_campaign=tactics',
      make('spears')+'&via=invite',make('spears')+'&entry=code',make('spears').replace('=x','=['),
      make('spears').replace('organic_social','referral'),make('rivals'),make('constructor'),
      make('spears').replace('=x','=reddit'),make('no-such-topic'),'via=invite']){
      await page.goto(bare+'?'+search);
      assert.equal(await page.locator('.lead').innerText(),ordinary);
      assert.equal(await page.locator('.battle-guides').count(),0);
    }
    await page.goto(origin+'/en/?'+make('rivals'));
    await page.locator('#languages a[hreflang="ja"]').click();
    assert.equal(await page.locator('.lead').innerText(),ordinary);
    await tags(page,'.hero-copy .stores a','intl18_x_rivals');
    const plain=await browser.newPage({javaScriptEnabled:false});
    await prepare(plain,errors);
    await plain.goto(bare+'?'+make('spears'));
    assert.equal(await plain.locator('.lead').innerText(),ordinary);
    await tags(plain,'.hero-copy .stores a','organic_global_202612');
    assert.deepEqual(errors,[]);
    console.log(total+' layouts, '+journeys+' hero paths, 11 fallbacks, locale switch and no-JS passed');
  } finally {await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1});
