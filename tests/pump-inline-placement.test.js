'use strict';
// Exercise the same positioning helper used by the analytical scene.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const source = fs.readFileSync(require.resolve('../app.js'), 'utf8');
const start = source.indexOf('function placePumpInlineComponents(');
const end = source.indexOf('// --- Dynamic 3D Pump Update', start);
assert(start >= 0 && end > start);
const place = vm.runInThisContext('(' + source.slice(start, end).trim() + ')');
function component() {
  return { position:{set(x,y,z){Object.assign(this,{x,y,z});}}, scale:{set(x,y,z){Object.assign(this,{x,y,z});}} };
}
for (const scale of [0.4, 1, 3]) {
  const scene={checkValve:component(),globeValve:component(),flowMeter:component()};
  place(scene, 1.73, 2.65, 4.2, scale);
  for (const [name, fraction] of [['checkValve',.25],['globeValve',.5],['flowMeter',.75]]) {
    const c=scene[name];
    assert.strictEqual(c.position.x,1.73, name+' follows riser X');
    assert(Math.abs(c.position.y-(2.65+4.2*fraction))<1e-12, name+' follows riser height');
    assert.strictEqual(c.scale.x,scale, name+' follows pipe bore');
    assert.strictEqual(c.scale.z,scale, name+' follows pipe bore');
    assert(c.scale.y<=4.2*.70, name+' fits axial spacing');
  }
}
console.log('PASS analytical inline fittings track riser position, spacing and pipe scale');
