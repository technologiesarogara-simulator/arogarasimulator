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
    const audit = await page.evaluate(() => {
      const set = (id,v) => { document.getElementById('lq-'+id).value=String(v); };
      set('nps','4'); set('sch','40'); set('q',30); set('rho',1000); set('mu',1); set('len',100); set('dz',0); set('dpeq',0); set('pup',6); set('fit-9',0);
      let base=window.AROLINE.liquid.compute();
      set('fit-9',2); let fittings=window.AROLINE.liquid.compute();
      set('dz',10); let rise=window.AROLINE.liquid.compute();
      set('q',0.01); let laminar=window.AROLINE.liquid.compute();
      set('nps',16); set('sch',5); let invalid=window.AROLINE.liquid.compute();
      return {base,fittings,rise,laminar,invalid};
    });
    const close=(a,b) => Math.abs(a-b) < Math.max(1e-9, Math.abs(b)*1e-8);
    const a=audit.base, area=Math.PI*a.D*a.D/4;
    if (!close(a.V,(30/3600)/area) || !close(a.Re,1000*a.V*a.D/0.001)) throw Error('continuity/Reynolds mismatch');
    if (!close(a.dpFricPa,a.f*100/a.D*1000*a.V*a.V/2)) throw Error('Darcy friction mismatch');
    if (!(audit.fittings.dpFitPa>0) || !close(audit.rise.dpStatPa,1000*9.81*10)) throw Error('fittings/elevation mismatch');
    if (!close(audit.rise.dpCompared, audit.rise.dpFricPa/1e5)) throw Error('per-length friction guideline included elevation or fittings');
    if (!(audit.laminar.Re<2100) || !close(audit.laminar.f,64/audit.laminar.Re)) throw Error('laminar factor mismatch');
    if (Number.isFinite(audit.invalid.D)) throw Error('unsupported schedule silently used another bore');
    console.log('PASS liquid continuity, Reynolds, Darcy, fittings, elevation, laminar and schedule cases');
    await page.click('[data-line-type="liquid"]');
    await page.evaluate(() => { for (const [id,v] of Object.entries({'p-destination':1,'p-rated':10,'p-vapour':0.03})) document.getElementById('lq-'+id).value=v; });
    await page.evaluate(() => { for (const [id,v] of Object.entries({nps:4,sch:40,q:30,rho:1000,mu:1,len:100,dz:0,dpeq:0,pup:6,tnorm:25})) document.getElementById('lq-'+id).value=v; window.AROLINE.liquid.calc(); window.AROENG.trace(); });
    const pchecks = await page.evaluate(() => document.getElementById('lq-advisor').textContent);
    if (!pchecks.includes('Destination pressure') || !pchecks.includes('Pipe pressure rating') || !pchecks.includes('Liquid phase screening')) throw Error('required pressure/phase checks missing');
    if (!(await page.getByText('Swamee–Jain', {exact:false}).count())) throw Error('calculation trace missing correlation');
    if (!(await page.getByText('m³/h / 3600', {exact:false}).count())) throw Error('trace flow conversion missing');
    await page.keyboard.press('Escape');
    const curve = page.locator('#lq-results svg[aria-label="Estimated liquid pressure change versus flow"] polyline');
    const before = await curve.getAttribute('points');
    await page.evaluate(() => { document.getElementById('lq-q').value='50'; window.AROLINE.liquid.calc(); });
    const after = await curve.getAttribute('points');
    if (!before || before === after) throw Error('liquid flow change did not update system curve');
    await page.evaluate(() => window.AROENG.report());
    if (!(await page.getByText('Liquid Line Sizing', {exact:false}).count())) throw Error('liquid report did not open');
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.AROLINE.liquid.setMode('manual'));
    if (!(await page.locator('#lq-pidblock').isVisible())) throw Error('manual drawing did not open');
    if (!(await page.locator('#lq-canvas').isVisible())) throw Error('3D view not visible in manual mode');
    const route = await page.evaluate(() => {
      window.AROPID.clear();
      let a = window.AROPID.addSeg(50,100,250,100,4,'40');
      window.AROPID.addItem('gate',a.id,0.5);
      window.AROPID.addSeg(250,100,250,200,4,'40');
      window.AROPID.render();
      return {summary:window.AROPID.summary(), image:window.AROPID.image2D(), len:Number(document.getElementById('lq-len').value)};
    });
    if (route.summary.legs !== 2 || route.summary.counts[0] !== 1 || !route.image.startsWith('data:image/png') || Math.abs(route.len-route.summary.L)>0.001) throw Error('drawing route or fitting did not update liquid inputs');
    const mixed = await page.evaluate(() => {
      window.AROPID.clear();
      const a=window.AROPID.addSeg(50,100,250,100,4,'40');
      window.AROPID.addItem('gate',a.id,0.5);
      window.AROPID.addSeg(250,100,450,100,2,'40');
      window.AROPID.render();
      let first=window.AROLINE.liquid.compute();
      document.getElementById('lq-q').value='60';
      let changed=window.AROLINE.liquid.compute();
      return {first,changed};
    });
    if (!mixed.first.route || mixed.first.route.length !== 2 || !(mixed.first.route[1].V > mixed.first.route[0].V)) throw Error('mixed bore per-leg velocity failed');
    if (!close(mixed.first.dpTotal, (mixed.first.route.reduce((s,l)=>s+l.dpPa,0)+mixed.first.dpAccelPa)/1e5+mixed.first.dpEq)) throw Error('mixed bore pressure balance failed');
    if (!(mixed.changed.route[0].V > mixed.first.route[0].V)) throw Error('mixed bore route did not recalculate on flow change');
    const crest = await page.evaluate(() => {
      window.AROPID.clear(); window.AROPID.addSeg(100,300,100,100,4,'40'); window.AROPID.addSeg(100,100,100,300,4,'40'); window.AROPID.render();
      document.getElementById('lq-q').value='1'; document.getElementById('lq-pup').value='0.5'; document.getElementById('lq-p-vapour').value='0.7';
      window.AROLINE.liquid.calc(); return {r:window.AROLINE.liquid.compute(), advisor:document.getElementById('lq-advisor').textContent};
    });
    if (!(crest.r.pMinGauge < crest.r.pDown && crest.r.pMinGauge + 1.01325 < 0.7 && crest.r.pDown + 1.01325 > 0.7)) throw Error('route crest minimum not detected');
    if (!crest.advisor.includes('leg 1 outlet')) throw Error('route minimum not reported in phase check');
    console.log('PASS route crest phase-pressure screening');
    const valley = await page.evaluate(() => {
      window.AROPID.clear(); window.AROPID.addSeg(100,100,100,300,4,'40'); window.AROPID.addSeg(100,300,100,100,4,'40'); window.AROPID.render();
      document.getElementById('lq-q').value='1'; document.getElementById('lq-pup').value='2'; document.getElementById('lq-p-rated').value='2.5';
      window.AROLINE.liquid.calc(); return {r:window.AROLINE.liquid.compute(), advisor:document.getElementById('lq-advisor').textContent};
    });
    if (!(valley.r.pMaxGauge > 2.5 && valley.r.pUp < 2.5 && valley.r.pDown < 2.5)) throw Error('route valley maximum not detected');
    if (!valley.advisor.includes('Highest checked pressure at leg 1 outlet')) throw Error('route maximum not reported in rating check');
    console.log('PASS route valley pressure-rating screening');
    const beforeUnits = await page.evaluate(() => window.AROLINE.liquid.compute());
    await page.selectOption('#global-unit-system','US');
    const afterUnits = await page.evaluate(() => window.AROLINE.liquid.compute());
    if (Math.abs(beforeUnits.Q-afterUnits.Q)>0.01 || Math.abs(beforeUnits.rho-afterUnits.rho)>0.5 || Math.abs(beforeUnits.L-afterUnits.L)>0.02) throw Error('unit conversion changed physical inputs');
    console.log('PASS liquid trace, report, live curve, drawing route/fittings, 3D visibility and unit conversion');
  } finally { if(browser) await browser.close(); server.kill(); }
})().catch(e=>{console.error(e);process.exitCode=1});
