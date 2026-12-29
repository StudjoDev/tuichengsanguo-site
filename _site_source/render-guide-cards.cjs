// Static print view. Reuse the exact, already localized title, stages and actions.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const locales = require('./locales.json');
const base = path.resolve(__dirname,'..');
const origin = 'https://tuichengsanguo.com';
const style = fs.readFileSync(path.join(__dirname,'guide-card.css'),'utf8');
const out = process.env.GUIDE_CARD_DIR || path.join(base,'assets');
const allowed = ['keyart.webp', 'portrait-zhaoyun.png', 'portrait-lvbu.png'];

(async () => {
  const browser = await chromium.launch({channel:'chrome', args:['--mute-audio']});
  try {
    const page = await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
    // No network requests, scripts, links or external fonts from the actual page.
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      const file = allowed.find(name => url.pathname === '/assets/' + name);
      if (url.origin === origin && file) return route.fulfill({path:path.join(base, 'assets',file)});
      return route.abort();
    });
    const ready = [];
    for (const [slug,loc] of Object.entries(locales)) {
      const raw = fs.readFileSync(path.join(base,'guide',loc.path,'index.html'),'utf8');
      await page.setContent('<!doctype html><html lang="' + loc.lang + '"><head><base href="' + origin + '/"><style>' + style + '</style></head><body></body></html>');
      const info = await page.evaluate(async html => {
        const source = document.createElement('template');
        source.innerHTML = html;
        for (const selector of ['.brand','main h1','main .examples']) {
          const item = source.content.querySelector(selector);
          item.querySelectorAll('i').forEach(n => n.remove());
          if (selector === '.brand') item.textContent = item.textContent.trim();
          document.body.append(item);
        }
        const background = new Image();
        background.src = '/assets/keyart.webp';
        await Promise.all([...document.images,background].map(img => img.decode()));
        await document.fonts.ready;
        const nodes = [...document.querySelectorAll('.brand,h1,strong,span')];
        for (const el of nodes) {
          for (let px = parseInt(getComputedStyle(el).fontSize,10); px>30 && el.scrollWidth > el.clientWidth; ) {
            el.style.fontSize = --px + 'px';
          }
        }
        const bounds = [...document.querySelectorAll('img,.brand,h1,strong,span')].map(el => {
          const r = el.getBoundingClientRect();
          return r.left < 34 || r.right > 1166 || r.top < 25 || r.bottom > 608 || el.scrollWidth > el.clientWidth;
        });
        return {outside:bounds.some(Boolean), portraits:[...document.images].map(el=>el.getAttribute('src')),
                labels:nodes.map(el=>el.textContent.trim()),bottom:document.querySelector('.examples').getBoundingClientRect().bottom};
      },raw);
      assert.equal(info.outside,false,JSON.stringify({slug,...info}));
      assert.deepEqual(info.portraits,allowed.slice(1).map(x=>'/assets/'+x));
      assert.equal(info.labels.length,8);
      assert.ok(info.labels[1].includes('32') && info.labels[3].includes('1-2') && info.labels[6].includes('1-3'));
      const jpeg = await page.screenshot({type:'jpeg',quality:92});
      assert(jpeg.length > 25000 && jpeg.length < 400000,slug);
      ready.push([slug,jpeg]);
      console.log(slug,info.labels.join(' · '),Math.round(info.bottom),jpeg.length);
    }
    fs.mkdirSync(out,{recursive:true});
    for (const [slug,jpeg] of ready) fs.writeFileSync(path.join(out,'recruit-' + slug + '.jpg'),jpeg);
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
