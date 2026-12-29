/**
 * AROGARA industrial scene adapter.
 * Actual geometry requires explicit engineering coordinates, ODs, IDs and dimensions.
 * Use the existing ARO component library for equipment/valves and certified vendor assets.
 * All generated meshes are owned by this scene and may be disposed by viewport cleanup.
 */
import {validateLayout} from './arogara-pump-visual-core.mjs';
const v=(T,a)=>new T.Vector3(...a);
const pos=(T,p)=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)?v(T,p):null;
const positive=(n,name)=>{if(!Number.isFinite(n)||n<=0)throw new Error("Invalid "+name);return n;};
function annulus(T,OD,ID,length,material){
  positive(OD,'OD');positive(ID,'ID');positive(length,'length');
  if(ID>=OD)throw new Error('ID must be below OD');
  const shape=new T.Shape();shape.absarc(0,0,OD/2,0,Math.PI*2,false);
  const hole=new T.Path();hole.absarc(0,0,ID/2,0,Math.PI*2,true);shape.holes.push(hole);
  const geo=new T.ExtrudeGeometry(shape,{depth:length,bevelEnabled:false,curveSegments:40});
  geo.translate(0,0,-length/2);
  return new T.Mesh(geo,material);
}
function cylinder(T,d,L,mat,radial=32){positive(d,'diameter');positive(L,'length');return new T.Mesh(new T.CylinderGeometry(d/2,d/2,L,radial),mat);}
function box(T,dimensions,mat){dimensions.forEach(n=>positive(n,'box dimension'));return new T.Mesh(new T.BoxGeometry(...dimensions),mat);}
function connect(T,mesh,a,b,axis='z'){
  const p=pos(T,a),q=pos(T,b);if(!p||!q||p.distanceTo(q)<1e-7)throw new Error('Invalid run endpoints');
  const dir=q.clone().sub(p).normalize();
  mesh.position.copy(p.add(q).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(axis==='z'?new T.Vector3(0,0,1):new T.Vector3(0,1,0),dir);
  return mesh;
}
function material(T,color,metalness=.6,roughness=.38){return new T.MeshStandardMaterial({color,metalness,roughness});}
function portPosition(c,i){const p=c.ports?.[i]?.position;if(!p)throw new Error(c.id+' missing endpoint');return p;}
function makeFlange(T,c,mats){
  const group=new T.Group(),D=positive(c.od,'flange OD'),b=positive(c.idDiameter,'flange ID'),t=positive(c.thickness,'flange thickness');
  group.add(annulus(T,D,b,t,mats.steel));
  const n=c.boltCount;if(!Number.isInteger(n)||n<2)throw new Error('Flange bolt count missing');
  const boltD=positive(c.boltDiameter,'bolt diameter'),bc=positive(c.boltCircleDiameter,'bolt circle');
  if(bc+boltD>D||bc-boltD<b)throw new Error('Bolt pattern outside flange annulus');
  for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n,bolt=cylinder(T,boltD,t*1.4,mats.dark,12);bolt.rotation.x=Math.PI/2;bolt.position.set(bc/2*Math.cos(a),bc/2*Math.sin(a),0);group.add(bolt);
    for(const s of [-1,1]){const nut=cylinder(T,boltD*1.65,boltD*.7,mats.steel,6);nut.rotation.x=Math.PI/2;nut.position.set(bolt.position.x,bolt.position.y,s*(t/2+boltD*.35));group.add(nut);}
  }
  return connect(T,group,portPosition(c,0),portPosition(c,1));
}
function makeReducer(T,c,mats){
  const a=portPosition(c,0),b=portPosition(c,1),L=v(T,a).distanceTo(v(T,b));
  if(c.eccentric)throw new Error('Eccentric reducer requires actual library geometry');
  for(const n of ['odIn','odOut','idIn','idOut'])positive(c[n],n);
  if(c.odIn<=c.idIn||c.odOut<=c.idOut)throw new Error('Invalid reducer wall');
  // Lathe around local Y axis. Closed wall cross-section.
  const profile=[[c.odIn/2,-L/2],[c.odOut/2,L/2],[c.idOut/2,L/2],[c.idIn/2,-L/2],[c.odIn/2,-L/2]].map(p=>new T.Vector2(...p));
  return connect(T,new T.Mesh(new T.LatheGeometry(profile,48),mats.steel),a,b,'y');
}
function makeElbow(T,c,mats){
  // The supplied centre, plane axes, CLR and bend angle define the actual path.
  const C=pos(T,c.center),u=pos(T,c.radialStart),w=pos(T,c.radialTangent);
  if(!C||!u||!w||Math.abs(u.length()-1)>1e-5||Math.abs(w.length()-1)>1e-5||Math.abs(u.dot(w))>1e-5)throw new Error('Invalid elbow basis');
  const R=positive(c.centerlineRadius,'elbow CLR'),a=positive(c.angleRad,'elbow angle'),OD=positive(c.od,'elbow OD'),ID=positive(c.idDiameter,'elbow ID');
  if(a>Math.PI||ID>=OD||OD/2>=R)throw new Error('Invalid elbow geometry');
  const points=[],normals=[],uv=[],indices=[],n=40,m=32,binormal=u.clone().cross(w).normalize();
  // Two concentric toroidal surfaces with end annuli.
  for(const r of [OD/2,ID/2])for(let i=0;i<=n;i++){const t=a*i/n,rad=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w,Math.sin(t)),center=C.clone().addScaledVector(rad,R);
    for(let j=0;j<=m;j++){const s=j*2*Math.PI/m,normal=rad.clone().multiplyScalar(Math.cos(s)).addScaledVector(binormal,Math.sin(s));
      const p=center.clone().addScaledVector(normal,r);points.push(...p.toArray());normals.push(...normal.multiplyScalar(r===OD/2?1:-1).toArray());uv.push(i/n,j/m);}
  }
  const layer=(n+1)*(m+1);
  for(let l=0;l<2;l++)for(let i=0;i<n;i++)for(let j=0;j<m;j++){let k=l*layer+i*(m+1)+j; if(!l)indices.push(k,k+m+1,k+1,k+1,k+m+1,k+m+2);else indices.push(k,k+1,k+m+1,k+1,k+m+2,k+m+1);}
  for(const i of [0,n])for(let j=0;j<m;j++){const k=i*(m+1)+j;if(i===0)indices.push(k,k+1,k+layer,k+1,k+layer+1,k+layer);else indices.push(k,k+layer,k+1,k+1,k+layer,k+layer+1);}
  const start=C.clone().addScaledVector(u,R),end=C.clone().addScaledVector(u,R*Math.cos(a)).addScaledVector(w,R*Math.sin(a));
  if(start.distanceTo(v(T,portPosition(c,0)))>1e-4||end.distanceTo(v(T,portPosition(c,1)))>1e-4)throw new Error('Elbow does not meet route ports');
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
  return new T.Mesh(geo,mats.steel);
}

/**
 * Industrial schematic equipment preview, NOT a dimensional vendor pump.
 * Explicit envelope dimensions must be supplied from an approved preliminary
 * geometry model. Use a certified/validated vendor asset for a real installation.
 * Local axis: +X shaft towards motor, +Y vertical, +Z lateral.
 * This preview is NOT suitable as a fabrication drawing or as layout clearance proof.
 */
export function buildOH2Preview(T,{casingDiameter,casingWidth,motorDiameter,motorLength,
  shaftCenterY,baseWidth,baseLength,baseHeight,couplingLength,bearingLength},mats=null){
  for(const [k,n] of Object.entries({casingDiameter,casingWidth,motorDiameter,motorLength,shaftCenterY,baseWidth,baseLength,baseHeight,couplingLength,bearingLength}))positive(n,k);
  const m=mats??{steel:material(T,0x8c9dac),cast:material(T,0x345b78,.2,.45),dark:material(T,0x25323b,.3,.55),guard:material(T,0xd8a73f,.25,.45)};
  const g=new T.Group();g.name="PRELIMINARY OH2 CONCEPT — NOT VENDOR GEOMETRY";
  function place(o,x,y,z){o.position.set(x,y,z);g.add(o);return o;}
  function axial(d,L,x,mat){const o=cylinder(T,d,L,mat);o.rotation.z=-Math.PI/2;return place(o,x,shaftCenterY,0);}
  place(box(T,[baseLength,baseHeight,baseWidth],m.dark),baseLength/2-casingWidth/2,baseHeight/2,0);
  // Cast volute outline extruded along the shaft; asymmetry represents the casing,
  // not a CFD-derived scroll or a dimensioned impeller.
  const sh=new T.Shape(),R=casingDiameter/2;
  for(let i=0;i<=96;i++){const a=2*Math.PI*i/96,rad=R*(.82+.18*i/96),x=rad*Math.cos(a),y=rad*Math.sin(a);i?sh.lineTo(x,y):sh.moveTo(x,y);}sh.closePath();
  const vg=new T.ExtrudeGeometry(sh,{depth:casingWidth,bevelEnabled:true,bevelSize:R*.035,bevelThickness:R*.025,bevelSegments:2,steps:1,curveSegments:24});vg.translate(0,0,-casingWidth/2);
  const volute=new T.Mesh(vg,m.cast);volute.rotation.y=Math.PI/2;place(volute,0,shaftCenterY,0);
  const bearingX=casingWidth/2+bearingLength/2;
  axial(casingDiameter*.35,bearingLength,bearingX,m.steel);
  const couplingX=casingWidth/2+bearingLength+couplingLength/2;
  axial(motorDiameter*.43,couplingLength,couplingX,m.guard);
  const motorX=casingWidth/2+bearingLength+couplingLength+motorLength/2;
  axial(motorDiameter,motorLength,motorX,m.cast);
  // Longitudinal cooling fins and an electrical terminal housing.
  for(let i=0;i<20;i++){const a=2*Math.PI*i/20,r=motorDiameter*.49,fin=box(T,[motorLength*.74,motorDiameter*.06,motorDiameter*.035],m.cast);fin.rotation.x=a;place(fin,motorX,shaftCenterY+r*Math.cos(a),r*Math.sin(a));}
  place(box(T,[motorLength*.28,motorDiameter*.25,motorDiameter*.3],m.cast),motorX,shaftCenterY+motorDiameter*.56,0);
  for(const x of [bearingX,motorX-motorLength*.25,motorX+motorLength*.25]){
    const h=shaftCenterY-motorDiameter*.35-baseHeight;
    if(h>0)place(box(T,[motorDiameter*.25,h,baseWidth*.6],m.dark),x,baseHeight+h/2,0);
  }
  const side=casingDiameter*.5;
  for(const zz of [-side,side]){const h=shaftCenterY-baseHeight;if(h>0)place(box(T,[casingWidth*.55,h,casingDiameter*.17],m.cast),0,baseHeight+h/2,zz);}
  g.userData={representation:'schematic',fabricationReady:false};
  return g;
}

/** Build from real route coordinates using original component IDs. Every complex
 * component (pump, valves, strainer, tank, instrument, eccentric reducer etc.)
 * requires a validated assetFactory from ARO's existing component library.
 * assetFactory(T,component,mats) must return new owned resources positioned at
 * explicit component coordinates and matching ports; no origin-only placeholders.
 */
export function buildIndustrialScene(T,snapshot,{assetFactory}={}){
  const layout=snapshot.layout;validateLayout(layout);
  const group=new T.Group(),mats={steel:material(T,0x9daab4,.68,.38),cast:material(T,0x376581,.25,.43),dark:material(T,0x34414d,.25,.5),guard:material(T,0xc3a440,.24,.43)};
  for(const c of layout.components){
    let o;
    if(c.type==='pipe'){
      const a=portPosition(c,0),b=portPosition(c,1),L=v(T,a).distanceTo(v(T,b));
      if(Math.abs(L-c.length)>1e-4)throw new Error("Pipe geometric length differs from design length: "+c.id);
      o=connect(T,annulus(T,c.od,c.idDiameter,L,mats.steel),a,b);
    }else if(c.type==='flange')o=makeFlange(T,c,mats);
    else if(c.type==='reducer'&&!c.eccentric)o=makeReducer(T,c,mats);
    else if(c.type==='elbow')o=makeElbow(T,c,mats);
    else {
      o=assetFactory?.(T,c,mats);
      if(!o)throw new Error("No approved component geometry for "+c.type+" "+c.id);
    }
    o.name=c.id;o.userData={...o.userData,componentId:c.id,componentType:c.type};group.add(o);
  }
  return group;
}
