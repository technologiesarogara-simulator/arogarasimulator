// Exercise the actual presentation boundary with a renderer that cannot start.
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const source = fs.readFileSync(require('path').join(__dirname, '..', 'app.js'), 'utf8');
const start = source.indexOf('function updatePumpLiveViewerSafely(');
const end = source.indexOf('\nfunction renderPumpLivePanel(', start);
assert(start >= 0 && end > start, 'visual boundary must exist');
const element = () => ({ style: {}, children: [], setAttribute() {}, appendChild(child) { this.children.push(child); }, replaceChildren() { this.children = []; }, addEventListener(name, fn) { this[name] = fn; } });
const host = element();
let attempts = 0, readouts = 0;
const context = { pumpFallbackDisposers: new WeakMap(), console: { warn() {} }, document: { createElement: element }, window: {
  updatePumpLiveViewer3D() { attempts++; if (attempts === 1) throw new Error('WebGL unavailable'); },
  AROPUMPOPERATING: { readout() { readouts++; } }
} };
vm.runInNewContext(source.slice(start, end), context);
context.updatePumpLiveViewerSafely({ applicable: true }, host);
assert.match(host.children[0].textContent, /3D visualization unavailable/);
assert.strictEqual(readouts, 1);
host.children[0].children[0].click();
assert.strictEqual(attempts, 2, 'retry must invoke the viewer again');
console.log('PASS: renderer failure is isolated, readout remains available, and retry calls viewer');

const loopStart = source.indexOf('function showPumpLoopFallback(');
const loopEnd = source.indexOf('\n}', loopStart) + 2;
assert(loopStart >= 0 && loopEnd > loopStart);
const loopHost = element();
let retries = 0;
const loopContext = {console:{warn(){}},document:{createElement:element},pump3D:{},
  cancelAnimationFrame(){},initPump3D(){retries++;throw new Error('WebGL unavailable');}};
vm.runInNewContext(source.slice(loopStart,loopEnd),loopContext);
loopContext.showPumpLoopFallback(loopHost);
assert.match(loopHost.children[0].textContent,/Pump loop 3D unavailable/);
loopHost.children[0].children[0].click();
assert.strictEqual(retries,1);
assert.match(loopHost.children[0].textContent,/Pump loop 3D unavailable/,'fallback must survive a failed retry');
console.log('PASS: main loop fallback persists when retry cannot initialize WebGL');
