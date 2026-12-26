// Exercise the actual header jump before choosing another language.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const locales=Object.values(require('./locales.json'));
const origin='https://tuichengsanguo.com';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 try {
  const page=await browser.newPage({viewport:{width:360,height:640}});
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==origin) return route.abort();
   return route.fulfill({path:'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':'')});
  });
  for(const [i,from] of locales.entries()){
   const to=locales[(i+1)%locales.length];
   for(const [hash,expected] of [['#zhaoyun','#zhaoyun'],['#unknown',''],['','']]){
    await page.goto(origin+'/guide'+from.path+'?via=roster&private=secret'+hash);
    const jump=page.locator('header a[href="#languages"]');
    if(i%2) await jump.press('Enter');
    else await jump.click();
    await page.waitForFunction(()=>document.querySelector('#languages').getBoundingClientRect().top<innerHeight);
    const target=page.locator('#languages a[hreflang="'+to.lang+'"]');
    const url=origin+'/guide'+to.path+'?via=roster'+expected;
    assert.equal(await target.evaluate(a=>a.href),url);
    await target.click();
    await page.waitForURL(url);
    assert.equal(await page.locator('.hero-stores').count(),expected?1:0);
    assert.equal(new URL(await page.locator('.store-apple').getAttribute('href')).searchParams.get('ct'),'intl18_friend_roster');
    const play=new URL(await page.locator('.store-play').getAttribute('href'));
    assert.equal(new URLSearchParams(play.searchParams.get('referrer')).get('utm_campaign'),'intl18_friend_roster');
   }
  }
  console.log('24 header language changes passed');
 } finally {await browser.close()}
})();
