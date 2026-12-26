// Local files only. Pass the game's localization directory to check every menu label.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const locales=require('./locales.json');
const copy=require('./help.json');
const origin='https://tuichengsanguo.com';
const gameLabels=process.argv[2];
const legacyLabels=process.argv[3];
const dimensions=[[360,640],[390,844],[590,1280],[1280,800],[320,600]];
const sitemap=fs.readFileSync('sitemap.xml','utf8');
function gameTerms(slug,folder=gameLabels){
  const lang=({'zh-hant':'zh_TW','zh-hans':'zh_CN','pt-br':'pt_BR'})[slug]||slug;
  const po=fs.readFileSync(path.resolve(folder,lang+'.po'),'utf8');
  const terms=Object.fromEntries([...po.matchAll(/^msgid "([^"]+)"\nmsgstr "([^"]*)"$/gm)].map(([,k,v])=>[k,v]));
  const settings=['出征','選單','設定'].map(key=>terms[key]);
  return {
    purchase:[...settings,terms['永久免廣告'],terms['恢復購買']],
    analytics:[...settings,terms['進階與資料'],terms['遊玩分析與當機報告']],
    prior:terms['分享匿名遊玩數據'],
    quote:terms['重新查價']
  };
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 const errors=[];
 try{
   const page=await browser.newPage();
   page.on('pageerror',error=>errors.push(error.message));
   await page.route('**/*',route=>{
     const u=new URL(route.request().url());
     if(u.origin!==origin)return route.abort();
     return route.fulfill({path:'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':'')});
   });
   for(const [slug,l] of Object.entries(locales)){
     const dest='/help'+l.path;
     assert.equal(sitemap.split('<loc>'+origin+dest+'</loc>').length-1,1);
     const terms=gameLabels?gameTerms(slug):null;
     for(const [width,height] of dimensions){
       const tag=slug+' '+width;
       await page.setViewportSize({width,height});
       await page.goto(origin+l.path+'?via=invite&private=discard-me');
       const opening=page.locator('.help-link a');
       assert.equal(await opening.getAttribute('href'),dest+'#restore');
       assert((await opening.boundingBox()).height>=44);
       await opening.click();
       assert.equal(page.url(),origin+dest+'#restore');
       assert.equal(await page.locator('html').getAttribute('lang'),l.lang);
       assert.equal(await page.locator('[rel="canonical"]').getAttribute('href'),origin+dest);
       assert.equal(await page.locator('[rel="alternate"]').count(),9);
       assert.equal(await page.locator('#languages a').count(),8);
       assert.equal(await page.locator('[aria-current]').getAttribute('href'),dest);
       assert.equal(await page.locator('script,form,input,iframe,video,object').count(),0);
       assert.equal(await page.locator('a[href^="mailto:"]').getAttribute('href'),'mailto:support@tuichengsanguo.com');
       assert.equal(await page.locator('a[hreflang="zh-Hant"][href="/privacy.html"]').count(),1);
       assert.equal(await page.locator('a[hreflang="en"][href="/privacy.html#privacy-en"]').count(),1);
       assert(!(await page.content()).includes('discard-me'));
       const notices=await page.locator('#analytics p').allTextContents();
       assert.deepEqual(notices,[copy[slug].choice,copy[slug].prior_label,copy[slug].crashes],tag);
       assert(notices[0].includes('Firebase') && notices[2].includes('Crashlytics'),tag);
       assert(notices[1].includes('1.0.9'),tag);
       if(legacyLabels){
         const legacy=gameTerms(slug,legacyLabels);
         assert(legacy.prior && notices[1].includes(legacy.prior),tag);
         assert.deepEqual(terms.purchase,legacy.purchase,tag);
         assert.deepEqual(terms.analytics.slice(0,-1),legacy.analytics.slice(0,-1),tag);
       }
       if(terms){
         assert.deepEqual(await page.locator('#restore li').allTextContents(),terms.purchase);
         assert.deepEqual(await page.locator('#analytics li').allTextContents(),terms.analytics);
         assert((await page.locator('#price').innerText()).includes(terms.quote));
       }
       assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tag);
       assert(await page.locator('a:visible').evaluateAll(as=>as.every(a=>{
         const r=a.getBoundingClientRect();
         return r.left>=-.5&&r.right<=innerWidth+.5&&r.height>=44&&a.scrollWidth<=a.clientWidth+1;
       })),tag+' link sizing');
       assert(await page.locator('a[href^="#"]').evaluateAll(as=>as.every(a=>document.querySelector(a.hash))),tag);
       assert(await page.locator('#restore h2').evaluate(h=>h.getBoundingClientRect().top>=0&&h.getBoundingClientRect().bottom<innerHeight),tag+' restoration entry');
       if(width===360||width===1280){
         if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,slug+'-'+width+'.png'),fullPage:true});
         await page.locator('#payment a').focus();
         await page.keyboard.press('Enter');
         await page.waitForURL(origin+dest+'#support');
         assert(await page.locator('#support').evaluate(s=>s.getBoundingClientRect().top<innerHeight));
         const next=slug==='en'?'zh-hant':'en';
         const language=page.locator('#languages [lang="'+locales[next].lang+'"]');
         await language.click();
         await page.waitForURL(origin+'/help'+locales[next].path);
         assert.equal(await page.locator('h1').textContent(),copy[next].title);
         await page.locator('.brand').click();
         await page.waitForURL(origin+locales[next].path);
       }
     }
   }
   assert.deepEqual(errors,[]);
   console.log('PASS 8 languages × 5 widths, direct restore anchors, keyboard support, language switch, paths'+(gameLabels?', game labels':''));
 }finally{await browser.close()}
})();
