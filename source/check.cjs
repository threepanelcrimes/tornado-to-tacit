// Offline UI checks. Optional Playwright dependency. No live network or wallet.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../build/site'));
const preview = process.argv[3] && path.resolve(process.argv[3]);
const origin = 'https://review.wei.test';
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css',
  '.wasm':'application/wasm','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon'};

(async () => {
  const browser = await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL || 'chrome'});
  const errors=[], missing=new Set(), documents=[];
  try {
    const ctx=await browser.newContext({serviceWorkers:'block'});
    await ctx.routeWebSocket('**/*', s=>s.close());
    await ctx.route('**/*', async r=>{
      const req=r.request(),u=new URL(req.url());
      if(u.origin!==origin||req.method()!=='GET') return r.abort();
      const name=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
      if(!name.startsWith(root+path.sep)||!fs.existsSync(name)){
        missing.add(u.pathname);
        return r.abort();
      }
      if(req.isNavigationRequest()) documents.push(u.pathname);
      return r.fulfill({path:name,contentType:types[path.extname(name)] || 'application/octet-stream'});
    });
    for(const [width,height] of [[1360,935],[390,844],[320,780],[640,920],[820,930],[1024,900],[1440,960]]){
      const page=await ctx.newPage();
      page.setDefaultTimeout(5500);
      page.on('pageerror',e=>errors.push(e.message));
      await page.emulateMedia({colorScheme:width===1440?'dark':'light'});
      await page.setViewportSize({width,height});
      const before=documents.length;
      await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
      const panel=page.locator('#sfc-tornado'), guide=page.locator('.sf-migration h2');
      const ready=()=>panel.getByRole('button',{name:'Connect wallet'}).waitFor();
      await ready();
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(600);
      assert.deepEqual(documents.slice(before),['/']);
      assert.equal(page.url(),origin+'/');
      assert(await guide.isVisible());
      assert.equal(await page.locator('#sf-migration-steps li').count(),4);
      assert.equal(await page.evaluate(()=>window.scrollY),0);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      assert(await panel.getByRole('button',{name:'Upload a backup'}).isVisible());
      assert(await panel.getByRole('button',{name:'Find with my wallet'}).isVisible());
      if(preview && [1360,390].includes(width))await page.screenshot({path:path.join(preview,width===1360?'Desktop.png':'Mobile.png')});
      const privacy=page.locator('.sf-privacy summary');
      await privacy.focus();await page.keyboard.press('Enter');
      assert(await page.locator('.sf-privacy p').first().isVisible());
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      if(preview && width===1360)await page.screenshot({path:path.join(preview,'Privacy.png')});
      await page.keyboard.press('Enter');
      if(width < 820) {
        await page.locator('.sf-phone a').click();
        await page.waitForFunction(()=>document.querySelector('#sf-migration-steps').getBoundingClientRect().top<30);
        await page.locator('.sf-back a').click();
        await page.waitForFunction(()=>window.scrollY<5);
      }
      if(width===1360 || width===390) {
        // Resolve lazy modules and WASM without calling a wallet, RPC or prover.
        await page.evaluate(async()=>{
          await Promise.all([
            import('/evm-wallet.js?cb=6cf496d9'), import('/starfish/wallet/starfish-v2-wallet.js?cb=7ec72a21'),
            import('/starfish/wallet/wc.js?cb=ce260420'), import('/trade/sign-in.js?cb=0ab4f3fe'),
            import('/starfish/wallet/box-complete.js?cb=58f2353e'), import('/ask.js?cb=34b00aa3')
          ]);
          for(const p of ['/starfish/wallet/tacit_wallet_v2_bg.wasm','/vendor/fixed-pool-prover_bg.wasm']){
            const asset=await fetch(p);
            if(!asset.ok || !WebAssembly.validate(await asset.arrayBuffer())) throw Error('WASM unavailable '+p);
          }
        });
        await page.locator('[data-tab=send]').click();
        assert(!await guide.isVisible() && !await privacy.isVisible());
        await page.goto(origin+'/starfish/?move=tornado');await ready();
        assert(await guide.isVisible());
        // Check CSS emphasis using only synthetic display flags. No keys or notes.
        for(const [i,markup] of [[1,''],[2,'<label class="sft-note"><input type="checkbox" checked></label>'],[3,'<div class="sft-runs"></div>']]){
          assert(await page.evaluate(({i,markup})=>{
            document.querySelector('#sfc-bal').hidden=false;
            document.querySelector('#sfc-tornado').innerHTML=markup;
            const colors=Array.from(document.querySelectorAll('#sf-migration-steps li>span'),s=>getComputedStyle(s).backgroundColor);
            return colors.filter(c=>c===colors[i]).length===1;
          },{i,markup}));
        }
        await page.goto(origin+'/starfish/');
        await page.locator('#sfc-go').waitFor();
        assert(!await guide.isVisible());
        await page.locator('#sfc-coin').click();
        await page.locator('#sfc-menu [data-asset="eth-tornado"]').click();
        await ready();
        assert(await guide.isVisible());
        await page.goto(origin+'/starfish/docs/privacy/');
        await page.locator('h1').first().waitFor();
      }
      await page.close();
      console.log(width+'px passed');
    }
    assert.deepEqual([...missing],[]);
    assert.deepEqual(errors,[]);
    console.log('Passed. All navigations were intercepted locally.');
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
