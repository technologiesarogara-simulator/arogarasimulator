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
    for (const margin of [0, 20]) {
      const result = await page.evaluate(m => {
        document.getElementById('pump-shutoff-margin').value = String(m);
        runActualPumpCalculations();
        return window.state.pump.results;
      }, margin);
      const expected = result.diffHeadCal * (1 + margin / 100);
      if (!near(result.shutoffHeadCal, expected)) throw Error('Differential shut-off head wrong at '+margin+'%: '+result.shutoffHeadCal+' expected '+expected);
      console.log('PASS differential shut-off head at '+margin+'%: actual='+result.shutoffHeadCal+' m, independent expected='+expected+' m');
    }
    if(!near(r.vpSafetyMargin,(r.pSucA-r.pVapBarA)*100000/(rho*9.81))) throw Error('static vapour margin is incorrect');
    if(!near(r.npsha,r.vpSafetyMargin+r.sucVelHead)) throw Error('flange NPSHa energy balance is inconsistent');
    const surfaceNpsh=inp.vesselPressA*100000/(rho*9.81)+(inp.lll-inp.zPump)-inp.sucDp*100000/(rho*9.81)-r.pVapBarA*100000/(rho*9.81);
    if(!near(r.npsha,surfaceNpsh)) throw Error('surface and flange NPSHa disagree');
    if(!near(r.pDischTotalA,r.pDischA+rho*r.velDis*r.velDis/2/100000)) throw Error('discharge flange total pressure is inconsistent');
    if(!near(r.diffHeadCal,(r.pDischTotalA-r.pSucTotalA)*100000/(rho*9.81))) throw Error('total dynamic head is inconsistent');
    if(!near(r.systemStaticHead,(inp.destA-inp.vesselPressG)*100000/(rho*9.81)+inp.zDisch-inp.lll)) throw Error('system static head does not match pressure and elevation difference');
    const chartStatic=await page.evaluate(()=>{const c=Chart.getChart(document.getElementById('chart-flow-head'));return c && c.data.datasets[1].data[0].y;});
    if(!near(chartStatic,r.systemStaticHead)) throw Error('system curve missing or does not start at the calculated static head: chart='+chartStatic+' expected='+r.systemStaticHead);
    const plotted=await page.evaluate(()=>{const c=Chart.getChart(document.getElementById('chart-flow-head'));return {sets:c.data.datasets.map(d=>({label:d.label,data:d.data})),points:window.state.pump.results.curvePoints};});
    if(plotted.sets[0].data.length!==plotted.points.length || plotted.points.some((p,i)=>!near(plotted.sets[0].data[i].x,p.q)||!near(plotted.sets[0].data[i].y,p.h)||!near(plotted.sets[1].data[i].y,p.s)))throw Error('plotted pump/system curves differ from calculated curve points');
    if(!plotted.sets[2].label.includes('Design duty') || !near(plotted.sets[2].data[0].x,r.designVolFlow) || !near(plotted.sets[2].data[0].y,r.diffHeadCal))throw Error('duty point or label inconsistent with calculation');
    console.log('PASS displayed pump and system curve points and duty marker match calculated results');
    if(runtimeErrors.length) throw Error('Pump runtime errors: '+runtimeErrors.join('; '));
    console.log('PASS rendered system curve uses calculated static head');
    if(!near(r.motorSelKw,r.bhp*r.usedMarginFactor)) throw Error('motor output rating uses wrong power basis');
    if(!near(r.mhp,r.bhp/(r.motorEff/100))) throw Error('electrical input power is incorrect');
    console.log('PASS independently calculated vapour margin, flange NPSHa and motor power bases');
    const infeasible=await page.evaluate(()=>{
      const input=document.getElementById('pump-centreline-el'), old=input.value;
      input.value='200'; runActualPumpCalculations();
      const r=window.state.pump.results;
      const chart=Chart.getChart(document.getElementById('chart-pump-pressure-profile'));
      const output={pressure:r.pSucA, rho:window.state.pump.inputs.rho, verdict:r.cavType, message:r.cavText, check:r.stdChecks.find(c=>c.key==='suction-absolute-pressure'), chart:chart?{labels:chart.data.labels,values:chart.data.datasets[0].data}:null};
      input.value=old; input.dispatchEvent(new Event('input',{bubbles:true})); input.dispatchEvent(new Event('change',{bubbles:true})); runActualPumpCalculations(); return output;
    });
    if (!(infeasible.pressure<=0) || infeasible.verdict!=='fail' || !infeasible.check || infeasible.check.sev!=='fail') throw Error('Negative absolute suction pressure not failed: '+JSON.stringify(infeasible));
    if(!infeasible.chart || infeasible.chart.labels.length!==3 || !near(infeasible.chart.values[1],infeasible.pressure*100000/(infeasible.rho*9.81)))throw Error('Pressure chart does not show calculated suction static pressure: '+JSON.stringify(infeasible));
    console.log('PASS negative absolute suction pressure explicitly fails: '+infeasible.pressure.toFixed(3)+' bar(a)');
    const fallback=await page.evaluate(()=>{
      const original=window.updatePump3DFromResults;
      try {
        window.updatePump3DFromResults=function(){throw new Error('simulated WebGL failure');};
        runActualPumpCalculations();
        const e=document.getElementById('pump-presentation-warning');
        return {calculated:window.state.pump.calculated,head:window.state.pump.results.diffHeadCal, warning:e.textContent, hidden:e.hidden, chart:!!Chart.getChart(document.getElementById('chart-flow-head'))};
      } finally { window.updatePump3DFromResults=original; runActualPumpCalculations(); }
    });
    if (!fallback.calculated || !Number.isFinite(fallback.head) || fallback.hidden || !fallback.warning.includes('simulated WebGL failure') || !fallback.chart) throw Error('Visualization failure did not preserve calculation and charts: '+JSON.stringify(fallback));
    console.log('PASS 3D initialization failure leaves calculated head and system chart available with warning');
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
    const report=await page.evaluate(()=>{window.AROSTATE.calculated('pump');window.AROENG.report();return document.body.innerText;});
    if(!report.includes('Pump')) throw Error('pump report did not open');
    if(!report.includes('H_shut-off = ΔP_shut-off×10⁵/(ρg)')) throw Error('report shut-off trace does not use differential pressure; report context: '+report.slice(-1800));
    if(!report.includes('g = 9.81000 m/s²')) throw Error('report gravity does not match pump solver');
    await page.keyboard.press('Escape');
    console.log('PASS selected nozzle IDs appear in trace and report opens');
    // Synthetic form events are intentionally ignored by the user-gesture
    // gate; mark this test's completed run before checking the export.
    await page.evaluate(()=>{window.AROSTATE.calculated('pump');window.AROENG.report();});
    const pdfEvent=page.waitForEvent('download',{timeout:90000});
    await page.evaluate(()=>{const b=document.getElementById('aro-rep-pdf');if(!b)throw Error('report PDF control missing');b.click();});
    const pdf=await pdfEvent;
    const pdfBytes=fs.readFileSync(await pdf.path());
    if(process.env.PUMP_AUDIT_DIR){fs.mkdirSync(process.env.PUMP_AUDIT_DIR,{recursive:true});fs.writeFileSync(path.join(process.env.PUMP_AUDIT_DIR,'pump-report.pdf'),pdfBytes);}
    if(pdfBytes.subarray(0,5).toString()!=='%PDF-' || pdfBytes.length<1000)throw Error('exported report is not a valid PDF');
    console.log('PASS pump report exported as PDF');
    await page.keyboard.press('Escape');
    const drawingState=await page.evaluate(()=>{window.ARODWG.open('pump'); return {svg:!!window.ARODWG.svgFor('pump'),button:!!document.getElementById('aro-dwg-svg')};});
    if(!drawingState.svg || !drawingState.button) throw Error('pump drawing or export button unavailable: '+JSON.stringify(drawingState));
    const exportSvg=page.waitForEvent('download',{timeout:10000});
    await page.evaluate(()=>document.getElementById('aro-dwg-svg').click());
    const drawing=await exportSvg;
    const svg=fs.readFileSync(await drawing.path(),'utf8');
    if(process.env.PUMP_AUDIT_DIR)fs.writeFileSync(path.join(process.env.PUMP_AUDIT_DIR,'pump-drawing.svg'),svg);
    if(!svg.includes('<svg') || !svg.includes('NOT FOR FABRICATION') || /\bNaN\b|\bundefined\b/.test(svg)) throw Error('exported pump SVG is missing, lacks its schematic label, or contains invalid dimensions');
    console.log('PASS pump drawing exported as valid SVG');
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{const e=document.getElementById('pump-results');if(e)e.style.setProperty('display','flex','important');document.getElementById('pump-livepanel-3d').scrollIntoView();});
    const initialVisual=await page.evaluate(()=>({flow:document.getElementById('pump-3d-flowsim').checked,cutaway:document.getElementById('pump-3d-cutaway').checked,transparent:window.pumpLiveViewer3D.caseMat.transparent}));
    if(initialVisual.flow||initialVisual.cutaway||initialVisual.transparent)throw Error('pump should start with solid casing and flow overlay off: '+JSON.stringify(initialVisual));
    const familyIds=await page.evaluate(()=>Array.from(document.querySelectorAll('[data-flow-pick][data-decision="family"]')).map(e=>e.getAttribute('data-pick-id')));
    if(familyIds.length<2) throw Error('pump family shortlist does not show two choices');
    for(const familyId of familyIds){
      await page.evaluate(id=>{const b=Array.from(document.querySelectorAll('[data-flow-pick][data-decision="family"]')).find(e=>e.getAttribute('data-pick-id')===id);if(b)b.click();},familyId);
      await page.waitForTimeout(700);
      const view=await page.evaluate(()=>{const v=window.pumpLiveViewer3D;if(!v||!v.currentGroup)return null;const s=new THREE.Box3().setFromObject(v.currentGroup).getSize(new THREE.Vector3());return {family:v.familyId,children:v.currentGroup.children.length,size:[s.x,s.y,s.z]};});
      if(!view||view.family!==familyId||!view.children||view.size.some(n=>!Number.isFinite(n)||n<=0))throw Error('pump 3D mesh did not update for '+familyId+': '+JSON.stringify(view));
    }
    console.log('PASS pump 3D meshes update for visible family choices');
    const allMeshes=await page.evaluate(()=>{
      const src=renderPumpLivePanel._last, container=document.getElementById('pump-livepanel-3d');
      return Object.keys(AROPUMPLIVEPANEL.FAMILY_TO_ARCHETYPE).map(id=>{
        const panel=AROPUMPLIVEPANEL.buildLivePumpPanelData({familyId:id,duty:src.duty,nozzles:src.nozzles,moc:src.moc});
        updatePumpLiveViewer3D(panel,container);
        const v=window.pumpLiveViewer3D, size=v.currentGroup && new THREE.Box3().setFromObject(v.currentGroup).getSize(new THREE.Vector3());
        return {id,actual:v.familyId,ok:!!size && v.currentGroup.children.length>0 && [size.x,size.y,size.z].every(n=>Number.isFinite(n)&&n>0)};
      });
    });
    if(allMeshes.length!==23||allMeshes.some(x=>!x.ok||x.id!==x.actual))throw Error('pump family 3D geometry failed: '+JSON.stringify(allMeshes.filter(x=>!x.ok||x.id!==x.actual)));
    const cutaway=await page.evaluate(()=>{const c=document.getElementById('pump-3d-cutaway');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));const before=window.pumpLiveViewer3D.caseMat.transparent;c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));const after=window.pumpLiveViewer3D.caseMat.transparent;return {before,after};});
    if(cutaway.before!==false||cutaway.after!==true)throw Error('pump cutaway control failed: '+JSON.stringify(cutaway));
    const controls=await page.evaluate(()=>{const v=window.pumpLiveViewer3D,c=document.getElementById('pump-3d-flowsim');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));const off=!v.flowGroup||!v.flowGroup.visible;c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));const on=!v.flowGroup||v.flowGroup.visible;document.querySelector('[data-pump3d-target="livepanel"][data-pump3d-view="top"]').click();return {off,on,phi:v.controls.targetSpherical.phi};});
    if(!controls.off||!controls.on||Math.abs(controls.phi)>0.1)throw Error('pump flow or camera control failed: '+JSON.stringify(controls));
    console.log('PASS all 23 pump family geometries, cutaway, flow and camera controls');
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
    const multiple=await page.evaluate(()=>{const r=window.state.pump.results,q=r.designVolFlow,s=r.systemStaticHead,k=(r.diffHeadCal-s)/(q*q);document.getElementById('pump-vendor-qh').value=[0,.25,.5,.75,1].map((f,i)=>`${q*f},${s+k*(q*f)**2+(i%2?-1:1)}`).join('\n');runActualPumpCalculations();return {assessment:window.state.pump.results.vendorAssessment,text:document.getElementById('pump-vendor-qh-result').textContent};});
    if(multiple.assessment.intersections.length!==4 || multiple.assessment.operating || !multiple.text.includes('No unique stable point'))throw Error('multiple vendor intersections were not reported as ambiguous: '+JSON.stringify(multiple));
    await page.evaluate(()=>{const r=window.state.pump.results,q=r.designVolFlow,h=r.diffHeadCal;document.getElementById('pump-vendor-qh').value=`${q*0.5},${h+20}\n${q},${h}\n${q*1.5},${Math.max(0,h-20)}`;runActualPumpCalculations();});
    console.log('PASS multiple vendor intersections are reported without selecting a single duty');
    const performance=await page.evaluate(()=>{const q=window.state.pump.results.designVolFlow;document.getElementById('pump-vendor-performance').value=`${q*0.5},60,2\n${q*1.5},80,4`;runActualPumpCalculations();return window.state.pump.results.vendorAssessment.performance;});
    if(!performance.valid||Math.abs(performance.efficiency-70)>0.01||Math.abs(performance.npshr-3)>0.01)throw Error('vendor performance interpolation failed');
    const invalidVendor=await page.evaluate(()=>{document.getElementById('pump-vendor-qh').value='1, 20\n1, 10';runActualPumpCalculations();return window.state.pump.results.vendorAssessment;});
    if(invalidVendor.valid) throw Error('duplicate vendor flows accepted');
    console.log('PASS vendor head intersection and duplicate-flow rejection');
    for(const [id,value] of [['pump-eff-override','0'],['pump-eff-override','-1'],['pump-eff-override','101'],['motor-eff-override','0'],['motor-eff-override','-1'],['motor-eff-override','101']]){
      const invalid=await page.evaluate(({id,value})=>{const e=document.getElementById(id),old=e.value;e.value=value;runActualPumpCalculations();const out={calculated:window.state.pump.calculated,hasResults:window.state.pump.results!==null,entered:e.value,message:document.getElementById('pump-eff-validation').textContent};e.value=old;runActualPumpCalculations();return out;},{id,value});
      if(invalid.calculated||invalid.hasResults||!invalid.message.includes('efficiencies'))throw Error('Invalid '+id+'='+value+' did not clear results: '+JSON.stringify(invalid));
    }
    const validEfficiency=await page.evaluate(()=>{document.getElementById('pump-eff-override').value='75';document.getElementById('motor-eff-override').value='90';runActualPumpCalculations();return {ok:window.state.pump.calculated,p:window.state.pump.results.pumpEff,m:window.state.pump.results.motorEff};});
    if(!validEfficiency.ok||validEfficiency.p!==75||validEfficiency.m!==90)throw Error('Valid efficiency overrides not applied: '+JSON.stringify(validEfficiency));
    console.log('PASS invalid pump and motor efficiency overrides clear stale results; valid overrides calculate');
    const missing=await page.evaluate(()=>{document.getElementById('pump-fluid').value='custom'; document.getElementById('pump-vapor-pres').value=''; runActualPumpCalculations(); return window.state.pump.results;});
    if(Number.isFinite(missing.pVapBarA) || Number.isFinite(missing.npsha) || (missing.cavType !== 'warn' && !(missing.pSucA <= 0 && missing.cavType === 'fail'))) throw Error('missing vapour pressure was presented as safe or zero: '+JSON.stringify({pv:missing.pVapBarA,npsha:missing.npsha,cavType:missing.cavType,pSucA:missing.pSucA}));
    console.log('PASS missing vapour pressure is not treated as zero or safe');
    const custom=await page.evaluate(()=>{const f=document.getElementById('pump-fluid');f.value='custom';f.dispatchEvent(new Event('change',{bubbles:true}));runActualPumpCalculations();return {density:document.getElementById('pump-density').value,viscosity:document.getElementById('pump-viscosity').value,calculated:window.state.pump.calculated,message:document.getElementById('pump-fluid-validation').textContent};});
    if(custom.density!==''||custom.viscosity!==''||custom.calculated||!custom.message.includes('positive'))throw Error('custom fluid accepted inherited or missing properties: '+JSON.stringify(custom));
    const customValid=await page.evaluate(()=>{document.getElementById('pump-density').value='1100';document.getElementById('pump-viscosity').value='5';runActualPumpCalculations();return {calculated:window.state.pump.calculated,rho:window.state.pump.inputs.rho,mu:window.state.pump.inputs.mu};});
    if(!customValid.calculated||!near(customValid.rho,1100)||!near(customValid.mu,5))throw Error('valid custom properties were not used: '+JSON.stringify(customValid));
    const invalidViscosity=await page.evaluate(()=>{document.getElementById('pump-viscosity').value='-1';runActualPumpCalculations();return window.state.pump.calculated;});
    if(invalidViscosity)throw Error('negative viscosity produced a pump calculation');
    console.log('PASS custom fluid requires explicit density and viscosity');
  }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
