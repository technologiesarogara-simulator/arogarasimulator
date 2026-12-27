/* ══════════════════════════════════════════════════════════════════════
   PHASE 12 REGRESSION — lib/aro-pumpvendor.js (AROPUMPVENDOR)

   Run:  node tests/pump-vendor.test.js
   ══════════════════════════════════════════════════════════════════════ */
'use strict';
const assert = require('assert');
const path = require('path');

global.window = global;
require(path.join(__dirname, '..', 'lib', 'aro-pumpcurve.js')); // for the integration test
require(path.join(__dirname, '..', 'lib', 'aro-pumpvendor.js'));
const CURVE = global.AROPUMPCURVE;
const VEN = global.AROPUMPVENDOR;

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  OK   ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message); }
}
function close(actual, expected, tol, msg) {
  assert.ok(Math.abs(actual - expected) <= tol, (msg || '') + ' expected ' + expected + ' got ' + actual + ' (tol ' + tol + ')');
}

console.log('\nAROPUMPVENDOR — window.AROPUMPVENDOR\n');

test('interpolate: exact at entered breakpoints and exact linear midpoint', () => {
  const pts = [{ q: 0, h: 60 }, { q: 50, h: 50 }, { q: 100, h: 30 }];
  close(VEN.interpolate(pts, 0), 60, 1e-9);
  close(VEN.interpolate(pts, 50), 50, 1e-9);
  close(VEN.interpolate(pts, 100), 30, 1e-9);
  close(VEN.interpolate(pts, 25), 55, 1e-9, 'midpoint of the first segment');
  close(VEN.interpolate(pts, 75), 40, 1e-9, 'midpoint of the second segment');
});

test('interpolate: outside the entered range is unavailable, never held flat', () => {
  const pts = [{ q: 10, h: 55 }, { q: 90, h: 35 }];
  assert.ok(Number.isNaN(VEN.interpolate(pts, 0)));
  assert.ok(Number.isNaN(VEN.interpolate(pts, 1000)));
});

test('buildVendorCurve: fewer than two valid points is invalid, not a fabricated curve', () => {
  assert.strictEqual(VEN.buildVendorCurve([], 50).valid, false);
  assert.strictEqual(VEN.buildVendorCurve([{ q: 50, h: 40 }], 50).valid, false);
  assert.strictEqual(VEN.buildVendorCurve([{ q: NaN, h: 40 }, { q: 10, h: NaN }], 50).valid, false, 'invalid rows must be filtered, not coerced');
});
test('buildVendorCurve rejects a malformed row even when other rows are valid', () => {
  const v=VEN.buildVendorCurve([{q:0,h:60},{q:50,h:NaN},{q:100,h:20}],NaN);
  assert.strictEqual(v.valid,false);assert.match(v.reason,/Every vendor row/);
});

test('buildVendorCurve: sorts unsorted input and reports the correct Qmin/Qmax', () => {
  const v = VEN.buildVendorCurve([{ q: 100, h: 30 }, { q: 0, h: 60 }, { q: 50, h: 50 }], 50);
  assert.strictEqual(v.valid, true);
  assert.strictEqual(v.Qmin, 0);
  assert.strictEqual(v.Qmax, 100);
  close(v.head(25), 55, 1e-9, 'head() must interpolate the sorted points correctly regardless of input order');
});

test('buildVendorCurve: Qbep is unknown when not supplied', () => {
  const v = VEN.buildVendorCurve([{ q: 0, h: 60 }, { q: 50, h: 50 }, { q: 100, h: 30 }], undefined);
  assert.ok(Number.isNaN(v.Qbep));
});

test('buildVendorCurve: atOrPastRange correctly flags extrapolation', () => {
  const v = VEN.buildVendorCurve([{ q: 10, h: 55 }, { q: 90, h: 35 }], 50);
  assert.strictEqual(v.atOrPastRange(5), true);
  assert.strictEqual(v.atOrPastRange(50), false);
  assert.strictEqual(v.atOrPastRange(95), true);
});

test('integration: a vendor curve plugs into the real AROPUMPCURVE.operatingPoint() unmodified', () => {
  const vendor = VEN.buildVendorCurve([{ q: 0, h: 60 }, { q: 50, h: 47.5 }, { q: 100, h: 20 }], 50);
  const sys = CURVE.systemCurve(20, 50, 47.5); // duty point coincides exactly with the vendor's middle point
  const op = CURVE.operatingPoint(vendor, sys);
  assert.ok(op, 'operatingPoint must find a crossing against a vendor curve object, using only its head()/Qbep interface');
  close(op.Q, 50, 1e-3);
  close(op.H, 47.5, 1e-3);
  close(op.pctBep, 100, 1e-3);
});

test('vendor performance interpolates within range and never extrapolates', () => {
  const p = VEN.buildPerformanceCurve([{q:100,eff:70,npshr:5},{q:50,eff:80,npshr:3}]);
  assert.ok(p.valid); close(p.efficiency(75),75,1e-9); close(p.npshr(75),4,1e-9);
  assert.ok(Number.isNaN(p.efficiency(49))); assert.ok(Number.isNaN(p.npshr(101)));
});
test('vendor performance rejects duplicates and invalid efficiency or NPSHr', () => {
  assert.ok(VEN.buildPerformanceCurve([{q:0,eff:0,npshr:2},{q:10,eff:80,npshr:3}]).valid);
  assert.ok(!VEN.buildPerformanceCurve([{q:5,eff:75,npshr:2},{q:5,eff:80,npshr:3}]).valid);
  assert.ok(!VEN.buildPerformanceCurve([{q:5,eff:101,npshr:2},{q:10,eff:80,npshr:3}]).valid);
  assert.ok(!VEN.buildPerformanceCurve([{q:5,eff:75,npshr:-1},{q:10,eff:80,npshr:3}]).valid);
});
test('finds all intersections and distinguishes locally stable and unstable crossings', () => {
  const v=VEN.buildVendorCurve([{q:0,h:50},{q:20,h:30},{q:40,h:50},{q:60,h:30}],NaN);
  const r=VEN.findIntersections(v,CURVE.systemCurve(40,1,40));
  assert.strictEqual(r.valid,true);assert.strictEqual(r.intersections.length,3);
  [10,30,50].forEach((q,i)=>close(r.intersections[i].Q,q,1e-8));
  assert.deepStrictEqual(r.intersections.map(p=>p.stability),['stable','unstable','stable']);
});
test('coincident vendor and system segment is indeterminate rather than a selected duty', () => {
  const v=VEN.buildVendorCurve([{q:0,h:40},{q:20,h:40}],NaN);
  const r=VEN.findIntersections(v,CURVE.systemCurve(40,1,40));
  assert.strictEqual(r.valid,false);assert.match(r.reason,/not unique/);
});
test('intersection exactly on a vendor endpoint is reported without a stability claim', () => {
  const v=VEN.buildVendorCurve([{q:10,h:50},{q:20,h:40}],NaN);
  const r=VEN.findIntersections(v,CURVE.systemCurve(50,1,50));
  assert.strictEqual(r.intersections.length,1);close(r.intersections[0].Q,10,1e-8);
  assert.strictEqual(r.intersections[0].stability,'indeterminate');
});
test('a shared breakpoint intersection is reported once', () => {
  const v=VEN.buildVendorCurve([{q:0,h:60},{q:20,h:40},{q:40,h:20}],NaN);
  const r=VEN.findIntersections(v,CURVE.systemCurve(40,1,40));
  assert.strictEqual(r.intersections.length,1);close(r.intersections[0].Q,20,1e-8);
  assert.strictEqual(r.intersections[0].stability,'stable');
});
test('a tangent intersection is indeterminate rather than a stable duty', () => {
  const v=VEN.buildVendorCurve([{q:0.5,h:0},{q:1.5,h:2}],NaN);
  const r=VEN.findIntersections(v,CURVE.systemCurve(0,1,1));
  assert.strictEqual(r.intersections.length,1);close(r.intersections[0].Q,1,1e-8);
  assert.strictEqual(r.intersections[0].stability,'indeterminate');
});
test('no intersection inside the vendor range is not extrapolated', () => {
  const v=VEN.buildVendorCurve([{q:10,h:10},{q:20,h:5}],NaN);
  const r=VEN.findIntersections(v,CURVE.systemCurve(40,1,40));
  assert.strictEqual(r.valid,true);assert.deepStrictEqual(r.intersections,[]);
});
test('closely spaced crossings use local stability rather than skipping over each other', () => {
  const v=VEN.buildVendorCurve([{q:0,h:39},{q:50,h:39},{q:50.00001,h:41},{q:50.00002,h:39},{q:100,h:39}],NaN);
  const r=VEN.findIntersections(v,CURVE.systemCurve(40,1,40));
  assert.strictEqual(r.intersections.length,2);
  assert.deepStrictEqual(r.intersections.map(p=>p.stability),['unstable','stable']);
});
test('distinct nearby crossings are not merged by a flow-range tolerance', () => {
  const v=VEN.buildVendorCurve([{q:0,h:39},{q:50,h:39},{q:50.0000001,h:41},{q:50.0000002,h:39},{q:100,h:39}],NaN);
  const r=VEN.findIntersections(v,CURVE.systemCurve(40,1,40));
  assert.strictEqual(r.intersections.length,2);
});
test('small quadratic coefficients retain accurate intersections at different flow scales', () => {
  for(const c of [{max:1000,k:1e-14},{max:1e9,k:1e-15}]) {
    const v=VEN.buildVendorCurve([{q:0,h:100},{q:c.max,h:0}],NaN);
    const sys={Hstatic:50,k:c.k,head:q=>50+c.k*q*q};
    // Independent rationalized positive solution of kQ² + (100/max)Q − 50 = 0.
    const b=100/c.max, expected=100/(b+Math.sqrt(b*b+200*c.k));
    const out=VEN.findIntersections(v,sys);
    assert.strictEqual(out.intersections.length,1);
    close(out.intersections[0].Q,expected,Math.max(1e-8,expected*1e-10),'flow at k='+c.k);
    assert.strictEqual(out.intersections[0].stability,'stable');
  }
});
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
