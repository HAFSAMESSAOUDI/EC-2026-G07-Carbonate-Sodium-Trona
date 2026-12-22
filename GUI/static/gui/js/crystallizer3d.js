/* « Procédé en direct » : cristalliseur évaporatif sous vide en 3D réaliste (Three.js r128).
   Cuve en verre/inox à tube de circulation (DTB), hélice, ébullition, dissolution du trona,
   cristaux de monohydrate prismatiques, échangeur, condenseur, receveur, manomètre.
   Les débits, T, P, D50 et la phase cristalline viennent de la dernière simulation (objet J). */
window.LIVE3D=(function(){
'use strict';
const T=window.THREE, $=s=>document.querySelector(s);
const box=$('#live3d'), cvs=$('#anim');
const API={play(){},update(){},onPhase3:null,freezeAt:null};
if(!T||!box||!cvs) return API;
let ren;
try{ ren=new T.WebGLRenderer({canvas:cvs,antialias:true,alpha:true,powerPreference:'high-performance'}); }
catch(e){ box.classList.add('nogl'); box.insertAdjacentHTML('beforeend','<div class="lv-nogl">WebGL indisponible : animation 3D désactivée.</div>'); return API; }

const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t, ez=x=>1-Math.pow(1-cl(x),3), sm=(a,b,x)=>{ const t=cl((x-a)/(b-a)); return t*t*(3-2*t); };
const rnd=(a=0,b=1)=>a+Math.random()*(b-a), TAU=Math.PI*2;

// ------------------------------------------------------------------ géométrie de la cuve
const R=2.0, Y0=1.5, HB=.7, YB1=2.2, YB2=5.8, HT=.9, NR=.42, YN=7.3;
function profile(rr,withDome){
  const p=[]; for(let i=0;i<=20;i++){ const r=rr*i/20; p.push(new T.Vector2(r,Y0+HB*(1-Math.sqrt(1-Math.pow(r/rr,2))))); }
  p.push(new T.Vector2(rr,YB2));
  if(withDome){ for(let i=1;i<=20;i++){ const r=rr-(rr-NR)*i/20; p.push(new T.Vector2(r,YB2+HT*Math.sqrt(Math.max(0,1-Math.pow(r/rr,2))))); } p.push(new T.Vector2(NR,YN)); }
  return p; }

// ------------------------------------------------------------------ scène, rendu, caméra
ren.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
ren.outputEncoding=T.sRGBEncoding; ren.toneMapping=T.ACESFilmicToneMapping; ren.toneMappingExposure=.95;
ren.shadowMap.enabled=true; ren.shadowMap.type=T.PCFSoftShadowMap; ren.localClippingEnabled=true;
const scene=new T.Scene(), cam=new T.PerspectiveCamera(30,4/3,.1,200), tgt=new T.Vector3(.85,4.5,0);

function makeEnv(){
  const es=new T.Scene();
  const sg=new T.SphereGeometry(60,48,24), sc=[], sp=sg.attributes.position, c0=new T.Color(), cA=new T.Color(.02,.022,.03), cB=new T.Color(.12,.125,.14), cC=new T.Color(.5,.47,.42);
  for(let i=0;i<sp.count;i++){ const h=sp.getY(i)/60*.5+.5; c0.copy(cA).lerp(cB,sm(0,.55,h)).lerp(cC,sm(.55,1,h)); sc.push(c0.r,c0.g,c0.b); }
  sg.setAttribute('color',new T.Float32BufferAttribute(sc,3));
  es.add(new T.Mesh(sg,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide})));
  const panel=(w,h,c,x,y,z)=>{ const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c[0],c[1],c[2]),side:T.DoubleSide})); m.position.set(x,y,z); m.lookAt(0,0,0); es.add(m); };
  panel(22,8,[9,8.4,7.4],-24,13,20); panel(8,22,[2.6,3.2,4.2],28,8,-6); panel(40,2.5,[5,4.9,4.6],0,34,2); panel(30,5,[1.4,1.2,1],0,4,-28); panel(6,18,[3,3.2,3.8],-30,6,-4); panel(8,12,[4,3.7,3.3],20,10,24);
  const pm=new T.PMREMGenerator(ren), rt=pm.fromScene(es,.02); pm.dispose(); return rt.texture; }
scene.environment=makeEnv();
scene.add(new T.HemisphereLight(0xfff1dc,0x39424c,.18));
const key=new T.DirectionalLight(0xfff0d8,1.1); key.position.set(7,15,10); key.castShadow=true; key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera,{left:-10,right:10,top:11,bottom:-6,near:1,far:50}); key.shadow.bias=-.0004; key.shadow.normalBias=.03; scene.add(key);
const rim=new T.DirectionalLight(0x9fc4ff,.5); rim.position.set(-9,8,-10); scene.add(rim);
const warm=new T.PointLight(0xffa24a,.0,14,2); warm.position.set(0,3.3,0); scene.add(warm);

// ------------------------------------------------------------------ matériaux
const M=(o)=>new T.MeshStandardMaterial(o);
const steel=M({color:0xc2ccd5,metalness:1,roughness:.24,envMapIntensity:1.15}), dsteel=M({color:0x7b8793,metalness:1,roughness:.38,envMapIntensity:1}),
      blue=M({color:0x2a69a6,metalness:.35,roughness:.42,envMapIntensity:.8}), red=M({color:0xc2412f,metalness:.3,roughness:.45}),
      rubber=M({color:0x23272c,metalness:0,roughness:.85});
function glassMat(tint,base,fr,hl=.6){
  return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{tint:{value:new T.Color(tint)},base:{value:base},fr:{value:fr},hl:{value:hl}},
    vertexShader:'varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform vec3 tint;uniform float base,fr,hl;varying vec3 vN;varying vec3 vV;void main(){vec3 n=normalize(vN);vec3 v=normalize(vV);if(!gl_FrontFacing)n=-n;'+
      'float f=pow(1.-clamp(abs(dot(n,v)),0.,1.),2.4);float s=pow(max(dot(n,normalize(vec3(-.55,.4,.75))),0.),38.)*hl;float s2=pow(max(dot(n,normalize(vec3(.7,.1,.6))),0.),60.)*hl*.45;'+
      'gl_FragColor=vec4(tint+f*.45+s+s2,clamp(base+f*fr+s*.8+s2*.5,0.,1.));}'}); }
const glass=glassMat(0xa9c9d4,.02,.55), glassPipe=glassMat(0x9fb4c2,.16,.55,.5), glassBlue=glassMat(0x9cc6ea,.05,.55);

// ------------------------------------------------------------------ utilitaires de maillage
const root=new T.Group(); scene.add(root);
function add(geo,mat,x=0,y=0,z=0,o={}){ const m=new T.Mesh(geo,mat); m.position.set(x,y,z); m.castShadow=o.cast!==false&&!(mat.transparent); m.receiveShadow=o.recv!==false; if(o.ro) m.renderOrder=o.ro; (o.parent||root).add(m); return m; }
const cyl=(r1,r2,h,s=36,open=false)=>new T.CylinderGeometry(r1,r2,h,s,1,open);
function ring(r,tube,y,mat,x=0,z=0,parent){ const m=add(new T.TorusGeometry(r,tube,10,64),mat,x,y,z,{parent}); m.rotation.x=Math.PI/2; return m; }
function bolts(n,r,y,x=0,z=0,s=.05){ const im=new T.InstancedMesh(cyl(s,s,s*2.4,6),dsteel,n); im.castShadow=true; const d=new T.Object3D();
  for(let i=0;i<n;i++){ const a=i/n*TAU; d.position.set(x+Math.cos(a)*r,y,z+Math.sin(a)*r); d.updateMatrix(); im.setMatrixAt(i,d.matrix); } root.add(im); return im; }
function roundPath(pts,rad){ const p=new T.CurvePath(); let prev=new T.Vector3(...pts[0]);
  for(let i=1;i<pts.length-1;i++){ const a=new T.Vector3(...pts[i-1]),b=new T.Vector3(...pts[i]),c=new T.Vector3(...pts[i+1]);
    const d1=b.clone().sub(a),d2=c.clone().sub(b), r1=Math.min(rad,d1.length()/2), r2=Math.min(rad,d2.length()/2);
    const s=b.clone().sub(d1.normalize().multiplyScalar(r1)), e=b.clone().add(d2.normalize().multiplyScalar(r2));
    p.add(new T.LineCurve3(prev,s)); p.add(new T.QuadraticBezierCurve3(s,b,e)); prev=e; }
  p.add(new T.LineCurve3(prev,new T.Vector3(...pts[pts.length-1]))); return p; }
function soft(){ const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d'), gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.45,'rgba(255,255,255,.55)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64); return new T.CanvasTexture(c); }
const SPR=soft();
function points(n,color,size,opacity,ro=8){ const g=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));
  const p=new T.Points(g,new T.PointsMaterial({color,size,map:SPR,transparent:true,opacity,depthWrite:false,sizeAttenuation:true})); p.frustumCulled=false; p.renderOrder=ro; scene.add(p); return p; }

// ------------------------------------------------------------------ sol et fond
const floorTex=(()=>{ const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d'), gr=g.createRadialGradient(128,128,10,128,128,128);
  gr.addColorStop(0,'#fff'); gr.addColorStop(.6,'#bbb'); gr.addColorStop(1,'#000'); g.fillStyle=gr; g.fillRect(0,0,256,256); return new T.CanvasTexture(c); })();
const floor=add(new T.CircleGeometry(11,64).rotateX(-Math.PI/2),M({color:0xd8cbab,roughness:.5,metalness:.25,transparent:true,alphaMap:floorTex,envMapIntensity:.6}),.8,0,0,{cast:false});
const plate=add(new T.BoxGeometry(13.4,.18,5.2),M({color:0x5b6773,metalness:.7,roughness:.45}),.7,.09,0);
add(new T.BoxGeometry(13.4,.04,.1),M({color:0xe5a958,emissive:0xe5a958,emissiveIntensity:.35}),.7,.2,2.5,{cast:false});

// ------------------------------------------------------------------ cuve : verre, brides, jambes
add(new T.LatheGeometry(profile(R+.03,true),72),glass,0,0,0,{ro:12,cast:false});
[YB1,YB2].forEach(y=>{ ring(R+.06,.075,y,steel); bolts(28,R+.06,y); });
ring(NR+.04,.06,YN,steel); ring(NR+.07,.045,YN-.18,steel);
for(let k=0;k<4;k++){ const a=Math.PI/4+k*Math.PI/2, x=Math.cos(a)*1.95, z=Math.sin(a)*1.95;
  add(cyl(.085,.085,YB1-.15,12),steel,x,(YB1+.15)/2,z); add(new T.BoxGeometry(.5,.06,.5),dsteel,x,.21,z);
  const g=add(new T.BoxGeometry(.05,.55,.26),dsteel,x*1.06,YB1-.2,z*1.06); g.rotation.y=-a; }
// chicanes
for(let k=0;k<4;k++){ const a=k*Math.PI/2+Math.PI/4, b=add(new T.BoxGeometry(.16,2.8,.035),steel,Math.cos(a)*1.93,3.7,Math.sin(a)*1.93); b.rotation.y=-a; }
// tube de circulation (draft tube) + supports
add(cyl(.8,.8,1.7,48,true),glassBlue,0,3.45,0,{ro:11,cast:false}); ring(.8,.03,2.6,steel); ring(.8,.03,4.3,steel);
for(let k=0;k<3;k++){ const a=k*TAU/3+.5, b=add(new T.BoxGeometry(1.16,.035,.06),steel,Math.cos(a)*1.4,4.15,Math.sin(a)*1.4); b.rotation.y=-a; }
// entraînement par le fond : moteur, réducteur, arbre, hélice
add(cyl(.36,.36,.8,28),blue,0,.55,0); for(let i=0;i<10;i++) add(new T.BoxGeometry(.03,.7,.05),blue,Math.cos(i/10*TAU)*.37,.55,Math.sin(i/10*TAU)*.37).rotation.y=-i/10*TAU;
add(cyl(.46,.4,.4,32),steel,0,1.15,0); add(cyl(.14,.14,.2,16),dsteel,0,1.45,0); add(cyl(.28,.34,.16,28),steel,0,1.62,0);
const shaft=add(cyl(.05,.05,1.25,12),steel,0,2.1,0);
const prop=new T.Group(); prop.position.set(0,2.72,0); root.add(prop);
prop.add(new T.Mesh(cyl(.1,.1,.14,16),steel));
for(let k=0;k<3;k++){ const bl=new T.Mesh(new T.BoxGeometry(.5,.03,.22),steel); bl.castShadow=true; const g=new T.Group(); g.rotation.y=k*TAU/3; bl.position.x=.33; bl.rotation.x=.55; g.add(bl); prop.add(g); }
const blur=new T.Mesh(new T.CircleGeometry(.72,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.07,depthWrite:false})); blur.position.y=2.74; blur.renderOrder=5; root.add(blur);
// niveau à glace (tube de niveau extérieur)
const GX=2.42; add(cyl(.085,.085,2.95,16,true),glass,GX,4.05,0,{ro:12,cast:false});
[2.6,5.5].forEach(y=>{ add(cyl(.12,.12,.08,16),steel,GX,y,0); add(cyl(.045,.045,GX-R+.05,10).rotateZ(Math.PI/2),steel,(GX+R-.05)/2,y,0); });
const gaugeLiq=add(cyl(.058,.058,1,14),M({color:0xd9a24f,roughness:.2,emissive:0x40250a,emissiveIntensity:.5}),GX,4,0,{cast:false,ro:3});
// trémie + conduite d'alimentation en trona
add(cyl(.95,.3,.9,40,true),steel,-1.2,7.95,0).material=M({color:0xc2ccd5,metalness:1,roughness:.26,side:T.DoubleSide});
ring(.95,.05,8.4,steel,-1.2); add(cyl(.12,.12,.2,14),steel,-1.2,7.55,0);
add(cyl(.2,.2,1.15,20,true),glassPipe,-1.2,6.95,0,{ro:7,cast:false}); ring(.24,.04,6.45,steel,-1.2); ring(.24,.04,7.5,steel,-1.2);
// ------------------------------------------------------------------ boucle de circulation : pompe + échangeur
const pump=new T.Group(); pump.position.set(-2.55,.9,0); root.add(pump);
function part(g,m,x,y,z){ const o=new T.Mesh(g,m); o.position.set(x,y,z); o.castShadow=true; o.receiveShadow=true; pump.add(o); return o; }
part(cyl(.38,.38,.34,32).rotateX(Math.PI/2),blue,0,0,0); part(cyl(.34,.34,.7,24).rotateZ(Math.PI/2),blue,-.65,0,0);
part(cyl(.12,.12,.04,12).rotateZ(Math.PI/2),dsteel,-1.05,0,0); part(new T.BoxGeometry(1.1,.1,.6),dsteel,-.4,-.55,0);
const HXX=-3.95, hxShell=add(cyl(.55,.55,2.7,40,true),glassBlue,HXX,1.8,0,{ro:11,cast:false});
[.45,3.15].forEach((y,i)=>{ add(cyl(.62,.62,.16,40),steel,HXX,y,0); }); add(cyl(.5,.5,.05,40),dsteel,HXX,.55,0); add(cyl(.5,.5,.05,40),dsteel,HXX,3.05,0);
add(cyl(.5,.1,.3,32),steel,HXX,.28,0); add(cyl(.5,.1,.3,32),steel,HXX,3.32,0);
const hxMat=M({color:0xe5a958,emissive:0xff7a1f,emissiveIntensity:.5,metalness:.4,roughness:.35}); const hxTubes=[];
for(let i=0;i<9;i++){ const a=i<1?0:(i-1)/8*TAU, r=i<1?0:.3; hxTubes.push(add(cyl(.045,.045,2.5,10),hxMat,HXX+Math.cos(a)*r,1.8,Math.sin(a)*r,{cast:false})); }
[.8,1.9,2.6].forEach(y=>{ add(cyl(.53,.53,.025,40),dsteel,HXX,y,0,{cast:false}); });
// vapeur de chauffe (entrée/sortie coque)
add(new T.TubeGeometry(roundPath([[HXX+.54,2.5,0],[HXX+.95,2.5,0],[HXX+.95,3.4,0]],.12),24,.07,8),red);
// ------------------------------------------------------------------ condenseur et receveur
const CX=3.9, CY0=4.6, CY1=7.4;
add(cyl(.6,.6,CY1-CY0,40,true),glassBlue,CX,(CY0+CY1)/2,0,{ro:11,cast:false});
[CY0,CY1].forEach(y=>{ add(cyl(.68,.68,.14,40),steel,CX,y,0); }); add(cyl(.55,.14,.35,32),steel,CX,CY0-.2,0); add(cyl(.55,.2,.3,32),steel,CX,CY1+.2,0);
for(let i=0;i<13;i++){ const a=i<1?0:(i-1)/12*TAU, r=i<1?0:(i<5?.2:.38); add(cyl(.035,.035,CY1-CY0-.1,8),steel,CX+Math.cos(a)*r,(CY0+CY1)/2,Math.sin(a)*r,{cast:false}); }
add(new T.TubeGeometry(roundPath([[CX+.62,5.1,0],[CX+1.1,5.1,0],[CX+1.1,4.4,0]],.1),20,.06,8),blue); add(new T.TubeGeometry(roundPath([[CX+.62,6.9,0],[CX+1.1,6.9,0],[CX+1.1,7.8,0]],.1),20,.06,8),blue);
const RX=5.4; add(cyl(.72,.72,2.1,40,true),glassBlue,RX,1.55,0,{ro:11,cast:false}); add(cyl(.76,.76,.14,40),steel,RX,.55,0); add(cyl(.76,.76,.14,40),steel,RX,2.6,0); add(new T.SphereGeometry(.72,32,12,0,TAU,0,Math.PI/2).rotateX(Math.PI),glassBlue,RX,.55,0,{ro:11,cast:false});
const recLiq=add(cyl(.66,.66,1,32),M({color:0xa9d7ee,transparent:true,opacity:.62,roughness:.08,metalness:0,envMapIntensity:1.6}),RX,1,0,{cast:false,ro:2});
add(new T.BoxGeometry(1.5,.1,1.1),dsteel,RX,.1,0);
// ------------------------------------------------------------------ tuyauteries (verre léger + traceurs animés)
const flows=[];
function pipe(pts,o){ const p=roundPath(pts,o.bend||.35); add(new T.TubeGeometry(p,Math.max(24,pts.length*28),o.r||.11,14),o.mat||glassPipe,0,0,0,{ro:7,cast:false});
  [pts[0],pts[pts.length-1]].forEach((q,i)=>{ const m=add(cyl((o.r||.11)+.04,(o.r||.11)+.04,.07,16),steel,q[0],q[1],q[2]); const d=new T.Vector3(...pts[i?pts.length-1:0]).sub(new T.Vector3(...pts[i?pts.length-2:1])).normalize(); if(Math.abs(d.x)>.5) m.rotation.z=Math.PI/2; else if(Math.abs(d.z)>.5) m.rotation.x=Math.PI/2; });
  const f={path:p,n:o.n||10,sp:o.sp||.12,off:Array.from({length:o.n||10},(_,i)=>i/(o.n||10)+rnd(0,.02)),pts:points(o.n||10,o.col,o.size||.16,o.op||.9,8),vis:o.vis||(()=>1),sp0:o.sp||.12}; flows.push(f); return f; }
const fA=pipe([[-1.1,1.68,0],[-1.1,.9,0],[-2.2,.9,0]],{col:0xf0a858,n:7,sp:.16,size:.15,bend:.3});
const fA2=pipe([[-2.9,.9,0],[-3.95,.9,0],[-3.95,.45,0]],{col:0xf0a858,n:7,sp:.16,size:.15,bend:.2});
const fB=pipe([[-3.95,3.55,0],[-3.95,3.95,0],[-2.0,3.95,0]],{col:0xf0a858,n:8,sp:.16,size:.15,bend:.3});
const fV=pipe([[0,6.95,0],[0,8.05,0],[CX,8.05,0],[CX,7.6,0]],{col:0xffffff,n:30,sp:.1,size:.42,op:.35,r:.2,bend:.45});
const fC=pipe([[CX,4.3,0],[CX,3.8,0],[RX,3.8,0],[RX,2.62,0]],{col:0xaad8f2,n:9,sp:.22,size:.12,bend:.3});
const fS=pipe([[1.1,1.68,0],[1.1,.9,0],[3.15,.9,0]],{col:0xfff1cf,n:10,sp:.2,size:.16,bend:.3,vis:p=>p.p3});
// vanne sur la ligne de sortie du magma
const vv=add(cyl(.0,.2,.3,12),red,2.05,1.2,0); add(cyl(.03,.03,.3,8),steel,2.05,1.15,0); ring(.2,.025,1.42,red,2.05,0);
add(new T.SphereGeometry(.2,16,12),steel,2.05,.9,0);

// ------------------------------------------------------------------ liquide
const lvPlane=new T.Plane(new T.Vector3(0,-1,0),4.5);
const liqMat=M({color:0xc98a3e,transparent:true,opacity:.8,roughness:.16,metalness:0,side:T.DoubleSide,depthWrite:false,emissive:0x2a1204,emissiveIntensity:.45,envMapIntensity:.45,clippingPlanes:[lvPlane]});
add(new T.LatheGeometry(profile(R-.015,false),72),liqMat,0,0,0,{cast:false,ro:2});
const RINGS=26, SEGS=72, sBase=[]; let surf;
(function(){ const pos=[0,0,0], idx=[]; for(let i=1;i<=RINGS;i++){ const rr=(R-.02)*Math.pow(i/RINGS,.9); for(let j=0;j<SEGS;j++){ const a=j/SEGS*TAU; pos.push(Math.cos(a)*rr,0,Math.sin(a)*rr); } }
  for(let j=0;j<SEGS;j++) idx.push(0,1+(j+1)%SEGS,1+j);
  for(let i=0;i<RINGS-1;i++) for(let j=0;j<SEGS;j++){ const a=1+i*SEGS+j,b=1+i*SEGS+(j+1)%SEGS,c=1+(i+1)*SEGS+j,d=1+(i+1)*SEGS+(j+1)%SEGS; idx.push(a,b,c,b,d,c); }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3)); g.setIndex(idx); g.computeVertexNormals();
  for(let i=0;i<pos.length;i+=3) sBase.push(pos[i],pos[i+2]);
  surf=new T.Mesh(g,new T.MeshPhysicalMaterial({color:0xd9a24f,roughness:.1,metalness:0,clearcoat:1,clearcoatRoughness:.08,transparent:true,opacity:.92,side:T.DoubleSide,envMapIntensity:.9,emissive:0x3a1c06,emissiveIntensity:.5,depthWrite:false}));
  surf.renderOrder=3; surf.frustumCulled=false; root.add(surf); })();
const splash=Array.from({length:6},()=>{ const m=new T.Mesh(new T.RingGeometry(.06,.1,28).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false})); m.renderOrder=4; m.visible=false; scene.add(m); return {m,t:-9}; });
let spI=0; function doSplash(x,y,z,now){ const s=splash[spI++%splash.length]; s.t=now; s.m.position.set(x,y+.01,z); s.m.visible=true; }

// ------------------------------------------------------------------ trona : blocs qui tombent et se dissolvent
const rockGeo=(()=>{ const g=new T.IcosahedronGeometry(1,1), p=g.attributes.position, v=new T.Vector3(); for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i); const k=.72+.45*Math.abs(Math.sin(v.x*4.1+v.y*2.7+v.z*5.3)); p.setXYZ(i,v.x*k*1.15,v.y*k*.8,v.z*k); } g.computeVertexNormals(); return g; })();
const NRK=16, rocks=new T.InstancedMesh(rockGeo,M({color:0xffffff,roughness:.82,metalness:0,flatShading:true}),NRK); rocks.castShadow=true; rocks.frustumCulled=false; scene.add(rocks);
const rk=Array.from({length:NRK},(_,i)=>({s:rnd(.2,.34),ox:rnd(-.09,.09),oz:rnd(-.09,.09),sp:rnd(-3,3),hit:false,c:new T.Color().setHSL(.09+rnd(-.01,.01),.42,rnd(.45,.62))}));
rk.forEach((r,i)=>rocks.setColorAt(i,r.c));
const heapN=10, heap=new T.InstancedMesh(rockGeo,rocks.material,heapN), D=new T.Object3D();
for(let i=0;i<heapN;i++){ const a=rnd(0,TAU), r=rnd(0,.55); D.position.set(-1.2+Math.cos(a)*r*.7,8.1+rnd(0,.22)*(1-r),Math.sin(a)*r*.7); D.rotation.set(rnd(0,3),rnd(0,3),rnd(0,3)); D.scale.setScalar(rnd(.16,.26)); D.updateMatrix(); heap.setMatrixAt(i,D.matrix); heap.setColorAt(i,rk[i].c); }
scene.add(heap);

// ------------------------------------------------------------------ circulation : cristaux et fines
const loopPts=[[.28,2.75],[.3,3.55],[.5,4.25],[1.1,4.35],[1.6,3.95],[1.62,3.0],[1.35,2.45],[.8,2.38]].map(p=>new T.Vector3(p[0],p[1],0));
const loop=new T.CatmullRomCurve3(loopPts,true,'catmullrom',.5), LUT=loop.getSpacedPoints(400);
function loopAt(u){ const f=((u%1)+1)%1*400, i=Math.floor(f), t=f-i, a=LUT[i%400], b=LUT[(i+1)%400]; return [lerp(a.x,b.x,t),lerp(a.y,b.y,t)]; }
const NC=420, cg=new T.LatheGeometry([new T.Vector2(0,-.78),new T.Vector2(.22,-.46),new T.Vector2(.22,.46),new T.Vector2(0,.78)],6);
const crM=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.1,metalness:0,clearcoat:1,clearcoatRoughness:.04,flatShading:true,envMapIntensity:2,emissive:0xb0a68a,emissiveIntensity:.9});
const crys=new T.InstancedMesh(cg,crM,NC); crys.frustumCulled=false; crys.castShadow=false; scene.add(crys);
const cp=Array.from({length:NC},()=>({u:Math.random(),v:rnd(.08,.15),jr:rnd(-.14,.14),jy:rnd(-.12,.12),th:rnd(0,TAU),w:rnd(.35,.9)*(Math.random()<.5?-1:1),del:rnd(0,.5),k:rnd(.75,1.25),
  rx:rnd(0,TAU),ry:rnd(0,TAU),rz:rnd(0,TAU),sx:rnd(.1,.2),sy:rnd(.08,.16),sq:rnd(.55,1),c:new T.Color().setHSL(.11,rnd(0,.12),rnd(.93,1))}));
cp.forEach((c,i)=>crys.setColorAt(i,c.c));
const NF=520, fines=points(NF,0xfff3d6,.055,.8,6), fp=Array.from({length:NF},()=>({u:Math.random(),v:rnd(.07,.16),jr:rnd(-.25,.25),jy:rnd(-.2,.2),th:rnd(0,TAU),w:rnd(.3,.8)*(Math.random()<.5?-1:1)}));
// bulles d'ébullition
const NB=200, bubM=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.03,metalness:0,transparent:true,opacity:.34,envMapIntensity:2.2,depthWrite:false,clearcoat:1});
const bubs=new T.InstancedMesh(new T.SphereGeometry(1,12,9),bubM,NB); bubs.frustumCulled=false; bubs.renderOrder=4; scene.add(bubs);
const bb=Array.from({length:NB},()=>({a:rnd(0,TAU),r:Math.sqrt(Math.random())*1.82,y:rnd(2,4.6),v:rnd(.5,1.3),w:rnd(0,TAU)}));
// vapeur au-dessus du liquide
const NM=130, mist=points(NM,0xffffff,.8,.22,9), mp=Array.from({length:NM},()=>({s:Math.random(),a:rnd(0,TAU),r:Math.sqrt(Math.random())*1.7,v:rnd(.22,.4)}));

// ------------------------------------------------------------------ manomètre (vide)
const gc=document.createElement('canvas'); gc.width=gc.height=256; const gx=gc.getContext('2d'), gTex=new T.CanvasTexture(gc); gTex.anisotropy=4;
function drawGauge(P){ gx.clearRect(0,0,256,256); gx.fillStyle='#f4f0e6'; gx.beginPath(); gx.arc(128,128,118,0,TAU); gx.fill();
  gx.strokeStyle='#33404d'; gx.fillStyle='#233446'; gx.lineWidth=2; gx.font='bold 17px Segoe UI'; gx.textAlign='center'; gx.textBaseline='middle';
  for(let i=0;i<=20;i++){ const a=(-225+i*13.5)*Math.PI/180, big=i%5===0; gx.lineWidth=big?3:1.5; gx.beginPath(); gx.moveTo(128+Math.cos(a)*(big?84:92),128+Math.sin(a)*(big?84:92)); gx.lineTo(128+Math.cos(a)*104,128+Math.sin(a)*104); gx.stroke();
    if(big) gx.fillText((i/10).toFixed(1).replace('.',','),128+Math.cos(a)*66,128+Math.sin(a)*66); }
  gx.strokeStyle='#d9534f'; gx.lineWidth=7; gx.beginPath(); gx.arc(128,128,98,(-225+(P-.04)/2*270)*Math.PI/180,(-225+(P+.04)/2*270)*Math.PI/180); gx.stroke();
  const a=(-225+cl(P,0,2)/2*270)*Math.PI/180; gx.strokeStyle='#c0392b'; gx.lineWidth=5; gx.lineCap='round'; gx.beginPath(); gx.moveTo(128-Math.cos(a)*18,128-Math.sin(a)*18); gx.lineTo(128+Math.cos(a)*92,128+Math.sin(a)*92); gx.stroke();
  gx.fillStyle='#233446'; gx.beginPath(); gx.arc(128,128,9,0,TAU); gx.fill(); gx.font='bold 15px Segoe UI'; gx.fillText('bar abs',128,184); gx.font='bold 19px Segoe UI'; gx.fillText(P.toFixed(2).replace('.',','),128,212); gTex.needsUpdate=true; }
const gauge=new T.Group(); gauge.position.set(1.75,7.0,.45); scene.add(gauge);
gauge.add(new T.Mesh(new T.CircleGeometry(.5,48),new T.MeshBasicMaterial({map:gTex,transparent:true,toneMapped:false}))).position.z=.02;
{ const t=new T.Mesh(new T.TorusGeometry(.5,.045,12,48),steel); gauge.add(t); }
add(cyl(.03,.03,.75,8),steel,1.75,6.55,0); add(new T.BoxGeometry(.04,.05,.04),steel,1.75,6.95,.2);

// ------------------------------------------------------------------ étiquettes HTML projetées
const lbls=[[-2.45,6.2,0,'Cristalliseur','c'],[1.3,8.15,0,'Vapeur','v'],[-3.95,4.15,0,'Échangeur','h'],[CX,7.95,0,'Condenseur','k'],[5.4,3.0,0,'Condensat','r'],[2.5,1.35,0,'Vers filtration','f']]
  .map(a=>{ const e=document.createElement('div'); e.className='lv-lbl'; e.textContent=a[3]; $('#lv-lbls').appendChild(e); return {e,p:new T.Vector3(a[0],a[1],a[2])}; });

// ------------------------------------------------------------------ interaction caméra
const cam0={az:.36,el:.2}, view={az:cam0.az,el:cam0.el,mz:1}; let drag=null, idle=0;
cvs.style.touchAction='pan-y';
cvs.addEventListener('pointerdown',e=>{ drag={x:e.clientX,y:e.clientY}; cvs.setPointerCapture(e.pointerId); });
cvs.addEventListener('pointermove',e=>{ if(!drag) return; view.az-=(e.clientX-drag.x)*.006; view.el=cl(view.el+(e.clientY-drag.y)*.004,-.02,.65); drag={x:e.clientX,y:e.clientY}; idle=0; });
['pointerup','pointercancel'].forEach(n=>cvs.addEventListener(n,()=>drag=null));
cvs.addEventListener('dblclick',()=>{ view.az=cam0.az; view.el=cam0.el; });
let W=1,H=1,dist=16;
function resize(){ W=box.clientWidth; H=box.clientHeight; if(!W||!H) return; ren.setSize(W,H,false); cam.aspect=W/H; const th=Math.tan(cam.fov*Math.PI/360); dist=Math.max(5.35/th,6.35/(th*cam.aspect))*1.04; cam.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(box); resize();

// ------------------------------------------------------------------ boucle de rendu
let J=null, T0=0, chimed=true, visible=true, running=false, last=0, timeMs=0, phaseTxt='', hudAcc=0;
const hudPhase=$('#lv-phase'), hudMeas=$('#lv-meas'), steps=[...document.querySelectorAll('#lv-steps i')];
new IntersectionObserver(es=>{ visible=es[0].isIntersecting; if(visible&&!running){ running=true; last=performance.now(); requestAnimationFrame(frame); } }).observe(box);
const colA=new T.Color(0xe2cf96), colB=new T.Color(0xbf7a22), colC=new T.Color(0xa5601a), colD=new T.Color(0xdcb56e), tmp=new T.Color();
let themeSeen='';
const dummy=new T.Object3D();

function frame(now){
  if(!visible){ running=false; return; }
  requestAnimationFrame(frame);
  const dt=Math.min((now-last)/1000||0,.05); last=now; timeMs+=dt*1000; const time=timeMs/1000;
  const t=API.freezeAt!=null?API.freezeAt:T0?now-T0:99999, p1=cl(t/4500), p2=cl((t-4500)/4000), p3=cl((t-8500)/6500);
  const th=document.documentElement.dataset.theme||'light';
  if(th!==themeSeen){ themeSeen=th; const d=th==='dark'; floor.material.color.set(d?0x27323d:0xdacda9); plate.material.color.set(d?0x3b4651:0x707c88); ren.toneMappingExposure=d?.95:1.0; }
  if(!drag) idle+=dt;
  const az=view.az+(drag?0:Math.sin(time*.22)*.16*cl(idle/1.5));
  cam.position.set(tgt.x+dist*Math.sin(az)*Math.cos(view.el),tgt.y+dist*Math.sin(view.el),tgt.z+dist*Math.cos(az)*Math.cos(view.el)); cam.lookAt(tgt);

  // quantités pilotées par la simulation
  const vap=J?cl(J.flux7/1100,.35,1.9):1, mono=J?J.mono:409, Q4=J?J.Q_B4:700, Q2=J?J.Q_B2:145, D50=J?J.D50:150;
  const boil=sm(.0,.5,p2)*vap*(1-.5*p3)+.12*p1;
  const level=lerp(3.55,5.0,ez(p1))-.5*ez(p2);
  lvPlane.constant=level;
  // liquide : teinte qui se concentre puis devient laiteuse (magma)
  tmp.copy(colA).lerp(colB,ez(p1)).lerp(colC,ez(p2)*.8).lerp(colD,ez(p3)*.2); liqMat.color.copy(tmp); surf.material.color.copy(tmp).offsetHSL(0,0,.04);
  liqMat.opacity=lerp(.7,.88,ez(p1)); liqMat.emissiveIntensity=.4+.15*p2;
  surf.position.y=level; gaugeLiq.scale.y=Math.max(.001,level-2.6); gaugeLiq.position.y=2.6+(level-2.6)/2;
  recLiq.scale.y=Math.max(.001,.15+1.5*ez(p2)*Math.min(1,vap)*.9+.1*p3); recLiq.position.y=.62+recLiq.scale.y/2;
  // surface : houle + ébullition
  const sp=surf.geometry.attributes.position, amp=.012+.05*boil, sw=Math.min(1,boil+.25);
  for(let i=0,n=sp.count;i<n;i++){ const x=sBase[i*2], z=sBase[i*2+1], r2=(x*x+z*z)/(R*R);
    sp.setY(i,amp*(Math.sin(x*5.2+time*3.1)*Math.cos(z*4.4-time*2.6)+.55*Math.sin((x+z)*9.3+time*6.2)+.3*Math.sin(x*14-z*11+time*9))-.05*sw*(1-r2)+.03*r2); }
  sp.needsUpdate=true; surf.geometry.computeVertexNormals();
  // hélice + arbre
  const spin=2.2+4*Math.min(1,p1*3); prop.rotation.y+=dt*spin*2.2; blur.material.opacity=.05+.04*Math.sin(time*5);
  // blocs de trona
  for(let i=0;i<NRK;i++){ const r=rk[i], u=(t-i*230)/2700; let s=0;
    if(u>0&&u<1){ let x=-1.2+r.ox,y,z=r.oz;
      if(u<.32){ const k=u/.32; y=lerp(8.1,level+.12,k*k); s=r.s*(.9+.1*k); }
      else { const k=(u-.32)/.68; if(!r.hit){ r.hit=true; doSplash(x,level,z,timeMs); } y=level-k*(level-2.9)*.8; x+=Math.sin(k*5+i)*.25*k+k*.5; z+=Math.cos(k*4+i)*.3*k; s=r.s*Math.pow(1-k,1.3); }
      dummy.position.set(x,y,z); dummy.rotation.set(time*r.sp+i,time*r.sp*.7+i*2,time*.5); dummy.scale.setScalar(Math.max(s,1e-4)); }
    else { dummy.position.set(0,-9,0); dummy.scale.setScalar(1e-4); }
    dummy.updateMatrix(); rocks.setMatrixAt(i,dummy.matrix); }
  rocks.instanceMatrix.needsUpdate=true; if(t<100) rk.forEach(r=>r.hit=false);
  heap.visible=p1<.98; heap.scale.setScalar(1); heap.position.y=-.05*ez(p1);
  splash.forEach(s=>{ const a=(timeMs-s.t)/900; if(a<0||a>1){ s.m.visible=false; return; } s.m.scale.setScalar(1+a*7); s.m.material.opacity=.55*(1-a); });
  // bulles
  const nb=Math.floor(NB*cl(boil*1.25)); const lo=2.1;
  for(let i=0;i<NB;i++){ const b=bb[i];
    if(i<nb){ b.y+=dt*b.v*(.9+boil); if(b.y>level-.02){ b.y=rnd(lo,3.2); b.a=rnd(0,TAU); b.r=Math.sqrt(Math.random())*1.82; }
      const f=cl((b.y-lo)/(level-lo)); b.w+=dt*3; const rr=Math.min(1.9,b.r);
      dummy.position.set(Math.cos(b.a)*rr+Math.sin(b.w)*.03,b.y,Math.sin(b.a)*rr+Math.cos(b.w*1.2)*.03); dummy.scale.setScalar(.022+.042*f*f+.012*b.v); }
    else { dummy.position.set(0,-9,0); dummy.scale.setScalar(1e-4); }
    dummy.rotation.set(0,0,0); dummy.updateMatrix(); bubs.setMatrixAt(i,dummy.matrix); }
  bubs.instanceMatrix.needsUpdate=true;
  // vapeur dans la tête de cuve
  const mpA=mist.geometry.attributes.position.array, mop=cl(boil*1.5,0,1);
  mist.material.opacity=.05+.3*mop;
  for(let i=0;i<NM;i++){ const m=mp[i]; m.s+=dt*m.v*(.4+vap*.7)*(boil>.03?1:.1); if(m.s>=1){ m.s=0; m.a=rnd(0,TAU); m.r=Math.sqrt(Math.random())*1.7; }
    const k=Math.pow(m.s,1.4), x0=Math.cos(m.a)*m.r, z0=Math.sin(m.a)*m.r, ty=6.9;
    mpA[i*3]=lerp(x0,0,k)+Math.sin(m.s*9+i)*.08; mpA[i*3+1]=lerp(level,ty,m.s); mpA[i*3+2]=lerp(z0,0,k)+Math.cos(m.s*8+i)*.08; }
  mist.geometry.attributes.position.needsUpdate=true;
  // traceurs de tuyauterie
  flows.forEach(f=>{ const v=f.vis({p1,p2,p3}); f.pts.visible=v>0; if(!f.pts.visible) return; const a=f.pts.geometry.attributes.position.array, sp=f===fV?f.sp0*(.35+vap*.8):f.sp0; f.pts.material.opacity=(f===fV?.15+.3*mop:.9)*(f===fC?cl(p2*2):1)*v;
    for(let i=0;i<f.n;i++){ const q=f.path.getPointAt(Math.min(.9999,(f.off[i]+time*sp)%1)); if(!q) continue; a[i*3]=q.x; a[i*3+1]=q.y; a[i*3+2]=q.z; } f.pts.geometry.attributes.position.needsUpdate=true; });
  fA.pts.visible=fA2.pts.visible=fB.pts.visible=p1>.2;
  // fines (nucléation) + cristaux
  const fa=fines.geometry.attributes.position.array, fOp=cl(p1*.4+p2*.7)*(.55+.3*p3);
  fines.material.opacity=.1+.55*fOp*(1-.3*p3);
  for(let i=0;i<NF;i++){ const f=fp[i]; f.u+=dt*f.v; f.th+=dt*f.w; const q=loopAt(f.u), r=Math.max(.05,q[0]+f.jr*(q[0]>.9?1:.4));
    fa[i*3]=Math.cos(f.th)*r; fa[i*3+1]=Math.min(level-.1,q[1]+f.jy); fa[i*3+2]=Math.sin(f.th)*r; }
  fines.geometry.attributes.position.needsUpdate=true;
  const n=Math.round(cl(mono/2.2,90,320)*1.3), sz=cl(.5+D50/300,.65,1.5), anh=J&&J.phase==='SALT1';
  crM.color.set(anh?0xf3b3a4:0xffffff);
  for(let i=0;i<NC;i++){ const c=cp[i], g=i<n?ez((p3-c.del)/.45):0;
    if(g<=.001){ dummy.position.set(0,-9,0); dummy.scale.setScalar(1e-4); dummy.rotation.set(0,0,0); }
    else { c.u+=dt*c.v*(.8+.4*(1-p3*.3)); c.th+=dt*c.w; const q=loopAt(c.u), r=Math.max(.04,q[0]+c.jr*(q[0]>.9?1:.35));
      dummy.position.set(Math.cos(c.th)*r,Math.min(level-.12,q[1]+c.jy),Math.sin(c.th)*r);
      dummy.rotation.set(c.rx+time*.7*c.w,c.ry+time*.5,c.rz+time*.4*c.w); const k=g*sz*c.k*(.97+.03*Math.sin(time*1.3+i));
      dummy.scale.set(c.sx*k*c.sq*1.15,c.sy*k*1.9,c.sx*k*c.sq*1.15); }
    dummy.updateMatrix(); crys.setMatrixAt(i,dummy.matrix); }
  crys.instanceMatrix.needsUpdate=true;
  // lumières/échangeurs
  const hq=cl(Q4/700,0,1.6)*(.8+.2*Math.sin(time*2.4)), hq2=cl(Q2/150,0,1.6);
  hxMat.emissiveIntensity=.15+.85*hq; warm.intensity=.9*hq*sm(.3,1,p1);
  // manomètre + étiquettes
  gauge.quaternion.copy(cam.quaternion);
  lbls.forEach(l=>{ const v=l.p.clone().project(cam); l.e.style.display=v.z<1?'block':'none'; l.e.style.transform=`translate(${(v.x*.5+.5)*W}px,${(-v.y*.5+.5)*H}px) translate(-50%,-100%)`; });
  // textes (HUD)
  if(p3>0&&!chimed){ chimed=true; if(API.onPhase3) API.onPhase3(); }
  const ph=p3>0?'Phase 3 : croissance du monohydrate Na₂CO₃·H₂O':p2>0?'Phase 2 : évaporation sous vide':'Phase 1 : dissolution de la charge minérale';
  const txt=J?ph:'Cliquez sur « Exécuter la simulation »'; if(txt!==phaseTxt){ phaseTxt=txt; hudPhase.textContent=txt; }
  steps.forEach((s,i)=>{ const p=[p1,p2,p3][i]; s.style.setProperty('--p',J?(p*100).toFixed(0)+'%':'0%'); s.classList.toggle('on',J&&p>0&&p<1); s.classList.toggle('done',J&&p>=1); });
  hudAcc+=dt; if(hudAcc>.08){ hudAcc=0; if(J&&typeof fmt==='function'){
    hudMeas.innerHTML=`<div><span>Produit</span><b>${fmt(fromB('mass',G.mass,J.mono*ez(p3)))} ${G.mass}</b></div><div><span>D50</span><b>${fmt(fromB('size',G.size,J.D50*ez(p3)))} ${G.size}</b></div>`+
      `<div><span>T · P</span><b>${show('temp',J.Tb)} · ${show('press',J.P)}</b></div><div><span>Vapeur</span><b>${show('mass',J.flux7*ez(p2*1.2+p3))}</b></div>`; } else hudMeas.innerHTML=''; }
  ren.render(scene,cam);
}

drawGauge(.5);
API.play=function(j){ J=j||J; T0=performance.now(); chimed=false; if(J) drawGauge(J.P); idle=0; rk.forEach(r=>r.hit=false); cp.forEach(c=>{ c.u=Math.random(); }); };
API.update=function(j){ J=j; if(j) drawGauge(j.P); };
return API;
})();
