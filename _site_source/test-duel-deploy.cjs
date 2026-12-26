// Emulate a cached bilingual document fetching its script after the multilingual release.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const old=execFileSync('git',['show','6bd57270dacf5d8042cd00fcba1ac1c73f1fff79:duel/index.html']);
const origin='https://tuichengsanguo.com';
(async()=>{
 const {encode}=await import('../duel/code.mjs');
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 try {
  for(const cached of [true,false])for(const language of ['zh','en']){
   const page=await browser.newPage({viewport:{width:360,height:640}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(cached && url.pathname==='/duel/')return route.fulfill({body:old,contentType:'text/html; charset=utf-8'});
    return route.fulfill({path:'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':'')});
   });
   await page.goto(origin+'/duel/?lang='+language+'#'+encode(83));
   assert.deepEqual(errors,[],language+' cached='+cached+' '+errors.join('; '));
   assert.equal(await page.locator('#code').inputValue(),encode(83));
   assert.match(await page.locator('#target').innerText(),/83%/);
   assert.equal(await page.locator('html').getAttribute('lang'),language==='zh'?'zh-Hant':'en');
   await page.fill('#score','90');
   await page.click('#make');
   const url=new URL(await page.inputValue('#link'));
   assert.equal(url.origin,origin);
   assert.equal(url.hash,'#'+encode(90));
   assert.match(await page.locator('#result').innerText(),/7/);
   await page.goto(url.href);
   await page.reload();
   assert.equal(await page.locator('#code').inputValue(),encode(90));
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('Cached and current zh/en challenges read, compare and reopen scores');
 }finally{await browser.close()}
})();
