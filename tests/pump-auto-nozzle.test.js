'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const source = fs.readFileSync(require('path').join(__dirname, '../app.js'), 'utf8');
const code = source.slice(source.indexOf('function applyPumpCorrection(type)'), source.indexOf('function runActualPumpCalculations(isApplyAction)'));
const selectors = {
  'pump-check-suc-nozzle-select': { value: '154.1', options: [{value:''},{value:'154.1'},{value:'381.0'}] },
  'pump-check-dis-nozzle-select': { value: '102.3', options: [{value:''},{value:'102.3'},{value:'381.0'}] }
};
const state = {pump:{inputs:{npshr:3},results:{designVolFlow:100,velSuc:3,velDis:5,npsha:10,motorLoading:25}}};
let corrections = {suctionNps:null,dischargeNps:null,motorPowerOverride:null,cavitationApplied:false,npshMarginApplied:false};
const log = [];
const ctx = {window:{state},document:{getElementById:id=>selectors[id]},pumpCorrections:corrections,
  findNozzleForRange:()=>({nps:16,id:381}),
  runActualPumpCalculations:()=>{if(selectors['pump-check-suc-nozzle-select'].value==='381.0')state.pump.results.velSuc=1;if(selectors['pump-check-dis-nozzle-select'].value==='381.0')state.pump.results.velDis=2;},
  logConsole:(m,level)=>log.push([m,level])};
vm.runInNewContext(code,ctx); ctx.applyAllPumpSuggestions();
assert.equal(selectors['pump-check-suc-nozzle-select'].value,'381.0');
assert.equal(selectors['pump-check-dis-nozzle-select'].value,'381.0');
assert.equal(state.pump.results.designVolFlow,100);
assert.equal(corrections.motorPowerOverride,null);
assert.equal(corrections.cavitationApplied,false);
assert.equal(corrections.npshMarginApplied,false);
assert(log.some(([m,level])=>level==='warn' && /vendor data/.test(m)));
console.log('PASS auto-nozzle choices use current velocities and preserve process inputs');
