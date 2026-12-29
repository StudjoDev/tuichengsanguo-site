// Run from repo root with Playwright installed. All requests use local files.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const locales=require('./locales.json');
const roster=require('./roster.json');
const origin='https://tuichengsanguo.com';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 try {
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if (url.origin!==origin) return route.abort();
    return route.fulfill({path:'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':'')});
  });
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{
      if(window.shareError) throw new DOMException('share failed',window.shareError);
      window.payload=data;
    }});
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async url=>{
      if(window.deny) throw Error('clipboard disabled');
      window.copied=url;
    }}});
  });
  for (const [slug,loc] of Object.entries(locales)) {
   const url=origin+'/guide'+loc.path;
   for (const [width,height] of [[360,640],[390,844],[590,1280],[1280,800]]) {
    await page.setViewportSize({width,height});
    await page.goto(url+'#zhaoyun');
    if(width===360){
      const meta=key=>page.locator('meta[property="'+key+'"],meta[name="'+key+'"]').getAttribute('content');
      const summary=await meta('description');
      assert.equal(await meta('og:description'),summary);
      assert.equal(await meta('og:title'),await page.title());
      assert.equal(await meta('og:locale'),loc.og_locale);
      assert.equal(await meta('og:url'),url);
      assert.equal(await meta('twitter:card'),'summary_large_image');
      const card = origin+'/assets/recruit-'+slug+'.jpg';
      for (const prefix of ['og','twitter']) {
        assert.equal(await meta(prefix+':image'),card);
        assert.equal(await meta(prefix+':image:alt'),summary);
      }
      assert.equal(await meta('og:image:type'),'image/jpeg');
      assert.equal(await meta('og:image:width'),'1200');
      assert.equal(await meta('og:image:height'),'630');
      assert.deepEqual(await page.evaluate(async src=>{
        const img=new Image();
        img.src=src;
        await img.decode();
        return [img.naturalWidth,img.naturalHeight];
      },card),[1200,630]);
      for(const hero of ['zhaoyun','lvbu']){
        const [route,chapter,stage]=roster.gates[hero].split('-');
        const text=roster.text[slug];
        assert(summary.includes(text[hero]) && summary.includes(text[route]+' '+chapter+'-'+stage),slug);
        assert((await page.title()).includes(text[hero]));
      }
    }
    assert.equal(await page.locator('section a[id]').count(),32);
    await page.waitForFunction(()=>document.querySelector(':target').getBoundingClientRect().top < innerHeight);
    assert(await page.evaluate(()=>[...document.querySelectorAll('.hero-stores a')].every(a=>{
      const rect=a.getBoundingClientRect();
      return rect.top>=0 && rect.bottom<=innerHeight && rect.height>=44;
    })),slug+' '+width);
    const text=roster.text[slug];
    assert.equal(await page.locator('#shu-1-1 .onward').textContent(),text.first+' 1-1 → '+text.next12+' → '+text.deploy12);
    assert(await page.locator('.recruit-route').isVisible());
    for(const route in roster.leads){
      const first=page.locator('#'+route+' .stage').first();
      assert.equal(await first.getAttribute('id'),route+'-1-1');
      assert.equal(await first.locator('p').first().textContent(),text[route+'-1-1']);
    }
    assert.equal(await page.locator('.reward').count(),5);
    for(const gate in roster.rewards){
      const reward=page.locator('#'+gate+' .reward');
      assert.equal(await reward.textContent(),text.first+' · '+text[gate+'-name']+' '+text[gate+'-effect']);
      assert(await reward.isVisible());
    }
    if(process.env.SCREEN_DIR && width===360){
      await page.screenshot({path:process.env.SCREEN_DIR+'/'+slug+'-route.png'});
    }
    assert.equal(await page.locator(':target').innerText(),roster.text[slug].zhaoyun);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
      document.querySelector(':target').getBoundingClientRect().top < innerHeight));
    if(process.env.SCREEN_DIR && (width===360||width===1280)){
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.screenshot({path:process.env.SCREEN_DIR+'/'+slug+width+'.png'});
    }
   }
   const actual=await page.locator('section a[id]').evaluateAll(nodes=>nodes.map(a=>[
     a.id,a.textContent,a.closest('section').id,a.closest('.stage')?.querySelector('b').textContent]));
   for (const [id,name,faction,stage] of actual) {
    assert.equal(name,roster.text[slug][id]);
    const tip=await page.locator('#'+id).getAttribute('data-tip');
    assert(tip.includes(name) && tip.includes(roster.text[slug][faction]));
    if(stage) {
      assert(tip.includes(stage));
      const auto=['dongzhuo','lvbu','menghuo','zhurong'].includes(id);
      assert.equal(Boolean(roster.joins[id]),auto);
      const method=await page.locator('#'+id+' ~ small').textContent();
      if(auto){
        assert(tip.includes(method.slice(1,-1)));
        assert(!method.includes(roster.text[slug].trial));
      } else assert.equal(method,'('+roster.text[slug].trial+')');
    }
    assert.equal(roster.gates[id],stage?faction+'-'+stage:'intro:'+faction);
   }
   await page.setViewportSize({width:360,height:640});
   for(const [id] of actual){
    await page.goto(url+'?via=rostershare&test='+id+'#'+id);
    await page.waitForFunction(()=>document.querySelector(':target').getBoundingClientRect().top < innerHeight);
    const trial=!roster.gates[id].startsWith('intro:') && !roster.joins[id];
    const path=page.locator('.recruit-route');
    assert.equal(await path.count(),Number(trial),slug+' '+id);
    if(trial){
      const t=roster.text[slug];
      assert.equal(await path.textContent(),await page.locator('#'+id).getAttribute('data-tip')+' '+[t.heroes,t[id],t.openTrial,t.startTrial].join(' → '));
      assert(await path.evaluate(el=>el.getBoundingClientRect().top>=0 && el.getBoundingClientRect().bottom<=innerHeight && el.scrollWidth<=el.clientWidth));
    }
    const bounds=await page.locator('.hero-stores a').evaluateAll(links=>links.map(a=>a.getBoundingClientRect().toJSON()));
    assert.equal(bounds.length,2);
    assert(bounds.every(b=>b.top>=0 && b.bottom<=640 && b.left>=0 && b.right<=360 && b.height>=44),slug+' '+id+' '+JSON.stringify(bounds));
   }
   for(const [search,expected] of [['?utm_source=note&utm_medium=organic_social&utm_campaign=rivals','intl18_note_rivals'],
      ['?utm_source=note&utm_medium=organic_social&utm_campaign=tactics','intl18_note_tactics'],
      ['','intl18_roster_'+slug.replace('-','_')],
      ['?via=roster&private=secret','intl18_friend_roster'],
      ['?via=rostershare&private=secret','intl18_friend_rostershare'],
      ['?via=invite&private=secret','intl18_friend_invite'],
      ['?utm_source=x&utm_medium=organic_social&utm_campaign=shu12&private=secret','intl18_x_shu12']]){
    await page.goto(url+search+'#lvbu');
    const apple=new URL(await page.locator('.store-apple').getAttribute('href'));
    const play=new URL(await page.locator('.store-play').getAttribute('href'));
    assert.equal(apple.searchParams.get('ct'),expected);
    assert.equal(new URLSearchParams(play.searchParams.get('referrer')).get('utm_campaign'),expected);
    assert(![apple,play].some(u=>u.href.includes('secret')));
    const languages=await page.locator('#languages a').evaluateAll(nodes=>nodes.map(a=>a.href));
    assert.equal(languages.length,8);
    assert(languages.every(h=>h.endsWith('#lvbu')&&!h.includes('secret')&&(!search||h.includes(search.slice(1,6)))));
    assert.deepEqual(await page.locator('.hero-stores a').evaluateAll(nodes=>nodes.map(a=>a.href)),[play.href,apple.href]);
    await page.click('#share');
    const payload=await page.evaluate(()=>window.payload);
    assert.equal(payload.url,url+'?via=rostershare#lvbu');
    assert(payload.text.includes(roster.text[slug].lvbu));
    assert(!JSON.stringify(payload).includes('secret'));
    await page.evaluate(()=>window.shareError='AbortError');
    await page.click('#share');
    assert(!await page.isVisible('#manual'));
    assert(!await page.evaluate(()=>window.copied));
    await page.evaluate(()=>window.shareError='NotAllowedError');
    await page.click('#share');
    assert(await page.isVisible('#manual'));
    assert.equal(await page.inputValue('#manual'),url+'?via=roster#lvbu');
    await page.click('#copy');
    assert.equal(await page.evaluate(()=>window.copied),url+'?via=roster#lvbu');
    await page.evaluate(()=>window.deny=true);
    await page.click('#zhaoyun');
    await page.waitForFunction(()=>document.querySelector('#manual').value.endsWith('#zhaoyun'));
    await page.click('#copy');
    assert(await page.isVisible('#manual'));
    assert.equal(await page.inputValue('#manual'),url+'?via=roster#zhaoyun');
    await page.goto(url+search+'#unknown');
    await page.waitForSelector('#copy',{state:'hidden'});
    assert(!await page.isVisible('#share'));
    assert.equal(await page.locator('.hero-stores').count(),0);
    await page.evaluate(()=>{Object.defineProperty(navigator,'share',{value:undefined});location.hash='liubei'});
    await page.waitForSelector('#copy');
    assert(!await page.isVisible('#share'));
   }
  }
  assert.deepEqual(errors,[]);
  console.log('32 layouts, 256 hero gates and 40 campaign, copy and fallback flows passed');
 } finally {await browser.close()}
})();
