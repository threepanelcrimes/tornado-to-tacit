// No network access is needed unless --live is requested.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const live = process.argv.includes('--live');
const repo = 'https://github.com/threepanelcrimes/tornado-to-tacit';
const base = 'https://threepanelcrimes.github.io/tornado-to-tacit/';
const docs = path.resolve(__dirname, '../docs');
const types = {'.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2', '.webp':'image/webp', '.html':'text/html; charset=utf-8'};
const errors = [];

(async () => {
  const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'chrome', headless:true});
  try {
    const ctx = await browser.newContext({serviceWorkers:'block'});
    await ctx.route('**/*', async r => {
      const url = r.request().url();
      const file = path.resolve(docs, url.slice(base.length) || 'index.html');
      const type = types[path.extname(file)];
      if (!url.startsWith(base) || !file.startsWith(docs + path.sep) ||
          !type || !fs.existsSync(file) || r.request().method() !== 'GET') {
        errors.push('Unexpected request ' + url);
        return r.abort();
      }
      return live ? r.continue() : r.fulfill({path:file,contentType:type});
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+r.url())});
    await page.goto(base,{timeout:30000});
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.locator('input,textarea,form,iframe,[contenteditable]').count(),0);
    assert.equal(await page.locator('a[href^="http"]').count(),1);
    assert.equal(await page.getByRole('link',{name:'View code'}).getAttribute('href'),repo);
    assert(await page.locator('.art').evaluate(i=>i.complete && i.naturalWidth>0));
    for (const width of [1440,1024,811,720,390,360,320]) {
      await page.setViewportSize({width,height:900});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      if (process.env.CAPTURE && [1440,390,320].includes(width)) {
        await page.screenshot({path:path.join(process.env.CAPTURE,'demo-'+width+'.png')});
      }
    }
    for (const width of [1440,390,320]) {
      await page.setViewportSize({width,height:900});
      await page.locator('#panel1 .next').click();
      for (const id of ['text','backup','wallet']) {
        await page.locator('[aria-controls="'+id+'"]').press('Space');
        assert.equal(await page.locator('.paths p:visible').getAttribute('id'),id);
      }
      await page.locator('#panel2 .next').click();
      await page.locator('#panel3 .next').click();
      await page.locator('#panel4 .help').click();
      assert.equal(await page.locator('#pending[open]').count(),1);
      await page.locator('#privacy summary').click();
      await page.locator('nav a[href="#privacy"]').click();
      assert.equal(await page.locator('#privacy[open]').count(),1);
      await page.locator('.all').click();
      assert.equal(await page.locator('.panel:visible').count(),4);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await page.locator('#head1').click();
    }
    assert.deepEqual(errors,[]);
    console.log(live ? 'Public GitHub Pages demo passed.' : 'Local demo passed.');
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
