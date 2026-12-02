'use strict';
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
(async () => {
  const server = spawn(process.env.PHE_TEST_PYTHON || 'python3', ['-m', 'http.server', '9312', '--directory', path.join(__dirname, '..')], { stdio: 'ignore' });
  let browser;
  try {
    await new Promise(r => setTimeout(r, 1500));
    browser = await chromium.launch({executablePath: process.env.PW_CHROMIUM_PATH, headless: true});
    const page = await browser.newPage({viewport:{width:1600,height:1000}});
    await page.goto('http://localhost:9312/index.html');
    await page.click('[data-launch]');
    if (await page.locator('#aro-demo-link').isVisible()) { await page.click('#aro-demo-link'); await page.fill('#aro-demo-code','ARO-DEV-2026'); await page.click('#aro-demo-btn'); }
    await page.click('[data-tab="line-tab"]');
    for (const [type, prefix] of [['liquid','lq'],['gas','gs'],['steam','st'],['slurry','sl'],['twophase','tp2']]) {
      await page.click('[data-line-type="'+type+'"]');
      await page.locator('#'+prefix+'-results').waitFor();
      const a = await page.evaluate(({type,prefix}) => {
        const m = type === 'twophase' ? window.AROTP : window.AROLINE[type];
        const r = m.compute();
        return {r, canvas:!!document.getElementById(prefix+'-canvas')};
      },{type,prefix});
      if (!a.r || !a.canvas) throw Error(type+' calculation or 3D canvas missing');
      if (type !== 'twophase' && Math.abs(a.r.thkIn-(a.r.odIn-a.r.idIn)/2)>1e-10) throw Error(type+' wall thickness');
      if (type === 'steam' && Math.abs(a.r.props.v*a.r.rho-1)>1e-9) throw Error('steam density/volume inconsistent');
      if (type === 'twophase' && Math.abs(a.r.muMix-(a.r.x*a.r.muG+(1-a.r.x)*a.r.muL))>1e-9) throw Error('two-phase viscosity weighting');
      console.log('PASS '+type+' calculation and 3D canvas');
    }
    const vacuum = await page.evaluate(() => {
      document.getElementById('lq-pup').value = '-0.5';
      document.getElementById('lq-q').value = '0.001';
      document.getElementById('lq-dz').value = '0';
      document.getElementById('lq-dpeq').value = '0';
      return window.AROLINE.liquid.compute();
    });
    if (!(vacuum.pDown < 0 && vacuum.pDown + 1.01325 > 0 && vacuum.pDownOk)) throw Error('valid vacuum incorrectly rejected');
    console.log('PASS negative gauge pressure with positive absolute pressure');
    const allowance = await page.evaluate(() => {
      document.getElementById('lq-len').value = '20';
      document.getElementById('lq-svc').value = 'Pump discharge';
      document.getElementById('lq-dpallow').value = '';
      return window.AROLINE.liquid.compute().dpAllow;
    });
    if (Math.abs(allowance - 0.09) > 1e-9) throw Error('bar per 100 m allowance is not scaled to line length');
    console.log('PASS liquid service pressure-drop allowance');
  } finally { if(browser) await browser.close(); server.kill(); }
})().catch(e=>{console.error(e);process.exitCode=1});
