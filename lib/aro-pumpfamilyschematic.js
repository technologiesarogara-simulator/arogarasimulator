/* Family-aware pump elevation illustration. Geometry is illustrative and
   shares two schematic connection points; it is not supplier geometry. */
(function () {
  'use strict';
  if (typeof window === 'undefined') return;
  var families = {
    'esc-oh2':['centrifugal','END SUCTION'], 'split-case':['split','SPLIT CASE'],
    'self-priming-centrifugal':['centrifugal','SELF-PRIMING'], 'canned-motor-centrifugal':['canned','CANNED MOTOR'],
    'mag-drive':['canned','MAGNETIC DRIVE'], 'vs-turbine-deepwell':['vertical','VERTICAL TURBINE'],
    'axial-mixed-flow':['vertical','AXIAL / MIXED FLOW'], 'submersible-dewatering':['submersible','SUBMERSIBLE'],
    'submersible-sewage':['submersible','SUBMERSIBLE SEWAGE'], 'submersible-borehole':['submersible','BOREHOLE'],
    'submersible-slurry':['submersible','SUBMERSIBLE SLURRY'], 'screw-pump':['screw','SCREW'],
    'gear-external':['gear','EXTERNAL GEAR'], 'gear-internal':['gear','INTERNAL GEAR'],
    'lobe-rotary':['lobe','ROTARY LOBE'], 'vane-pump':['vane','VANE'],
    'pc-pump':['progressive','PROGRESSIVE CAVITY'], 'peristaltic-hose':['hose','PERISTALTIC'],
    'plunger-pump':['piston','PLUNGER'], 'piston-pump':['piston','PISTON'],
    'diaphragm-mechanical':['diaphragm','MECHANICAL DIAPHRAGM'],
    'diaphragm-metering':['diaphragm','DIAPHRAGM METERING'], 'aodd':['aodd','AIR-OPERATED DIAPHRAGM']
  };
  function bolts(points) {
    return points.map(function(p){return '<circle cx="'+p[0]+'" cy="'+p[1]+'" r="1.25" fill="#dce7eb" stroke="#24455d" stroke-width=".5"/>';}).join('');
  }
  function ring(cx,cy,r,n) {
    var points=[]; for(var i=0;i<n;i++){var a=i*2*Math.PI/n;points.push([(cx+r*Math.cos(a)).toFixed(1),(cy+r*Math.sin(a)).toFixed(1)]);} return bolts(points);
  }
  function render(id) {
    var f=families[id] || ['generic','GENERIC PUMP'], type=f[0];
    var steel=' fill="url(#steelG)" stroke="#344555" stroke-width="1.2"';
    var casing=' fill="url(#caseG)" stroke="#13466b" stroke-width="1.7"';
    var s='<g data-pump-family="'+(families[id] ? id : 'generic')+'" data-pump-shape="'+type+'">';
    // Fixed visual port points (-28,0) and (0,-28) are schematic only.
    s+='<path d="M-32 25 H87 V32 H-32 Z" fill="#164f7d" stroke="#263d50"/>'
      + '<path d="M-25 -6 H-33 V6 H-25 M-34 -10 h-4 v20 h4 M-6 -28 v-5 h12 v5"'+steel+'/>';
    if(type==='piston') {
      s+='<rect x="-27" y="-11" width="35" height="22" rx="5"'+steel+'/>'
        + '<path d="M-6 -11 V-28 H6 V-11"'+steel+'/>'
        + '<rect x="7" y="-19" width="23" height="38" rx="4"'+casing+'/>'
        + '<circle cx="18.5" cy="0" r="7"'+steel+'/>' + ring(18.5,0,5.2,6);
    } else if(type==='screw'||type==='progressive') {
      s+='<rect x="-27" y="-12" width="53" height="24" rx="10"'+casing+'/>'
        + '<path d="M-6 -12 V-28 H6 V-12"'+steel+'/>'
        + '<path d="M-19 -11 V11 M17 -11 V11" stroke="#cad9df" stroke-width="2"/>'
        + bolts([[-20,-8],[-20,8],[18,-8],[18,8]]);
    } else if(type==='gear'||type==='lobe'||type==='vane') {
      s+='<rect x="-27" y="-18" width="53" height="36" rx="7"'+casing+'/>'
        + '<path d="M-6 -18 V-28 H6 V-18"'+steel+'/>'
        + '<rect x="-21" y="-13" width="40" height="26" rx="5" fill="url(#motorG)" stroke="#334c5a"/>'
        + bolts([[-18,-10],[-18,10],[16,-10],[16,10],[0,-10],[0,10]]);
    } else if(type==='hose') {
      s+='<circle cx="-4" cy="0" r="24"'+casing+'/>'
        + '<circle cx="-4" cy="0" r="18" fill="#344955" stroke="#b8cbd4" stroke-width="2"/>'
        + '<path d="M-28 0 H-22 C-20 -16 10 -20 14 -2 C16 12 5 17 -4 17" fill="none" stroke="#c6e3e8" stroke-width="4"/>'
        + '<path d="M-5 -17 V-28 H6 V-17"'+steel+'/>'
        + '<circle cx="-4" cy="0" r="5"'+steel+'/>' + ring(-4,0,21,8);
    } else if(type==='diaphragm'||type==='aodd') {
      s+='<rect x="-10" y="-15" width="22" height="30" rx="3"'+casing+'/>'
        + '<ellipse cx="-16" cy="0" rx="12" ry="19"'+steel+'/>'
        + '<path d="M-6 -15 V-28 H6 V-15"'+steel+'/>'
        + '<ellipse cx="-17" cy="0" rx="8" ry="15" fill="url(#motorG)" stroke="#263d50"/>'
        + bolts([[-18,-12],[-18,12],[-11,-8],[-11,8]]);
      if(type==='aodd') s+='<ellipse cx="16" cy="0" rx="11" ry="19"'+steel+'/>'+bolts([[17,-13],[17,13]]);
    } else if(type==='vertical'||type==='submersible') {
      s+='<rect x="-20" y="-24" width="31" height="48" rx="6"'+casing+'/>'
        + '<path d="M-6 -24 V-28 H6 V-24"'+steel+'/>'
        + '<path d="M-17 -15 H8 M-17 12 H8" stroke="#d8e4e8" stroke-width="1.5"/>'
        + bolts([[-15,-11],[6,-11],[-15,9],[6,9]]);
    } else {
      s+='<path d="M-27 -3 C-27 -23 -11 -29 1 -28 L8 -28 L12 -17 C30 -9 32 7 23 19 C14 33 -8 31 -21 22 C-29 16 -32 6 -27 -3Z"'+casing+'/>'
        + '<circle cx="-5" cy="1" r="19"'+casing+'/>'
        + '<circle cx="-5" cy="1" r="14" fill="none" stroke="#8cb6d0" stroke-width=".9"/>' + ring(-5,1,16,8);
    }
    if(type==='canned') {
      s+='<rect x="23" y="-14" width="60" height="28" rx="11" fill="url(#motorG)" stroke="#263d50" stroke-width="1.4"/>'
        + '<path d="M29 -12 V12 M34 -12 V12 M72 -12 V12" stroke="#dce7eb" stroke-width="1"/>'
        + '<rect x="55" y="-21" width="16" height="7" rx="1" fill="#657d8c" stroke="#263d50"/>';
    } else if(type!=='aodd' && type!=='submersible' && type!=='vertical') {
      s+='<rect x="25" y="-10" width="18" height="20" rx="3"'+steel+'/>'
        + '<rect x="42" y="-16" width="43" height="32" rx="6" fill="url(#motorG)" stroke="#263d50" stroke-width="1.4"/>'
        + '<ellipse cx="85" cy="0" rx="4" ry="15" fill="#7c8f9a" stroke="#263d50"/>'
        + '<path d="M46 -11 H79 M46 -7 H79 M46 -3 H79 M46 1 H79 M46 5 H79 M46 9 H79 M46 13 H79" stroke="#dce7eb" stroke-width="1"/>'
        + '<rect x="53" y="-22" width="19" height="6" rx="1" fill="#657d8c" stroke="#263d50"/>';
    }
    return { svg:s+'</g>', label:f[1], driver:type==='aodd'?'AIR DRIVE':(type==='submersible'?'SUBMERGED MOTOR':(type==='vertical'?'VERTICAL DRIVE':'MOTOR')), installationCaution:type==='submersible' };
  }
  window.AROPUMP2DFAMILY={render:render,families:families};
})();
