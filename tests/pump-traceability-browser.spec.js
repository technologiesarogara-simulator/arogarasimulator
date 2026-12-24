'use strict';
const {chromium}=require('playwright');
const {spawn}=require('child_process');
const path=require('path');
(async()=>{
  const server=spawn(process.env.PHE_TEST_PYTHON||'python3',['-m','http.server','9318','--directory',path.join(__dirname,'..')],{stdio:'ignore'});
  let browser;
  try {
    await new Promise(r=>setTimeout(r,1500));
    browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM_PATH,headless:true});
    const page=await browser.newPage({viewport:{width:1600,height:1000}});
    await page.goto('http://localhost:9318/index.html'); await page.click('[data-launch]');
    if(await page.locator('#aro-demo-link').isVisible()){await page.click('#aro-demo-link');await page.fill('#aro-demo-code','ARO-DEV-2026');await page.click('#aro-demo-btn');}
    const inputs={'pump-vol-flow-lhr':50000,'pump-vessel-press-g':0,'pump-vessel-el':3,'pump-vessel-height':2.4,'pump-lll':20,'pump-centreline-el':0,'pump-npshr':3,'pump-dest-a':3.013,'pump-discharge-el':15,'pump-temp-op':25};
    for(const [id,value] of Object.entries(inputs)) await page.evaluate(({id,value})=>{let e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));},{id,value});
    await page.evaluate(()=>document.getElementById('pump-form').requestSubmit()); await page.waitForTimeout(1000);
    const {r,rho,inp}=await page.evaluate(()=>({r:window.state.pump.results,rho:window.state.pump.inputs.rho,inp:window.state.pump.inputs}));
    const near=(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<1e-6;
    if(!near(r.vpSafetyMargin,(r.pSucA-r.pVapBarA)*100000/(rho*9.81))) throw Error('static vapour margin is incorrect');
    if(!near(r.npsha,r.vpSafetyMargin+r.sucVelHead)) throw Error('flange NPSHa energy balance is inconsistent');
    const surfaceNpsh=inp.vesselPressA*100000/(rho*9.81)+(inp.lll-inp.zPump)-inp.sucDp*100000/(rho*9.81)-r.pVapBarA*100000/(rho*9.81);
    if(!near(r.npsha,surfaceNpsh)) throw Error('surface and flange NPSHa disagree');
    if(!near(r.pDischTotalA,r.pDischA+rho*r.velDis*r.velDis/2/100000)) throw Error('discharge flange total pressure is inconsistent');
    if(!near(r.diffHeadCal,(r.pDischTotalA-r.pSucTotalA)*100000/(rho*9.81))) throw Error('total dynamic head is inconsistent');
    if(!near(r.motorSelKw,r.bhp*r.usedMarginFactor)) throw Error('motor output rating uses wrong power basis');
    if(!near(r.mhp,r.bhp/(r.motorEff/100))) throw Error('electrical input power is incorrect');
    console.log('PASS independently calculated vapour margin, flange NPSHa and motor power bases');
    const selected=await page.evaluate(()=>{
      const suc=document.getElementById('pump-check-suc-nozzle-select'), dis=document.getElementById('pump-check-dis-nozzle-select');
      const options=e=>Array.from(e.options).map(o=>Number(o.value)).filter(v=>v>0);
      suc.value=String(options(suc)[1]); dis.value=String(options(dis)[2]);
      runActualPumpCalculations(); return window.state.pump.results;
    });
    const v=(id)=>selected.designVolFlow/3600/(Math.PI*(id/1000)**2/4);
    if(!near(selected.velSuc,v(selected.checkSucNozzle.id)) || !near(selected.velDis,v(selected.checkDisNozzle.id))) throw Error('selected nozzle ID not used by hydraulic velocity');
    if(!near(selected.pDischTotalA-selected.pDischA,rho*v(selected.checkDisNozzle.id)**2/2/100000)) throw Error('selected discharge bore not used in velocity head');
    if(!near(selected.sucVelHead,v(selected.checkSucNozzle.id)**2/(2*9.81))) throw Error('selected suction bore not used in velocity head');
    console.log('PASS selected suction and discharge IDs feed nozzle velocity and pressure heads');
    const visible=await page.evaluate(()=>{window.AROENG.trace();return document.body.innerText;});
    if(!visible.includes('ID '+selected.checkSucNozzle.id.toFixed(1)+' mm') || !visible.includes('ID '+selected.checkDisNozzle.id.toFixed(1)+' mm')) throw Error('calculation trace does not show selected nozzle IDs');
    await page.keyboard.press('Escape');
    const report=await page.evaluate(()=>{window.AROENG.report();return document.body.innerText;});
    if(!report.includes('Pump')) throw Error('pump report did not open');
    await page.keyboard.press('Escape');
    console.log('PASS selected nozzle IDs appear in trace and report opens');
    const vendor=await page.evaluate(()=>{const r=window.state.pump.results, q=r.designVolFlow, h=r.diffHeadCal;document.getElementById('pump-vendor-qh').value=`${q*0.5},${h+20}\n${q},${h}\n${q*1.5},${Math.max(0,h-20)}`;runActualPumpCalculations();return window.state.pump.results.vendorAssessment;});
    if(!vendor.valid || !vendor.operating || Math.abs(vendor.operating.Q-r.designVolFlow)>0.01) throw Error('vendor head intersection is inconsistent');
    const invalidVendor=await page.evaluate(()=>{document.getElementById('pump-vendor-qh').value='1, 20\n1, 10';runActualPumpCalculations();return window.state.pump.results.vendorAssessment;});
    if(invalidVendor.valid) throw Error('duplicate vendor flows accepted');
    console.log('PASS vendor head intersection and duplicate-flow rejection');
    const missing=await page.evaluate(()=>{document.getElementById('pump-fluid').value='custom'; document.getElementById('pump-vapor-pres').value=''; runActualPumpCalculations(); return window.state.pump.results;});
    if(Number.isFinite(missing.pVapBarA) || Number.isFinite(missing.npsha) || missing.cavType !== 'warn') throw Error('missing vapour pressure was presented as safe or zero');
    console.log('PASS missing vapour pressure is not treated as zero or safe');
  }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
