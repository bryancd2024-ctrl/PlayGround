import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const canvas = document.querySelector('#world');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91aeb1);
scene.fog = new THREE.FogExp2(0x91aeb1, 0.006);
const camera = new THREE.PerspectiveCamera(56, innerWidth/innerHeight, 0.1, 700);

const clock = new THREE.Clock();
const keys = new Set();
let joy = {x:0,y:0}, cameraYaw = 0.55, cameraPitch = 0;
let walkCycle = 0, velocityY = 0, onGround = true, isDriving = false;
let worldTime = 6.7, weather = 0, questStage = 0, collected = 0;

const sun = new THREE.DirectionalLight(0xfff0d1, 2.6);
sun.position.set(-90,110,-40); sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048); sun.shadow.camera.left=-180; sun.shadow.camera.right=180; sun.shadow.camera.top=180; sun.shadow.camera.bottom=-180;
scene.add(sun); scene.add(new THREE.HemisphereLight(0xcce7df,0x3d4a32,.9));

function heightAt(x,z){
  const coast = 0;
  const hills = 12*Math.sin(x*.018)*Math.cos(z*.016)+5*Math.sin(z*.035+x*.012);
  const island = 18*Math.exp(-((x+145)**2+(z-20)**2)/26000);
  const mountains = 38*Math.exp(-((x-135)**2+(z+90)**2)/22000);
  return Math.max(coast,hills+island+mountains);
}

function makeTerrain(){
  const geo = new THREE.PlaneGeometry(520,520,100,100);
  geo.rotateX(-Math.PI/2);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++) p.setY(i,heightAt(p.getX(i),p.getZ(i)));
  geo.computeVertexNormals();
  const mat=new THREE.MeshStandardMaterial({color:0x6f8061,roughness:.92});
  const mesh=new THREE.Mesh(geo,mat); mesh.receiveShadow=true; mesh.castShadow=true; scene.add(mesh);
}
makeTerrain();

const water=new THREE.Mesh(new THREE.PlaneGeometry(700,700),new THREE.MeshPhysicalMaterial({color:0x315e66,roughness:.18,metalness:.05,transparent:true,opacity:.84}));
water.rotation.x=-Math.PI/2; water.position.y=-1.5; scene.add(water);

const player=new THREE.Group(); scene.add(player);
const bodyMat=new THREE.MeshStandardMaterial({color:0xded8c4,roughness:.55});
const skinMat=new THREE.MeshStandardMaterial({color:0x986c50,roughness:.7});
const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.42,.9,5,10),bodyMat); torso.position.y=1.8; torso.castShadow=true; player.add(torso);
const head=new THREE.Mesh(new THREE.SphereGeometry(.36,18,12),skinMat); head.position.y=2.85; head.castShadow=true; player.add(head);
const hair=new THREE.Mesh(new THREE.SphereGeometry(.38,16,8,0,Math.PI*2,0,Math.PI*.48),new THREE.MeshStandardMaterial({color:0x33261e})); hair.position.y=2.98; player.add(hair);
const limbs=[];
for(const side of [-1,1]){const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.72,4,8),new THREE.MeshStandardMaterial({color:0x263f3a}));leg.position.set(side*.22,.8,0);leg.castShadow=true;player.add(leg);limbs.push(leg);}
player.position.set(0,heightAt(0,0),25);

function makeTree(x,z,s=1){
  const g=new THREE.Group();
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12*s,.22*s,2.4*s,7),new THREE.MeshStandardMaterial({color:0x514232,roughness:1}));trunk.position.y=1.2*s;trunk.castShadow=true;g.add(trunk);
  const crownMat=new THREE.MeshStandardMaterial({color:0x496d4c,roughness:.9});
  for(let i=0;i<3;i++){const crown=new THREE.Mesh(new THREE.ConeGeometry((1.1-i*.18)*s,2*s,8),crownMat);crown.position.y=(2+i*1.0)*s;crown.castShadow=true;g.add(crown);}
  g.position.set(x,heightAt(x,z),z);scene.add(g);return g;
}
for(let i=0;i<160;i++){const x=(Math.random()-.5)*430,z=(Math.random()-.5)*430;if(Math.abs(x)<24&&Math.abs(z)<20)continue;makeTree(x,z,.65+Math.random()*.55);}

function makeBuilding(x,z,w,d,h,color){
  const g=new THREE.Group();
  const base=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.85}));base.position.y=h/2;base.castShadow=true;base.receiveShadow=true;g.add(base);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*.72,h*.55,4),new THREE.MeshStandardMaterial({color:0x66483a,roughness:.9}));roof.position.y=h+h*.2;roof.rotation.y=Math.PI/4;roof.castShadow=true;g.add(roof);
  g.position.set(x,heightAt(x,z),z);scene.add(g);return g;
}
makeBuilding(-20,-8,9,7,5,0xb9a887); makeBuilding(18,-12,12,8,6,0xc1b59a); makeBuilding(-38,-20,7,7,4,0x9e9278);

const beaconX=75, beaconZ=-72, beaconY=heightAt(beaconX,beaconZ);
const lighthouse=new THREE.Group();
const tower=new THREE.Mesh(new THREE.CylinderGeometry(3,4,18,12),new THREE.MeshStandardMaterial({color:0xd8d1bc,roughness:.8}));tower.position.y=9;tower.castShadow=true;lighthouse.add(tower);
const roof=new THREE.Mesh(new THREE.CylinderGeometry(4.2,4.2,2,12),new THREE.MeshStandardMaterial({color:0x9b4f3d}));roof.position.y=19;lighthouse.add(roof);
const lamp=new THREE.Mesh(new THREE.SphereGeometry(1.4,16,10),new THREE.MeshStandardMaterial({color:0xffdf89,emissive:0xffb84d,emissiveIntensity:4}));lamp.position.y=20;lighthouse.add(lamp);
lighthouse.position.set(beaconX,beaconY,beaconZ);scene.add(lighthouse);

const relics=[];
for(const [x,z] of [[-80,-35],[40,55],[120,-20],[-120,75]]){
  const orb=new THREE.Mesh(new THREE.IcosahedronGeometry(.55,1),new THREE.MeshStandardMaterial({color:0xb9f7dc,emissive:0x62c99d,emissiveIntensity:2,roughness:.3}));orb.position.set(x,heightAt(x,z)+1.5,z);orb.castShadow=true;orb.userData.collected=false;scene.add(orb);relics.push({orb});
}

const explorers=[];
for(const [name,x,z,phase] of [['Kian',10,8,0],['Mara',-55,-10,2]]){
  const g=new THREE.Group(); const c=new THREE.Mesh(new THREE.CapsuleGeometry(.35,.8,4,8),new THREE.MeshStandardMaterial({color:phase?0x7e9f8e:0xa79a74}));c.position.y=1.45;g.position.set(x,heightAt(x,z),z);scene.add(g);g.add(c);
  const label=document.createElement('div');label.className='explorer-name';label.textContent=name;label.style.cssText='position:absolute;z-index:4;font:9px DM Mono,monospace;transform:translate(-50%,-150%);pointer-events:none;text-shadow:0 1px 4px #000';document.querySelector('#game').appendChild(label);explorers.push({g,originX:x,originZ:z,phase,label});
}

const animals=[]; for(let i=0;i<7;i++){const g=new THREE.Group();const body=new THREE.Mesh(new THREE.SphereGeometry(.55,10,7),new THREE.MeshStandardMaterial({color:i%2?0x6e5038:0xc1b49a}));body.scale.set(1.25,.7,.7);body.position.y=.55;g.add(body);g.position.set(-100+Math.random()*180,heightAt(-100,0),-100+Math.random()*180);scene.add(g);animals.push({g,x:g.position.x,z:g.position.z,phase:Math.random()*6,speed:.12+Math.random()*.08});}

const birds=[];for(let i=0;i<12;i++){const g=new THREE.Group();const mat=new THREE.MeshBasicMaterial({color:0x3b4440,side:THREE.DoubleSide});const wing1=new THREE.Mesh(new THREE.PlaneGeometry(.8,.22),mat);wing1.position.x=-.35;wing1.rotation.z=.25;g.add(wing1);const wing2=wing1.clone();wing2.position.x=.35;wing2.rotation.z=-.25;g.add(wing2);scene.add(g);birds.push({mesh:g,angle:i/12*Math.PI*2,radius:40+Math.random()*30,height:22+Math.random()*18,speed:.08+Math.random()*.06});}

const rover=new THREE.Group();const roverBody=new THREE.Mesh(new THREE.BoxGeometry(3,1.2,5),new THREE.MeshStandardMaterial({color:0x9aa17a,roughness:.65,metalness:.2}));roverBody.position.y=.9;rover.add(roverBody);scene.add(rover);

function popEvent(title,text){const el=document.querySelector('#eventToast');el.querySelector('b').textContent=title;el.querySelector('small').textContent=text;el.classList.add('show');clearTimeout(el.hideTimer);el.hideTimer=setTimeout(()=>el.classList.remove('show'),4500);}
function toast(text){const el=document.querySelector('#toastMessage');el.textContent=text;el.classList.add('show');clearTimeout(el.timer);el.timer=setTimeout(()=>el.classList.remove('show'),2200);}

function updateInteraction(){
  const el=document.querySelector('#interaction');let nearest=null,best=Infinity;
  for(const r of relics){if(r.orb.userData.collected)continue;const d=player.position.distanceTo(r.orb.position);if(d<5&&d<best){nearest=r;best=d;}}
  const beaconDist=player.position.distanceTo(new THREE.Vector3(beaconX,beaconY,beaconZ));
  if(nearest){el.classList.remove('hidden');el.querySelector('span').textContent='COLETAR FRAGMENTO';el.dataset.type='relic';el.dataset.index=String(relics.indexOf(nearest));}
  else if(beaconDist<18){el.classList.remove('hidden');el.querySelector('span').textContent=questStage===0?'INVESTIGAR A TORRE':'ACESSAR SINAL';el.dataset.type='beacon';}
  else if(isDriving){el.classList.remove('hidden');el.querySelector('span').textContent='SAIR DO VEÍCULO';el.dataset.type='rover';}
  else{const roverDist=player.position.distanceTo(rover.position);if(roverDist<7){el.classList.remove('hidden');el.querySelector('span').textContent='DIRIGIR VEÍCULO';el.dataset.type='roverEnter';}else el.classList.add('hidden');}
}

function interact(){const el=document.querySelector('#interaction');if(el.classList.contains('hidden'))return;const type=el.dataset.type;
  if(type==='relic'){const r=relics[Number(el.dataset.index)];r.orb.userData.collected=true;r.orb.visible=false;collected++;toast(`Fragmento encontrado · ${collected}/4`);popEvent('Memória recuperada','Uma parte da paisagem voltou ao mapa.');}
  if(type==='beacon'&&questStage===0){questStage=1;collected=Math.max(collected,1);document.querySelector('.objective strong').textContent='Ecos pela floresta';document.querySelector('.objective small').textContent='Colete 4 fragmentos luminosos pelo vale.';document.querySelector('.quest-step').textContent='02 / 04';document.querySelector('#questProgress').style.width='25%';popEvent('Primeiro sinal ativado','O chamado ecoou além da costa.');}
  if(type==='beacon'&&questStage===1&&collected>=4){questStage=2;document.querySelector('.objective strong').textContent='A porta do arquipélago';document.querySelector('.objective small').textContent='Retorne à torre e alinhe os fragmentos.';document.querySelector('.quest-step').textContent='03 / 04';document.querySelector('#questProgress').style.width='75%';popEvent('O mapa se abriu','Uma nova rota apareceu no horizonte.');}
  if(type==='roverEnter'){isDriving=true;toast('Veículo conectado');}
  if(type==='rover'){isDriving=false;player.position.z+=4;toast('Veículo estacionado');}
}

window.addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());if(e.key===' '||e.code==='Space'){e.preventDefault();if(onGround){velocityY=8.5;onGround=false;}}if(e.key.toLowerCase()==='e')interact();});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));

let dragging=false,lastX=0,lastY=0;
canvas.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!dragging)return;cameraYaw+=(e.clientX-lastX)*.004;cameraPitch=Math.max(-.25,Math.min(.35,cameraPitch+(e.clientY-lastY)*-.002));lastX=e.clientX;lastY=e.clientY;});
canvas.addEventListener('pointerup',()=>dragging=false);

const joyEl=document.querySelector('#joystick'),knob=document.querySelector('#joyKnob');
let joyActive=false;
function joyMove(e){const r=joyEl.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const d=Math.hypot(dx,dy),m=r.width*.38;if(d>m){dx=dx/d*m;dy=dy/d*m;}knob.style.transform=`translate(${dx}px,${dy}px)`;joy.x=dx/m;joy.y=dy/m;}
joyEl?.addEventListener('pointerdown',e=>{joyActive=true;joyEl.setPointerCapture(e.pointerId);joyMove(e);});joyEl?.addEventListener('pointermove',e=>{if(joyActive)joyMove(e);});joyEl?.addEventListener('pointerup',()=>{joyActive=false;joy={x:0,y:0};knob.style.transform='translate(0,0)';});
document.querySelector('#mobileInteract')?.addEventListener('pointerdown',interact);
document.querySelector('#mobileJump')?.addEventListener('pointerdown',()=>{if(onGround){velocityY=8.5;onGround=false;}});

function openPanel(name){const panel=document.querySelector('#socialPanel');panel.classList.remove('hidden');document.querySelector('#backdrop')?.classList.remove('hidden');const rows={explore:['Jornada ativa','O chamado da maré','4 fragmentos · 1 torre'],friends:['Kian','Mara','Ivo'],chat:['# costa','Kian: A luz voltou.','Mara: Estou perto da torre.'],journal:['Diário de Lia','Costa dos Sussurros','Registro 01 · Nuvens ao norte']};panel.innerHTML=`<button class="panel-close" id="panelClose">×</button><h3>${name.toUpper===' '?'':name.toUpperCase()}</h3>${rows[name].map(v=>`<div class="panel-row">${v}</div>`).join('')}`;document.querySelector('#panelClose').onclick=()=>{panel.classList.add('hidden');document.querySelector('#backdrop')?.classList.add('hidden');};}
document.querySelectorAll('.rail-btn').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.panel)));
document.querySelector('#mapBtn')?.addEventListener('click',()=>openModal('Mapa do vale','<div class="map-grid"><i class="map-point"></i><span>COSTA</span><span>FLORESTA</span><span>TORRE</span></div>'));
document.querySelector('#settingsBtn')?.addEventListener('click',()=>openModal('Configurações','<label>Som ambiente <input type="checkbox" checked></label><label>Qualidade <select><option>Alta</option><option>Otimizada</option></select></label><label>Privacidade <select><option>Amigos</option><option>Todos</option><option>Offline</option></select></label>'));
document.querySelector('#profileBtn')?.addEventListener('click',()=>openPanel('friends'));
document.querySelector('#questBtn')?.addEventListener('click',()=>openPanel('explore'));
document.querySelector('#nearbyBtn')?.addEventListener('click',()=>openPanel('friends'));
document.querySelector('#toastClose')?.addEventListener('click',()=>document.querySelector('#eventToast').classList.remove('show'));

function openModal(title,html){const modal=document.querySelector('#modal');modal.innerHTML=`<button class="modal-close" id="modalClose">×</button><h2>${title}</h2>${html}`;modal.classList.remove('hidden');document.querySelector('#backdrop')?.classList.remove('hidden');document.querySelector('#modalClose').onclick=()=>{modal.classList.add('hidden');document.querySelector('#backdrop')?.classList.add('hidden');};}
document.querySelector('#backdrop')?.addEventListener('click',()=>{document.querySelector('#modal')?.classList.add('hidden');document.querySelector('#socialPanel')?.classList.add('hidden');document.querySelector('#backdrop')?.classList.add('hidden');});

function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04),t=clock.elapsedTime;
worldTime=(worldTime+dt*.012)%24;const daylight=Math.max(0,Math.sin((worldTime-5.5)/24*Math.PI*2));sun.intensity=.32+daylight*2.9;sun.position.set(-90+Math.cos(t*.012)*25,40+daylight*110,-40);scene.background.setHSL(.52,.18,.19+daylight*.42);scene.fog.color.copy(scene.background);renderer.toneMappingExposure=.72+daylight*.43;
const forward=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0)-joy.y;const sideways=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+joy.x;let mx=Math.sin(cameraYaw)*forward+Math.cos(cameraYaw)*sideways,mz=-Math.cos(cameraYaw)*forward+Math.sin(cameraYaw)*sideways;const mag=Math.hypot(mx,mz);if(mag>1){mx/=mag;mz/=mag;}const running=keys.has('shift')||isDriving,speed=isDriving?19:running?8.5:4.5;if(mag>.06){player.position.x+=mx*speed*dt;player.position.z+=mz*speed*dt;player.rotation.y=Math.atan2(mx,-mz);walkCycle+=dt*(running?11:7);}
player.position.x=THREE.MathUtils.clamp(player.position.x,-218,218);player.position.z=THREE.MathUtils.clamp(player.position.z,-218,218);if(isDriving){rover.position.set(player.position.x,heightAt(player.position.x,player.position.z)+.7,player.position.z);rover.rotation.y=player.rotation.y;player.visible=false;}else player.visible=true;
velocityY-=22*dt;player.position.y+=velocityY*dt;const ground=heightAt(player.position.x,player.position.z);if(player.position.y<ground){player.position.y=ground;velocityY=0;onGround=true;}limbs.forEach((l,i)=>l.rotation.x=mag>.06?Math.sin(walkCycle+(i%2)*Math.PI)*.45:l.rotation.x*.82);
for(const e of explorers){const ph=t*.17+e.phase;e.g.position.x=e.originX+Math.sin(ph)*2.3;e.g.position.z=e.originZ+Math.cos(ph*.8)*1.8;e.g.position.y=heightAt(e.g.position.x,e.g.position.z);e.g.rotation.y=Math.sin(ph)*.7;const v=e.g.position.clone().add(new THREE.Vector3(0,2.65,0)).project(camera);e.label.style.left=`${(v.x*.5+.5)*innerWidth}px`;e.label.style.top=`${(-v.y*.5+.5)*innerHeight}px`;e.label.style.opacity=v.z<1&&player.position.distanceTo(e.g.position)<52?'0.82':'0';}
for(const a of animals){const ph=t*a.speed+a.phase;a.g.position.x=a.x+Math.sin(ph)*3;a.g.position.z=a.z+Math.cos(ph*.73)*3;a.g.position.y=heightAt(a.g.position.x,a.g.position.z);a.g.rotation.y=Math.atan2(Math.cos(ph),-Math.sin(ph));}
for(const b of birds){b.angle+=b.speed*dt;b.mesh.position.set(Math.cos(b.angle)*b.radius, b.height+Math.sin(t*1.4+b.angle)*2,-62+Math.sin(b.angle)*b.radius);b.mesh.rotation.y=-b.angle;}
lamp.material.emissiveIntensity=3.5+Math.sin(t*2)*.7;for(const r of relics){if(!r.orb.userData.collected){r.orb.position.y=heightAt(r.orb.position.x,r.orb.position.z)+1.15+Math.sin(t*2+r.orb.position.x)*.18;r.orb.rotation.y+=dt*.7;}}
const camDist=13,camHeight=6+cameraPitch*13;const desired=new THREE.Vector3(player.position.x+Math.sin(cameraYaw)*camDist,player.position.y+camHeight,player.position.z+Math.cos(cameraYaw)*camDist);camera.position.lerp(desired,1-Math.exp(-dt*4.4));camera.lookAt(player.position.x,player.position.y+1.5,player.position.z-4);camera.fov=innerWidth<700?62:56;camera.updateProjectionMatrix();updateInteraction();
const hh=Math.floor(worldTime),mm=Math.floor((worldTime-hh)*60);document.querySelector('#locationText').innerHTML=`Costa dos Sussurros <span>·</span> ${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;document.querySelector('#coords').innerHTML=`${(24+player.position.z*.003).toFixed(0)}° ${(18+Math.abs(player.position.x)*.04).toFixed(0)}′ S&nbsp; / &nbsp;46° ${(38+player.position.x*.05).toFixed(0)}′ W`;
if(questStage===0&&player.position.distanceTo(new THREE.Vector3(beaconX,beaconY,beaconZ))<16)popEvent('Uma luz no nevoeiro','A torre de sinalização está logo adiante.');renderer.render(scene,camera);}

window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));});
setInterval(()=>{weather=(weather+1)%3;const names=['Céu limpo','Brisa oceânica','Névoa passageira'],icons=['☀','↝','☁'];document.querySelector('#weatherName').textContent=names[weather];document.querySelector('#weatherIcon').textContent=icons[weather];if(weather===2)popEvent('A névoa se aproxima','A luz da torre corta a costa.');},48000);
setTimeout(()=>document.querySelector('#loading')?.classList.add('done'),1200);setTimeout(()=>document.querySelector('#loading')?.remove(),2100);
animate();
