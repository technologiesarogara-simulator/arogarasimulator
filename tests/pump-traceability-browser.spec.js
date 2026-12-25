'use strict';
const {chromium}=require('playwright');
const {spawn}=require('child_process');
const path=require('path');
const fs=require('fs');
(async()=>{
  const server=spawn(process.env.PHE_TEST_PYTHON||'python3',['-m','http.server','9318','--directory',path.join(__dirname,'..')],{stdio:'ignore'});
  let browser;
  try {
    await new Promise(r=>setTimeout(r,1500));
    browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM_PATH,headless:true});
    const page=await browser.newPage({viewport:{width:1600,height:1000}});
    const runtimeErrors=[];
    page.on('pageerror',e=>runtimeErrors.push(e.message));
    page.on('console',m=>{if(m.type()==='error' && /ReferenceError|Pump calculation error/.test(m.text()))runtimeErrors.push(m.text());});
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
    if(!near(r.systemStaticHead,(inp.destA-inp.vesselPressG)*100000/(rho*9.81)+inp.zDisch-inp.lll)) throw Error('system static head does not match pressure and elevation difference');
    const chartStatic=await page.evaluate(()=>{const c=Chart.getChart(document.getElementById('chart-flow-head'));return c && c.data.datasets[1].data[0].y;});
    if(!near(chartStatic,r.systemStaticHead)) throw Error('system curve missing or does not start at the calculated static head: chart='+chartStatic+' expected='+r.systemStaticHead);
    if(runtimeErrors.length) throw Error('Pump runtime errors: '+runtimeErrors.join('; '));
    console.log('PASS rendered system curve uses calculated static head');
    if(!near(r.motorSelKw,r.bhp*r.usedMarginFactor)) throw Error('motor output rating uses wrong power basis');
    if(!near(r.mhp,r.bhp/(r.motorEff/100))) throw Error('electrical input power is incorrect');
    console.log('PASS independently calculated vapour margin, flange NPSHa and motor power bases');
    const timing=await page.evaluate(()=>{let t=performance.now();runActualPumpCalculations();return performance.now()-t;});
    console.log('Pump recalculation time (headless browser): '+timing.toFixed(0)+' ms');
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
    // Synthetic form events are intentionally ignored by the user-gesture
    // gate; mark this test's completed run before checking the export.
    const drawingState=await page.evaluate(()=>{window.AROSTATE.calculated('pump');window.ARODWG.open('pump'); return {svg:!!window.ARODWG.svgFor('pump'),button:!!document.getElementById('aro-dwg-svg')};});
    if(!drawingState.svg || !drawingState.button) throw Error('pump drawing or export button unavailable: '+JSON.stringify(drawingState));
    const exportSvg=page.waitForEvent('download',{timeout:10000});
    await page.evaluate(()=>document.getElementById('aro-dwg-svg').click());
    const drawing=await exportSvg;
    const svg=fs.readFileSync(await drawing.path(),'utf8');
    if(!svg.includes('<svg') || /\bNaN\b|\bundefined\b/.test(svg)) throw Error('exported pump SVG is missing or contains invalid dimensions');
    console.log('PASS pump drawing exported as valid SVG');
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{const e=document.getElementById('pump-results');if(e)e.style.setProperty('display','flex','important');document.getElementById('pump-livepanel-3d').scrollIntoView();});
    const familyIds=await page.evaluate(()=>Array.from(document.querySelectorAll('[data-flow-pick][data-decision="family"]')).map(e=>e.getAttribute('data-pick-id')));
    if(familyIds.length<2) throw Error('pump family shortlist does not show two choices');
    for(const familyId of familyIds){
      await page.evaluate(id=>{const b=Array.from(document.querySelectorAll('[data-flow-pick][data-decision="family"]')).find(e=>e.getAttribute('data-pick-id')===id);if(b)b.click();},familyId);
      await page.waitForTimeout(700);
      const view=await page.evaluate(()=>{const v=window.pumpLiveViewer3D;if(!v||!v.currentGroup)return null;const s=new THREE.Box3().setFromObject(v.currentGroup).getSize(new THREE.Vector3());return {family:v.familyId,children:v.currentGroup.children.length,size:[s.x,s.y,s.z]};});
      if(!view||view.family!==familyId||!view.children||view.size.some(n=>!Number.isFinite(n)||n<=0))throw Error('pump 3D mesh did not update for '+familyId+': '+JSON.stringify(view));
    }
    console.log('PASS pump 3D meshes update for visible family choices');
    const network=await page.evaluate(()=>{document.getElementById('pump-series-enabled').checked=true;document.getElementById('pump-series-suc').value='10, 100, 0.045, 2\n20, 80, 0.045, 1';document.getElementById('pump-series-dis').value='30, 75, 0.045, 4';runActualPumpCalculations();return {r:window.state.pump.results,i:window.state.pump.inputs};});
    if(!network.r.seriesNetwork.suction.valid || network.r.seriesNetwork.suction.segments.length!==2 || !near(network.i.sucDp,network.r.seriesNetwork.suction.dp_bar) || !near(network.i.dischDp,network.r.seriesNetwork.discharge.dp_bar)) throw Error('series piping losses not applied correctly');
    const parallel=await page.evaluate(()=>{document.getElementById('pump-parallel-enabled').checked=true;document.getElementById('pump-series-suc').value='A,10,100,0.045,2\nB,10,100,0.045,2';document.getElementById('pump-series-dis').value='A,30,75,0.045,4\nB,30,75,0.045,4';runActualPumpCalculations();return {r:window.state.pump.results,i:window.state.pump.inputs};});
    if(!parallel.r.seriesNetwork.suction.valid || Math.abs(parallel.r.seriesNetwork.suction.branches[0].Q-parallel.r.designVolFlow/2)>0.001) throw Error('parallel branch flow split failed');
    await page.evaluate(()=>{document.getElementById('pump-parallel-enabled').checked=false;});
    const invalidNetwork=await page.evaluate(()=>{document.getElementById('pump-series-dis').value='30,0,0.045,4';runActualPumpCalculations();return window.state.pump.results;});
    if(invalidNetwork.seriesNetwork.discharge.valid || Number.isFinite(invalidNetwork.diffHeadCal)) throw Error('invalid segment diameter produced a valid head');
    await page.evaluate(()=>{document.getElementById('pump-series-enabled').checked=false;runActualPumpCalculations();});
    console.log('PASS series network input, loss application and invalid segment rejection');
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
