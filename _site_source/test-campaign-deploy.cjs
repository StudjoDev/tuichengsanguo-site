// Serve previously published HTML with the assets available after rollout.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const origin='https://tuichengsanguo.com';
const published='6bd57270dacf5d8042cd00fcba1ac1c73f1fff79';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 try {
  const page=await browser.newPage({viewport:{width:360,height:640}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  let cached;
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==origin)return route.abort();
   const path=url.pathname.slice(1)+(url.pathname.endsWith('/')?'index.html':'');
   if(cached && route.request().isNavigationRequest()){
    return route.fulfill({body:execFileSync('git',['show',published+':'+path]),contentType:'text/html; charset=utf-8'});
   }
   return route.fulfill({path:'./'+path});
  });
  for(const dir of ['','en/','zh-hans/','ja/','ko/','es/','pt-br/','th/']){
   for(const mode of ['cached','home','guide']){
    cached=mode==='cached';
    const path=(mode==='guide'?'guide/':'')+dir;
    await page.goto(origin+'/'+path+'?utm_source=x&utm_medium=organic_social&utm_campaign=shu12&extra=discard-me');
    assert.deepEqual(errors,[],mode+' '+path+' '+errors.join(' '));
    const links=await page.locator('a[href*="apps.apple.com"],a[href*="play.google.com"]').evaluateAll(nodes=>nodes.map(n=>n.href));
    const stores=new Set();
    for(const link of links){
     const u=new URL(link);
     assert.ok(!link.includes('discard-me'));
     const tag=u.hostname==='apps.apple.com'?u.searchParams.get('ct'):
      new URLSearchParams(u.searchParams.get('referrer')).get('utm_campaign');
     assert.equal(tag,'intl18_x_shu12',mode+' '+path+' '+link);
     stores.add(u.hostname);
    }
    assert.equal(stores.size,2);
   }
  }
  console.log('8 cached landing pages, 8 new landing pages and 8 guides retain both store campaigns');
 }finally{await browser.close()}
})().catch(e=>{console.error(e); process.exitCode=1});
