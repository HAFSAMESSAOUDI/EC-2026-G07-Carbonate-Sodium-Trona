/* Procédé 3D (Three.js r128) : mélangeur, chauffage, clarification, cristalliseur évaporatif, filtre.
   Géométrie procédurale, flux animés, cristaux pilotés par les résultats de la simulation. */
window.P3D=(function(){
if(!window.THREE) return {update(){},setActive(){}};
const T=THREE, $=s=>document.querySelector(s), cl=(x,a,b)=>Math.min(b,Math.max(a,x)), ez=x=>1-Math.pow(1-cl(x,0,1),3);
let built=false, running=false, scene,cam,ren,box,cvs,ground,grid,hemi,theme='',J=null,time=0,growT=0,prev=0,auto=true,drag=null,W=1,H=1;
const sph={t:.45,p:1.2,r:36}, tgt=new T.Vector3(0,3.6,0), flows=[], labs=[], dm=new T.Object3D();
let cry,cake,crM,heapB,heapC,bub,bubA,plume,plumeA,chunks,chunkP,stir,drum,rake,coilM,hxM;

function pathOf(pts){ const p=new T.CurvePath(); for(let i=0;i<pts.length-1;i++) p.add(new T.LineCurve3(new T.Vector3(...pts[i]),new T.Vector3(...pts[i+1]))); return p; }
const heap=(n,rad,y0,hg)=>Array.from({length:n},()=>{ const r=Math.sqrt(Math.random())*rad,a=Math.random()*6.283;
  return {x:Math.cos(a)*r,z:Math.sin(a)*r,y:y0+(1-r/rad)*hg*Math.random()+Math.random()*.12,rx:Math.random()*3,ry:Math.random()*3,rz:Math.random()*3,s:.7+Math.random()*.6}; });
function setInst(m,pts,n,k){ for(let i=0;i<n;i++){ const q=pts[i]; dm.position.set(q.x,q.y,q.z); dm.rotation.set(q.rx,q.ry,q.rz); dm.scale.setScalar(q.s*k); dm.updateMatrix(); m.setMatrixAt(i,dm.matrix); }
  m.count=n; m.instanceMatrix.needsUpdate=true; }

function build(){
  box=$('#s3d'); cvs=$('#c3d');
  ren=new T.WebGLRenderer({canvas:cvs,antialias:true,alpha:true}); ren.setPixelRatio(Math.min(devicePixelRatio||1,2)); ren.shadowMap.enabled=true;
  scene=new T.Scene(); cam=new T.PerspectiveCamera(42,1,.1,250);
  hemi=new T.HemisphereLight(0xfff3dc,0x6b5a45,.85); scene.add(hemi);
  const dl=new T.DirectionalLight(0xffe2b0,.9); dl.position.set(14,26,16); dl.castShadow=true; dl.shadow.mapSize.set(1024,1024);
  Object.assign(dl.shadow.camera,{left:-30,right:30,top:22,bottom:-22,far:90}); scene.add(dl);
  const pl=new T.PointLight(0xe5a958,.6,45); pl.position.set(5,7,7); scene.add(pl);
  const steel=new T.MeshStandardMaterial({color:0x9fb0bf,metalness:.45,roughness:.4}), light=new T.MeshStandardMaterial({color:0xc9d3dc,metalness:.4,roughness:.35});
  const glass=new T.MeshPhysicalMaterial({color:0xd8eef0,transparent:true,opacity:.2,roughness:.05,metalness:0,depthWrite:false,side:T.DoubleSide});
  const pipeM=new T.MeshStandardMaterial({color:0xb7c3ce,metalness:.5,roughness:.35,transparent:true,opacity:.38,depthWrite:false});
  const mesh=(g,m,x,y,z,sh=true)=>{ const o=new T.Mesh(g,m); o.position.set(x,y,z); o.castShadow=sh; o.receiveShadow=true; scene.add(o); return o; };
  const liq=(x,y,h,r,c,op)=>mesh(new T.CylinderGeometry(r,r,h,36),new T.MeshStandardMaterial({color:c,transparent:true,opacity:op,roughness:.2,depthWrite:false}),x,y,0,false);
  ground=mesh(new T.CircleGeometry(48,64).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0xe9dfc8,roughness:1}),0,0,0,false);
  mesh(new T.BoxGeometry(38,.3,12),new T.MeshStandardMaterial({color:0x56626e,roughness:.8}),0,.15,0);
  function tank(x,y0,h,r,coneH,z=0){
    const g=new T.Group(); g.position.set(x,0,z); scene.add(g);
    const b=new T.Mesh(new T.CylinderGeometry(r,r,h,40,1,true),glass); b.position.y=y0+h/2; g.add(b);
    if(coneH){ const c=new T.Mesh(new T.ConeGeometry(r,coneH,40,1,true),glass); c.rotation.x=Math.PI; c.position.y=y0-coneH/2; g.add(c); }
    [y0,y0+h].forEach(y=>{ const t=new T.Mesh(new T.TorusGeometry(r,.07,8,48),steel); t.rotation.x=Math.PI/2; t.position.y=y; t.castShadow=true; g.add(t); });
    for(let k=0;k<4;k++){ const a=k*Math.PI/2+Math.PI/4, lg=new T.Mesh(new T.CylinderGeometry(.08,.08,y0-.3,8),steel); lg.position.set(Math.cos(a)*r*.85,(y0+.3)/2,Math.sin(a)*r*.85); lg.castShadow=true; g.add(lg); }
    return g; }
  // --- mélangeur-dissolveur + trémie de minerai
  tank(-13,1.6,3,1.8,1.2); liq(-13,2.7,2.2,1.7,0xd9a24f,.6);
  mesh(new T.CylinderGeometry(.06,.06,3.4,10),steel,-13,3.3,0);
  const hop=mesh(new T.CylinderGeometry(1.5,.5,1.4,30,1,true),glass,-13,5.9,0,false);
  const mixB=mesh(new T.BoxGeometry(1.6,.08,.3),steel,-13,2.4,0); stir0=mixB;
  chunkP=Array.from({length:36},(_,i)=>({p:i/36,x:(Math.random()-.5)*1.2,z:(Math.random()-.5)*1.2}));
  chunks=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({color:0xc98a3e,flatShading:true,roughness:.6}),36); chunks.castShadow=true; scene.add(chunks);
  // --- chauffage de dissolution (échangeur à serpentin)
  const sh=mesh(new T.CylinderGeometry(.95,.95,3.2,32,1,true),glass,-8,2.4,0,false); sh.rotation.z=Math.PI/2;
  [-1.6,1.6].forEach(dx=>{ const c=mesh(new T.CylinderGeometry(.97,.97,.15,32),steel,-8+dx,2.4,0); c.rotation.z=Math.PI/2; });
  [-9,-7].forEach(x=>mesh(new T.BoxGeometry(.4,1.2,1.2),steel,x,.9,0));
  coilM=new T.MeshStandardMaterial({color:0xe5a958,emissive:0xff8a2a,emissiveIntensity:.5});
  const hp=[]; for(let i=0;i<=120;i++){ const u=i/120,a=u*Math.PI*10; hp.push(new T.Vector3(-1.35+2.7*u,Math.cos(a)*.5,Math.sin(a)*.5)); }
  mesh(new T.TubeGeometry(new T.CatmullRomCurve3(hp),160,.07,8),coilM,-8,2.4,0,false);
  // --- clarification
  tank(-2.5,1.4,2.4,2,1.2); liq(-2.5,2.4,2,1.9,0xe3c07a,.35);
  rake=new T.Group(); rake.position.set(-2.5,1.8,0); scene.add(rake);
  rake.add(new T.Mesh(new T.CylinderGeometry(.05,.05,1.6,8),steel)); const arm=new T.Mesh(new T.BoxGeometry(3.4,.06,.2),steel); arm.position.y=-.7; rake.add(arm);
  // --- échangeur de chaleur du cristalliseur (puissance thermique)
  hxM=new T.MeshStandardMaterial({color:0xe5a958,emissive:0xff8a2a,emissiveIntensity:.4});
  const hx=mesh(new T.CylinderGeometry(.6,.6,2,32),light,1.2,2.4,0); hx.rotation.z=Math.PI/2;
  [-.6,0,.6].forEach(dx=>{ const t=mesh(new T.TorusGeometry(.63,.06,8,32),hxM,1.2+dx,2.4,0,false); t.rotation.y=Math.PI/2; });
  [.6,1.8].forEach(x=>mesh(new T.BoxGeometry(.3,1.5,.9),steel,x,.95,0));
  // --- cristalliseur évaporatif sous vide
  tank(5,1.2,5.4,2.1,1.0); liq(5,3.1,3.8,2,0xd9a24f,.5);
  mesh(new T.SphereGeometry(2.1,40,20,0,Math.PI*2,0,Math.PI/2),glass,5,6.6,0,false);
  stir=new T.Group(); stir.position.set(5,0,0); scene.add(stir);
  const sf=new T.Mesh(new T.CylinderGeometry(.07,.07,6,10),steel); sf.position.y=4.5; stir.add(sf);
  [0,1.57].forEach(r=>{ const bl=new T.Mesh(new T.BoxGeometry(2.6,.1,.35),steel); bl.position.y=1.8; bl.rotation.y=r; stir.add(bl); });
  crM=new T.MeshStandardMaterial({color:0xfff4dc,roughness:.25,metalness:.1,emissive:0x3a2c10});
  heapB=heap(300,1.7,1.25,.9); cry=new T.InstancedMesh(new T.CylinderGeometry(.1,.1,.55,6),crM,300); cry.position.set(5,0,0); cry.castShadow=true; scene.add(cry);
  bubA=Array.from({length:140},()=>{ const a=Math.random()*6.283,r=Math.sqrt(Math.random())*1.8; return {x:5+Math.cos(a)*r,y:1.5+Math.random()*3.6,z:Math.sin(a)*r,v:.6+Math.random()}; });
  bub=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(140*3),3)),new T.PointsMaterial({color:0xffffff,size:.13,transparent:true,opacity:.8,depthWrite:false})); bub.frustumCulled=false; scene.add(bub);
  plumeA=Array.from({length:90},()=>({a:Math.random(),j:Math.random()-.5,k:Math.random()-.5}));
  plume=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(90*3),3)),new T.PointsMaterial({color:0xffffff,size:.45,transparent:true,opacity:.35,depthWrite:false})); plume.frustumCulled=false; scene.add(plume);
  // --- filtre rotatif à tambour + bac à gâteau + bacs auxiliaires
  mesh(new T.BoxGeometry(3.4,1,3.2),steel,12.5,1,0);
  drum=new T.Group(); drum.position.set(12.5,2.5,0); scene.add(drum);
  const dc=new T.Mesh(new T.CylinderGeometry(1.4,1.4,2.8,40).rotateX(Math.PI/2),light); dc.castShadow=true; drum.add(dc);
  for(let k=0;k<16;k++){ const a=k/16*Math.PI*2, s=new T.Mesh(new T.BoxGeometry(.15,.12,2.7),steel); s.position.set(Math.cos(a)*1.4,Math.sin(a)*1.4,0); s.rotation.z=a; drum.add(s); }
  mesh(new T.BoxGeometry(1.8,.15,1.4),steel,14.7,1.7,0).rotation.z=-.5;
  mesh(new T.CylinderGeometry(1,1,1,32,1,true),glass,15.6,.8,0,false); mesh(new T.CylinderGeometry(1,1,.1,32),steel,15.6,.3,0);
  heapC=heap(200,.85,.35,.7); cake=new T.InstancedMesh(new T.CylinderGeometry(.1,.1,.55,6),crM,200); cake.position.set(15.6,0,0); scene.add(cake);
  tank(12.5,.3,1.6,1.2,0,5.2); liq(12.5,1.0,1.2,1.1,0xd8a860,.6).position.z=5.2;
  tank(-2.5,.3,1.6,1.1,0,5.2); liq(-2.5,1.0,1.2,1.0,0x6b4a2a,.7).position.z=5.2;
  // --- tuyauteries et flux animés
  const pipe=(pts,col,n,sz,sp)=>{ const p=pathOf(pts); const m=new T.Mesh(new T.TubeGeometry(p,48*(pts.length-1),.2,10,false),pipeM); scene.add(m);
    const g=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));
    const pt=new T.Points(g,new T.PointsMaterial({color:col,size:sz,transparent:true,opacity:.95,depthWrite:false})); pt.frustumCulled=false; scene.add(pt);
    flows.push({path:p,pts:pt,n,sp,off:Array.from({length:n},(_,i)=>i/n)}); };
  pipe([[-17,4.2,2.6],[-13,4.2,2.6],[-13,4.2,1.2]],0x4aa8d8,16,.22,.12);
  pipe([[-11.2,2.4,0],[-9.5,2.4,0]],0xe0a050,8,.2,.2);
  pipe([[-6.5,2.4,0],[-4.5,2.4,0]],0xe0a050,8,.2,.2);
  pipe([[-2.5,.35,0],[-2.5,.35,4.1]],0x6b4a2a,10,.22,.15);
  pipe([[-.5,2.4,0],[.2,2.4,0]],0xe3c07a,6,.2,.2);
  pipe([[2.2,2.4,0],[2.9,2.4,0]],0xe3c07a,6,.2,.2);
  pipe([[5,8.7,0],[5,10,0],[8,10,0]],0xffffff,18,.3,.12);
  pipe([[6.4,.9,0],[10.8,.9,0]],0xf3e6c6,14,.22,.15);
  pipe([[12.5,.6,1.6],[12.5,.6,4.1]],0xd8a860,10,.2,.15);
  pipe([[14,2.1,0],[15.4,1.0,0]],0xfff4dc,8,.2,.4);
  // --- étiquettes dynamiques (HTML projeté)
  [[-13,7.2,0],[-8,4.6,0],[-2.5,4.8,0],[5,9.6,0],[12.5,4.6,0],[8,11,0]].forEach(a=>{ const el=document.createElement('div'); el.className='lbl3d'; $('#l3d').appendChild(el); labs.push({el,a:new T.Vector3(...a)}); });
  // --- interactions : rotation, zoom, réinitialisation
  cvs.style.touchAction='none';
  cvs.addEventListener('pointerdown',e=>{ drag={x:e.clientX,y:e.clientY}; cvs.setPointerCapture(e.pointerId); });
  cvs.addEventListener('pointermove',e=>{ if(!drag) return; sph.t-=(e.clientX-drag.x)*.006; sph.p=cl(sph.p-(e.clientY-drag.y)*.005,.25,1.5); drag={x:e.clientX,y:e.clientY}; });
  cvs.addEventListener('pointerup',()=>drag=null);
  cvs.addEventListener('wheel',e=>{ e.preventDefault(); sph.r=cl(sph.r*(1+e.deltaY*.001),14,62); },{passive:false});
  $('#b3auto').addEventListener('click',e=>{ auto=!auto; e.target.setAttribute('aria-pressed',auto); });
  $('#b3reset').addEventListener('click',()=>{ sph.t=.45; sph.p=1.2; sph.r=36; });
  built=true; setLabels();
}
let stir0;
function setLabels(){
  const L=(i,t)=>{ labs[i].el.innerHTML=t; };
  if(!J){ ['Mélangeur-dissolveur','Chauffage de dissolution','Clarification','Cristalliseur évaporatif','Filtration','Vapeur évaporée'].forEach((n,i)=>L(i,`<b>${n}</b>`)); return; }
  L(0,`<b>Mélangeur-dissolveur</b>Minerai ${show('mass',J.F)}<br>Solvant ${show('mass',J.W12)}`);
  L(1,`<b>Chauffage de dissolution</b>${show('temp',S.Tdis)} · ${show('power',J.Q_B2)}`);
  L(2,`<b>Clarification</b>Insolubles ${show('mass',J.sio2)}`);
  L(3,`<b>Cristalliseur évaporatif</b>${show('temp',J.Tb)} · ${show('press',J.P)}<br>Cristaux ${show('mass',J.mono)} · D50 ${show('size',J.D50)}`);
  L(4,`<b>Filtration</b>Gâteau ${show('mass',J.flux9)}<br>Eaux-mères ${show('mass',J.ML)}`);
  L(5,`<b>Vapeur évaporée</b>${show('mass',J.flux7)}`);
}
function applyTheme(th){
  theme=th; const d=th==='dark'; ground.material.color.set(d?0x141d26:0xe9dfc8); hemi.intensity=d?.55:.85;
  if(grid) scene.remove(grid); grid=new T.GridHelper(96,48,d?0x2a3744:0xc9b894,d?0x1d2832:0xd9cba9); grid.position.y=.02; scene.add(grid);
}
function resize(){ W=box.clientWidth; H=box.clientHeight; if(!W||!H) return; ren.setSize(W,H,false); cam.aspect=W/H; cam.updateProjectionMatrix(); }
function frame(now){
  if(!running) return; requestAnimationFrame(frame);
  const dt=Math.min((now-prev)/1000||0,.05); prev=now; time+=dt; growT+=dt;
  const th=document.documentElement.dataset.theme; if(th!==theme) applyTheme(th);
  if(auto&&!drag) sph.t+=dt*.08;
  cam.position.set(tgt.x+sph.r*Math.sin(sph.p)*Math.sin(sph.t),tgt.y+sph.r*Math.cos(sph.p),tgt.z+sph.r*Math.sin(sph.p)*Math.cos(sph.t)); cam.lookAt(tgt);
  const vr=J?cl(J.flux7/1100,.4,2):1, mono=J?J.mono:409, Q4=J?J.Q_B4:700, Q2=J?J.Q_B2:145, D=J?J.D50:150;
  flows.forEach(f=>{ const a=f.pts.geometry.attributes.position.array; for(let i=0;i<f.n;i++){ const p=f.path.getPointAt(Math.min(.9999,(f.off[i]+time*f.sp)%1)); if(!p) continue; a[i*3]=p.x; a[i*3+1]=p.y; a[i*3+2]=p.z; } f.pts.geometry.attributes.position.needsUpdate=true; });
  stir.rotation.y+=dt*3; rake.rotation.y+=dt*.6; drum.rotation.z+=dt*.5; stir0.rotation.y+=dt*3;
  chunkP.forEach((c,i)=>{ const u=(time*.5+c.p)%1; dm.position.set(-13+c.x,9-u*4,c.z); dm.rotation.set(time+i,time*.7+i,0); dm.scale.setScalar(.35*(u>.8?(1-u)/.2:1)); dm.updateMatrix(); chunks.setMatrixAt(i,dm.matrix); }); chunks.instanceMatrix.needsUpdate=true;
  const ba=bub.geometry.attributes.position.array; bubA.forEach((b,i)=>{ b.y+=dt*b.v*vr*1.1; if(b.y>5.1) b.y=1.5; ba[i*3]=b.x; ba[i*3+1]=b.y; ba[i*3+2]=b.z; }); bub.geometry.attributes.position.needsUpdate=true;
  const pa=plume.geometry.attributes.position.array; plumeA.forEach((p,i)=>{ p.a=(p.a+dt*.25*vr)%1; pa[i*3]=8+p.a*2.5+p.j*p.a*2; pa[i*3+1]=10+p.a*3.5; pa[i*3+2]=p.k*p.a*2.5; }); plume.geometry.attributes.position.needsUpdate=true;
  const n=Math.round(cl(mono/2.2,60,300)), k=cl(.5+D/300,.6,1.4)*ez(growT/6), br=.95+.05*Math.sin(time);
  setInst(cry,heapB,n,k*br); setInst(cake,heapC,Math.round(n*.65),k*.9*br);
  coilM.emissiveIntensity=.25+.5*cl(Q2/150,0,1.5)*(.75+.25*Math.sin(time*3)); hxM.emissiveIntensity=.2+.6*cl(Q4/700,0,1.5)*(.75+.25*Math.sin(time*2.4));
  labs.forEach(l=>{ const v=l.a.clone().project(cam); l.el.style.display=v.z<1?'block':'none'; l.el.style.transform=`translate(${(v.x*.5+.5)*W}px,${(-v.y*.5+.5)*H}px) translate(-50%,-100%)`; });
  ren.render(scene,cam);
}
window.addEventListener('resize',()=>{ if(built&&running) resize(); });
return {
  update(j){ J=j; growT=0; if(!built) return; setLabels(); crM.color.set(j.phase==='SALT1'?0xf0a090:0xfff4dc); },
  setActive(on){ if(on&&!running){ if(!built) build(); running=true; resize(); prev=performance.now(); requestAnimationFrame(frame); } else if(!on) running=false; }
};
})();
if(typeof LAST!=='undefined'&&LAST) P3D.update(LAST);
