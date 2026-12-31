/* Interactive pump-reference viewer. All equipment is illustrative: no
   vendor geometry, actual duty, operating speed, or CFD is implied. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var families = {
    centrifugal: { id:'esc-oh2', key:'centrifugal-horizontal', name:'Centrifugal', note:'An impeller transfers energy to liquid; the casing guides the flow toward discharge.' },
    installation: { id:'esc-oh2', key:'centrifugal-horizontal', name:'Centrifugal with suction tank', note:'Illustrative flooded suction installation. Tank, pipework and supports show a typical arrangement; dimensions and fittings are not project data.' },
    submersible: { id:'submersible-dewatering', key:'submersible', name:'Submersible centrifugal', note:'The pump and motor operate submerged. Minimum submergence and cooling depend on the manufacturer.' },
    piston: { id:'piston-pump', key:'reciprocating-piston', name:'Piston / plunger', note:'A reciprocating element changes chamber volume; check valves direct suction and discharge.' },
    vane: { id:'vane-pump', key:'gear-lobe-vane', name:'Vane', note:'An eccentric rotor and sliding vanes form expanding and contracting chambers.' },
    gear: { id:'gear-external', key:'gear-lobe-vane', name:'Gear', note:'Counter-rotating gears carry liquid in pockets between teeth and casing.' },
    screw: { id:'screw-pump', key:'screw', name:'Screw', note:'Intermeshing screw elements carry fluid along the rotor axes. Internal profiles are simplified.' },
    lobe: { id:'lobe-rotary', key:'gear-lobe-vane', name:'Lobe', note:'Timed counter-rotating lobes transport pockets of fluid; the internal profiles are simplified.' },
    peristaltic: { id:'peristaltic-hose', key:'peristaltic', name:'Peristaltic', note:'Rollers travel around a flexible hose and displace its contents. Hose deformation is schematic.' }
  };
  function html() {
    var options = Object.keys(families).map(function (key) {
      return '<option value="' + key + '">' + families[key].name + '</option>';
    }).join('');
    return '<section class="pref-3d-viewer" aria-label="Interactive pump family model" style="margin:0 0 16px;padding:12px;border:1px solid #b8c9d6;border-radius:7px;background:#f4f8fb;color:#172b3b;">'
      + '<div style="font:700 14px/1.4 sans-serif;margin-bottom:8px;">INTERACTIVE 3D PUMP MODEL</div>'
      + '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px;font:12px sans-serif;">'
      + '<label for="pref-3d-family">Pump family</label><select id="pref-3d-family" style="padding:6px;min-width:170px;">' + options + '</select>'
      + '<button type="button" id="pref-3d-play" aria-pressed="true" style="padding:6px 10px;">PAUSE MOTION</button>'
      + '<label for="pref-3d-finish">Casing finish</label><select id="pref-3d-finish" style="padding:6px;max-width:190px;"><option value="painted">Painted cast metal</option><option value="stainless">Brushed stainless</option><option value="bronze">Bronze</option></select>'
      + '<label><input id="pref-3d-cutaway" type="checkbox"> Transparent casing</label>'
      + '<button type="button" id="pref-3d-reset" style="padding:6px 10px;">FIT MODEL</button></div>'
      + '<div id="pref-3d-canvas" style="height:320px;min-height:220px;width:100%;border:1px solid #b9cbd8;border-radius:5px;overflow:hidden;background:#dbe5eb;" aria-label="3D pump model; drag to rotate and scroll to zoom"></div>'
      + '<p id="pref-3d-note" style="font:12px/1.5 sans-serif;margin:8px 0 4px;"></p>'
      + '<p style="font:11px/1.5 sans-serif;color:#42596b;margin:0;">Drag to rotate; scroll to zoom. The casing finish is visual only, not a material specification. Conceptual model and slowed mechanism motion; not CFD, vendor geometry or a fabrication drawing. See the annotated mechanism diagrams below for flow paths.</p>'
      + '<div id="pref-3d-error" role="status" style="font:12px/1.5 sans-serif;color:#991b1b;"></div></section>';
  }
  function mount(host) {
    var canvasHost = host && host.querySelector('#pref-3d-canvas');
    var select = host && host.querySelector('#pref-3d-family');
    var button = host && host.querySelector('#pref-3d-play');
    var cutaway = host && host.querySelector('#pref-3d-cutaway');
    var finish = host && host.querySelector('#pref-3d-finish');
    var note = host && host.querySelector('#pref-3d-note');
    var error = host && host.querySelector('#pref-3d-error');
    if (!canvasHost || !select) return null;
    var T = window.THREE, factory = window.AROPUMPREF3DFactory;
    if (!T || !factory || typeof CustomOrbitControls !== 'function') {
      error.textContent = '3D is unavailable; use the annotated mechanism diagrams below.';
      return null;
    }
    var renderer, controls, observer, raf = null, current = null, env = null;
    var scene = new T.Scene(); scene.background = new T.Color(0xdbe5eb);
    var camera = new T.PerspectiveCamera(40, 1, 0.05, 100);
    var paused = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var motion = { rotorGroup:null, operatingPanel:null, flowSimOn:true, mechanismPhase:0 };
    try {
      renderer = new T.WebGLRenderer({ antialias:true, alpha:false, preserveDrawingBuffer:true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      if (T.ACESFilmicToneMapping) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9; }
      if ('outputColorSpace' in renderer && T.SRGBColorSpace) renderer.outputColorSpace = T.SRGBColorSpace;
      else if (T.sRGBEncoding) renderer.outputEncoding = T.sRGBEncoding;
      canvasHost.appendChild(renderer.domElement);
      env = factory.environment(renderer); if (env) scene.environment = env;
      scene.add(new T.HemisphereLight(0xf3f7ff, 0x59636a, 0.65));
      var keyLight = new T.DirectionalLight(0xffffff, 1.25); keyLight.position.set(4, 7, 5); keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024,1024); keyLight.shadow.camera.left = -8; keyLight.shadow.camera.right = 8;
      keyLight.shadow.camera.top = 8; keyLight.shadow.camera.bottom = -8; keyLight.shadow.bias = -0.0004; scene.add(keyLight);
      var rim = new T.DirectionalLight(0xb9d4ef, 0.55); rim.position.set(-5, 3, -4); scene.add(rim);
      var floor = new T.Mesh(new T.PlaneGeometry(30,30), new T.MeshStandardMaterial({color:0xd4dce1,roughness:0.93,metalness:0.02}));
      floor.rotation.x = -Math.PI / 2; floor.position.y = -0.14; floor.receiveShadow = true; scene.add(floor);
      controls = new CustomOrbitControls(camera, renderer.domElement);
      controls.enableDamping = false; controls.minDistance = 1; controls.maxDistance = 30;
    } catch (err) {
      if (renderer) renderer.dispose();
      error.textContent = 'The 3D viewer could not start on this device; use the annotated mechanism diagrams below.';
      return null;
    }
    function resize() {
      var w = canvasHost.clientWidth, h = canvasHost.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, true);
    }
    function disposeModel() {
      if (!current) return;
      scene.remove(current.group);
      if (window.AROPUMPOPERATING) window.AROPUMPOPERATING.dispose(current.group);
      current = null; motion.rotorGroup = null;
    }
    function applyCutaway() {
      if (!current || !current.caseMat) return;
      current.caseMat.transparent = !!cutaway.checked;
      current.caseMat.opacity = cutaway.checked ? 0.25 : 1;
      current.caseMat.depthWrite = !cutaway.checked;
      current.caseMat.needsUpdate = true;
    }
    function applyFinish() {
      if (!current || !current.caseMat) return;
      var m = current.caseMat;
      if (finish.value === 'stainless') {
        m.color.setHex(0xa6b3bd); m.metalness = 0.88; m.roughness = 0.32; m.clearcoat = 0.08;
      } else if (finish.value === 'bronze') {
        m.color.setHex(0x9b7542); m.metalness = 0.82; m.roughness = 0.35; m.clearcoat = 0.08;
      } else {
        m.color.copy(current.originalCaseColor); m.metalness = 0.24; m.roughness = 0.36; m.clearcoat = 0.38;
      }
      m.envMapIntensity = 0.95; m.needsUpdate = true;
    }
    /* These parts are teaching geometry, not measured pump internals. They
       replace the generic smooth cylinders only in this reference viewer. */
    function detailedRotors(built, which) {
      if (which !== 'gear' && which !== 'lobe' && which !== 'screw') return;
      while (built.rotor.children.length) {
        var old = built.rotor.children[0]; built.rotor.remove(old);
        if (old.geometry) old.geometry.dispose();
        if (old.material && old.material.dispose) old.material.dispose();
      }
      var metal = new T.MeshPhysicalMaterial({color:0xaebbc4,metalness:0.9,roughness:0.25,envMapIntensity:1.1});
      function mountPart(x,y,z,rotZ,geom) {
        var unit = new T.Group(); unit.position.set(x,y,z); unit.rotation.z = rotZ;
        var mesh = new T.Mesh(geom,metal); mesh.castShadow = true; unit.add(mesh); built.rotor.add(unit);
        return unit;
      }
      if (which === 'screw') {
        [-0.24,0.24].forEach(function(z) {
          var unit = mountPart(0,0.7,z,Math.PI/2,new T.CylinderGeometry(0.12,0.12,1.9,32));
          var pts = []; for (var i=0;i<=160;i++) { var q=i/160, a=q*Math.PI*8; pts.push(new T.Vector3(0.16*Math.cos(a),-0.94+1.88*q,0.16*Math.sin(a))); }
          var flight = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),160,0.075,10,false),metal);
          flight.castShadow=true; unit.add(flight);
        });
      } else {
        [-0.4,0.4].forEach(function(x) {
          var shape = new T.Shape(), n = which === 'gear' ? 64 : 120;
          for (var i=0;i<=n;i++) {
            var a=i*2*Math.PI/n, radius = which === 'gear' ? (i%4===0 || i%4===1 ? 0.39 : 0.32) : 0.29+0.09*Math.cos(3*a);
            var px=radius*Math.cos(a), py=radius*Math.sin(a);
            if (!i) shape.moveTo(px,py); else shape.lineTo(px,py);
          }
          shape.closePath();
          var geometry = new T.ExtrudeGeometry(shape,{depth:0.65,bevelEnabled:true,bevelThickness:0.035,bevelSize:0.025,bevelSegments:2,curveSegments:16});
          geometry.translate(0,0,-0.325);
          var unit = new T.Group(); unit.position.set(x,0.9,0); unit.rotation.x=Math.PI/2;
          var profile = new T.Mesh(geometry,metal); profile.rotation.x=-Math.PI/2; profile.castShadow=true; unit.add(profile);
          built.rotor.add(unit);
        });
      }
    }
    function addInstallation(built) {
      var steel = new T.MeshPhysicalMaterial({color:0xa2afb6,metalness:0.84,roughness:0.3,envMapIntensity:1});
      var frame = new T.MeshStandardMaterial({color:0x435362,metalness:0.55,roughness:0.52});
      var water = new T.MeshPhysicalMaterial({color:0x2998ba,metalness:0.05,roughness:0.2,transparent:true,opacity:0.7,depthWrite:false});
      var g = new T.Group(); g.userData.partName='Illustrative suction vessel and connected piping'; built.group.add(g);
      function add(geom,mat,x,y,z,rz) { var m=new T.Mesh(geom,mat); m.position.set(x,y,z); if(rz)m.rotation.z=rz; m.castShadow=true; m.receiveShadow=true; g.add(m); return m; }
      var tx=-3.25, radius=0.63, base=0.3, height=2.0;
      // Sector opening acts as a cutaway window into the vessel, with a visible liquid surface.
      add(new T.CylinderGeometry(radius,radius,height,64,1,true,0.55,Math.PI*1.65),steel,tx,base+height/2,0);
      add(new T.CylinderGeometry(radius*0.98,radius*0.98,0.1,64),steel,tx,base,0);
      var head=add(new T.SphereGeometry(radius,48,20,0,Math.PI*2,0,Math.PI/2),steel,tx,base+height,0); head.scale.y=0.35;
      var liquid=add(new T.CylinderGeometry(radius*0.94,radius*0.94,0.9,48),water,tx,base+0.5,0); liquid.castShadow=false;
      [0.3,1.15,2.3].forEach(function(y){ var ring=add(new T.TorusGeometry(radius,0.012,8,64),steel,tx,y,0);ring.rotation.x=Math.PI/2; });
      [-1,1].forEach(function(s){ [-1,1].forEach(function(z){add(new T.BoxGeometry(0.10,0.4,0.10),frame,tx+s*0.43,0.1,z*0.35);add(new T.BoxGeometry(0.25,0.06,0.24),steel,tx+s*0.43,-0.08,z*0.35);}); });
      // Horizontal suction stub terminates at the existing pump inlet flange.
      var sx=-2.56, ex=-1.9, cy=0.9, length=ex-sx;
      add(new T.CylinderGeometry(0.22,0.22,length,32),steel,(sx+ex)/2,cy,0,Math.PI/2);
      [sx+0.04,ex-0.05].forEach(function(x){
        add(new T.CylinderGeometry(0.33,0.33,0.06,32),steel,x,cy,0,Math.PI/2);
        for(var k=0;k<8;k++){var a=k*Math.PI/4;add(new T.CylinderGeometry(0.022,0.022,0.08,6),frame,x,cy+0.27*Math.cos(a),0.27*Math.sin(a),Math.PI/2);}
      });
    }
    function fit() {
      if (!current) return;
      var box = new T.Box3().setFromObject(current.group), center = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3());
      var span = Math.max(size.x, size.y, size.z, 1);
      controls.target.copy(center);
      var margin = camera.aspect < 1.3 ? 1.2 : 1;
      var distance = (span * 0.5 / Math.tan(camera.fov * Math.PI / 360)) * Math.max(1, 1 / camera.aspect) * margin;
      camera.position.copy(center).add(new T.Vector3(0.75, 0.52, 1.02).normalize().multiplyScalar(distance));
      camera.near = Math.max(0.01, span / 100); camera.far = span * 25; camera.updateProjectionMatrix();
      if (controls.updateSphericalFromCamera) controls.updateSphericalFromCamera();
      Object.assign(controls.targetSpherical, controls.spherical);
      controls.update();
    }
    function setFamily(which) {
      var family = families[which]; if (!family) return;
      disposeModel(); select.value = which; error.textContent = '';
      try {
        current = factory.build(family.key, family.id, {});
        detailedRotors(current,which);
        if (which === 'installation') addInstallation(current);
        current.originalCaseColor = current.caseMat.color.clone();
        scene.add(current.group);
        motion.rotorGroup = current.rotor;
        // Fixed, slow instructional animation only; values are not presented as a duty.
        motion.operatingPanel = {familyId:family.id, archetype:{key:family.key}, dutyReadout:{Q_m3h:1, speedRpm:1200}};
        motion.mechanismPhase = 0;
        note.textContent = family.note;
        applyFinish(); applyCutaway(); resize(); fit();
      } catch (err) {
        disposeModel(); error.textContent = 'This 3D model could not be displayed; use its mechanism diagram below.';
        console.warn('Pump reference model unavailable:', err);
      }
    }
    function setPaused(value) {
      paused = value; button.textContent = paused ? 'PLAY MOTION' : 'PAUSE MOTION';
      button.setAttribute('aria-pressed', String(!paused));
    }
    select.onchange = function () { setFamily(select.value); };
    button.onclick = function () { setPaused(!paused); };
    cutaway.onchange = applyCutaway;
    finish.onchange = applyFinish;
    host.querySelector('#pref-3d-reset').onclick = fit;
    if (window.ResizeObserver) { observer = new ResizeObserver(resize); observer.observe(canvasHost); }
    resize(); setPaused(paused); setFamily('centrifugal');
    var last = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (window.AROVIS && !window.AROVIS.visible(renderer.domElement)) { last = now; return; }
      var dt = last ? Math.min(3, (now-last)/16.67) : 1; last = now;
      if (!paused && current && window.AROPUMPOPERATING) window.AROPUMPOPERATING.animate(motion, dt);
      controls.update(); renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(frame);
    return { setFamily:setFamily, dispose:function () {
      if (raf !== null) cancelAnimationFrame(raf);
      if (observer) observer.disconnect();
      disposeModel(); if (controls && controls.dispose) controls.dispose();
      if (floor) { floor.geometry.dispose(); floor.material.dispose(); }
      if (env && env.dispose) env.dispose();
      renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    }};
  }
  window.AROPUMPREF3D = { html:html, mount:mount, families:families };
})();
