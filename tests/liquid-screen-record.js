'use strict';
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
(async () => {
  const out=path.join(__dirname,'..','audit-recording'); fs.mkdirSync(out,{recursive:true});
  const server=spawn(process.env.PHE_TEST_PYTHON || 'python3',['-m','http.server','9315','--directory',path.join(__dirname,'..')],{stdio:'ignore'});
  let browser;
  try {
    await new Promise(r=>setTimeout(r,1500));
    browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM_PATH,headless:true});
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const shot=async n=>{await page.waitForTimeout(800);await page.screenshot({path:path.join(out,`${n}.png`)});};
    await page.goto('http://localhost:9315/index.html'); await page.click('[data-launch]');
    if(await page.locator('#aro-demo-link').isVisible()){await page.click('#aro-demo-link');await page.fill('#aro-demo-code','ARO-DEV-2026');await page.click('#aro-demo-btn');}
    await page.click('[data-tab="line-tab"]');await page.click('[data-line-type="liquid"]');
    await page.evaluate(()=>{for(const [k,v] of Object.entries({q:30,rho:1000,mu:1,len:100,dz:0,dpeq:0,pup:6,tnorm:25}))document.getElementById('lq-'+k).value=v;window.AROLINE.liquid.calc();});
    await shot('01-input');
    await page.locator('#lq-results').scrollIntoViewIfNeeded();await shot('02-results');
    await page.evaluate(()=>window.AROENG.trace());await shot('03-trace');await page.keyboard.press('Escape');
    await page.evaluate(()=>window.AROENG.report());await shot('04-report');await page.keyboard.press('Escape');
    await page.evaluate(()=>{window.AROLINE.liquid.setMode('manual');window.AROPID.clear();const s=window.AROPID.addSeg(50,100,250,100,4,'40');window.AROPID.addItem('gate',s.id,0.5);window.AROPID.addSeg(250,100,250,200,4,'40');window.AROPID.render();});
    await page.locator('#lq-pidblock').scrollIntoViewIfNeeded();await shot('05-drawing');
    await page.locator('#lq-canvas').scrollIntoViewIfNeeded();await shot('06-3d');
    console.log('Captured liquid sizing demonstration frames in '+out);
  } finally {if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
