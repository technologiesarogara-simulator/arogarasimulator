'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const start = source.indexOf('function drawPumpCavitationCharts(');
const end = source.indexOf('\nfunction drawPumpCurveChart(', start);
assert(start >= 0 && end > start);
const canvas = () => ({getContext() {return {};}});
const elements = {'chart-pump-pressure-profile':canvas(), 'chart-pump-npsh-capacity':canvas(), 'pump-pressure-profile-note':{}, 'pump-npsh-capacity-note':{}};
const created = [];
function Chart(el, config) {this.config=config; this.destroy=()=>{}; created.push(config);}
const context = {document:{getElementById(id){return elements[id];}}, window:{}, Chart, console, isFinite, Number,
  pumpPressureProfileChart:null, pumpNpshCapacityChart:null};
vm.runInNewContext(source.slice(start,end),context);
const inputs = {rho:997, vesselPressA:1.01325, sucDp:0.01, npshr:0};
const result = {designVolFlow:100,pVapM:0.323,pVapBarA:0.0316,pSucA:1.18,pDischA:3.4,npshMargin:NaN,npshr:0,Hs:2,npsha:11.9};
context.drawPumpCavitationCharts(inputs,result);
assert.strictEqual(created.length,1,'pressure points must render even without NPSHr');
assert.strictEqual(created[0].data.datasets[0].showLine,false,'unknown intermediate pressures must not be interpolated');
assert.match(elements['pump-npsh-capacity-note'].textContent,/unavailable/i);
result.npshMargin=8.9; inputs.npshr=3;
context.drawPumpCavitationCharts(inputs,result);
assert.strictEqual(created.length,3,'pressure and NPSH graphs must render when vendor value is supplied');
console.log('PASS: pressure stations render independently of NPSHr; unknown intermediate profile is not interpolated');
