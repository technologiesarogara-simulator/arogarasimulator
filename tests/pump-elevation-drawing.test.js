'use strict';
// Exercise the application's actual SVG renderer with independently chosen
// elevations and pipe sizes. This checks the schematic, not pump selection.
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
global.window = global;
require('../lib/aro-layout.js');
require('../lib/aro-pumpstandard.js');
require('../lib/aro-pumpfamilyschematic.js');
global.pumpTankIsOpen = mode => mode !== 'closed_tank';
global.nozzleLabel = n => n ? 'NPS ' + n.nps + ' (ID ' + n.id.toFixed(1) + ' mm)' : 'DATA REQUIRED';
global.pressureBasisMark = x => x;
global.fromSIDisplay = (type, value, decimals) => Number(value).toFixed(decimals) + (type === 'length-m' ? ' m' : type === 'velocity' ? ' m/s' : ' bar');
const source = fs.readFileSync(require.resolve('../app.js'), 'utf8');
const begin = source.indexOf('  function buildPumpSVGDiagram(pIn, pOut) {');
const end = source.indexOf('  /* ── SELECTED PUMP — LIVE FABRICATION', begin);
assert(begin >= 0 && end > begin, 'schematic renderer must be present');
const render = vm.runInThisContext('(' + source.slice(begin, end).trim() + ')');
const base = { tankMode:'open_flooded', zVessel:1, vesselHeight:4, lllPercent:50, lll:3, zPump:0.5, zDisch:4, vesselPressG:0, vesselPressA:1.013, pAtm:1.013, npshr:2, fluidVal:'Water', schematicFittings:{ball:true,strainer:true,check:true,globe:true} };
const nozzle = (nps,id) => ({nps:nps+'"',id});
const out = {Hs:2.5,pSucA:1.2,pDischG:2,npsha:12,npshr:2,diffHeadCal:20,pumpDp:2,cavType:'ok',tankArrangementOk:true,checkSucNozzle:nozzle(6,154.1),checkDisNozzle:nozzle(4,102.3),velCheckSuc:.3,velCheckDis:.68};
function run(name,input,result,checks) {
  const svg = render({...base,...input},{...out,...result});
  assert(!/NaN|undefined|GAUGE/.test(svg), name + ': invalid value or gauge');
  assert(svg.includes('SCHEMATIC — NOT FOR FABRICATION'), name + ': missing basis');
  checks(svg); console.log('PASS ' + name);
}
run('open flooded',{}, {}, s => {assert(s.includes('Static Head = 2.50 m'));assert(s.includes('= 3.0 m'));assert(s.includes('Open / Atmospheric'));assert(s.includes('SELECTED: OPEN TANK — FLOODED SUCTION'));assert(s.includes('ELEVATIONS SHOW: FLOODED SUCTION'));});
run('open suction lift underground',{tankMode:'open_lift',zVessel:-3,vesselHeight:2,lll:-2,zPump:1},{Hs:-3},s=>{assert(s.includes('Static Head = -3.00 m'));assert(s.includes('(buried)'));assert(s.includes('UNDERGROUND'));assert(s.includes('rotate(-90.0)'));assert(s.includes('ELEVATIONS SHOW: SUCTION LIFT'));});
run('closed pressurised',{tankMode:'closed_tank',vesselPressG:2,vesselPressA:3.013}, {}, s=>{assert(s.includes('2.0 bar (G)'));assert(!s.includes('Open / Atmospheric'));});
run('closed vacuum with lift',{tankMode:'closed_tank',vesselPressG:-.5,vesselPressA:.513,lll:-1,zPump:1},{Hs:-2},s=>{assert(s.includes('-0.5 bar (G)'));assert(s.includes('Static Head = -2.00 m'));});
run('grade is an independent elevation',{zGrade:10,zVessel:8,vesselHeight:4,lll:10,zPump:11},{Hs:-1},s=>{assert(s.includes('Plant Grade (10.0 m)'));assert(s.includes('(buried)'));assert(s.includes('Static Head = -1.00 m'));});
run('configuration conflict',{tankMode:'open_lift'}, {tankArrangementOk:false},s=>{assert(s.includes('conflicts with entered liquid'));assert(s.includes('SELECTED: OPEN TANK — SUCTION LIFT'));assert(s.includes('ELEVATIONS SHOW: FLOODED SUCTION'));});
run('support legs connect to curved vessel head',{}, {},s=>{
  const baseY=Number((s.match(/data-vessel-base-y="([\d.]+)"/)||[])[1]);
  const supportY=Number((s.match(/data-tank-support="true" d="M[\d.]+ ([\d.]+) V/)||[])[1]);
  assert(Math.abs(supportY-(baseY+2*23*.1*.9-1))<0.1);
});
run('77 m discharge preserves 5 m supports and shell height',
  {zVessel:5,vesselHeight:5,lllPercent:77,lll:8.85,zPump:5,zDisch:77}, {Hs:3.85}, s=>{
    const attr = name => Number((s.match(new RegExp('data-' + name + '="([\\d.]+)"')) || [])[1]);
    const grade=attr('grade-y'), pump=attr('pump-y'), base=attr('vessel-base-y'), top=attr('vessel-top-y');
    assert(grade-pump >= 100, '5 m pump elevation is visible above grade');
    assert(Math.abs(base-pump) < 0.01, 'tank bottom and pump CL have equal elevations');
    assert(Math.abs((base-top)-(grade-pump)) < 0.01, '5 m shell and 5 m support use the same local elevation scale');
    assert(s.includes('data-discharge-break="true"') && s.includes('Discharge riser shortened at break'));
  });
run('fittings disabled or changed',{schematicFittings:{ball:true,suctionKind:'GLOBE',strainer:false,check:false,globe:false}}, {},s=>{assert(!s.includes('>STRAINER</text>'));assert(!s.includes('>CHECK</text>'));assert(s.includes('>GLOBE</text>'));});
for (const family of AROPUMPSTANDARD.ROWS) {
  run('family illustration '+family.id,{}, {selectedPumpFamilyId:family.id},s=>{
    assert(s.includes('data-pump-family="'+family.id+'"'),'selected family must drive the drawing');
    assert(s.includes('port orientations are illustrative') || s.includes('Submersible placement and nozzle orientations are schematic'));
    if(family.id==='aodd') assert(s.includes('>AIR DRIVE</text>'),'air-operated pump must not show a motor');
    if(family.id.startsWith('submersible-')) assert(s.includes('Submersible placement and nozzle orientations are schematic'));
  });
}
run('unknown family is generic',{}, {selectedPumpFamilyId:'not-a-family'},s=>assert(s.includes('data-pump-family="generic"')));
for (const [a,b] of [[6,4],[4,2],[2,3]]) {
  run('independent NPS '+a+'/'+b,{schematicPipe:{suction:{nps:a},discharge:{nps:b}}}, {},s=>{
    const widths=[...s.matchAll(/stroke="#263744" stroke-width="([\d.]+)" stroke-linecap="round" stroke-linejoin="round"/g)].map(m=>Number(m[1]));
    assert(widths.length >= 2); assert(a>b ? widths[0]>widths[1] : widths[0]<widths[1]);
  });
}
