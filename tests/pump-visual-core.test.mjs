import assert from 'node:assert/strict';
import {pressureStations,screenCandidate,interpolate,validateLayout,publishPumpResult} from '../lib/arogara-pump-visual-core.mjs';
const rho=997,g=9.80665,q=100/3600;
const head=39.669;
const route=pressureStations({rho,flow:q,sourceAbsPa:101325,sourceZ:3,destinationAbsPa:101325,destinationTolerancePa:10,elements:[
{id:'suction',idIn:.1541,idOut:.1541,zIn:3,zOut:0,length:15,lossHead:.528,gainHead:0},
{id:'pump',idIn:.1541,idOut:.1023,zIn:0,zOut:0,length:0,lossHead:0,gainHead:head},
{id:'discharge',idIn:.1023,idOut:null,zIn:0,zOut:25,length:125,lossHead:17.140,gainHead:0}
]});
assert.equal(route.closureOK,true);
assert.equal(route.stations.length,7);
assert.ok(Math.abs(route.stations[4].totalHead-route.stations[3].totalHead-head)<1e-9);
assert.equal(interpolate([{q:1,head:20},{q:2,head:10}],1.5,'head'),15);
assert.equal(interpolate([{q:1,head:20},{q:2,head:10}],3,'head'),null);
const duty={q:100,head:39.669,npsha:12.51,viscosityCst:.893,temperatureC:25,requiredNpshMargin:1,allowedHeadError:.2};
const candidate={id:'A',kind:'rotodynamic',curveSource:'predicted',envelope:{q:[5,500],head:[5,120],viscosityCst:[.5,200],temperatureC:[-20,180]}};
assert.equal(screenCandidate({duty,candidate}).state,'REVIEW');
assert.equal(screenCandidate({duty:{...duty,npsha:-.934},candidate}).state,'REJECT');
assert.equal(screenCandidate({duty,candidate:{...candidate,envelope:{...candidate.envelope,viscosityCst:[1,200]}}}).state,'REJECT');
assert.equal(screenCandidate({duty,candidate:{...candidate,kind:'positive-displacement'}}).state,'REVIEW');
assert.throws(()=>validateLayout({kind:'loss-only'}));
const layout={kind:'explicit',components:[{id:'pipe',ports:[{id:'a',position:[0,0,0],direction:[-1,0,0],bore:.1,boundary:true},{id:'b',position:[1,0,0],direction:[1,0,0],bore:.1}]},{id:'valve',ports:[{id:'c',position:[1,0,0],direction:[-1,0,0],bore:.1},{id:'d',position:[2,0,0],direction:[1,0,0],bore:.1,boundary:true}]}],connections:[['b','c']]};
assert.equal(validateLayout(layout),true);
const bad=structuredClone(layout);bad.components[1].ports[0].position[0]=1.1;assert.throws(()=>validateLayout(bad),/Port gap/);
let order=[];let state;
publishPumpResult({snapshot:{calculationStatus:'CURRENT'},updateNumbers:()=>order.push('numbers'),updateReport:()=>order.push('report'),updateScreening:()=>order.push('screening'),mountVisual:()=>{order.push('visual');throw new Error('WebGL unavailable')},onStatus:s=>{state=s}});
assert.deepEqual(order,['numbers','report','screening','visual']);
assert.deepEqual([state.calculation,state.visual],['CURRENT','FAILED']);
console.log('PASS: head/pressure closure, interpolation, screening guardrails, port validation, rendering-error isolation');
