// Local page fixtures only, clipboard mocked even in the success case.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const origin='https://tuichengsanguo.com';
(async()=>{
 const {messages}=await import('../duel/messages.mjs');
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
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
   writeText:async text=>{if(window.rejectCopy) throw Error('denied'); window.copiedText=text}
  }}));
  await page.addInitScript(()=>{
   window.shares=[];
   Object.defineProperty(navigator,'canShare',{value:()=>!location.search.includes('disabled')});
   Object.defineProperty(navigator,'share',{value:async payload=>{
    window.shares.push(payload);
    if(window.problem)throw new DOMException('test',window.problem);
   }});
  });
  for(const [lang,m] of Object.entries(messages)){
   const url=origin+'/duel/'+(lang==='zh'?'':lang+'/');
   for(const [width,height] of [[360,640],[390,844],[590,1280],[1280,800]]){
    await page.setViewportSize({width,height});
    await page.goto(url+'?via=invite');
    const button=page.locator('#quick');
    const picker=page.locator('#quickShare');
    assert.equal(await picker.innerText(),m.quickShare);
    assert(await picker.evaluate(el=>el.scrollWidth<=el.clientWidth && el.offsetHeight>=44));
    assert.deepEqual(await page.evaluate(()=>window.shares),[]);
    await picker.click();
    const payload={title:m.home+' · '+m.title,text:m.rally,url:url+'?via=goal'};
    assert.deepEqual(await page.evaluate(()=>window.shares),[payload]);
    await page.goto(url+'?via=game&private=discard-me#SHU-080-8');
    await page.fill('#score','91');
    await page.click('#make');
    await page.click('#share');
    const [score]=await page.evaluate(()=>window.shares.splice(0));
    assert.ok(score.url.startsWith(url+'?via=share#SHU-091-'));
    for(const parts of [[score.url,score.text],[score.title,score.url,score.text]]){
     await page.fill('#code',parts.join('\n'));
     await page.click('#accept');
     assert.equal(await page.locator('#target').innerText(),m.friend+'91%');
     assert.equal(new URL(await page.locator('#ios').getAttribute('href')).searchParams.get('ct'),'intl18_duel_code');
     const android=new URL(await page.locator('#play').getAttribute('href'));
     assert.equal(new URLSearchParams(android.searchParams.get('referrer')).get('utm_campaign'),'intl18_duel_code');
    }
    await picker.click();
    assert.deepEqual(await page.evaluate(()=>window.shares),[payload]);
    await page.fill('#code',[payload.title,payload.text,payload.url].join('\n'));
    await page.click('#accept');
    assert.equal(await page.locator('#target').innerText(),m.goal);
    assert.equal(new URL(await page.locator('#ios').getAttribute('href')).searchParams.get('ct'),'intl18_duel_goal');
    await page.evaluate(()=>window.problem='AbortError');
    await picker.click();
    assert(await picker.isEnabled() && await picker.isVisible());
    await page.evaluate(()=>window.problem='NotAllowedError');
    await picker.click();
    assert(await picker.isHidden());
    assert(await button.evaluate(el=>document.activeElement===el && !window.copiedText));
    await page.goto(url+'?disabled');
    assert(await picker.isHidden());
    await page.fill('#score','86');
    await page.click('#make');
    assert(await page.locator('#share').isHidden());
    await page.click('#copyMessage');
    assert((await page.evaluate(()=>window.copiedText)).includes('#SHU-086-'));
    await page.fill('#score','87');
    assert.equal(await button.innerText(),m.quick);
    assert(await button.evaluate(el=>el.scrollWidth<=el.clientWidth && el.offsetHeight>=44));
    await button.click();
    assert.equal(await page.evaluate(()=>window.copiedText),m.rally+'\n'+url+'?via=goal');
    assert(await page.locator('#out').isHidden());
    const pasted=await page.evaluate(()=>window.copiedText);
    await page.goto(url+'?via=invite&private=discard-me#SHU-080-8');
    await page.locator('#code').fill(pasted);
    await page.locator('#accept').click();
    assert.equal(page.url(),url+'?via=goal');
    assert.equal(await page.locator('#target').innerText(),m.goal);
    assert.equal(await page.locator('#hint').innerText(),m.low);
    assert.equal(await page.locator('#code').inputValue(),'');
    assert(await page.locator('#out').isHidden());
    const play=new URL(await page.locator('#play').getAttribute('href'));
    assert.equal(new URLSearchParams(play.searchParams.get('referrer')).get('utm_campaign'),'intl18_duel_goal');
    await page.reload();
    assert.equal(await page.locator('#hint').innerText(),m.low);
    assert.equal(await page.locator('#target').innerText(),m.goal);
    assert.equal(new URL(await page.locator('#ios').getAttribute('href')).searchParams.get('ct'),'intl18_duel_goal');
    await page.evaluate(()=>window.rejectCopy=true);
    await button.click();
    assert(await page.locator('#quickText').evaluate(el=>el.selectionStart===0 && el.selectionEnd===el.value.length));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.GOAL_SHOT && lang==='zh' && width===360)
     await page.screenshot({path:process.env.GOAL_SHOT,fullPage:true});
   }
  }
  assert.deepEqual(errors,[]);
  console.log('Open challenge OS picker mock, cancel, copy, paste, reload and fallback passed in 8 languages × 4 desktop viewports');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
