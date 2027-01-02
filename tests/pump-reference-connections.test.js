'use strict';
// Exercise the actual reference assembly against the shared factory. These
// checks validate illustrative geometry continuity, not pump construction.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
global.window = global;
global.document = {};
global.THREE = require('../lib/three.min.js');
const source = fs.readFileSync(require.resolve('../app.js'), 'utf8');
const start = source.indexOf('  var PUMP_CASE_COLOR =');
const end = source.indexOf('  function initPumpLiveViewer3D(container)', start);
assert(start >= 0 && end > start, 'pump factory source available');
vm.runInThisContext(source.slice(start, end));
require('../lib/aro-pumpreference-3d.js');
const box = o => new THREE.Box3().setFromObject(o);
const find = (root, predicate) => { let result; root.traverse(o => { if (!result && predicate(o)) result=o; }); assert(result, 'expected reference component'); return result; };
const byName = (root, name) => find(root, o => o.userData && o.userData.partName === name);
const touching = (a,b,label) => assert(box(a).intersectsBox(box(b)), label);

const diaphragm = pumpLiveArchetypeMesh('diaphragm','diaphragm-mechanical',{});
AROPUMPREF3D.connectReferenceAssembly(THREE,diaphragm,'diaphragm');
diaphragm.group.updateMatrixWorld(true);
const motor = byName(diaphragm.group,'Electric motor');
const motorBody = find(motor, o => o.isMesh && o.geometry.type === 'CylinderGeometry');
const reducer = find(diaphragm.group, o => o.isMesh && o.geometry.type === 'BoxGeometry' && Math.abs(o.position.x + 0.2) < 0.001 && o.geometry.parameters.width === 0.66);
const head = find(diaphragm.group, o => o.isMesh && o.geometry.type === 'CylinderGeometry' && Math.abs(o.position.x - 0.58) < 0.001);
const guard = byName(diaphragm.group,'Coupling guard');
const adapter = byName(diaphragm.group,'Reducer to diaphragm head adapter');
touching(motorBody,guard,'motor meets coupling guard');
touching(guard,reducer,'coupling guard meets reducer');
touching(reducer,adapter,'reducer meets adapter');
touching(adapter,head,'adapter meets diaphragm head');
console.log('PASS mechanical diaphragm motor, reducer and head connections');

const vane = pumpLiveArchetypeMesh('gear-lobe-vane','vane-pump',{});
AROPUMPREF3D.connectReferenceAssembly(THREE,vane,'vane');
vane.group.updateMatrixWorld(true);
const neck = byName(vane.group,'Vane suction connection neck');
const nozzle = byName(vane.group,'Suction port');
const casing = byName(vane.group,'Pump body');
touching(nozzle,neck,'vane nozzle meets neck');
touching(neck,casing,'vane neck enters casing bounding envelope');
// The neck intersects the cylindrical shell at its actual z coordinate,
// not just the axis-aligned bounding box.
const shellBottomAtNozzle = 0.9 - Math.sqrt(0.72**2 - 0.32**2);
assert(box(neck).max.y > shellBottomAtNozzle, 'vane neck reaches curved shell');
console.log('PASS vane nozzle reaches curved casing');

const piston = pumpLiveArchetypeMesh('reciprocating-piston','piston-pump',{});
AROPUMPREF3D.connectReferenceAssembly(THREE,piston,'piston');
piston.group.updateMatrixWorld(true);
const cylinder = byName(piston.group,'Fluid cylinder');
const packing = byName(piston.group,'Piston packing housing');
const crankcase = find(piston.group,o => o.isMesh && o.geometry.type === 'BoxGeometry' && o.geometry.parameters.width === 1.1 && Math.abs(o.position.x-1.55)<0.001);
touching(cylinder,packing,'piston cylinder meets packing housing');
touching(packing,crankcase,'piston packing housing meets power end');
const pistonDrive=byName(piston.group,'Piston motor drive shaft');
const pistonMotor=byName(piston.group,'Electric motor');
touching(pistonDrive,pistonMotor,'piston drive shaft reaches motor');
touching(byName(piston.group,'Piston discharge flange neck'),byName(piston.group,'Discharge valve housing'),'piston discharge neck meets valve');
console.log('PASS piston cylinder, drive and discharge connections');

const progressive = pumpLiveArchetypeMesh('progressive-cavity','pc-pump',{});
AROPUMPREF3D.connectReferenceAssembly(THREE,progressive,'progressive');
progressive.group.updateMatrixWorld(true);
const stator=find(progressive.group,o=>o.isMesh && o.material===progressive.caseMat && o.geometry.type==='CylinderGeometry' && Math.abs(o.position.x)<0.001);
const neck2=byName(progressive.group,'Progressive cavity discharge neck');
const pipe=find(progressive.group,o=>o.isMesh && o.geometry.type==='CylinderGeometry' && Math.abs(o.position.y-1.55)<0.001);
touching(stator,neck2,'progressive discharge neck enters stator');
touching(neck2,pipe,'progressive discharge neck reaches nozzle');
touching(byName(progressive.group,'Progressive cavity drive shaft'),byName(progressive.group,'Electric motor'),'progressive drive shaft meets motor');
console.log('PASS progressive cavity discharge and drive connections');

// Reference and industrial views share this same enhancement entry point.
// Check the common family mapping and continuity at both ends of the
// supported motor-size scaling range, not just the reference's default.
for (const [key,id] of [
  ['centrifugal-horizontal','esc-oh2'],['submersible','submersible-dewatering'],
  ['centrifugal-vertical','axial-mixed-flow'],['reciprocating-piston','piston-pump'],
  ['diaphragm','diaphragm-mechanical'],['diaphragm','aodd'],['gear-lobe-vane','vane-pump'],
  ['gear-lobe-vane','gear-external'],['screw','screw-pump'],['progressive-cavity','pc-pump'],
  ['gear-lobe-vane','lobe-rotary'],['peristaltic','peristaltic-hose']
]) {
  const item=pumpLiveArchetypeMesh(key,id,{});
  assert(AROPUMPREF3D.enhanceFamily(item,id),id+' has shared family model');
  item.group.updateMatrixWorld(true);
  item.group.traverse(o=>{if(o.geometry && o.geometry.attributes.position) assert(Array.from(o.geometry.attributes.position.array).every(Number.isFinite),id+' finite geometry');});
}
for (const motorKw of [0.1,1000]) {
  for (const [key,id,drive] of [
    ['diaphragm','diaphragm-mechanical','Motor drive coupling'],
    ['reciprocating-piston','piston-pump','Piston motor drive shaft'],
    ['progressive-cavity','pc-pump','Progressive cavity drive shaft']
  ]) {
    const item=pumpLiveArchetypeMesh(key,id,{motorKw});
    AROPUMPREF3D.enhanceFamily(item,id); item.group.updateMatrixWorld(true);
    const motor=byName(item.group,'Electric motor');
    const body=find(motor,o=>o.isMesh && o.geometry.type==='CylinderGeometry');
    touching(body,byName(item.group,drive),id+' drive meets scaled motor '+motorKw+' kW');
  }
}
require('../lib/aro-pumpstandard.js');
require('../lib/aro-pumplivepanel.js');
for (const family of AROPUMPSTANDARD.ROWS) {
  const panel=AROPUMPLIVEPANEL.buildLivePumpPanelData({familyId:family.id,duty:{Q_m3h:10},nozzles:{}});
  const item=pumpLiveArchetypeMesh(panel.archetype.key,family.id,{});
  assert(AROPUMPREF3D.enhanceFamily(item,family.id),family.id+' is represented in both viewers');
  assert(Object.values(AROPUMPREF3D.families).some(f=>f.id===family.id),family.id+' has a reference option');
}
console.log('PASS shared family models and scaled motor connections');
