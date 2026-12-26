const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const locales=require('./locales.json');
const origin='https://tuichengsanguo.com';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 try {
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin)return route.abort();
   return route.fulfill({path:'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':'')});
  });
  for(const [slug,locale] of Object.entries(locales)){
   for(const [width,height] of [[360,640],[390,844],[590,1280],[1280,800]]){
    await page.setViewportSize({width,height});
    await page.goto(origin+locale.path);
    await page.locator('.update-link').click();
    assert.equal(new URL(page.url()).hash,'#update');
    const block=page.locator('#update');
    assert.equal(await block.locator('strong').innerText(),locale.update[2]);
    assert.equal(await block.locator('a').count(),2);
    assert(await block.evaluate(el=>el.scrollWidth<=el.clientWidth));
    for(const a of await block.locator('a').all()){
     const box=await a.boundingBox();
     assert(box.x>=0&&box.x+box.width<=width&&box.height>=44);
    }
    if(process.env.SHOTS && width===360)
     await block.screenshot({path:process.env.SHOTS+'/'+slug+'.png'});
   }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS 8 languages x 4 widths, update navigation and both store links');
 }finally{await browser.close()}
})();
