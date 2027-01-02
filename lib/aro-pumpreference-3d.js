/* Interactive pump-reference viewer. All equipment is illustrative: no
   vendor geometry, actual duty, operating speed, or CFD is implied. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var families = {
    centrifugal: { id:'esc-oh2', key:'centrifugal-horizontal', name:'Centrifugal', note:'An impeller transfers energy to liquid; the casing guides the flow toward discharge.' },
    installation: { id:'esc-oh2', key:'centrifugal-horizontal', name:'Centrifugal with suction tank', note:'Illustrative flooded suction installation. Tank, pipework and supports show a typical arrangement; dimensions and fittings are not project data. Animated arrows indicate direction only, not calculated velocity.' },
    submersible: { id:'submersible-dewatering', key:'submersible', name:'Submersible centrifugal', note:'The pump and motor operate submerged. Minimum submergence and cooling depend on the manufacturer.' },
    axial: { id:'axial-mixed-flow', key:'centrifugal-vertical', name:'Axial / mixed-flow', note:'A rotating propeller moves liquid along the pump axis. This is a simplified teaching model; the mixed-flow blade and casing details vary by design.' },
    piston: { id:'piston-pump', key:'reciprocating-piston', name:'Piston / plunger', note:'A reciprocating element changes chamber volume; check valves direct suction and discharge.' },
    diaphragm: { id:'diaphragm-mechanical', key:'diaphragm', name:'Mechanical diaphragm', note:'A reciprocating diaphragm changes the liquid chamber volume; inlet and outlet check valves direct flow. Diaphragm movement is schematic.' },
    aodd: { id:'aodd', key:'diaphragm', name:'Air-operated double diaphragm', note:'Compressed air alternately moves two diaphragms. Internal diaphragm and check-valve motion is simplified for illustration.' },
    vane: { id:'vane-pump', key:'gear-lobe-vane', name:'Vane', note:'An eccentric rotor and sliding vanes form chambers. The displayed vane motion is simplified and does not model sliding contact.' },
    gear: { id:'gear-external', key:'gear-lobe-vane', name:'Gear', note:'Counter-rotating gears carry liquid in pockets between teeth and casing. The tooth profiles and contact are illustrative.' },
    screw: { id:'screw-pump', key:'screw', name:'Screw', note:'Intermeshing screw elements carry fluid along the rotor axes. Internal profiles are simplified.' },
    progressive: { id:'pc-pump', key:'progressive-cavity', name:'Progressive cavity', note:'A rotor turns inside a stator, moving cavities of liquid. The rotor and stator profiles and motion are schematic.' },
    lobe: { id:'lobe-rotary', key:'gear-lobe-vane', name:'Lobe', note:'Timed counter-rotating lobes transport pockets of fluid; the internal profiles are simplified.' },
    peristaltic: { id:'peristaltic-hose', key:'peristaltic', name:'Peristaltic', note:'Rollers travel around a flexible hose and displace its contents. Hose deformation is schematic.' },
    splitcase: { id:'split-case', key:'centrifugal-horizontal', name:'Split-case centrifugal', note:'Illustrative split-case centrifugal pump. Internal construction and dimensions depend on the supplier.' },
    selfpriming: { id:'self-priming-centrifugal', key:'centrifugal-horizontal', name:'Self-priming centrifugal', note:'Illustrative self-priming centrifugal pump. Confirm priming capability with the manufacturer.' },
    canned: { id:'canned-motor-centrifugal', key:'centrifugal-horizontal', name:'Canned-motor centrifugal', note:'Illustrative canned-motor pump; the rotor and impeller share a sealed motor enclosure.' },
    magdrive: { id:'mag-drive', key:'centrifugal-horizontal', name:'Magnetic-drive centrifugal', note:'Illustrative magnetic-drive pump; the coupling and containment geometry are simplified.' },
    deepwell: { id:'vs-turbine-deepwell', key:'centrifugal-vertical', name:'Vertical turbine / deep well', note:'Illustrative vertical turbine assembly; the column and stage count are schematic.' },
    sewage: { id:'submersible-sewage', key:'submersible', name:'Submersible sewage', note:'Illustrative submersible sewage pump; confirm solids passage and impeller type with the supplier.' },
    borehole: { id:'submersible-borehole', key:'submersible', name:'Submersible borehole', note:'Illustrative multistage borehole pump; stage dimensions and number are schematic.' },
    slurry: { id:'submersible-slurry', key:'submersible', name:'Submersible slurry', note:'Illustrative slurry pump; the agitator and wear components are schematic.' },
    internalgear: { id:'gear-internal', key:'gear-lobe-vane', name:'Internal gear', note:'Illustrative rotary pump exterior. Internal gear geometry is not yet represented.' },
    plunger: { id:'plunger-pump', key:'reciprocating-piston', name:'Plunger', note:'Illustrative reciprocating construction shared with the piston representation; actual packing and wetted geometry differ.' },
    metering: { id:'diaphragm-metering', key:'diaphragm', name:'Hydraulic diaphragm metering', note:'Illustrative hydraulically actuated diaphragm metering pump; stroke and process-head geometry are schematic.' }
  };
  // Viewer-only connections. Coordinates follow the reference factory's
  // fixed teaching geometry; none are vendor dimensions or hydraulic data.
  function connectReferenceAssembly(T, built, which) {
    if (['diaphragm','vane','piston','progressive'].indexOf(which) < 0) return null;
    var g=new T.Group();g.userData.partName='Illustrative connected assembly';built.group.add(g);
    var steel=new T.MeshPhysicalMaterial({color:0x82949e,metalness:0.75,roughness:0.38});
    var dark=new T.MeshStandardMaterial({color:0x33434d,metalness:0.5,roughness:0.52});
    function add(geometry,material,x,y,z,rotation,name) {
      var m=new T.Mesh(geometry,material);m.position.set(x,y,z);if(rotation)m.rotation.z=rotation;
      m.userData.partName=name;m.castShadow=true;m.receiveShadow=true;g.add(m);return m;
    }
    function motorEnd(side, fallback) {
      var motor=null, body=null;
      built.group.traverse(function(o){if(!motor && o.isGroup && o.userData.partName==='Electric motor') motor=o;});
      if(motor) motor.children.forEach(function(o){if(!body && o.isMesh && o.geometry && o.geometry.type==='CylinderGeometry') body=o;});
      return body ? motor.position.x + side * body.geometry.parameters.height/2 : fallback;
    }
    if (which === 'diaphragm') {
      // Motor right end x=-0.86; reducer left face x=-0.53. The guard
      // overlaps both ends, rather than leaving a floating motor.
      var diaphragmMotorEnd=motorEnd(1,-0.86), diaphragmLength=Math.max(0.10,-0.53-diaphragmMotorEnd+0.04), diaphragmCenter=(diaphragmMotorEnd-0.53)/2;
      add(new T.CylinderGeometry(0.10,0.10,diaphragmLength,32),steel,diaphragmCenter,0.82,0,Math.PI/2,'Motor drive coupling');
      add(new T.CylinderGeometry(0.15,0.15,diaphragmLength,32,1,true),dark,diaphragmCenter,0.82,0,Math.PI/2,'Coupling guard');
      // Reducer right face x=0.13 and head left face x=0.37.
      add(new T.CylinderGeometry(0.20,0.20,0.28,32),built.caseMat,0.25,0.84,0,Math.PI/2,'Reducer to diaphragm head adapter');
      add(new T.BoxGeometry(0.63,0.34,0.55),dark,-1.18,0.38,0,0,'Motor mounting pedestal');
      [-0.23,0.23].forEach(function(z){add(new T.BoxGeometry(0.30,0.24,0.10),dark,0.58,0.33,z,0,'Head mounting support');});
    } else if (which === 'vane') {
      // Bottom nozzle ends at y=0.25; its curved casing is slightly above
      // that point at z=0.32. The neck overlaps both parts.
      add(new T.CylinderGeometry(0.14,0.14,0.16,32),dark,0.05,0.27,0.32,0,'Vane suction connection neck');
    } else if (which === 'piston') {
      // Packing housing and shaft join the fluid cylinder to its power end;
      // the discharge necks overlap the cylinder, valve body and flange.
      add(new T.CylinderGeometry(0.20,0.20,0.40,32),built.caseMat,0.825,0.9,0,Math.PI/2,'Piston packing housing');
      var pistonMotorEnd=motorEnd(-1,2.75), pistonLength=Math.max(0.10,pistonMotorEnd-2.2+0.04);
      add(new T.CylinderGeometry(0.11,0.11,pistonLength,32),steel,(pistonMotorEnd+2.2)/2,0.9,0,Math.PI/2,'Piston motor drive shaft');
      add(new T.CylinderGeometry(0.16,0.16,0.12,32),dark,0,1.25,0,0,'Piston discharge neck');
      add(new T.CylinderGeometry(0.18,0.18,0.16,32),dark,0,2.04,0,0,'Piston discharge flange neck');
      add(new T.BoxGeometry(0.40,0.39,0.52),dark,0,0.40,0,0,'Piston fluid end support');
    } else {
      // The shared teaching model leaves a short gap between the stator
      // and discharge stub, and between the coupling guard and motor.
      add(new T.CylinderGeometry(0.16,0.16,0.12,32),dark,0,1.28,0,0,'Progressive cavity discharge neck');
      var pcMotorEnd=motorEnd(-1,2.02), pcLength=Math.max(0.10,pcMotorEnd-1.4+0.04);
      add(new T.CylinderGeometry(0.10,0.10,pcLength,32),steel,(pcMotorEnd+1.4)/2,0.9,0,Math.PI/2,'Progressive cavity drive shaft');
      var pcGuardLength=Math.max(0.10,pcMotorEnd-1.65+0.04);
      add(new T.CylinderGeometry(0.17,0.17,pcGuardLength,32,1,true),dark,(pcMotorEnd+1.65)/2,0.9,0,Math.PI/2,'Coupling guard');
    }
    return g;
  }
  // Shared reference-family detailing for both 3D viewers.
  function createFamilyEnhancer(T, guardTexture) {
    /* These parts are teaching geometry, not measured pump internals. They
       replace the generic smooth cylinders only in this reference viewer. */
    function detailedRotors(built, which) {
      if (which === 'aodd') {
        var membrane = new T.MeshStandardMaterial({color:0x536875,metalness:0.12,roughness:0.7,side:T.DoubleSide});
        built.rotor.children.forEach(function(ring){
          var face=new T.Mesh(new T.CircleGeometry(0.46,48),membrane);
          face.userData.partName='Illustrative flexible diaphragm'; ring.add(face);
        });
        return;
      }
      if (['centrifugal','installation','submersible','axial','piston','vane','gear','lobe','screw','progressive'].indexOf(which) < 0) return;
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
      if (which === 'centrifugal' || which === 'installation' || which === 'submersible') {
        var impeller = new T.Group();
        impeller.position.set(0,which === 'submersible' ? 0.42 : 0.9,0);
        if (which !== 'submersible') impeller.rotation.x = Math.PI/2;
        var backing = new T.Mesh(new T.CylinderGeometry(0.39,0.39,0.065,48),metal);
        backing.position.y = -0.11; backing.castShadow=true; impeller.add(backing);
        var hub = new T.Mesh(new T.CylinderGeometry(0.13,0.15,0.25,32),metal); hub.castShadow=true; impeller.add(hub);
        for(var b=0;b<7;b++) {
          var bladeShape=new T.Shape();
          bladeShape.moveTo(0.13,0.0); bladeShape.quadraticCurveTo(0.28,0.02,0.36,0.15);
          bladeShape.lineTo(0.31,0.19); bladeShape.quadraticCurveTo(0.22,0.09,0.12,0.07); bladeShape.closePath();
          var bladeGeom=new T.ExtrudeGeometry(bladeShape,{depth:0.13,bevelEnabled:true,bevelThickness:0.012,bevelSize:0.012,bevelSegments:2});
          var blade=new T.Mesh(bladeGeom,metal); blade.rotation.x=Math.PI/2;
          var carrier=new T.Group(); carrier.rotation.y=b*Math.PI*2/7; carrier.add(blade); impeller.add(carrier); blade.castShadow=true;
        }
        built.rotor.add(impeller);
      } else if (which === 'axial') {
        // The propeller is one rotating assembly; blades do not spin about
        // their own centres independently of the shaft.
        var propeller = new T.Group(); propeller.position.set(0,0.35,0);
        var propHub = new T.Mesh(new T.CylinderGeometry(0.12,0.17,0.32,40),metal);
        propeller.add(propHub);
        for (var pb=0;pb<4;pb++) {
          var propShape=new T.Shape(); propShape.moveTo(0.10,-0.035);
          propShape.quadraticCurveTo(0.25,-0.13,0.37,-0.08);
          propShape.quadraticCurveTo(0.40,-0.02,0.35,0.07);
          propShape.quadraticCurveTo(0.22,0.10,0.10,0.045); propShape.closePath();
          var propBlade=new T.Mesh(new T.ExtrudeGeometry(propShape,{depth:0.035,bevelEnabled:true,bevelSize:0.012,bevelThickness:0.01,bevelSegments:2}),metal);
          propBlade.rotation.x=Math.PI/2; propBlade.rotation.y=0.26;
          var propCarrier=new T.Group(); propCarrier.rotation.y=pb*Math.PI/2; propCarrier.add(propBlade); propeller.add(propCarrier);
        }
        propeller.traverse(function(o){if(o.isMesh)o.castShadow=true;}); built.rotor.add(propeller);
      } else if (which === 'vane') {
        var vaneUnit=mountPart(0.08,0.9,0,Math.PI/2,new T.CylinderGeometry(0.37,0.37,0.65,40));
        for(var v=0;v<6;v++) {
          var va=v*Math.PI/3, vane=new T.Mesh(new T.BoxGeometry(0.32,0.59,0.055),metal);
          vane.position.set(0.31*Math.cos(va),0,0.31*Math.sin(va)); vane.rotation.y=-va; vane.castShadow=true; vaneUnit.add(vane);
        }
      } else if (which === 'piston') {
        var piston=new T.Group(); piston.position.set(0.1,0.9,0);
        var pistonHead=new T.Mesh(new T.CylinderGeometry(0.245,0.245,0.28,40),metal); pistonHead.rotation.z=Math.PI/2; piston.add(pistonHead);
        var rod=new T.Mesh(new T.CylinderGeometry(0.075,0.075,1.0,24),metal); rod.rotation.z=Math.PI/2; rod.position.x=0.57; piston.add(rod);
        [-0.08,0.08].forEach(function(x){var ring=new T.Mesh(new T.TorusGeometry(0.246,0.012,8,40),metal);ring.rotation.y=Math.PI/2;ring.position.x=x;piston.add(ring);});
        piston.traverse(function(m){if(m.isMesh)m.castShadow=true;}); built.rotor.add(piston);
      } else if (which === 'progressive') {
        // A single helical centreline provides a recognizable rotor; real
        // stator profiles and eccentric orbital kinematics are vendor-specific.
        var pcUnit=new T.Group(); pcUnit.position.set(0,0.9,0); pcUnit.rotation.z=Math.PI/2;
        var pcPoints=[]; for(var pi=0;pi<=160;pi++) {var pq=pi/160, pa=pq*Math.PI*3;
          pcPoints.push(new T.Vector3(0.10*Math.cos(pa),-0.82+1.64*pq,0.10*Math.sin(pa)));
        }
        var pcRotor=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pcPoints),160,0.12,20,false),metal);
        pcRotor.castShadow=true;pcUnit.add(pcRotor);built.rotor.add(pcUnit);
      } else if (which === 'screw') {
        [-0.24,0.24].forEach(function(z) {
          var unit = mountPart(0,0.7,z,Math.PI/2,new T.CylinderGeometry(0.12,0.12,1.9,32));
          var pts = []; for (var i=0;i<=160;i++) { var q=i/160, a=q*Math.PI*8; pts.push(new T.Vector3(0.16*Math.cos(a),-0.94+1.88*q,0.16*Math.sin(a))); }
          var flight = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),160,0.075,10,false),metal);
          flight.castShadow=true; unit.add(flight);
        });
      } else {
        var centers = which === 'gear' ? [-0.355,0.355] : [-0.4,0.4];
        centers.forEach(function(x,index) {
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
          if (which === 'gear' && index === 1) unit.rotateY(Math.PI/16);
          var profile = new T.Mesh(geometry,metal); profile.rotation.x=-Math.PI/2; profile.castShadow=true; unit.add(profile);
          built.rotor.add(unit);
        });
      }
    }
    function detailHousing(built,which) {
      if (which !== 'gear' && which !== 'lobe' && which !== 'screw' && which !== 'aodd') return;
      var steel = new T.MeshPhysicalMaterial({color:0xa2afb6,metalness:0.86,roughness:0.3,envMapIntensity:0.95});
      var g=new T.Group(); g.userData.partName='Illustrative casing hardware'; built.group.add(g);
      function bolt(x,y,z,axis) { var m=new T.Mesh(new T.CylinderGeometry(0.035,0.035,0.08,6),steel); if(axis==='x')m.rotation.z=Math.PI/2; else m.rotation.x=Math.PI/2; m.position.set(x,y,z);m.castShadow=true;g.add(m); }
      if (which==='gear' || which==='lobe') {
        // A rounded cover with a visible seal line and bolted rim. The
        // stationary trim is hidden in transparent mode with the cover.
        var sh=new T.Shape(), x=0.81, y=0.54, r=0.11;
        sh.moveTo(-x+r,-y);sh.lineTo(x-r,-y);sh.quadraticCurveTo(x,-y,x,-y+r);
        sh.lineTo(x,y-r);sh.quadraticCurveTo(x,y,x-r,y);sh.lineTo(-x+r,y);
        sh.quadraticCurveTo(-x,y,-x,y-r);sh.lineTo(-x,-y+r);sh.quadraticCurveTo(-x,-y,-x+r,-y);
        var cover=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:0.075,bevelEnabled:true,bevelSize:0.022,bevelThickness:0.018,bevelSegments:3,curveSegments:8}),built.caseMat);
        cover.position.set(0,0.9,0.47);cover.castShadow=true;g.add(cover);
        var trim=new T.Group();trim.userData.referenceCoverDetail=true;g.add(trim);
        var sealMat=new T.MeshStandardMaterial({color:0x29343c,metalness:0.15,roughness:0.75});
        var seal=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:0.012,bevelEnabled:false,curveSegments:8}),sealMat);
        seal.position.set(0,0.9,0.455);trim.add(seal);
        [[-0.72,-0.4],[-0.72,0],[-0.72,0.4],[0.72,-0.4],[0.72,0],[0.72,0.4],[-0.35,-0.47],[0.35,-0.47],[-0.35,0.47],[0.35,0.47]].forEach(function(p){
          var washer=new T.Mesh(new T.CylinderGeometry(0.052,0.052,0.012,24),steel);washer.rotation.x=Math.PI/2;washer.position.set(p[0],0.9+p[1],0.57);trim.add(washer);
          var head=new T.Mesh(new T.CylinderGeometry(0.031,0.031,0.045,6),steel);head.rotation.x=Math.PI/2;head.position.set(p[0],0.9+p[1],0.59);head.castShadow=true;trim.add(head);
        });
      } else if (which==='aodd') {
        // Chamber rims and through-fasteners make the opposed diaphragm
        // housings recognizable without asserting manufacturer dimensions.
        [-1,1].forEach(function(side){
          var rim=new T.Mesh(new T.TorusGeometry(0.46,0.035,12,48),steel);
          rim.rotation.y=Math.PI/2;rim.position.set(side*1.05,0.9,0);
          rim.userData.referenceCoverDetail=true;g.add(rim);
          for(var j=0;j<10;j++){
            var a=j*Math.PI*2/10, stud=new T.Mesh(new T.CylinderGeometry(0.024,0.024,0.16,6),steel);
            stud.rotation.z=Math.PI/2;stud.position.set(side*1.05,0.9+0.46*Math.cos(a),0.46*Math.sin(a));
            stud.userData.referenceCoverDetail=true;stud.castShadow=true;g.add(stud);
          }
        });
      } else if (which==='screw') {
        [-1.08,1.08].forEach(function(x){
          var ring=new T.Mesh(new T.CylinderGeometry(0.53,0.53,0.08,48),built.caseMat);ring.rotation.z=Math.PI/2;ring.position.set(x,0.7,0);ring.castShadow=true;g.add(ring);
          for(var i=0;i<8;i++){var a=i*Math.PI/4;bolt(x,0.7+0.46*Math.cos(a),0.46*Math.sin(a),'x');}
        });
      }
    }
    // Add terminal-box and mounting hardware to the shared motor models in
    // this reference viewer only. All proportions are illustrative.
    function detailMotors(built) {
      var motors=[];built.group.traverse(function(o){if(o.isGroup && o.userData.partName==='Electric motor') motors.push(o);});
      motors.forEach(function(motor){
        var body=motor.children.filter(function(c){return c.isMesh && c.geometry && c.geometry.type==='CylinderGeometry';})[0];
        if(!body || !body.geometry.parameters) return;
        var scale=body.geometry.parameters.radiusTop/0.32;
        var metal=new T.MeshPhysicalMaterial({color:0x84939e,metalness:0.75,roughness:0.37});
        var dark=new T.MeshStandardMaterial({color:0x303a40,metalness:0.45,roughness:0.58});
        function add(geom,mat,x,y,z){var o=new T.Mesh(geom,mat);o.position.set(x*scale,y*scale,z*scale);o.castShadow=true;motor.add(o);return o;}
        // Feet and hold-down bolts lie under the motor frame.
        [-0.26,0.26].forEach(function(x){[-0.20,0.20].forEach(function(z){
          add(new T.BoxGeometry(0.18*scale,0.07*scale,0.16*scale),metal,x,-0.34,z);
          add(new T.CylinderGeometry(0.024*scale,0.024*scale,0.05*scale,6),dark,x,-0.29,z);
        });});
        // Terminal lid, fasteners and rear fan guard are cosmetic hardware.
        add(new T.BoxGeometry(0.25*scale,0.035*scale,0.25*scale),metal,0,0.45,0);
        [-0.085,0.085].forEach(function(x){[-0.085,0.085].forEach(function(z){add(new T.CylinderGeometry(0.014*scale,0.014*scale,0.035*scale,6),dark,x,0.475,z);});});
        var rim=add(new T.TorusGeometry(0.18*scale,0.012*scale,8,32),metal,-0.525,0,0);rim.rotation.y=Math.PI/2;
        for(var i=0;i<4;i++){var spoke=add(new T.BoxGeometry(0.018*scale,0.35*scale,0.012*scale),metal,-0.53,0,0);spoke.rotation.x=i*Math.PI/4;}
      });
    }
    function detailGuards(built) {
      built.group.traverse(function(o) {
        if (!o.isMesh || o.userData.partName !== 'Coupling guard') return;
        var previous=o.material;
        o.material=new T.MeshPhysicalMaterial({color:0x8b989f,metalness:0.72,roughness:0.38,
          alphaMap:guardTexture,transparent:true,alphaTest:0.4,side:T.DoubleSide});

      });
    }
    // Reference-only equipment details. These shapes illustrate a pump
    // family; they are not manufacturer geometry or dimensional data.
    function detailThreeFamilies(built, which) {
      if (['piston','vane','progressive'].indexOf(which)<0) return;
      var g=new T.Group(); g.userData.partName='Illustrative family hardware'; built.group.add(g);
      var steel=new T.MeshPhysicalMaterial({color:0x899aa5,metalness:0.82,roughness:0.31,envMapIntensity:1.05});
      var dark=new T.MeshStandardMaterial({color:0x34424c,metalness:0.57,roughness:0.48});
      var gasket=new T.MeshStandardMaterial({color:0x202b32,metalness:0.1,roughness:0.8});
      function part(geo,mat,x,y,z,rz){var o=new T.Mesh(geo,mat);o.position.set(x,y,z);if(rz)o.rotation.z=rz;o.castShadow=true;o.receiveShadow=true;g.add(o);return o;}
      function flange(x,y,z,r){
        part(new T.CylinderGeometry(r,r,0.085,48),steel,x,y,z,Math.PI/2);
        part(new T.CylinderGeometry(r*0.88,r*0.88,0.018,48),gasket,x-0.05,y,z,Math.PI/2);
        for(var i=0;i<8;i++){var a=i*Math.PI/4;part(new T.CylinderGeometry(0.025,0.025,0.11,6),steel,x,y+r*0.79*Math.cos(a),z+r*0.79*Math.sin(a),Math.PI/2);}
      }
      if(which==='piston') {
        // Replace the sharp rectangular power end with a radiused housing.
        built.group.traverse(function(o){var p=o.geometry && o.geometry.parameters;
          if(!o.isMesh || !p || o.geometry.type!=='BoxGeometry' || p.width!==1.1 || p.height!==1.1 || p.depth!==1.0 || Math.abs(o.position.x-1.55)>0.01)return;
          var s=new T.Shape(), w=0.55,h=0.55,r=0.12;
          s.moveTo(-w+r,-h);s.lineTo(w-r,-h);s.quadraticCurveTo(w,-h,w,-h+r);s.lineTo(w,h-r);
          s.quadraticCurveTo(w,h,w-r,h);s.lineTo(-w+r,h);s.quadraticCurveTo(-w,h,-w,h-r);
          s.lineTo(-w,-h+r);s.quadraticCurveTo(-w,-h,-w+r,-h);
          var old=o.geometry;o.geometry=new T.ExtrudeGeometry(s,{depth:0.96,bevelEnabled:true,bevelSize:0.02,bevelThickness:0.02,bevelSegments:3,curveSegments:10});
          o.geometry.translate(0,0,-0.48);old.dispose();
        });
        // Fluid-cylinder end caps and bolted crankcase inspection cover.
        flange(-0.65,0.9,0,0.38); flange(0.65,0.9,0,0.38);
        var cover=part(new T.CylinderGeometry(0.32,0.32,0.07,48),dark,1.55,0.9,0.52);cover.rotation.x=Math.PI/2;
        for(var b=0;b<8;b++){var a=b*Math.PI/4;var bolt=part(new T.CylinderGeometry(0.027,0.027,0.08,6),steel,1.55+0.27*Math.cos(a),0.9+0.27*Math.sin(a),0.57);bolt.rotation.x=Math.PI/2;}
        part(new T.CylinderGeometry(0.085,0.10,0.12,24),steel,1.55,1.49,0);
        part(new T.CylinderGeometry(0.13,0.13,0.045,32),dark,1.55,1.56,0);
      } else if(which==='vane') {
        // Reveal the rotor from the driven end when the casing is transparent.
        built.group.traverse(function(o){
          if (!o.isMesh || !o.geometry) return;
          if ((o.geometry.type==='BoxGeometry' && Math.abs(o.position.x-0.78)<0.01) ||
              (o.geometry.type==='CylinderGeometry' && Math.abs(o.position.x-0.84)<0.01)) o.userData.referenceCoverDetail=true;
        });
        flange(-0.65,0.9,0,0.69);
        // Compact motor on the exposed drive side, with shaft and coupling.
        part(new T.CylinderGeometry(0.09,0.09,0.48,32),steel,-1.52,0.9,0,Math.PI/2);
        var guard=part(new T.CylinderGeometry(0.18,0.18,0.38,40,1,true),dark,-1.53,0.9,0,Math.PI/2);
        guard.userData.partName='Coupling guard';
        var motor=new T.Group();motor.position.set(-2.13,0.9,0);motor.userData.partName='Electric motor';g.add(motor);
        function mp(geo,mat,x,y,z){var m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;motor.add(m);return m;}
        var mb=mp(new T.CylinderGeometry(0.32,0.32,0.8,48),steel,0,0,0);mb.rotation.z=Math.PI/2;
        for(var f=0;f<16;f++){var fa=f*Math.PI/8;var fin=mp(new T.BoxGeometry(0.64,0.035,0.045),steel,0,0.326*Math.cos(fa),0.326*Math.sin(fa));fin.rotation.x=fa;}
        mp(new T.BoxGeometry(0.23,0.17,0.23),dark,0,0.35,0);
        var fan=mp(new T.CylinderGeometry(0.22,0.25,0.16,32),dark,-0.45,0,0);fan.rotation.z=Math.PI/2;
        [-0.28,0.28].forEach(function(x){[-0.23,0.23].forEach(function(z){part(new T.BoxGeometry(0.12,0.68,0.12),dark,-2.13+x,0.20,z);});});
      } else {
        // Replace the pointed cone with a flanged suction-side end housing.
        var obsolete=[];built.group.traverse(function(o){
          if(o.isMesh && o.material===built.caseMat && o.geometry && o.geometry.type==='ConeGeometry' && Math.abs(o.position.x+1.3)<0.01) obsolete.push(o);
        });
        obsolete.forEach(function(o){o.parent.remove(o);o.geometry.dispose();});
        var points=[new T.Vector2(0,-0.35),new T.Vector2(0.25,-0.35),new T.Vector2(0.30,-0.30),
          new T.Vector2(0.37,-0.12),new T.Vector2(0.38,0.12),new T.Vector2(0.35,0.35),new T.Vector2(0,0.35)];
        var housing=part(new T.LatheGeometry(points,64),built.caseMat,-1.25,0.9,0,Math.PI/2);housing.userData.partName='Suction end housing';
        flange(-1.63,0.9,0,0.34);flange(-0.9,0.9,0,0.42);flange(0.9,0.9,0,0.42);
        // Stator tie rods and bolted feet emphasize the long axial assembly.
        [-1,1].forEach(function(side){
          part(new T.CylinderGeometry(0.025,0.025,1.8,12),steel,0,0.9,side*0.39,Math.PI/2);
          var foot=part(new T.BoxGeometry(0.26,0.55,0.20),dark,side*0.65,0.25,0);
          foot.userData.partName='Illustrative stator support';
        });
      }
    }
    // Smooth the curved cast housings without changing their measured model
    // dimensions. Hex bolts intentionally retain their six-sided profiles.
    function refineCasing(built) {
      var replacements = new Map();
      built.group.traverse(function (object) {
        if (!object.isMesh || object.material !== built.caseMat || !object.geometry) return;
        var old = object.geometry, p = old.parameters;
        if (!p || old.type !== 'CylinderGeometry' || p.radialSegments < 12 || p.radialSegments >= 64) return;
        if (!replacements.has(old)) replacements.set(old, new T.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, 64, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength));
        object.geometry = replacements.get(old);
      });
      replacements.forEach(function (_, original) { original.dispose(); });
    }
    // Soften the sharp cylinder edges of the illustrative end-suction
    // casing. The profile stays within the original envelope and keeps the
    // same shared material so the transparent-casing control still works.
    function sculptEndSuction(built, which) {
      if (which !== 'centrifugal' && which !== 'installation') return;
      built.group.traverse(function(o) {
        if (!o.isMesh || o.userData.partName !== 'Volute casing' || !o.geometry || o.geometry.type !== 'CylinderGeometry') return;
        var p=o.geometry.parameters;
        if (Math.abs(p.radiusTop-0.95)>0.001 || Math.abs(p.height-0.62)>0.001) return;
        var old=o.geometry;
        var profile=[new T.Vector2(0,-0.31),new T.Vector2(0.82,-0.31),new T.Vector2(0.89,-0.30),
          new T.Vector2(0.93,-0.27),new T.Vector2(0.95,-0.22),new T.Vector2(0.95,0.22),
          new T.Vector2(0.93,0.27),new T.Vector2(0.89,0.30),new T.Vector2(0.82,0.31),new T.Vector2(0,0.31)];
        o.geometry=new T.LatheGeometry(profile,96); old.dispose();
      });
    }
    // The original rotary casing was a sharp box. Add rounded cast edges to
    // the gear/lobe body while retaining its centre and nominal envelope.
    function roundedRotaryBody(built, which) {
      if (which !== 'gear' && which !== 'lobe') return;
      var body = null;
      built.group.traverse(function(o){var p=o.geometry && o.geometry.parameters;
        if (!body && o.isMesh && o.material===built.caseMat && o.geometry.type==='BoxGeometry' && p.width===1.6 && p.height===1.1 && p.depth===0.9) body=o;
      });
      if (!body) return;
      var x=0.77,y=0.52,r=0.14, s=new T.Shape();
      s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);
      s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);
      s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);
      var old=body.geometry;
      body.geometry=new T.ExtrudeGeometry(s,{depth:0.84,bevelEnabled:true,bevelSize:0.03,bevelThickness:0.03,bevelSegments:3,curveSegments:8});
      body.geometry.translate(0,0,-0.42); old.dispose();
    }
    return function (built, which) {
      refineCasing(built); sculptEndSuction(built,which); roundedRotaryBody(built,which);
      detailedRotors(built,which); detailHousing(built,which); detailThreeFamilies(built,which);
      connectReferenceAssembly(T,built,which); detailMotors(built); detailGuards(built);
    };
  }
  var familyIds = {
    'esc-oh2':'centrifugal', 'submersible-dewatering':'submersible', 'axial-mixed-flow':'axial',
    'piston-pump':'piston', 'plunger-pump':'piston', 'diaphragm-mechanical':'diaphragm',
    'aodd':'aodd', 'vane-pump':'vane', 'gear-external':'gear', 'screw-pump':'screw',
    'pc-pump':'progressive', 'lobe-rotary':'lobe', 'peristaltic-hose':'peristaltic',
    'split-case':'splitcase', 'self-priming-centrifugal':'selfpriming',
    'canned-motor-centrifugal':'canned', 'mag-drive':'magdrive',
    'vs-turbine-deepwell':'deepwell', 'submersible-sewage':'sewage',
    'submersible-borehole':'borehole', 'submersible-slurry':'slurry',
    'gear-internal':'internalgear', 'diaphragm-metering':'metering'
  };
  function enhanceFamily(built, familyId, guardTexture) {
    var which = familyIds[familyId];
    if (!which || !built || !window.THREE) return false;
    if (!guardTexture && document.createElement && ['centrifugal','piston','diaphragm','vane','gear','screw','progressive','lobe'].indexOf(which)>=0) {
      try {
        var canvas=document.createElement('canvas'); canvas.width=128; canvas.height=128;
        var ctx=canvas.getContext('2d'); ctx.fillStyle='#fff'; ctx.fillRect(0,0,128,128); ctx.fillStyle='#000';
        for(var y=5;y<128;y+=12) for(var x=5;x<128;x+=12) {
          ctx.beginPath();ctx.arc(x+(Math.floor(y/12)%2)*6,y,2.2,0,Math.PI*2);ctx.fill();
        }
        guardTexture=new window.THREE.CanvasTexture(canvas);
        guardTexture.wrapS=guardTexture.wrapT=window.THREE.RepeatWrapping;
      } catch (ignore) { guardTexture=null; }
    }
    createFamilyEnhancer(window.THREE,guardTexture || null)(built,which);
    return true;
  }
  function setSectionVisibility(group, cutaway) {
    if (!group) return;
    group.traverse(function(part) {
      if (part.userData && (part.userData.referenceCoverDetail || part.userData.partName === 'Diaphragm head cover')) part.visible = !cutaway;
    });
  }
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
      + '<button type="button" id="pref-3d-orbit" aria-pressed="false" style="padding:6px 10px;">AUTO ROTATE: OFF</button>'
      + '<button type="button" id="pref-3d-reset" style="padding:6px 10px;">FIT MODEL</button></div>'
      + '<div id="pref-3d-canvas" style="height:clamp(320px,38vw,460px);min-height:220px;width:100%;border:1px solid #b9cbd8;border-radius:5px;overflow:hidden;background:#dbe5eb;" aria-label="3D pump model; drag to rotate and scroll to zoom"></div>'
      + '<p id="pref-3d-note" style="font:12px/1.5 sans-serif;margin:8px 0 4px;"></p>'
      + '<p style="font:11px/1.5 sans-serif;color:#42596b;margin:0;">Drag to rotate; scroll to zoom. Enable transparent casing to see the moving internals. The casing finish is visual only, not a material specification. Conceptual model and slowed mechanism motion; not CFD, vendor geometry or a fabrication drawing. See the annotated mechanism diagrams below for flow paths.</p>'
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
    var renderer, controls, observer, raf = null, current = null, env = null, castTexture = null, brushedTexture = null, guardTexture = null;
    var scene = new T.Scene(); scene.background = new T.Color(0xdbe5eb);
    var camera = new T.PerspectiveCamera(40, 1, 0.05, 100);
    var paused = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var motion = { rotorGroup:null, operatingPanel:null, flowSimOn:true, mechanismPhase:0 };
    try {
      renderer = new T.WebGLRenderer({ antialias:true, alpha:false, preserveDrawingBuffer:true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      if (T.PCFSoftShadowMap) renderer.shadowMap.type = T.PCFSoftShadowMap;
      if (T.ACESFilmicToneMapping) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.78; }
      if ('outputColorSpace' in renderer && T.SRGBColorSpace) renderer.outputColorSpace = T.SRGBColorSpace;
      else if (T.sRGBEncoding) renderer.outputEncoding = T.sRGBEncoding;
      canvasHost.appendChild(renderer.domElement);
      env = factory.environment(renderer); if (env) scene.environment = env;
      scene.add(new T.HemisphereLight(0xe3edf7, 0x414c55, 0.50));
      var keyLight = new T.DirectionalLight(0xfff8ed, 1.05); keyLight.position.set(4, 7, 5); keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048,2048); keyLight.shadow.camera.left = -8; keyLight.shadow.camera.right = 8;
      keyLight.shadow.camera.top = 8; keyLight.shadow.camera.bottom = -8; keyLight.shadow.bias = -0.0004; scene.add(keyLight);
      var rim = new T.DirectionalLight(0xb9d4ef, 0.48); rim.position.set(-5, 3, -4); scene.add(rim);
      var floor = new T.Mesh(new T.PlaneGeometry(30,30), new T.MeshStandardMaterial({color:0xb8c4cc,roughness:0.87,metalness:0.04}));
      floor.rotation.x = -Math.PI / 2; floor.position.y = -0.14; floor.receiveShadow = true; scene.add(floor);
      controls = new CustomOrbitControls(camera, renderer.domElement);
      controls.enableDamping = false; controls.minDistance = 1; controls.maxDistance = 30;
      function surfaceTexture(brushed) {
        var width=128, height=128, data=new Uint8Array(width*height*4), seed=918273;
        for(var y=0;y<height;y++) { var band=brushed ? Math.round(18*Math.sin(y*1.71)+8*Math.sin(y*0.35)) : 0;
          for(var x=0;x<width;x++) { seed=(seed*1664525+1013904223)>>>0; var noise=((seed>>>24)-128)*(brushed?0.08:0.28);
            var val=Math.max(0,Math.min(255,Math.round(128+band+noise))), i=(y*width+x)*4;
            data[i]=data[i+1]=data[i+2]=val;data[i+3]=255;
          }
        }
        var tex=new T.DataTexture(data,width,height,T.RGBAFormat);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(3,3);tex.needsUpdate=true;return tex;
      }
      castTexture=surfaceTexture(false); brushedTexture=surfaceTexture(true);
      // A perforated sheet texture is generated locally: it adds a visible
      // guard pattern without shipping an external photo or vendor asset.
      var guardCanvas=document.createElement('canvas'); guardCanvas.width=128; guardCanvas.height=128;
      var gc=guardCanvas.getContext('2d'); gc.fillStyle='#fff'; gc.fillRect(0,0,128,128); gc.fillStyle='#000';
      for(var gy=5;gy<128;gy+=12) for(var gx=5;gx<128;gx+=12) {
        gc.beginPath(); gc.arc(gx+(Math.floor(gy/12)%2)*6,gy,2.2,0,Math.PI*2); gc.fill();
      }
      guardTexture=new T.CanvasTexture(guardCanvas); guardTexture.wrapS=guardTexture.wrapT=T.RepeatWrapping;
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
      // The mechanical diaphragm has a separate stainless cover (not the
      // shared casing material); remove it in cutaway to reveal the disc.
      setSectionVisibility(current.group,!!cutaway.checked);
    }
    function applyFinish() {
      if (!current || !current.caseMat) return;
      var m = current.caseMat;
      if (finish.value === 'stainless') {
        m.color.setHex(0xa6b3bd); m.metalness = 0.88; m.roughness = 0.32; m.clearcoat = 0.08;
        m.bumpMap=brushedTexture; m.bumpScale=0.0015;
      } else if (finish.value === 'bronze') {
        m.color.setHex(0x9b7542); m.metalness = 0.82; m.roughness = 0.35; m.clearcoat = 0.08;
        m.bumpMap=castTexture; m.bumpScale=0.0015;
      } else {
        m.color.copy(current.originalCaseColor); m.metalness = 0.24; m.roughness = 0.36; m.clearcoat = 0.38;
        m.bumpMap=castTexture; m.bumpScale=0.0012;
      }
      m.envMapIntensity = 0.95; m.needsUpdate = true;
    }
    function addInstallation(built) {
      var steel = new T.MeshPhysicalMaterial({color:0xa2afb6,metalness:0.84,roughness:0.31,envMapIntensity:1.1,bumpMap:brushedTexture,bumpScale:0.003});
      var frame = new T.MeshStandardMaterial({color:0x435362,metalness:0.55,roughness:0.52});
      var water = new T.MeshPhysicalMaterial({color:0x2998ba,metalness:0.05,roughness:0.2,transparent:true,opacity:0.7,depthWrite:false});
      var g = new T.Group(); g.userData.partName='Illustrative suction vessel and connected piping'; built.group.add(g);
      function add(geom,mat,x,y,z,rz) { var m=new T.Mesh(geom,mat); m.position.set(x,y,z); if(rz)m.rotation.z=rz; m.castShadow=true; m.receiveShadow=true; g.add(m); return m; }
      var tx=-4.6, radius=0.63, base=0.3, height=2.0;
      // Sector opening acts as a cutaway window into the vessel, with a visible liquid surface.
      add(new T.CylinderGeometry(radius,radius,height,64,1,true,0.55,Math.PI*1.65),steel,tx,base+height/2,0);
      add(new T.CylinderGeometry(radius*0.98,radius*0.98,0.1,64),steel,tx,base,0);
      var head=add(new T.SphereGeometry(radius,48,20,0,Math.PI*2,0,Math.PI/2),steel,tx,base+height,0); head.scale.y=0.35;
      var lowerHead=add(new T.SphereGeometry(radius,48,20,0,Math.PI*2,Math.PI/2,Math.PI/2),steel,tx,base,0); lowerHead.scale.y=0.25;
      // Top manway, neck and bolted cover: illustrative vessel details.
      add(new T.CylinderGeometry(0.19,0.19,0.20,48),steel,tx,base+height+0.24,0);
      add(new T.CylinderGeometry(0.26,0.26,0.065,48),steel,tx,base+height+0.36,0);
      for(var tb=0;tb<8;tb++){var ta=tb*Math.PI/4;add(new T.CylinderGeometry(0.026,0.026,0.08,6),frame,tx+0.21*Math.cos(ta),base+height+0.40,0.21*Math.sin(ta));}
      var liquid=add(new T.CylinderGeometry(radius*0.94,radius*0.94,0.9,48),water,tx,base+0.5,0); liquid.castShadow=false;
      var surface=add(new T.CircleGeometry(radius*0.93,64),new T.MeshPhysicalMaterial({color:0x62c7df,metalness:0.15,roughness:0.16,transparent:true,opacity:0.78,side:T.DoubleSide}),tx,base+0.955,0);
      surface.rotation.x=-Math.PI/2; surface.castShadow=false;
      [0.3,1.15,2.3].forEach(function(y){ var ring=add(new T.TorusGeometry(radius,0.012,8,64),steel,tx,y,0);ring.rotation.x=Math.PI/2; });
      // Weld beads and a narrow inspection plate break up the uniform shell;
      // they are visual details rather than vessel fabrication dimensions.
      [1.13,1.17].forEach(function(y){var seam=add(new T.TorusGeometry(radius+0.003,0.004,6,64),frame,tx,y,0);seam.rotation.x=Math.PI/2;});
      var plate=add(new T.BoxGeometry(0.24,0.16,0.018),frame,tx-0.24,base+1.54,radius*0.91);
      plate.userData.partName='Illustrative vessel identification plate';
      [-0.09,0.09].forEach(function(x){[-0.055,0.055].forEach(function(y){
        var stud=add(new T.CylinderGeometry(0.009,0.009,0.025,6),steel,tx-0.24+x,base+1.54+y,radius*0.93);stud.rotation.x=Math.PI/2;
      });});
      [-1,1].forEach(function(s){ [-1,1].forEach(function(z){
        add(new T.BoxGeometry(0.10,0.4,0.10),frame,tx+s*0.43,0.1,z*0.35);
        add(new T.BoxGeometry(0.25,0.06,0.24),steel,tx+s*0.43,-0.08,z*0.35);
        add(new T.CylinderGeometry(0.025,0.025,0.08,6),frame,tx+s*0.43,-0.03,z*0.35);
      }); });
      // Horizontal suction stub terminates at the existing pump inlet flange.
      var sx=tx+radius-0.02, ex=-1.9, cy=0.9, length=ex-sx;
      add(new T.CylinderGeometry(0.22,0.22,length,32),steel,(sx+ex)/2,cy,0,Math.PI/2);
      [sx+0.04,ex-0.05].forEach(function(x){
        add(new T.CylinderGeometry(0.33,0.33,0.06,32),steel,x,cy,0,Math.PI/2);
        for(var k=0;k<8;k++){var a=k*Math.PI/4;add(new T.CylinderGeometry(0.022,0.022,0.08,6),frame,x,cy+0.27*Math.cos(a),0.27*Math.sin(a),Math.PI/2);}
      });
      // A short neck joins the vessel shell to its mating suction flange.
      add(new T.CylinderGeometry(0.24,0.24,0.15,40),steel,sx+0.01,cy,0,Math.PI/2);
      // Visual components only; their hydraulic loss is not calculated here.
      var brass=new T.MeshPhysicalMaterial({color:0x927447,metalness:0.72,roughness:0.36});
      var valveX=-3.44, strainerX=-2.7;
      add(new T.SphereGeometry(0.28,32,20),brass,valveX,cy,0);
      function equipmentFlange(x) {
        add(new T.CylinderGeometry(0.29,0.29,0.075,48),steel,x,cy,0,Math.PI/2);
        for(var i=0;i<8;i++){var a=i*Math.PI/4;add(new T.CylinderGeometry(0.026,0.026,0.10,6),frame,x,cy+0.245*Math.cos(a),0.245*Math.sin(a),Math.PI/2);}
      }
      [-0.23,0.23].forEach(function(dx){equipmentFlange(valveX+dx);});
      add(new T.CylinderGeometry(0.04,0.04,0.3,16),steel,valveX,cy+0.3,0);
      var wheel=add(new T.TorusGeometry(0.16,0.022,10,32),brass,valveX,cy+0.47,0);wheel.rotation.x=Math.PI/2;
      for(var ws=0;ws<4;ws++){var spoke=add(new T.BoxGeometry(0.30,0.018,0.018),brass,valveX,cy+0.47,0);spoke.rotation.y=ws*Math.PI/4;}
      add(new T.CylinderGeometry(0.25,0.25,0.45,32),steel,strainerX,cy,0,Math.PI/2);
      // Flow runs from the vessel toward +X; the cleanout points down and
      // downstream, as in the illustrated horizontal Y-strainer arrangement.
      add(new T.CylinderGeometry(0.16,0.16,0.5,24),steel,strainerX,cy-0.22,0.1,Math.PI/5);
      var cap=add(new T.CylinderGeometry(0.19,0.19,0.08,32),steel,strainerX+0.15,cy-0.42,0.1,Math.PI/5);
      cap.userData.partName='Illustrative strainer cleanout cover';
      [-0.24,0.24].forEach(function(dx){equipmentFlange(strainerX+dx);});
      // Direction cues sit outside the opaque pipe. They illustrate motion,
      // not a measured velocity or computed flow field.
      var flowMat=new T.MeshStandardMaterial({color:0x36a8cd,emissive:0x167c9d,emissiveIntensity:0.45,roughness:0.35});
      var arrows=[];
      for(var ai=0;ai<3;ai++){
        var arrow=new T.Group();arrow.userData.flowIndex=ai;
        var stem=new T.Mesh(new T.CylinderGeometry(0.013,0.013,0.17,10),flowMat);stem.rotation.z=-Math.PI/2;arrow.add(stem);
        var tip=new T.Mesh(new T.ConeGeometry(0.036,0.10,12),flowMat);tip.rotation.z=-Math.PI/2;tip.position.x=0.13;arrow.add(tip);
        arrow.position.set(sx+0.15,cy+0.28,0.08);g.add(arrow);arrows.push(arrow);
      }
      built.referenceFlow={arrows:arrows,start:sx+0.15,length:Math.max(0.1,length-0.3)};
    }
    function fit() {
      if (!current) return;
      var box = new T.Box3().setFromObject(current.group), center = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3());
      var span = Math.max(size.x, size.y, size.z, 1);
      controls.target.copy(center);
      // Auto-rotation needs a conservative bounding sphere. For the normal
      // still view, fit the projected box so long skids remain legible.
      var radius = Math.max(size.length() / 2, 0.5);
      var verticalHalfFov = camera.fov * Math.PI / 360;
      var horizontalHalfFov = Math.atan(Math.tan(verticalHalfFov) * camera.aspect);
      var direction=new T.Vector3(0.75,0.52,1.02).normalize();
      var right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),direction).normalize();
      var up=new T.Vector3().crossVectors(direction,right).normalize();
      var distance=0;
      [-1,1].forEach(function(x){[-1,1].forEach(function(y){[-1,1].forEach(function(z){
        var p=new T.Vector3(x*size.x/2,y*size.y/2,z*size.z/2);
        distance=Math.max(distance,p.dot(direction)+Math.abs(p.dot(right))/Math.tan(horizontalHalfFov),p.dot(direction)+Math.abs(p.dot(up))/Math.tan(verticalHalfFov));
      });});});
      distance=controls.autoRotate ? radius/Math.sin(Math.min(verticalHalfFov,horizontalHalfFov))*1.08 : distance*1.14;
      camera.position.copy(center).add(direction.multiplyScalar(distance));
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
        createFamilyEnhancer(T,guardTexture)(current,which === 'installation' ? which : (familyIds[family.id] || which));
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
    host.querySelector('#pref-3d-orbit').onclick = function () {
      controls.autoRotate = !controls.autoRotate;
      this.textContent = controls.autoRotate ? 'AUTO ROTATE: ON' : 'AUTO ROTATE: OFF';
      this.setAttribute('aria-pressed',String(controls.autoRotate));
      if (controls.autoRotate) fit();
    };
    host.querySelector('#pref-3d-reset').onclick = fit;
    if (window.ResizeObserver) { observer = new ResizeObserver(resize); observer.observe(canvasHost); }
    resize(); setPaused(paused); setFamily('centrifugal');
    var last = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (window.AROVIS && !window.AROVIS.visible(renderer.domElement)) { last = now; return; }
      var dt = last ? Math.min(3, (now-last)/16.67) : 1; last = now;
      if (!paused && current && window.AROPUMPOPERATING) {
        window.AROPUMPOPERATING.animate(motion, dt);
        if(current.referenceFlow) current.referenceFlow.arrows.forEach(function(arrow) {
          var f=current.referenceFlow;
          arrow.position.x=f.start+f.length*((motion.mechanismPhase*0.13+arrow.userData.flowIndex/3)%1);
        });
      }
      controls.update(); renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(frame);
    return { setFamily:setFamily, dispose:function () {
      if (raf !== null) cancelAnimationFrame(raf);
      if (observer) observer.disconnect();
      disposeModel(); if (controls && controls.dispose) controls.dispose();
      if (floor) { floor.geometry.dispose(); floor.material.dispose(); }
      if (castTexture) castTexture.dispose(); if (brushedTexture) brushedTexture.dispose();
      if (guardTexture) guardTexture.dispose();
      if (env && env.dispose) env.dispose();
      renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    }};
  }
  window.AROPUMPREF3D = { html:html, mount:mount, families:families, connectReferenceAssembly:connectReferenceAssembly, enhanceFamily:enhanceFamily, setSectionVisibility:setSectionVisibility };
})();
