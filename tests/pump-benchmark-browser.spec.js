'use strict';
// Independent free-surface energy balance for the requested 36 m³/h case.
// The application uses g=9.81 m/s²; the specification uses 9.80665 m/s².
// 0.06% relative tolerance accommodates that difference and rounding.
const {chromium}=require('playwright');
const {spawn}=require('child_process');
const path=require('path');
(async()=>{
  const server=spawn(process.env.PHE_TEST_PYTHON||'python3',['-m','http.server','9319','--directory',path.join(__dirname,'..')],{stdio:'ignore'});
  let browser;
  try {
    await new Promise(r=>setTimeout(r,1500));
    browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM_PATH,headless:true});
    const page=await browser.newPage({viewport:{width:1600,height:1000}});
    await page.goto('http://localhost:9319/index.html'); await page.click('[data-launch]');
    if(await page.locator('#aro-demo-link').isVisible()){await page.click('#aro-demo-link');await page.fill('#aro-demo-code','ARO-DEV-2026');await page.click('#aro-demo-btn');}
    await page.evaluate(()=>{
      const fields={'pump-vol-flow-lhr':36000,'pump-margin':0,'pump-density':1000,'pump-viscosity':1,'pump-vessel-el':2,'pump-vessel-height':0,'pump-lll':0,'pump-centreline-el':0,'pump-atm-pressure':1.01325,'pump-vessel-press-g':0,'pump-vapor-pres':0.0234,'suc-dp-user':0.03242,'dis-dp-user':0.27704,'pump-discharge-el':22,'pump-dest-a':0,'pump-npshr':3,'pump-shutoff-margin':20,'pump-eff-override':75,'motor-eff-override':90,'pump-motor-sf':0,'pump-temp-op':25};
      for(const [id,v] of Object.entries(fields)){const e=document.getElementById(id);if(!e)throw Error('Missing input '+id);e.value=String(v);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}
      // Temperature changes populate a fluid estimate; the benchmark explicitly
      // supplies vapour pressure, so apply that override after temperature.
      const vp=document.getElementById('pump-vapor-pres');vp.value='0.0234';vp.dispatchEvent(new Event('input',{bubbles:true}));vp.dispatchEvent(new Event('change',{bubbles:true}));
      for(const name of ['suc-dp-radio','dis-dp-radio'])document.querySelector('input[name="'+name+'"][value="user"]').checked=true;
      document.getElementById('pump-check-suc-nozzle-select').value='102.3';
      document.getElementById('pump-check-dis-nozzle-select').value='77.9';
      runActualPumpCalculations();
    });
    const a=await page.evaluate(()=>({r:window.state.pump.results,i:window.state.pump.inputs}));
    const rho=1000,g=9.80665,q=36/3600,patm=1.01325,pv=0.0234,hs=2,zd=22,sp=0.03242,dp=0.27704;
    const vs=q/(Math.PI*(0.1023**2)/4),vd=q/(Math.PI*(0.0779**2)/4);
    const ps=patm+rho*g*hs/1e5-sp-rho*vs**2/(2e5);
    const pd=rho*g*zd/1e5+dp-rho*vd**2/(2e5);
    const npsha=(patm-pv-sp)*1e5/(rho*g)+hs;
    const head=zd-hs+(sp+dp)*1e5/(rho*g);
    const hyd=rho*g*q*head/1000;
    const cases=[['NPSHa',a.r.npsha,npsha],['NPSH margin',a.r.npshMargin,npsha-3],['suction static bar(a)',a.r.pSucA,ps],['discharge static bar(g)',a.r.pDischG,pd],['total pressure rise bar',a.r.pumpDp,rho*g*head/1e5],['TDH',a.r.diffHeadCal,head],['hydraulic kW',a.r.hydPower,hyd],['shaft kW',a.r.bhp,hyd/0.75],['electrical kW',a.r.mhp,hyd/(0.75*0.9)],['shutoff differential head',a.r.shutoffHeadCal,head*1.2]];
    let failed=false;
    for(const [name,actual,expected] of cases){const pct=100*Math.abs(actual-expected)/Math.max(Math.abs(expected),1e-12);const ok=Number.isFinite(actual)&&pct<0.06;console.log(`${ok?'PASS':'FAIL'} ${name}: expected ${expected.toFixed(6)}, actual ${Number(actual).toFixed(6)}, deviation ${pct.toFixed(5)}%`);if(!ok)failed=true;}
    if(a.i.motorSf!==0){console.log('FAIL zero motor margin: '+a.i.motorSf);failed=true;}else console.log('PASS zero motor margin preserved (separate driver sizing minimum may still govern)');
    for(const c of [{name:'6 barg destination',dest:6,atm:1.01325,disLoss:0.27704},{name:'low atmospheric pressure',dest:0,atm:0.8,disLoss:0.27704},{name:'zero discharge loss',dest:0,atm:1.01325,disLoss:0}]){
      const out=await page.evaluate(c=>{
        for(const [id,v] of Object.entries({'pump-dest-a':c.dest,'pump-atm-pressure':c.atm,'dis-dp-user':c.disLoss})) {const el=document.getElementById(id);el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
        runActualPumpCalculations();return {r:window.state.pump.results,i:window.state.pump.inputs};
      },c);
      const expectedHead=22-2+(c.dest+sp+c.disLoss)*1e5/(rho*9.80665);
      const expectedNpsh=(c.atm-pv-sp)*1e5/(rho*9.80665)+2;
      const headErr=Math.abs(out.r.diffHeadCal-expectedHead),npshErr=Math.abs(out.r.npsha-expectedNpsh);
      const ok=headErr<Math.max(.005,Math.abs(expectedHead)*.0006)&&npshErr<Math.max(.005,Math.abs(expectedNpsh)*.0006);
      console.log(`${ok?'PASS':'FAIL'} ${c.name}: head expected ${expectedHead.toFixed(4)} m, actual ${Number(out.r.diffHeadCal).toFixed(4)} m; NPSHa expected ${expectedNpsh.toFixed(4)} m, actual ${Number(out.r.npsha).toFixed(4)} m`);if(!ok)failed=true;
    }
    await page.evaluate(()=>{for(const [id,v] of Object.entries({'pump-dest-a':0,'pump-atm-pressure':1.01325,'dis-dp-user':0.27704})){const el=document.getElementById(id);el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}runActualPumpCalculations();});
    const scenarios=[
      {name:'open flooded',mode:'open_flooded',level:2,pg:0,loss:0.03242},
      {name:'open suction lift',mode:'open_lift',level:-2,pg:0,loss:0.03242},
      {name:'closed pressurised',mode:'closed_tank',level:2,pg:2,loss:0.03242},
      {name:'closed vacuum',mode:'closed_tank',level:2,pg:-0.5,loss:0.03242},
      {name:'zero suction loss and elevation',mode:'open_flooded',level:0,pg:0,loss:0},
      {name:'infeasible deep lift',mode:'open_lift',level:-20,pg:0,loss:0.03242}
    ];
    for(const c of scenarios){
      const out=await page.evaluate(c=>{
        function set(id,v){const e=document.getElementById(id);e.value=String(v);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}
        set('pump-suc-source-type',c.mode);set('pump-vessel-el',c.level);set('pump-vessel-press-g',c.pg);set('suc-dp-user',c.loss);
        document.querySelector('input[name="suc-dp-radio"][value="user"]').checked=true;
        runActualPumpCalculations();return {r:window.state.pump.results,i:window.state.pump.inputs};
      },c);
      const expected=(patm+c.pg-pv-c.loss)*1e5/(rho*9.80665)+c.level;
      // Same 0.06% gravity/rounding allowance as the primary benchmark,
      // with a 0.005 m absolute floor for near-zero expected head.
      const err=Math.abs(out.r.npsha-expected), tolerance=Math.max(0.005,Math.abs(expected)*0.0006), ok=Number.isFinite(out.r.npsha)&&err<tolerance && (c.name!=='infeasible deep lift'||out.r.cavType==='fail');
      console.log(`${ok?'PASS':'FAIL'} ${c.name}: NPSHa expected ${expected.toFixed(4)} m, actual ${Number(out.r.npsha).toFixed(4)} m, absolute deviation ${err.toFixed(4)} m`);
      if(!ok)failed=true;
    }
    for(const [id,value] of [['pump-eff-override','0'],['pump-eff-override','-1'],['pump-eff-override','101'],['motor-eff-override','0'],['motor-eff-override','-1'],['motor-eff-override','101']]){
      const state=await page.evaluate(({id,value})=>{const e=document.getElementById(id),old=e.value;e.value=value;runActualPumpCalculations();const out={entered:e.value,calculated:window.state.pump.calculated,hasResults:window.state.pump.results!==null,message:document.getElementById('pump-eff-validation').textContent};e.value=old;runActualPumpCalculations();return out;},{id,value});
      const ok=!state.calculated&&!state.hasResults;console.log(`${ok?'PASS':'FAIL'} invalid ${id}=${value}: ${JSON.stringify(state)}`);if(!ok)failed=true;
    }
    const low=await page.evaluate(()=>{document.getElementById('pump-eff-override').value='0.5';runActualPumpCalculations();return {calculated:window.state.pump.calculated,eff:window.state.pump.results && window.state.pump.results.pumpEff};});
    if(!low.calculated || low.eff!==0.5){console.log('FAIL physically valid low efficiency '+JSON.stringify(low));failed=true;}else console.log('PASS positive efficiency below 1% is not treated as invalid');
    if(failed)throw Error('Pump benchmark mismatch; input basis: '+JSON.stringify({pv:a.i.pVapBarA,source:a.i.vpSource,sucDp:a.i.sucDp,vessel:a.i.vesselPressA,npshr:a.i.npshr}));
  } finally {if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
