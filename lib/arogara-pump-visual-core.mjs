/**
 * AROGARA pump visual core — REFERENCE INTEGRATION MODULE.
 * Requires the project's existing THREE and OrbitControls (passed in, never downloaded).
 * It consumes the existing calculation snapshot; it does not replace the hydraulic engine.
 * All distances in metres; pressures Pa absolute; flow m3/s; head m.
 */
const G = 9.80665;
const finite = (n) => typeof n === "number" && Number.isFinite(n);
const validPoint = p => Array.isArray(p) && p.length === 3 && p.every(finite);
const requireNumber = (n, label) => {
  if (!finite(n)) throw new TypeError(label + " must be finite");
  return n;
};
const positive = (n, label) => {
  if (!(requireNumber(n, label) > 0)) throw new RangeError(label + " must be positive");
  return n;
};
const distance = (a,b) => Math.hypot(...a.map((v,i)=>v-b[i]));
const clamp = (n,a,b) => Math.min(b,Math.max(a,n));

/**
 * Traverse a SINGLE series route using the engine's actual energy-loss terms.
 * Every element requires real inlet/outlet z and ID. A lumped K loss stays at
 * the fitting; it is not smeared along the pipe. Never use this on a parallel
 * system until the engine provides branch flows and common-node heads.
 *
 * Boundary total head is Pabs/(rho*g)+z+V²/(2g).
 * Pump element adds positive head; piping/equipment subtracts losses.
 * Output pressures are 1D station values, NOT CFD cell pressures.
 */
export function pressureStations({rho, flow, sourceAbsPa, sourceZ,
  sourceVelocity=0, elements, destinationAbsPa=null, destinationTolerancePa=100}) {
  positive(rho,"density"); requireNumber(flow,"flow"); if(flow<0) throw new RangeError("reverse flow not supported");
  positive(sourceAbsPa,"absolute source pressure"); requireNumber(sourceZ,"source elevation");
  requireNumber(sourceVelocity,"source velocity"); if(sourceVelocity<0) throw new RangeError("negative source velocity");
  if(!Array.isArray(elements)||!elements.length) throw new Error("Missing route elements");
  let total=sourceAbsPa/(rho*G)+sourceZ+sourceVelocity**2/(2*G), length=0;
  const result=[];
  const velocity = d => d===null ? 0 : flow/(Math.PI*positive(d,"pipe ID")**2/4);
  const station=(id,side,z,v,head,s)=>({id,side,z,v,totalHead:head,
    staticAbsPa:rho*G*(head-z-v*v/(2*G)),distance:s});
  result.push(station("source","out",sourceZ,sourceVelocity,total,length));
  let previousZ=sourceZ, previousID=null;
  const used=new Set();
  for(const e of elements) {
    if(typeof e.id!=="string"||used.has(e.id)) throw new Error("Missing/duplicate element ID");
    used.add(e.id);
    requireNumber(e.zIn,e.id+" zIn");requireNumber(e.zOut,e.id+" zOut");
    if(Math.abs(e.zIn-previousZ)>1e-6) throw new Error("Disconnected elevation at "+e.id);
    if(previousID!==null && e.idIn!==previousID) throw new Error("Unmodelled bore change at "+e.id);
    const vin=velocity(e.idIn),vout=velocity(e.idOut);
    const loss=requireNumber(e.lossHead,e.id+" lossHead");
    const gain=requireNumber(e.gainHead??0,e.id+" gainHead");
    const L=requireNumber(e.length,e.id+" length");
    if(loss<0||gain<0||L<0) throw new RangeError("Negative loss/gain/length at "+e.id);
    result.push(station(e.id,"in",e.zIn,vin,total,length));
    total+=gain-loss;length+=L;
    result.push(station(e.id,"out",e.zOut,vout,total,length));
    previousZ=e.zOut;previousID=e.idOut;
  }
  const last=result.at(-1);
  // If destination is a reservoir, include its boundary transition/exit loss
  // explicitly in elements and set final idOut=null (negligible velocity).
  const residual=destinationAbsPa===null?null:last.staticAbsPa-positive(destinationAbsPa,"destination pressure");
  return {stations:result,closureResidualPa:residual,
    closureOK:residual===null?null:Math.abs(residual)<=destinationTolerancePa,
    label:"One-dimensional steady-state energy profile — not CFD"};
}

export function interpolate(points,q,key) {
  if(!Array.isArray(points)||points.length<2||!finite(q)) return null;
  const sorted=[...points].sort((a,b)=>a.q-b.q);
  if(sorted.some((p,i)=>!finite(p.q)||p.q<0||!finite(p[key])||(i&&p.q<=sorted[i-1].q))) return null;
  if(q<sorted[0].q||q>sorted.at(-1).q) return null; // never extrapolate vendor data
  for(let i=1;i<sorted.length;i++) {
    const [a,b]=[sorted[i-1],sorted[i]];
    if(q<=b.q) return a[key]+(b[key]-a[key])*(q-a.q)/(b.q-a.q);
  }
  return null;
}

/** Screen using explicit, traceable criteria; no invented family performance. */
export function screenCandidate({duty,candidate}) {
  const hard=[],unknown=[],notes=[];
  if(!finite(duty.npsha)) unknown.push("NPSHa missing");
  else if(duty.npsha<=0) hard.push("System suction infeasible: NPSHa <= 0");
  if(!finite(duty.q)||duty.q<=0||!finite(duty.head)||duty.head<0) hard.push("Invalid duty");
  if(!finite(duty.viscosityCst)||duty.viscosityCst<=0) unknown.push("Liquid viscosity missing");
  const envelope=candidate.envelope??{};
  const checkBand=(v,band,name)=>{
    if(!finite(v)||!Array.isArray(band)||band.length!==2||!band.every(finite)||band[0]>band[1]) {unknown.push(name+" range not established");return;}
    if(v<band[0]||v>band[1]) hard.push(name+" outside declared screening range");
  };
  checkBand(duty.q,envelope.q,"Flow");
  checkBand(duty.head,envelope.head,"Head");
  checkBand(duty.viscosityCst,envelope.viscosityCst,"Viscosity");
  checkBand(duty.temperatureC,envelope.temperatureC,"Temperature");
  // PD selection must NOT use rotodynamic curves or predicted centrifugal NPSHr.
  if(candidate.kind==="positive-displacement"){
    unknown.push("Vendor displacement, slip, speed, suction/acceleration head and relief protection required");
  } else if(candidate.kind==="rotodynamic"){
    if(candidate.curveSource!=="vendor"||!candidate.curveReference) unknown.push("Traceable vendor curves required");
    const h=interpolate(candidate.points,duty.q,"head");
    const r=interpolate(candidate.points,duty.q,"npshr");
    const eta=interpolate(candidate.points,duty.q,"efficiency");
    if(h===null) unknown.push("Head curve does not cover rated flow");
    else if(Math.abs(h-duty.head)>(duty.allowedHeadError??0)) hard.push("Vendor head does not meet prescribed duty tolerance");
    if(r===null||r<0||!finite(duty.npsha)||!finite(duty.requiredNpshMargin)||duty.requiredNpshMargin<0)
      unknown.push("Vendor NPSHr / specified service margin required");
    else if(duty.npsha-r<duty.requiredNpshMargin) hard.push("NPSH margin below requirement");
    if(eta===null||eta<=0||eta>1) unknown.push("Vendor efficiency at duty required");
  } else unknown.push("Pump operating principle unknown");
  for(const [flag,label] of [["materials","Wetted material compatibility"],
    ["pressureRating","Casing/flange pressure rating"],["motor","Driver rating"],
    ["operatingRegion","Operating region"],["construction","Construction and installation class"]]){
    if(candidate.verifiedChecks?.[flag]===false) hard.push(label+" failed");
    else if(candidate.verifiedChecks?.[flag]!==true) unknown.push(label+" unverified");
  }
  notes.push("This is screening, not a purchase approval or API 610 certification.");
  return {id:candidate.id, state:hard.length?"REJECT":unknown.length?"REVIEW":"DUTY CHECKS MET",
    hard,unknown,notes,source:candidate.curveSource??"envelope"};
}

/** Inspectable geometry from explicit routing data, never from loss-only CSV. */
export function validateLayout(layout) {
  if(layout?.kind!=="explicit"||!Array.isArray(layout.components)||!layout.components.length)
    throw new Error("No engineered route; show schematic labelled NOT TO SCALE instead");
  const ids=new Set(), ports=new Map();
  for(const c of layout.components){
    if(!c.id||ids.has(c.id)) throw new Error("Duplicate/missing component id");ids.add(c.id);
    for(const p of c.ports??[]){
      if(!p.id||ports.has(p.id)||!validPoint(p.position)||!validPoint(p.direction))throw new Error("Invalid/duplicate port");
      if(Math.abs(Math.hypot(...p.direction)-1)>1e-5)throw new Error("Port direction must be unit vector");
      positive(p.bore,"port bore");ports.set(p.id,p);
    }
  }
  const joined=new Set();
  for(const [a,b] of layout.connections??[]){
    if(joined.has(a)||joined.has(b)||a===b) throw new Error("Duplicate connection");
    const p=ports.get(a),q=ports.get(b);if(!p||!q)throw new Error("Unknown route port");
    if(distance(p.position,q.position)>1e-4)throw new Error("Port gap "+a+" / "+b);
    if(Math.abs(p.bore-q.bore)>1e-6)throw new Error("Bore mismatch — insert reducer");
    if(p.direction.reduce((v,x,i)=>v+x*q.direction[i],0)>-.999)throw new Error("Port axes do not oppose");
    joined.add(a);joined.add(b);
  }
  for(const [id,p] of ports) if(!joined.has(id)&&!p.boundary)throw new Error("Open unconnected port "+id);
  return true;
}

/** Analytical Canvas fallback, independent from WebGL. Works even without a 3D context.
 * Draws actual station data; warns when no valid profile exists.
 */
export function drawAnalyticalFallback(host,snapshot,{reason="WebGL unavailable"}={}) {
  host.replaceChildren();
  const note=document.createElement("div");note.setAttribute("role","status");
  note.textContent=reason+" — analytical 2D view; results and reports remain available.";
  note.style.cssText="padding:10px 12px;color:#923d16;background:#fff3e7;font:13px system-ui";
  host.append(note);
  const canvas=document.createElement("canvas");
  canvas.style.cssText="display:block;width:100%;height:360px;background:#f5f8fa";
  host.append(canvas);
  const render=()=>{
    const w=Math.max(320,host.clientWidth),h=360,r=Math.min(2,window.devicePixelRatio||1);
    canvas.width=w*r;canvas.height=h*r;const ctx=canvas.getContext("2d");if(!ctx)return;
    ctx.scale(r,r);ctx.font="12px system-ui";ctx.fillStyle="#20384e";ctx.fillText("STATIC PRESSURE • kPa(a) | 1D station profile (not CFD)",18,25);
    const pts=snapshot?.profile?.stations??[];
    if(pts.length<2||pts.some(p=>!finite(p.staticAbsPa)||!finite(p.distance))){
      ctx.fillText("NOT CALCULATED — valid station data required",18,62);return;
    }
    const vs=pts.map(p=>p.staticAbsPa/1000);
    const pv=finite(snapshot.vaporAbsPa)?snapshot.vaporAbsPa/1000:null;
    const max=Math.max(...vs,pv??-Infinity),min=Math.min(...vs,pv??Infinity),pad=Math.max(1,(max-min)*.08);
    const lo=min-pad,hi=max+pad,x0=65,y0=35,x1=w-20,y1=h-48;
    const maxX=Math.max(1,...pts.map(p=>p.distance));
    const X=s=>x0+(x1-x0)*s/maxX,Y=p=>y1-(p-lo)*(y1-y0)/(hi-lo);
    ctx.strokeStyle="#d7e1e8";ctx.fillStyle="#405669";
    for(let i=0;i<=5;i++){const val=lo+(hi-lo)*i/5,y=Y(val);ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x1,y);ctx.stroke();ctx.fillText(val.toFixed(1),5,y+4);}
    if(pv!==null){ctx.strokeStyle="#b52c25";ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(x0,Y(pv));ctx.lineTo(x1,Y(pv));ctx.stroke();ctx.setLineDash([]);ctx.fillStyle="#b52c25";ctx.fillText("Vapour pressure",x0+8,Y(pv)-5);}
    ctx.strokeStyle="#007c83";ctx.lineWidth=2.5;ctx.beginPath();
    pts.forEach((p,i)=>{const x=X(p.distance),y=Y(vs[i]);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});ctx.stroke();
    ctx.fillStyle="#007c83";pts.forEach((p,i)=>{ctx.beginPath();ctx.arc(X(p.distance),Y(vs[i]),3,0,Math.PI*2);ctx.fill();});
    ctx.fillStyle="#20384e";ctx.fillText("Cumulative hydraulic path length (m)",x0,y1+32);
  };
  render();const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(render):null;ro?.observe(host);
  return ()=>{ro?.disconnect();host.replaceChildren();};
}

/** One WebGL renderer per viewport. Falls back on unsupported GPUs and lost context.
 * The caller injects its actual existing component library through buildScene.
 * Geometry must use exact layout ports; do not fabricate a physical route from aggregate K.
 */
export function mountPumpViewport({host,THREE,OrbitControls,snapshot,buildScene,onVisualStatus=()=>{}}) {
  let renderer,controls,scene,camera,ro,raf,disposed=false,fallbackDispose=null,contextHandler,visibilityHandler;
  const safeStatus=(s,e)=>{try{onVisualStatus(s,e)}catch{}};
  function cleanupGL(){
    if(raf!==undefined) cancelAnimationFrame(raf);raf=undefined;
    ro?.disconnect();ro=null;controls?.dispose?.();controls=null;
    if(visibilityHandler)document.removeEventListener("visibilitychange",visibilityHandler);
    if(renderer?.domElement&&contextHandler)renderer.domElement.removeEventListener("webglcontextlost",contextHandler);
    const geometries=new Set(),materials=new Set(),textures=new Set();
    scene?.traverse?.(o=>{if(o.geometry)geometries.add(o.geometry);const ms=Array.isArray(o.material)?o.material:[o.material];ms.filter(Boolean).forEach(m=>{materials.add(m);Object.values(m).filter(v=>v?.isTexture).forEach(t=>textures.add(t));});});
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
    renderer?.dispose?.();renderer?.domElement?.remove();renderer=null;scene=null;
  }
  function fallback(e){
    if(disposed||fallbackDispose)return;try{cleanupGL()}catch{}
    fallbackDispose=drawAnalyticalFallback(host,snapshot,{reason:"3D renderer unavailable"});
    safeStatus("FALLBACK_2D",e);
  }
  try{
    if(!THREE||typeof buildScene!=="function")throw new Error("3D adapter missing");
    host.replaceChildren();scene=new THREE.Scene();scene.background=new THREE.Color(0xe9edf1);
    // Do not create WebGL renderers on every keystroke or calculation.
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:"high-performance"});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    host.append(renderer.domElement);
    contextHandler=e=>{e.preventDefault();fallback(new Error("WebGL context lost"));};
    renderer.domElement.addEventListener("webglcontextlost",contextHandler);
    const ownedRoot=buildScene(THREE,snapshot);if(!ownedRoot)throw new Error("No component scene");
    scene.add(ownedRoot);
    scene.add(new THREE.HemisphereLight(0xffffff,0x81909d,1.5));
    const key=new THREE.DirectionalLight(0xffffff,2.0);key.position.set(5,10,7);scene.add(key);
    const bounds=new THREE.Box3().setFromObject(ownedRoot),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
    const span=Math.max(1,size.x,size.y,size.z);
    if(bounds.isEmpty())throw new Error("Empty component scene");
    camera=new THREE.OrthographicCamera(-span,span,span,-span,.001,span*100);
    camera.position.copy(center).add(new THREE.Vector3(1,0.8,1).normalize().multiplyScalar(span*3));
    camera.lookAt(center);
    if(OrbitControls){controls=new OrbitControls(camera,renderer.domElement);controls.target.copy(center);controls.update();}
    const resize=()=>{
      if(!renderer)return;
      const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight||420),aspect=w/h;
      const half=span*.85*Math.max(1,1/aspect);
      camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
      renderer.setSize(w,h,false);
      renderer.domElement.style.cssText="display:block;width:100%;height:100%";
    };
    resize();ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;ro?.observe(host);
    const frame=()=>{if(disposed||!renderer||document.hidden)return;
      try{controls?.update();renderer.render(scene,camera);raf=requestAnimationFrame(frame);}catch(e){fallback(e);}
    };
    visibilityHandler=()=>{if(document.hidden){cancelAnimationFrame(raf);raf=undefined;}else if(renderer&&raf===undefined)frame();};
    document.addEventListener("visibilitychange",visibilityHandler);frame();if(renderer)safeStatus("WEBGL_READY");
  }catch(e){fallback(e);}
  return ()=>{disposed=true;try{cleanupGL()}finally{fallbackDispose?.();host.replaceChildren();}};
}

/** Call after hydraulic calculation. Commit every numeric/trace/report update
 * independently before rendering. An exception in visual code cannot invalidate
 * a successful numerical result. Adapter callbacks must be synchronous.
 */
export function publishPumpResult({snapshot,updateNumbers,updateReport,updateScreening,mountVisual,onStatus}) {
  if(!snapshot||snapshot.calculationStatus!=="CURRENT")throw new Error("A current successful result is required");
  updateNumbers(snapshot);updateReport(snapshot);updateScreening(snapshot);
  onStatus?.({calculation:"CURRENT",visual:"PENDING"});
  try{return mountVisual(snapshot);}catch(e){onStatus?.({calculation:"CURRENT",visual:"FAILED",error:String(e)});return null;}
}
