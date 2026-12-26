// Local assets only. Verify actual links and module loading without visiting stores.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const origin='https://tuichengsanguo.com';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:360,height:640}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin)return route.abort();
   return route.fulfill({path:'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':'')});
  });
  async function checkStores(expected='intl18_friend_invite'){
   const links=await page.locator('a[href*="apps.apple.com"],a[href*="play.google.com"]').evaluateAll(as=>as.map(a=>a.href));
   const seen=new Set();
   for(const href of links){
    const u=new URL(href);
    assert(!href.includes('discard-me'));
    const campaign=u.hostname==='apps.apple.com'?u.searchParams.get('ct'):
      new URLSearchParams(u.searchParams.get('referrer')).get('utm_campaign');
    assert.equal(campaign,expected,href);
    seen.add(u.hostname);
   }
   assert.equal(seen.size,2);
  }
  for(const dir of ['','zh-hans/','en/','ja/','ko/','es/','th/','pt-br/']){
   await page.goto(origin+'/'+dir+'?via=invite&private=discard-me');
   const note=page.locator('#friend-note');
   assert(await note.isVisible());
   assert(!(await note.innerText()).includes('discard-me'));
   for(const width of [360,390,590,1280]){
     await page.setViewportSize({width,height:width===360?640:844});
     const rect=await note.boundingBox();
     assert(rect.x>=0 && rect.x+rect.width<=width && rect.height>40,dir+width);
     if(width===360) {
       assert(rect.y>=0 && rect.y+rect.height<=640,dir+' note below fold');
       for(const domain of ['apps.apple.com','play.google.com']){
         const box=await page.locator('a[href*="'+domain+'"]').first().boundingBox();
         assert(box.y>=0 && box.y+box.height<=640,dir+' '+domain+' below fold');
       }
     }
     assert(await note.evaluate(el=>el.scrollWidth<=el.clientWidth));
     if(process.env.NOTE_SHOTS && width===360)await page.screenshot({path:process.env.NOTE_SHOTS+'/'+(dir.slice(0,-1)||'tw')+'.png'});
   }
   await page.setViewportSize({width:360,height:640});
   await checkStores();
   await page.locator('a[href*="/duel/"]').first().click();
   await page.waitForURL(origin+'/duel/'+dir+'?via=invite');
   const guidance=await page.innerText('#how');
   assert(guidance.includes('SHU-') && guidance.includes('16'));
   assert.equal(await page.locator('#code').getAttribute('spellcheck'),'false');
   await page.fill('#code','AB01-2345-6789-CDEF');
   await page.click('#accept');
   assert.equal(await page.inputValue('#code'),'');
   assert.equal(await page.innerText('#hint'),guidance);
   assert.equal(page.url(),origin+'/duel/'+dir+'?via=invite');
   assert(await page.locator('#hint').evaluate(el=>el.scrollWidth<=el.clientWidth && el===document.activeElement));
   assert(await page.locator('a').evaluateAll(as=>as.every(a=>!a.href.includes('AB01'))));
   await checkStores();
   await page.locator('#current').click();
   await page.locator('#lang').click();
   await page.waitForLoadState('load');
   await checkStores();
   await page.locator('#home').click();
   await page.waitForLoadState('load');
   assert.equal(new URL(page.url()).search,'?via=invite');
   await checkStores();
   assert(await note.isVisible());
   for (const suffix of ['','?via=invite&via=invite','?via=invite&entry=x','?via=invite&utm_source=x']) {
     await page.goto(origin+'/'+dir+suffix);
     assert(await note.isHidden());
   }
   for (const [query,tag] of [
     ['?utm_source=youtube&utm_medium=organic_social&utm_campaign=tactics','intl18_youtube_tactics'],
     ['?utm_source=x&utm_medium=organic_social&utm_campaign=shu11','intl18_duel_x'],
     ['?utm_source=gamemint&utm_medium=referral&utm_campaign=launch','intl18_gamemint_launch'],
     ['?utm_source=ig&utm_medium=social&utm_content=link_in_bio','intl18_ig_profile'],
     ['?via=rostershare','intl18_friend_rostershare']
   ]) {
     await page.goto(origin+'/'+dir+query+'&private=discard-me');
     assert(await note.isHidden());
     await checkStores(tag);
     await page.locator('a[href*="/duel/"]').first().click();
     await page.waitForLoadState("load");
     assert.equal(new URL(page.url()).search,query);
     await checkStores(tag);
     await page.locator('#current').click();
     await page.locator('#lang').click();
     await page.waitForLoadState('load');
     await checkStores(tag);
     await page.locator('#home').click();
     await page.waitForLoadState('load');
     await page.waitForLoadState("load");
     assert.equal(new URL(page.url()).search,query);
     await checkStores(tag);
   }
  }
  for(const [referer,tag] of [['https://gamemint.tw/','intl18_gamemint_launch'],['','intl18_press_launch']]){
   await page.goto(origin+'/?utm_source=press&utm_medium=referral&utm_campaign=launch',referer?{referer}:{});
   await checkStores(tag);
   await page.locator('a[href*="/duel/"]').first().click();
   await page.waitForLoadState('load');
   await checkStores(tag);
  }
  await page.setViewportSize({width:360,height:640});
  for(const referer of ['https://gamebus.app/','https://gamebus.app/new/studjo-sanguocats?private=discard-me','https://gamebus.app.example/','']){
   await page.goto(origin+'/',referer?{referer}:{});
   const korean = page.locator('#gamebus-ko');
   if(!referer.startsWith('https://gamebus.app/')) {
     assert(await korean.isHidden());
     continue;
   }
   await checkStores('intl18_gamebus_ko');
   assert((await korean.boundingBox()).height>=44);
   assert(!((await korean.getAttribute('href')).includes('discard-me')));
   await korean.click();
   await page.waitForLoadState('load');
   assert.equal(new URL(page.url()).pathname,'/ko/');
   await checkStores('intl18_gamebus_ko');
   assert.equal(await page.locator('a[href="https://gamebus.app/new/studjo-sanguocats"][rel="noreferrer nofollow"]').count(),1);
   await page.locator('a[href*="/guide/"]').first().click();
   await page.waitForLoadState('load');
   await checkStores('intl18_gamebus_ko');
  }
  console.log('GameBus website → Korean homepage → roster passed, unrelated referrers unchanged');
  for(const referer of ['https://pixelpicked.com/game/27Gnz7W9wXP/tuicheng-sanguo','https://pixelpicked.com.example/','']){
   const tag=referer.includes('/game/')?'intl18_pixelpicked_tactics':'intl18_press_tactics';
   await page.goto(origin+'/en/?utm_source=press&utm_medium=referral&utm_campaign=tactics',referer?{referer}:{});
   await checkStores(tag);
   await page.locator('a[href*="/duel/"]').first().click();
   await page.waitForLoadState('load');
   await checkStores(tag);
   await page.locator('#current').click();
   await page.locator('#lang').click();
   await page.waitForLoadState('load');
   await checkStores(tag);
   assert(!page.url().includes('27Gnz7W9wXP'));
  }
  const {encode}=await import('../duel/code.mjs');
  const score='#'+encode(91);
  for(const dir of ['','zh-hans/','en/','ja/','ko/','es/','th/','pt-br/']){
   for(const [kind,suffix] of [['link',score],['native','&via=share'+score],
        ['game','&via=game'+score],['code','&entry=code'+score],['goal','&via=goal']]){
    const tag='intl18_duel_'+kind;
    await page.goto(origin+'/duel/'+dir+'?private=discard-me'+suffix);
    await checkStores(tag);
    await page.locator('#home').click();
    await page.waitForLoadState('load');
    assert.equal(page.url(),origin+'/'+dir+'?via=duel_'+kind);
    assert(await page.locator('#friend-note').isHidden());
    await checkStores(tag);
    const guide=await page.locator('a[href*="/guide/"]').getAttribute('href');
    assert.equal(new URL(guide,origin).href,origin+'/guide/'+dir+'?via=duel_'+kind);
    const alternatives=await page.locator('a[hreflang][lang]').evaluateAll(as=>as.map(a=>a.href));
    assert.equal(new Set(alternatives).size,8);
    for(const href of alternatives)assert.equal(new URL(href).search+'|'+new URL(href).hash,'?via=duel_'+kind+'|');
    await page.goto(alternatives.find(href=>href!==page.url()));
    await checkStores(tag);
    await page.locator('a[href*="/duel/"]').first().click();
    await page.waitForLoadState('load');
    await checkStores(tag);
    assert.equal(new URL(page.url()).hash,'');
    assert.equal(await page.locator('#code').inputValue(),'');
    // An invalid manual entry must not turn a referred visit into a direct one.
    await page.fill('#code','SHU-999-X');
    await page.click('#accept');
    await checkStores(tag);
    assert.equal(new URL(page.url()).search,'?via=duel_'+kind);
    await page.reload();
    await checkStores(tag);
    // A new valid score supersedes the previous campaign. Its address-bar
    // link must also work when pasted by a recipient in another language.
    await page.fill('#code',encode(76));
    await page.click('#accept');
    const address=page.url();
    assert.equal(new URL(address).search,'?entry=code');
    await page.goto(origin+'/duel/'+dir);
    await page.fill('#code',address);
    await page.click('#accept');
    assert.equal(await page.inputValue('#code'),encode(76));
    await checkStores('intl18_duel_code');
   }
  }
  console.log('40 duel to homepage and language return paths passed without forwarding scores');
  assert.deepEqual(errors,[]);
  console.log('48 campaign journeys passed: home, duel, language switch and home again');
 }finally{await browser.close()}
})();
