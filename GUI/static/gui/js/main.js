/* Logique frontend : unités dynamiques, recalcul Fetch, graphiques Chart.js, exports */
const $ = s => document.querySelector(s);

// ---- Unités : facteur vers l'unité de base (kg/h, kmol/h, bar, kW, µm) ; température gérée à part
const U = {
  mass: {'kg/h':1,'t/h':1000,'kg/s':3600,'t/jour':1000/24},
  mole: {'kmol/h':1,'mol/s':3.6},
  temp: {'°C':1,'K':1,'°F':1},
  press:{'bar':1,'atm':1.01325,'kPa':0.01,'mmHg':0.00133322},
  power:{'Gcal/h':1162.22,'kW':1,'MW':1000,'kJ/h':1/3600},
  size: {'µm':1,'mm':1000,'m':1e6}
};
const G = {mass:'kg/h',mole:'kmol/h',temp:'°C',press:'bar',power:'Gcal/h',size:'µm'};
const GLAB = {mass:'Débit massique',mole:'Débit molaire',temp:'Température',press:'Pression',power:'Puissance',size:'D50'};
const toB = (q,u,v) => q==='temp' ? (u==='K'?v-273.15:u==='°F'?(v-32)/1.8:v) : v*U[q][u];
const fromB = (q,u,b) => q==='temp' ? (u==='K'?b+273.15:u==='°F'?b*1.8+32:b) : b/U[q][u];
const fmt = x => Number(Number(x).toPrecision(6));
const show = (q,b) => fmt(fromB(q,G[q],b)) + ' ' + G[q];

// ---- Définition des champs : id, libellé, grandeur, valeur de base, min, max, pas, groupe, aide
const FIELDS = [
 {id:'F',l:'Débit massique de minerai brut',q:'mass',v:1000,min:10,max:10000,s:10,g:'A'},
 {id:'Tin',l:'Température d\'alimentation',q:'temp',v:25,min:-10,max:60,s:1,g:'A'},
 {id:'Pin',l:'Pression d\'alimentation',q:'press',v:1,min:0.5,max:5,s:0.1,g:'A'},
 {id:'W12',l:'Débit de solvant d\'appoint (Eau)',q:'mass',v:1600,min:0,max:5000,s:10,g:'A',h:'Solvant de dissolution (eau).'},
 {id:'Tdis',l:'Température de dissolution',q:'temp',v:90,min:30,max:100,s:1,g:'A'},
 {id:'effB3',l:'Efficacité de clarification (%)',v:100,min:0,max:100,s:1,g:'A'},
 {id:'Na2CO3',l:'Na₂CO₃ (%)',v:42.2,min:0,max:100,s:0.05,g:'C'},
 {id:'NaHCO3',l:'NaHCO₃ (%)',v:33.45,min:0,max:100,s:0.05,g:'C'},
 {id:'H2O',l:'H₂O (%)',v:14.85,min:0,max:100,s:0.05,g:'C'},
 {id:'NaCl',l:'NaCl (%)',v:1.0,min:0,max:100,s:0.05,g:'C'},
 {id:'Na2SO4',l:'Na₂SO₄ (%)',v:0.5,min:0,max:100,s:0.05,g:'C'},
 {id:'SiO2',l:'SiO₂ insolubles (%)',v:8.0,min:0,max:100,s:0.05,g:'C'},
 {id:'P',l:'Pression opératoire du cristalliseur',q:'press',v:0.5,min:0.1,max:2,s:0.05,g:'B'},
 {id:'Q',l:'Puissance thermique apportée (Heat Duty)',q:'power',v:0.599998*1162.22,min:0,max:3000,s:10,g:'B',duty:1},
 {id:'Ttarget',l:'Température cible de cristallisation',q:'temp',v:86,min:40,max:120,s:0.5,g:'B',tmode:1,h:'Au-delà de 100 °C : alerte de transition vers Na₂CO₃ anhydre.'},
 {id:'D50',l:'D50 visé des cristaux',q:'size',v:150,min:10,max:1000,s:5,g:'B'},
 {id:'eta',l:'Efficacité de filtration (%)',v:100,min:0,max:100,s:1,g:'B'},
 {id:'hum',l:'Humidité du gâteau (%)',v:0,min:0,max:30,s:0.5,g:'B',h:'Liquide mère entraîné dans le gâteau : réduit la pureté.'},
 {id:'dec',l:'Décomposition du bicarbonate (%)',v:91.86,min:0,max:100,s:0.5,g:'B',h:'Fraction du bicarbonate décomposée thermiquement (cas Trona : 91,86 %).'}
];
const COMP = ['Na2CO3','NaHCO3','H2O','NaCl','Na2SO4','SiO2'];
const S = {}, UN = {};   // valeurs de base et unités courantes par champ

function setNum(f){ $('#n-'+f.id).value = f.q ? fmt(fromB(f.q,UN[f.id],S[f.id])) : fmt(S[f.id]); }

function buildForm(){
  FIELDS.forEach(f=>{
    S[f.id]=f.v; UN[f.id]=f.q?G[f.q]:null;
    const d=document.createElement('div'); d.className='field'; d.id='f-'+f.id;
    d.innerHTML=`<label>${f.l}${f.h?`<span class="tip" data-tip="${f.h}">?</span>`:''}</label>
      <div class="row"><input type="number" id="n-${f.id}" step="any">${f.q?`<select id="u-${f.id}">${Object.keys(U[f.q]).map(u=>`<option>${u}</option>`).join('')}</select>`:''}</div>`;
    $('#g-'+f.g).appendChild(d);
    if(f.q) $('#u-'+f.id).value=G[f.q];
    setNum(f);
    $('#n-'+f.id).addEventListener('input',e=>{      // saisie : conversion vers l'unité de base
      const v=parseFloat(e.target.value); if(isNaN(v)) return;
      S[f.id]=f.q?toB(f.q,UN[f.id],v):v; dirty();
    });
    if(f.q) $('#u-'+f.id).addEventListener('change',e=>{ UN[f.id]=e.target.value; setNum(f); }); // conversion automatique de l'affichage
  });
  $('#mode').addEventListener('change',()=>{ modeUI(); dirty(); });
  $('#btn-norm').addEventListener('click',()=>{
    const sum=COMP.reduce((a,k)=>a+S[k],0); if(sum<=0) return;
    COMP.forEach(k=>{ S[k]=S[k]*100/sum; setNum(FIELDS.find(f=>f.id===k)); }); dirty();
  });
  modeUI();
}
function modeUI(){   // active soit la puissance, soit la température cible
  const T=$('#mode').value==='T';
  FIELDS.forEach(f=>{ if(f.duty) $('#f-'+f.id).classList.toggle('off',T); if(f.tmode) $('#f-'+f.id).classList.toggle('off',!T); });
}

// ---- Appel backend (avec temporisation)
let LAST=null, timer=null;
function setStatus(k){ const e=$('#status'); e.className='status '+k;
  e.textContent=k==='ok'?'Simulation exécutée avec succès':'Paramètres modifiés. Cliquez sur Exécuter pour actualiser.'; }
function dirty(){ setStatus('wait'); const sum=COMP.reduce((a,k)=>a+(S[k]||0),0);
  $('#sum').textContent='Σ = '+sum.toFixed(2)+' %'; $('#sum').className='badge '+(Math.abs(sum-100)<=0.01?'ok':'bad'); }
const showErr=m=>{ const e=$('#err'); e.textContent=m; e.hidden=false; };
function payload(){
  const p={mode:$('#mode').value,comp:{}};
  FIELDS.forEach(f=>{ if(COMP.includes(f.id)) p.comp[f.id]=S[f.id]; else p[f.id]=S[f.id]; });
  return p;
}
async function recalc(first){
  const sum=COMP.reduce((a,k)=>a+S[k],0), ok=Math.abs(sum-100)<=0.01;
  $('#sum').textContent='Σ = '+sum.toFixed(2)+' %'; $('#sum').className='badge '+(ok?'ok':'bad');
  if(!ok) return showErr('La somme des fractions massiques doit valoir 100 % (actuellement '+sum.toFixed(2)+' %).');
  if(FIELDS.some(f=>isNaN(S[f.id])||S[f.id]<0&&f.q!=='temp')) return showErr('Valeur négative ou invalide.');
  try{
    const r=await fetch('/simulate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload())});
    const j=await r.json(); if(!r.ok) return showErr(j.erreur);
    $('#err').hidden=true; LAST=j; render(); setStatus('ok'); playAnim(); if(!first) chime(660);
  }catch(e){ showErr('Serveur injoignable.'); }
}

// ---- Tableau de validation Aspen
const ROWS=[
 ['F','Minerai brut alimenté','kg/h',1000,'F'],
 ['T','Température du cristalliseur','°C',84.995,'Tb'],
 ['P','Pression du cristalliseur','bar',0.5,'P'],
 ['mono','Cristaux de monohydrate produits','kg/h',409.07,'mono'],
 ['monok','Cristaux de monohydrate produits (molaire)','kmol/h',3.2989,'mono_kmol'],
 ['salt1','Sel anhydre (Na₂CO₃)','kg/h',0,'salt1'],
 ['M','Masse molaire moyenne du produit','g/mol',124.004,'Mprod'],
 ['D50','Granulométrie D50','µm',150,'D50'],
 ['sio2','Insolubles éliminés','kg/h',80,'sio2'],
 ['vap','Vapeur évaporée (totale)','kg/h',1143.3,'flux7'],
 ['vapw','Dont eau évaporée','kg/h',1062.8,'V'],
 ['vapc','Dont CO₂ dégagé','kg/h',80.5,'co2'],
 ['ml','Eaux-mères résiduaires (déduit du bilan)','kg/h',967.6,'ML']
];
function buildCmp(){
  $('#cmp tbody').innerHTML=ROWS.map(r=>`<tr><td>${r[1]}</td><td>${r[2]}</td>
   <td><input type="number" step="any" id="a-${r[0]}" value="${r[3]}"></td><td id="v-${r[0]}"></td><td id="e-${r[0]}"></td><td id="s-${r[0]}"></td></tr>`).join('');
  ROWS.forEach(r=>$('#a-'+r[0]).addEventListener('input',()=>LAST&&render()));
}
const aspen=id=>{ const v=$('#a-'+id).value; return v===''?null:parseFloat(v); };

// ---- Rendu des résultats
let ch1=null,ch2=null;
function render(){
  const j=LAST;
  $('#alerts').innerHTML=j.alerts.map(a=>`<div class="alert ${a[0]}">${a[1]}</div>`).join('');
  const K=[
   ['Température du cristalliseur ('+j.phase+')',show('temp',j.Tb),j.Tb>100?'red':''],
   ['Pression du cristalliseur',show('press',j.P),''],
   ['Vapeur évaporée',show('mass',j.flux7),''],
   ['Cristaux de monohydrate produits',show('mass',j.mono),'amber'],
   ['Cristaux de monohydrate (molaire)',show('mole',j.mono_kmol),'amber'],
   ['Rendement massique / minerai',fmt(j.yield_)+' %',''],
   ['Récupération du carbonate',fmt(j.recov)+' %',''],
   ['Pureté du gâteau',fmt(j.purity)+' %',''],
   ['Énergie spécifique globale',j.energy==null?'—':fmt(j.energy)+' kWh/kg',''],
   ['Puissance thermique du cristalliseur',show('power',j.Q_B4),''],
   ['Puissance de chauffage (dissolution)',show('power',j.Q_B2),''],
   ['Sursaturation potentielle C/C*',fmt(j.sigma),'']
  ];
  $('#kpis').innerHTML=K.map(k=>`<div class="kpi ${k[2]}"><small>${k[0]}</small><b>${k[1]}</b></div>`).join('');
  const FL=[[0,'Minerai brut alimenté',j.F],[0,'Solvant d\'appoint (eau)',j.W12],[0,'Insolubles éliminés',j.sio2],[0,'Vapeur évaporée (H₂O + CO₂)',j.flux7],
            [0,'Cristaux de monohydrate (gâteau)',j.flux9],[0,'Eaux-mères résiduaires',j.ML]];
  $('#flux tbody').innerHTML=FL.map(f=>`<tr><td>${f[1]}</td><td>${show('mass',f[2])}</td></tr>`).join('')+
    `<tr><td>Entrée totale</td><td>${show('mass',j.F+j.W12)}</td></tr>
     <tr><td>Sortie totale (insolubles + vapeur + cristaux + eaux-mères)</td><td>${show('mass',j.sio2+j.flux7+j.flux9+j.ML)}</td></tr>
     <tr><td>Erreur de bilan massique global</td><td>${j.bilan_err.toFixed(2)} %</td></tr>`;
  // Comparaison
  ROWS.forEach(r=>{
    const a=aspen(r[0]), v=j[r[4]];
    $('#v-'+r[0]).textContent=fmt(v);
    let e='—',cls='';
    if(a!==null&&!isNaN(a)){
      if(a===0) e=v===0?0:null; else e=Math.abs((v-a)/a)*100;
      cls=e===null?'bad':e<5?'ok':e<15?'mid':'bad';
    }
    $('#e-'+r[0]).textContent=(e===null)?'—':(typeof e==='number'?e.toFixed(2)+' %':e);
    $('#s-'+r[0]).innerHTML=cls?`<span class="badge ${cls}">${{ok:'Validé < 5 %',mid:'Écart modéré',bad:'Hors plage'}[cls]}</span>`:'';
  });
  charts(j); window.P3D&&P3D.update(j);
}
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function themeCharts(){ Chart.defaults.color=css('--text2'); Chart.defaults.borderColor=css('--border');
  [ch1,ch2].forEach(c=>c&&c.destroy()); ch1=ch2=null; if(LAST) charts(LAST); }
function charts(j){
  const T=j.curve.T,Sv=j.curve.S, interp=t=>{ let i=T.findIndex(x=>x>=t); if(i<=0) return Sv[0]; return Sv[i-1]+(Sv[i]-Sv[i-1])*(t-T[i-1])/(T[i]-T[i-1]); };
  const mono=T.map((t,i)=>t<=100?{x:t,y:Sv[i]}:null).filter(Boolean), anh=T.map((t,i)=>t>=100?{x:t,y:Sv[i]}:null).filter(Boolean);
  const ta=aspen('T'), D=[
    {label:'Zone de stabilité du monohydrate',data:mono,borderColor:css('--crystal'),backgroundColor:css('--crystal')+'26',fill:true,showLine:true,pointRadius:0},
    {label:'Transition vers le sel anhydre',data:anh,borderColor:css('--danger'),borderDash:[6,4],showLine:true,pointRadius:0},
    {label:'Aspen Plus V14',data:ta==null?[]:[{x:ta,y:interp(ta)}],backgroundColor:css('--head'),pointStyle:'rectRot',pointRadius:9},
    {label:'Application',data:[{x:j.Tb,y:interp(j.Tb)}],backgroundColor:css('--amber'),pointRadius:8}];
  if(!ch1){
    ch1=new Chart($('#ch1'),{type:'scatter',data:{datasets:D},options:{scales:{x:{type:'linear',min:40,max:120,title:{display:true,text:'T (°C)'}},y:{title:{display:true,text:'Solubilité Na₂CO₃ (g / 100 g H₂O)'},min:44,max:50}}}});
  } else { ch1.data.datasets=D; ch1.update(); }
  const lab=['Minerai brut','Insolubles éliminés','Vapeur évaporée','Cristaux de monohydrate','Eaux-mères résiduaires'];
  const ids=['F','sio2','vap','mono','ml'], keys=['F','sio2','flux7','mono','ML'];
  const D2=[{label:'Aspen Plus V14',data:ids.map(i=>aspen(i)),backgroundColor:css('--head')},{label:'Modèle Python/NumPy',data:keys.map(k=>j[k]),backgroundColor:css('--crystal')}];
  if(!ch2){ ch2=new Chart($('#ch2'),{type:'bar',data:{labels:lab,datasets:D2},options:{scales:{y:{title:{display:true,text:'kg/h'}}}}}); }
  else { ch2.data.datasets=D2; ch2.update(); }
}

// ---- Exports
function exportCSV(){
  if(!LAST) return;
  const L=[['Rapport de bilan du simulateur de procedes'],[],['Parametre','Unite','Aspen V14','Application','Ecart relatif','Statut']];
  ROWS.forEach(r=>L.push([r[1],r[2],$('#a-'+r[0]).value,$('#v-'+r[0]).textContent,$('#e-'+r[0]).textContent,$('#s-'+r[0]).textContent]));
  L.push([],['Courant','Debit (kg/h)']);
  [['Minerai brut',LAST.F],['Solvant d appoint',LAST.W12],['Insolubles elimines',LAST.sio2],['Vapeur evaporee',LAST.flux7],['Cristaux de monohydrate',LAST.flux9],['Eaux-meres residuaires',LAST.ML]].forEach(x=>L.push(x));
  L.push([],['Rendement (%)',LAST.yield_],['Recuperation (%)',LAST.recov],['Purete (%)',LAST.purity],['Energie specifique (kWh/kg)',LAST.energy]);
  const csv='\ufeff'+L.map(r=>r.map(c=>`"${String(c??'').replace(/"/g,'""')}"`).join(';')).join('\n');
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download='bilan_trona.csv'; a.click();
}

// ---- Export PDF : rapport d'une page A4 (essentiel uniquement), mis en page par la feuille @media print
function buildReport(who){
  const j=LAST; if(!j) return false;
  const modeT=$('#mode').value==='T', n=id=>fmt(S[id]);
  const IN=[['Minerai brut',show('mass',S.F)],['Solvant d\'appoint (eau)',show('mass',S.W12)],['T dissolution',show('temp',S.Tdis)],
    ['Efficacité clarification',n('effB3')+' %'],
    modeT?['T cible de cristallisation',show('temp',S.Ttarget)]:['Puissance thermique',show('power',S.Q)],
    ['Pression opératoire',modeT?show('press',j.P):show('press',S.P)],['D50 visé',show('size',S.D50)],
    ['Filtration / humidité gâteau',n('eta')+' % / '+n('hum')+' %'],['Décomposition NaHCO₃',n('dec')+' %'],
    ['Mode de pilotage',modeT?'Température cible':'Puissance imposée']];
  const comp=COMP.map(k=>FIELDS.find(f=>f.id===k).l.replace(' (%)','').replace(' insolubles','')+' '+n(k)+' %').join(' · ');
  const kp=$('#kpis').innerHTML, fl=$('#flux').innerHTML;
  const cmp=ROWS.map(r=>`<tr><td>${r[1]}</td><td>${r[2]}</td><td>${$('#a-'+r[0]).value||'—'}</td><td>${$('#v-'+r[0]).textContent}</td><td>${$('#e-'+r[0]).textContent}</td><td>${$('#s-'+r[0]).innerHTML}</td></tr>`).join('');
  $('#report').innerHTML=`
    <div class="rp-head"><h1>Simulateur de procédés : valorisation du Trona en monohydrate</h1>
      <p>Lixiviation, évaporation et cristallisation contrôlée · Rapport de simulation</p></div>
    ${j.alerts.map(a=>`<div class="alert ${a[0]}">${a[1]}</div>`).join('')}
    <div><h2>Paramètres de simulation</h2><div class="rp-in">${IN.map(x=>`<div><small>${x[0]}</small><b>${x[1]}</b></div>`).join('')}</div>
      <p class="rp-comp"><b>Composition de la charge :</b> ${comp}</p></div>
    <div><h2>Indicateurs de performance</h2><div class="kpis">${kp}</div></div>
    <div><h2>Bilan matière par flux</h2><table>${fl}</table></div>
    <div><h2>Validation : Aspen Plus V14 (ELECNRTL) et application</h2>
      <table><thead><tr><th>Paramètre</th><th>Unité</th><th>Aspen</th><th>Application</th><th>Écart</th><th>Statut</th></tr></thead><tbody>${cmp}</tbody></table></div>
    <div class="rp-id"><div><small>Téléchargé par</small><b>${who.prenom} ${who.nom}</b></div><div><small>Date et heure du téléchargement</small><b>${who.date}</b></div><div><small>Adresse IP</small><b>${who.ip}</b></div></div>`;
  return true;
}
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function exportPDF(){   // ouvre le formulaire : nom, prénom et thème du PDF
  if(!LAST) return showErr('Exécutez d\'abord la simulation.');
  try{ $('#u-nom').value=localStorage.getItem('trona-nom')||$('#u-nom').value; $('#u-prenom').value=localStorage.getItem('trona-prenom')||$('#u-prenom').value; }catch(e){}
  $('#pdf-theme').value=document.documentElement.dataset.theme; $('#dlg-pdf').showModal();
}
async function printReport(){
  const root=document.documentElement, cur=root.dataset.theme, t=$('#pdf-theme').value;
  const nom=$('#u-nom').value.trim(), prenom=$('#u-prenom').value.trim();
  try{ localStorage.setItem('trona-nom',nom); localStorage.setItem('trona-prenom',prenom); }catch(e){}
  let ip='indisponible'; try{ ip=(await (await fetch('/api/client')).json()).ip||ip; }catch(e){}
  const who={nom:esc(nom.toUpperCase()),prenom:esc(prenom),ip:esc(ip),date:new Date().toLocaleString('fr-FR',{dateStyle:'full',timeStyle:'medium'})};
  root.dataset.theme=t; buildReport(who);
  const back=()=>{ root.dataset.theme=cur; window.removeEventListener('afterprint',back); };
  window.addEventListener('afterprint',back); window.print();
}

// ---- Initialisation
document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('.tab,.panel').forEach(x=>x.classList.remove('active'));
  b.classList.add('active'); $('#tab-'+b.dataset.tab).classList.add('active'); window.P3D&&P3D.setActive(b.dataset.tab==='3d');
}));
$('#btn-csv').addEventListener('click',exportCSV);
$('#btn-pdf').addEventListener('click',exportPDF);
$('#pdf-cancel').addEventListener('click',()=>$('#dlg-pdf').close());
$('#frm-pdf').addEventListener('submit',e=>{ e.preventDefault(); $('#dlg-pdf').close(); printReport(); });   // PDF d'une page via la boîte d'impression du navigateur


// ---- Réinitialisation aux valeurs Aspen
function resetAspen(){
  FIELDS.forEach(f=>{ S[f.id]=f.v; if(f.q){ UN[f.id]=G[f.q]; $('#u-'+f.id).value=G[f.q]; } setNum(f); });
  ROWS.forEach(r=>{ $('#a-'+r[0]).value=r[3]; }); $('#mode').value='duty'; modeUI(); dirty();
}
// ---- Thème clair / nuit (sauvegardé dans localStorage)
function applyTheme(t){
  document.documentElement.dataset.theme=t; try{localStorage.setItem('trona-theme',t)}catch(e){}
  $('#btn-theme').textContent=t==='dark'?'☀️ Mode clair':'🌙 Mode nuit'; themeCharts();
}
// ---- Ambiance sonore (Web Audio API, aucun fichier externe)
let AC=null, noiseGain=null, soundOn=false;
function startSound(){
  AC=AC||new (window.AudioContext||window.webkitAudioContext)();
  if(!noiseGain){
    const len=AC.sampleRate*4, buf=AC.createBuffer(1,len,AC.sampleRate), o=buf.getChannelData(0);
    let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;      // bruit rose (Paul Kellet)
    for(let i=0;i<len;i++){ const w=Math.random()*2-1;
      b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;
      o[i]=(b0+b1+b2+b3+b4+b5+b6+w*.5362)*.11; b6=w*.115926; }
    const src=AC.createBufferSource(); src.buffer=buf; src.loop=true;
    const lp=AC.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=500;
    noiseGain=AC.createGain(); noiseGain.gain.value=0;
    src.connect(lp); lp.connect(noiseGain); noiseGain.connect(AC.destination); src.start();
  }
  AC.resume(); noiseGain.gain.setTargetAtTime(0.05,AC.currentTime,0.6);
}
function chime(f){   // tintement cristallin : sinusoïdes harmoniques à décroissance douce
  if(!soundOn||!AC) return;
  [1,1.5,2,3].forEach((m,i)=>{ const o=AC.createOscillator(), g=AC.createGain(), t=AC.currentTime+i*0.09;
    o.type='sine'; o.frequency.value=f*m; g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(0.06/(i+1),t+0.02); g.gain.exponentialRampToValueAtTime(0.0001,t+1.8);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t+1.9); });
}
// ---- Animation « Procédé en direct » : scène 3D dans crystallizer3d.js
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), ease=x=>1-Math.pow(1-x,3), mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
function playAnim(){ window.LIVE3D&&LIVE3D.play(LAST); }
// ---- Initialisation
buildForm(); buildCmp();
if(window.LIVE3D) LIVE3D.onPhase3=()=>chime(1046);
$('#btn-run').addEventListener('click',()=>recalc(false));
$('#btn-reset').addEventListener('click',resetAspen);
$('#btn-replay').addEventListener('click',()=>LAST&&playAnim());
$('#btn-theme').addEventListener('click',()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark'));
$('#btn-sound').addEventListener('click',()=>{
  soundOn=!soundOn; $('#btn-sound').textContent=soundOn?'🔊 Son calme':'🔇 Son calme'; $('#btn-sound').setAttribute('aria-pressed',soundOn);
  if(soundOn) startSound(); else if(noiseGain) noiseGain.gain.setTargetAtTime(0,AC.currentTime,0.3);
});
document.addEventListener('keydown',e=>{ if(e.key==='Enter'&&e.target.tagName!=='BUTTON'){ e.preventDefault(); recalc(false); } });
applyTheme(document.documentElement.dataset.theme);
dirty(); recalc(true);

// ---- Fond animé : un spécimen de minéral Trona (lames cristallines dorées rayonnant d'une base rocheuse)
// se fragmente en éclats, se disperse puis se recompose, en boucle.
const bgc=$('#bg'), bx=bgc.getContext('2d'), REDUCED=matchMedia('(prefers-reduced-motion: reduce)').matches;
const PH=[['form',3200],['hold',4200],['shatter',1500],['drift',2200]], BTOT=11100;
let SPEC=null, PT=[], BT=0, BPH=-1, BW=0, BH=0, DPR=1, bgLast=0, bgTimer=null;
const wrapA=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
function bgBuild(){
  DPR=Math.min(window.devicePixelRatio||1,2); BW=innerWidth; BH=innerHeight; bgc.width=BW*DPR; bgc.height=BH*DPR;
  const W=Math.min(BW*0.7,BH*1.25), H=W*0.8, cx0=BW/2, by=BH*0.5+H*0.38;
  const off=document.createElement('canvas'); off.width=BW; off.height=BH; const o=off.getContext('2d');
  let sd=7; const rnd=()=>{ sd=sd+0x6D2B79F5|0; let t=Math.imul(sd^sd>>>15,1|sd); t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296; };
  // roche-mère texturée (gris-brun) avec grains
  const rock=(cx,cy,rx,ry,c)=>{ o.fillStyle=c; o.beginPath(); for(let k=0;k<12;k++){ const t=k/12*6.283, r=.8+rnd()*.35; o[k?'lineTo':'moveTo'](cx+Math.cos(t)*rx*r,cy+Math.sin(t)*ry*r); } o.closePath(); o.fill(); };
  ['#5b4a3a','#6f5a44','#7d6850','#4e4033','#85705a','#665240'].forEach(c=>rock(cx0+(rnd()-.5)*W*.3,by+(rnd()-.5)*H*.04,W*(.16+rnd()*.14),H*(.06+rnd()*.05),c));
  for(let k=0;k<320;k++){ const g=70+rnd()*80|0; o.fillStyle=`rgba(${g+20},${g},${g-20},.55)`; o.fillRect(cx0+(rnd()-.5)*W*.52,by+(rnd()-.5)*H*.13,2+rnd()*4,2+rnd()*3); }
  // lames de trona : dégradé transversal, arêtes sombres, stries et arête centrale claire
  const BASES=[['#7a4d1e','#b9772f','#e6bb74'],['#8c5a24','#c98a3e','#f1d08e'],['#a9793a','#dcae62','#f7e8c4'],['#6d4a2a','#a8742f','#d9b076']];
  const blade=(x,y,ang,L,w)=>{ const bs=BASES[Math.floor(rnd()*BASES.length)]; o.save(); o.translate(x,y); o.rotate(ang);
    const g=o.createLinearGradient(-w,0,w,0); g.addColorStop(0,bs[0]); g.addColorStop(.4,bs[1]); g.addColorStop(.65,bs[2]); g.addColorStop(1,bs[1]);
    o.fillStyle=g; o.beginPath(); o.moveTo(-w,0); o.lineTo(-w*.95,-L*.78); o.lineTo(-w*.35,-L*.97); o.lineTo(w*.3,-L); o.lineTo(w*.95,-L*.8); o.lineTo(w,0); o.closePath(); o.fill();
    o.strokeStyle='rgba(70,40,12,.45)'; o.lineWidth=1.2; o.stroke(); o.lineWidth=.8;
    for(let s2=-2;s2<=2;s2++){ o.strokeStyle=`rgba(255,244,214,${.12+rnd()*.15})`; o.beginPath(); o.moveTo(s2*w*.38,-L*.02); o.lineTo(s2*w*.34,-L*(.7+rnd()*.25)); o.stroke(); }
    o.restore(); };
  for(let k=0;k<34;k++){ const f=k/33, c=1-Math.abs(f-.5)*.9;
    blade(cx0+(f-.5)*W*.35,by-H*.02,(f-.5)*2.5+(rnd()-.5)*.15,H*(.35+.5*c*rnd()+.15),W*(.018+rnd()*.022)); }
  for(let k=0;k<30;k++){ const f=rnd(); blade(cx0+(f-.5)*W*.5,by+rnd()*H*.04,(rnd()-.5)*3,H*(.12+rnd()*.2),W*(.012+rnd()*.015)); }
  ['#6f5a44','#5b4a3a','#7d6850'].forEach(c=>rock(cx0+(rnd()-.5)*W*.3,by+H*.03,W*(.1+rnd()*.1),H*(.03+rnd()*.03),c));
  SPEC=off;
  // échantillonnage : chaque pixel retenu devient un éclat de cristal de même couleur
  const d=o.getImageData(0,0,BW,BH).data; let step=Math.max(5,Math.round(W/170));
  do{ PT=[]; for(let y=0;y<BH;y+=step) for(let x=0;x<BW;x+=step){ const i=(y*BW+x)*4; if(d[i+3]>128){
      const a=Math.random()*6.283;
      PT.push({hx:x,hy:y,x:Math.random()*BW,y:Math.random()*BH,x0:0,y0:0,s:step*(.55+Math.random()*.4),rot:Math.random()*6,r0:0,
        hr:Math.atan2(y-by,x-cx0)-Math.PI/2,vr:(Math.random()-.5)*.12,ang:a,dist:120+Math.random()*420,
        dx:(Math.random()-.5)*140,dy:(Math.random()-.5)*140,del:x/BW*.4,c:`rgb(${d[i]},${d[i+1]},${d[i+2]})`}); } }
    step++; } while(PT.length>4200);
  BT=0; BPH=-1;
}
function shatterSound(){      // craquement de verre doux + éclats cristallins
  if(!soundOn||!AC) return;
  const n=Math.floor(AC.sampleRate*0.5), b=AC.createBuffer(1,n,AC.sampleRate), dd=b.getChannelData(0);
  for(let i=0;i<n;i++) dd[i]=(Math.random()*2-1)*Math.pow(1-i/n,3);
  const s=AC.createBufferSource(), f=AC.createBiquadFilter(), g=AC.createGain();
  s.buffer=b; f.type='bandpass'; f.frequency.value=3500; g.gain.value=0.05; s.connect(f); f.connect(g); g.connect(AC.destination); s.start();
  [1319,1568,1760,2093,2349,2637].forEach(fr=>{ const t=AC.currentTime+Math.random()*0.9, o=AC.createOscillator(), gg=AC.createGain();
    o.type='sine'; o.frequency.value=fr; gg.gain.setValueAtTime(0.0001,t); gg.gain.linearRampToValueAtTime(0.02,t+0.01);
    gg.gain.exponentialRampToValueAtTime(0.0001,t+1.1); o.connect(gg); gg.connect(AC.destination); o.start(t); o.stop(t+1.2); });
}
function bgFrame(now){
  const dt=Math.min(now-(bgLast||now),50); bgLast=now; BT=(BT+dt)%BTOT;
  let a=0, i=0, p=0; if(REDUCED){ i=1; p=.5; } else { for(;i<PH.length;i++){ if(BT<a+PH[i][1]){ p=(BT-a)/PH[i][1]; break; } a+=PH[i][1]; } }
  if(i!==BPH){ BPH=i; PT.forEach(q=>{ q.x0=q.x; q.y0=q.y; q.r0=q.hr+wrapA(q.rot-q.hr); });
    if(!REDUCED){ if(PH[i][0]==='shatter') shatterSound(); if(PH[i][0]==='hold') chime(587); } }
  const ph=PH[i][0];
  PT.forEach((q,k)=>{
    if(ph==='form'){ const e=ease(clamp((p-q.del)/.6)); q.x=q.x0+(q.hx-q.x0)*e; q.y=q.y0+(q.hy-q.y0)*e; q.rot=q.r0+(q.hr-q.r0)*e; }
    else if(ph==='hold'){ const j=REDUCED?0:1.2; q.x=q.hx+Math.sin(BT/400+k)*j; q.y=q.hy+Math.cos(BT/500+k)*j; q.rot=q.hr; }
    else if(ph==='shatter'){ const e=ease(p); q.x=q.x0+Math.cos(q.ang)*q.dist*e; q.y=q.y0+Math.sin(q.ang)*q.dist*e+60*p*p; q.rot+=q.vr; }
    else { const e=ease(p); q.x=q.x0+q.dx*e+Math.sin(BT/700+k)*3; q.y=q.y0+q.dy*e+Math.cos(BT/800+k)*3; q.rot+=q.vr*.3; }
  });
  bx.setTransform(1,0,0,1,0,0); bx.clearRect(0,0,bgc.width,bgc.height);
  const dk=document.documentElement.dataset.theme==='dark';
  const al=REDUCED?.9:ph==='form'?(p>.6?(p-.6)/.4*.9:0):ph==='hold'?.9:ph==='shatter'?(p<.3?(1-p/.3)*.9:0):0;   // fondu vers la tswira détaillée
  if(SPEC&&al>0){ bx.setTransform(DPR,0,0,DPR,0,0); bx.globalAlpha=al*(dk?.85:.7); bx.drawImage(SPEC,0,0); }
  bx.globalAlpha=(dk?.8:.6)*(1-al*.6);
  PT.forEach(q=>{ const c=Math.cos(q.rot)*DPR, s=Math.sin(q.rot)*DPR; bx.setTransform(c,s,-s,c,q.x*DPR,q.y*DPR);
    bx.fillStyle=q.c; bx.beginPath(); bx.moveTo(0,-q.s); bx.lineTo(q.s*.5,0); bx.lineTo(0,q.s); bx.lineTo(-q.s*.5,0); bx.closePath(); bx.fill(); });
  requestAnimationFrame(bgFrame);
}
window.addEventListener('resize',()=>{ clearTimeout(bgTimer); bgTimer=setTimeout(bgBuild,200); });
bgBuild(); requestAnimationFrame(bgFrame);
