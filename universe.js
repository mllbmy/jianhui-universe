import GSAP from './assets/vendor/gsap.module.js';
import * as THREE from './assets/vendor/three.module.min.js';
import {systems} from './content.js?v=personal-1';
import {certificateGallery,projectExhibit} from './exhibits.js?v=personal-2';
import {createWaterIntro} from './water-intro.js?v=restored-3';
import {createFlightPath,createFlightDust} from './space-flight.js?v=space-5';
import {createGalaxy,createPlanet,createWarp} from './cinematic.js?v=space-5';
import {bindExploreButton} from './explore-button.js?v=cinema-1';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const reduced=matchMedia('(prefers-reduced-motion: reduce)'), gs=GSAP.gsap;
const linkedSystem = systems.findIndex(system => location.hash === '#' + system.id);
let mobile=innerWidth<701,index=0,overview=false,flying=false,opening=true,renderer,scene,camera,frames=0,paused=false,raf=0,lastFrame=0,flight=null,lastWheel=0,wheelDir=0,wheelMagnitude=0,certificateData=[];
const meshes=[],labels=[],satellites=[],animated=[],dustUniforms=[],projected=new THREE.Vector3(),aim=new THREE.Vector3(),pose={x:0,y:1.5,z:14,tx:-3,ty:0,tz:0},pointer={x:0,y:0},launchUniform={value:1};
let water=null,entering=false,warp=null;
let detailState=null,detailFlight=null,detailExhibit=null,proofExhibit=null;
const interaction={point:new THREE.Vector3(99,99,99),strength:0},interactionPlane=new THREE.Plane(),interactionHit=new THREE.Vector3();
const cameraOffset={x:0,y:0};let nextRenderAt=0;
const colors=['#7ebcff','#58f5ec','#e29bff','#68ffb5','#ffd15b','#b1a2ff'];
let fallback=false,transit=null;const effects={phase:0,bank:0,fov:0};const clickObjects=[],raycaster=new THREE.Raycaster(),screenPointer=new THREE.Vector2();
const v=a=>new THREE.Vector3(...a), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function makeGlow(){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(220,245,255,1)');g.addColorStop(.08,'rgba(180,220,255,.8)');g.addColorStop(.25,'rgba(100,170,255,.2)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);}
const glowTexture=makeGlow();
function glow(color,size,opacity){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture,color,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false}));s.scale.set(size,size,1);return s;}
function makePoints(count,kind){
 const pos=new Float32Array(count*3),sizes=new Float32Array(count),seeds=new Float32Array(count);let seed=kind==='launch'?114:417;
 const rand=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};
 for(let i=0;i<count;i++){let x,y,z;if(kind==='launch'){const height=rand()*50-15,a=rand()*Math.PI*2,r=Math.pow(rand(),.65)*(2.5+height*.04);x=Math.sin(height*.23)*1.6+Math.cos(a)*r;y=height;z=14+Math.cos(height*.12)*1.2+Math.sin(a)*r;sizes[i]=.035+Math.pow(rand(),7)*.6;}else{z=rand()*580-330;const angle=rand()*Math.PI*2,r=28+Math.pow(rand(),.65)*240;x=Math.cos(angle)*r;y=Math.sin(angle)*r*.72;sizes[i]=.12+Math.pow(rand(),7)*1.8;}pos.set([x,y,z],i*3);seeds[i]=rand();}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));geo.setAttribute('aSeed',new THREE.BufferAttribute(seeds,1));
 const uniforms={uTime:{value:0},uOpacity:kind==='launch'?launchUniform:{value:1},uScale:{value:innerHeight*(devicePixelRatio>1?1.2:1)},uLaunch:{value:kind==='launch'?1:0}};
 const mat=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:`attribute float aSize;attribute float aSeed;uniform float uTime;uniform float uScale;uniform float uLaunch;varying float intensity;void main(){vec3 p=position;if(uLaunch>.5){float oldY=p.y;p.y=mod(p.y+15.-uTime*(2.2+aSeed*1.9),50.)-15.;p.x-=sin(oldY*.23)*1.6;p.x+=sin(p.y*.23+uTime*.12)*1.6+sin(p.y*.73+uTime*.7+aSeed*5.)*.34;p.z+=sin(p.y*.3+uTime*.32+aSeed*6.)*.38;}vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uScale/max(1.,-mv.z),.7,uLaunch>.5?54.:9.);intensity=.5+aSeed*.5+sin(uTime*.6+aSeed*90.)*.12;if(mv.z>-.1)gl_PointSize=0.;}`,fragmentShader:`uniform float uOpacity;uniform float uLaunch;varying float intensity;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float core=exp(-r*r*18.);float halo=pow(1.-r,3.)*.48;float a=(core+halo)*intensity*uOpacity;vec3 color=mix(vec3(.32,.63,1.),vec3(.83,.95,1.),core);gl_FragColor=vec4(color,a);}`});
 dustUniforms.push(uniforms);const points=new THREE.Points(geo,mat);points.frustumCulled=false;scene.add(points);return points;
}
const TAU=2*Math.PI;
function satellitePosition(i,j){
 // The three anchors share the galaxy's inclined disk, at different depths.
 const anchor=new THREE.Vector3(...[[-2.8,.18,-1.0],[2.85,.08,-2.9],[.8,.30,3.15]][j]);
 anchor.multiplyScalar(1.5).applyEuler(new THREE.Euler(.62,.10,-.44+i*.018));
 if(mobile){anchor.x*=.82;anchor.y*=innerHeight<680?.54:.82;anchor.y-=innerHeight<680?.3:0;anchor.z=anchor.z*.8+.8;}
 return anchor.toArray();
}
function makeSystem(d,i){
 const group=new THREE.Group();group.position.copy(v(d.position));scene.add(group);
 const visual=createGalaxy(d,i,mobile);group.add(visual.group);
 const sats=d.satellites.map((name,j)=>{
  const sg=createPlanet(d,j,mobile);sg.position.set(...satellitePosition(i,j));sg.userData.anchor=sg.position.clone();sg.rotation.copy(visual.group.rotation);sg.userData.focus={scale:1};group.add(sg);
  sg.children[0].userData.system=i;sg.children[0].userData.section=j;sg.children[0].userData.planet=true;clickObjects.push(sg.children[0]);
  const b=document.createElement('button');b.className='world-label';b.textContent=name;b.style.setProperty('--label-color',colors[i]);b.setAttribute('aria-label',d.name+'：'+name);b.onclick=()=>openDetail(i,j);
  b.onpointerenter=()=>{if(!reduced.matches)gs.to(sg.userData.focus,{scale:1.12,duration:.45,overwrite:true});};
  b.onpointerleave=()=>{if(!detailState)gs.to(sg.userData.focus,{scale:1,duration:reduced.matches?0:.45,overwrite:true});};
  $('#world-labels').append(b);labels.push({el:b,object:sg,index:i,kind:'satellite',j});return sg;
 });
 const b=document.createElement('button');b.className='world-label system-label';b.textContent=d.name;b.onclick=()=>go(i);$('#world-labels').append(b);labels.push({el:b,object:group,index:i,kind:'system'});
 meshes.push({group,visual,state:{reveal:0,presence:1},core:new THREE.Group()});satellites.push(sats);
}
function revealSystems(active,tl=null,duration=.9,at=0){meshes.forEach((m,i)=>{const reveal=active===i?1:0;const presence=1;if(tl)tl.to(m.state,{reveal,presence,duration,ease:'power2.inOut'},at);else Object.assign(m.state,{reveal,presence});});}

function clearTransit(){if(transit)transit.visible=false;}
function makeTransit(curve){transit.userData.reset(curve);transit.visible=true;}
function buildGalaxy(){const n=mobile?3500:8000,pos=new Float32Array(n*3),col=new Float32Array(n*3);for(let k=0;k<n;k++){const t=k/n,a=t*Math.PI*19+(k%3)*Math.PI*2/3,r=Math.sqrt(t)*125;pos.set([Math.cos(a)*r,Math.sin(a)*r*.34+(Math.sin(k*31.7)*3),-310+Math.sin(a)*r*.35],k*3);const c=new THREE.Color(k%5===0?0x7c76df:0x5aa5ca);col.set([c.r,c.g,c.b],k*3);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));const galaxy=new THREE.Points(g,new THREE.PointsMaterial({map:glowTexture,size:.8,vertexColors:true,transparent:true,opacity:.6,fog:false,depthWrite:false,blending:THREE.AdditiveBlending}));galaxy.rotation.z=-.35;scene.add(galaxy);}
function init3D(){
 scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x03060f,.006);
 camera=new THREE.PerspectiveCamera(mobile?53:48,innerWidth/innerHeight,.1,1200);scene.add(camera);warp=createWarp(camera,mobile);
 renderer=new THREE.WebGLRenderer({antialias:!mobile,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.2:1.6));renderer.setSize(innerWidth,innerHeight);renderer.setClearColor(0x03060f);renderer.outputColorSpace=THREE.SRGBColorSpace;$('#cosmos').append(renderer.domElement);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();showFallback();});
 makePoints(mobile?6000:13000,'stars');water=createWaterIntro(renderer);
 systems.forEach(makeSystem);buildGalaxy();transit=createFlightDust(null,mobile);transit.visible=false;scene.add(transit);
 const path=new THREE.CatmullRomCurve3(systems.map(d=>v(d.position)));const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(path.getPoints(200)),new THREE.LineDashedMaterial({color:0x5f9bd8,transparent:true,opacity:.17,dashSize:.5,gapSize:1.4}));line.computeLineDistances();scene.add(line);
 // Large translucent cloud sprites supply an atmospheric field behind each destination.
 systems.forEach((d,i)=>{for(let k=0;k<3;k++){const cloud=glow(d.color,50+k*13,.045);cloud.position.copy(v(d.position)).add(new THREE.Vector3((k-1)*12,8-k*7,-22-k*5));cloud.scale.x*=1.6;scene.add(cloud);}});
 const pos=destination(0);Object.assign(pose,pos);start();
 const warm=()=>{if(!fallback)renderer.compileAsync(scene,camera).catch(()=>{});};
 if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:1400});else setTimeout(warm,250);
}
function destination(i,wide=false){if(wide)return mobile?{x:25,y:360,z:-60,tx:0,ty:0,tz:-100}:{x:90,y:145,z:55,tx:0,ty:0,tz:-100};const p=systems[i].position;return mobile?{x:p[0],y:p[1]+2,z:p[2]+23.5,tx:p[0],ty:p[1]-6.9,tz:p[2]}:{x:p[0]+[.6,1.4,-.8,1.2,-.4,.6][i],y:p[1]+[1.3,1.7,.9,2.1,1.2,1.3][i],z:p[2]+19.2,tx:p[0]-4.2,ty:p[1],tz:p[2]};}
// Batch visibility/size reads, then move labels only with compositor transforms.
const storyElement=$('#story');let labelMode='',labelMetricsDirty=true,labelStoryTop=innerHeight;
const labelObserver=new ResizeObserver(()=>{labelMetricsDirty=true;});labelObserver.observe(storyElement);
document.fonts.ready.then(()=>{labelMetricsDirty=true;});
function projectLabels(){
 if(!camera)return;
 const hidden=opening||flying||!!detailState,mode=hidden?'hidden':overview?'overview':String(index);
 if(mode!==labelMode){labelMode=mode;labelMetricsDirty=true;for(const l of labels){l.eligible=!hidden&&(overview?l.kind==='system':l.kind==='satellite'&&l.index===index);if(l.el.hidden===l.eligible)l.el.hidden=!l.eligible;}}
 if(hidden)return;
 if(labelMetricsDirty){labelStoryTop=mobile&&!overview?storyElement.getBoundingClientRect().top:innerHeight;for(const l of labels)if(l.eligible&&!l.el.hidden)l.halfWidth=l.el.offsetWidth/2;labelMetricsDirty=false;}
 for(const l of labels){
  if(!l.eligible)continue;
  projected.setFromMatrixPosition(l.object.matrixWorld);
  if(l.kind==='satellite')projected.y-=l.object.userData.radius+.32;
  if(l.kind==='system')projected.y+=systems[l.index].radius+1.3;
  projected.project(camera);
  const x=(projected.x*.5+.5)*innerWidth,y=(-projected.y*.5+.5)*innerHeight;
  const inView=projected.z<1&&x>15&&x<innerWidth-15&&y>(mobile?(overview?158:94):100)&&y<innerHeight-(mobile?100:95)&&(!mobile||overview||y+25<labelStoryTop);
  if(l.el.hidden===inView)l.el.hidden=!inView;
  if(inView){const px=clamp(x,(l.halfWidth||35)+8,innerWidth-(l.halfWidth||35)-8);l.el.style.transform=`translate3d(${px.toFixed(2)}px,${y.toFixed(2)}px,0) translate(-50%,-50%)`;}
 }
}
function render(now){raf=0;if(paused)return;if(now+.8<nextRenderAt){raf=requestAnimationFrame(render);return;}nextRenderAt=now-nextRenderAt>34?now+1000/60:nextRenderAt+1000/60;const elapsed=Math.min(.05,Math.max(0,(now-lastFrame)/1000));lastFrame=now;const time=reduced.matches?0:now*.001;frames++;if(opening&&!entering&&!fallback&&water){water.update(time,pointer,reduced.matches);renderer.domElement.style.opacity='1';renderer.render(water.scene,water.camera);const entry = water.info();
 if (entry.imageReady) document.body.classList.add('has-water-frame');
 if (entry.labelReady) document.body.classList.add('cover-settled');raf=requestAnimationFrame(render);return;}if(!fallback){const parallax=!flying&&!opening&&!detailState&&!reduced.matches,follow=1-Math.exp(-elapsed*7);cameraOffset.x+=((parallax?pointer.x*.85:0)-cameraOffset.x)*follow;cameraOffset.y+=((parallax?pointer.y*.45:0)-cameraOffset.y)*follow;camera.position.set(pose.x+cameraOffset.x,pose.y+cameraOffset.y,pose.z);aim.set(pose.tx,pose.ty,pose.tz);camera.lookAt(aim);camera.rotateZ(effects.bank);const fov=(mobile?53:48)+effects.fov;if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix();}camera.updateMatrixWorld();for(const u of dustUniforms){if(u.uTime)u.uTime.value=time;}
if(camera&&!opening&&!flying&&!overview&&!detailState&&!reduced.matches){screenPointer.set(pointer.x*2,pointer.y*2);raycaster.setFromCamera(screenPointer,camera);interactionPlane.set(new THREE.Vector3(0,0,1),-systems[index].position[2]);const hit=raycaster.ray.intersectPlane(interactionPlane,interactionHit);if(hit){interaction.point.copy(hit);meshes[index].group.worldToLocal(interaction.point);const within=interaction.point.length()<systems[index].radius*4.0;interaction.strength+=(Number(within)-interaction.strength)*.13;}}else interaction.strength*=.85;
satellites.forEach(sats=>sats.forEach(sat=>sat.scale.setScalar(sat.userData.focus.scale)));
let nearestDistance=Infinity;for(const m of meshes)nearestDistance=Math.min(nearestDistance,camera.position.distanceTo(m.group.position));
meshes.forEach((m,i)=>{
 m.group.visible=m.state.presence>.05;if(!m.group.visible)return;
 const distance=camera.position.distanceTo(m.group.position),atmosphere=Math.exp((-Math.max(0,distance-32)*.012-Math.max(0,distance-nearestDistance-15)*.035)*(1-THREE.MathUtils.smoothstep(nearestDistance,45,110)));
 m.visual.update(time,m.state.presence*atmosphere,interactionHit,i===index?interaction.strength:0,distance);
 satellites[i].forEach((sat,j)=>{sat.userData.update(time,m.state.presence*atmosphere*(1-THREE.MathUtils.smoothstep(distance,38,64)));sat.visible=m.state.presence>.2&&distance<64;const rest=sat.userData.anchor;sat.position.y=rest.y+(reduced.matches?0:Math.sin(time*.22+j*2)*.16);});
});animated.forEach((m,i)=>{m.rotation.y=time*.018*(i%2?1:-1);m.rotation.z=Math.sin(time*.07+i)*.04;});warp.update(time,reduced.matches||flying?0:effects.phase,colors[index]);renderer.render(scene,camera);if(opening&&water){water.update(time,pointer,reduced.matches);renderer.autoClear=false;renderer.clearDepth();renderer.render(water.scene,water.camera);renderer.autoClear=true;}projectLabels();}raf=requestAnimationFrame(render);}
function start(){if(!raf&&!paused)raf=requestAnimationFrame(render);}
function showFallback(){
  fallback = true;
  flying = false;
  cancelAnimationFrame(raf);
  raf = 0;
  flight?.kill();
  detailFlight?.kill();
  clearTransit();
  document.body.classList.add('fallback');
  document.body.classList.remove('is-loading', 'is-flying', 'has-water-frame', 'cover-settled');
  if (renderer) renderer.domElement.hidden = true;
  if (entering) finishOpening(index);
  if (detailState) gs.set('.detail-layout', {opacity:1, scale:1, filter:'none'});
  gs.set('.story-inner', {opacity:1, y:0, filter:'none'});
  enableEntry();
  setStory();
}
function setStory(){const d=systems[index];document.body.style.setProperty('--station-accent', colors[index]);updateSectionLinks(d);$('#chapter').textContent=d.chapter;$('#headline').innerHTML=d.title;$('#description').innerHTML=d.description;$('#achievement').textContent=d.achievement;$('#footnote').innerHTML=d.footnote;$('#explore span').textContent=index===0?'认识我与协作方法':index===5?'联系我':index===1||index===2?'查看功能与成果':index===3?'研究与协作':'探索这个星系';$('#next-inline').hidden=index===5;$('#next-inline span').textContent=index===0?'浏览作品':'下一站';$('#planet-title').textContent=d.name;$('#planet-caption span:last-child').textContent='选择一颗星球，进入它的故事';$('#flight-label').textContent=overview?'全景预览':d.name;$('#flight-count').textContent=String(index+1).padStart(2,'0')+' / 06';$('#prev').disabled=!overview&&index===0;$('#next').disabled=!overview&&index===5;$('#flight-progress').style.transform='scaleX('+((index+1)/6)+')';$$('.route button').forEach((b,i)=>{if(i===index)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});$('#announcer').textContent=overview?'全景预览，选择星系进入':d.name;}
function finishFlight(){clearTransit();effects.phase=effects.bank=effects.fov=0;revealSystems(overview?-1:index);flying=false;document.body.classList.remove('is-flying');$('#flight-label').textContent=overview?'全景预览':systems[index].name;}
function travel(target,wide){
 flight?.kill();clearTransit();gs.killTweensOf('.story-inner');flying=true;document.body.classList.add('is-flying');
 $('#flight-label').textContent=wide?'正在拉远视角':'正在前往 '+systems[index].name;
 if(reduced.matches||fallback){Object.assign(pose,target);finishFlight();gs.set('.story-inner',{opacity:1,y:0,filter:'none'});return;}
 const duration=wide?2.3:3,journey=createFlightPath({...pose},target,wide),progress={t:0};
 // The stations remain in their actual positions throughout the entire journey.
 meshes.forEach(m=>{m.state.presence=1;m.state.reveal=1;});
 if(!wide)makeTransit(journey.curve);
 flight=gs.timeline({onComplete:()=>{Object.assign(pose,target);finishFlight();}});
 flight.to(progress,{t:1,duration,ease:'none',onUpdate:()=>{
  Object.assign(pose,journey.sample(progress.t));
  const speed=Math.pow(Math.sin(progress.t*Math.PI),2);
  effects.phase=speed;effects.bank=Math.sin(progress.t*Math.PI*2)*.012*(index%2?1:-1);effects.fov=speed*(wide?1.5:3);
  transit?.userData.update(progress.t,renderer.getPixelRatio());
 }},0);
 if(!wide)flight.to('.story-inner',{opacity:1,duration:.42,ease:'power2.out'},duration-.42);
 return flight;
}
function go(i){if($('#details').open||$('#proof').open||opening)return;i=clamp(i,0,5);if(flying||i===index&&!overview)return;index=i;overview=false;document.body.classList.remove('is-overview');$('#overview-copy').hidden=true;$('#story').hidden=false;$('#overview span').textContent='全景预览';$('#overview').setAttribute('aria-pressed','false');gs.set('.story-inner',{opacity:0,y:0,filter:'none'});setStory();history.replaceState(null,'','#'+systems[index].id);travel(destination(i),false);}
function toggleOverview(){if(opening)return;if($('#details').open)return;if(overview){go(index);return;}overview=true;document.body.classList.add('is-overview');$('#story').hidden=true;$('#overview-copy').hidden=false;$('#overview span').textContent='返回近景';$('#overview').setAttribute('aria-pressed','true');setStory();travel(destination(index,true),true);}
function finishOpening(destinationIndex = 0){
  flight?.kill();
  clearTransit();
  opening = false;
  entering = false;
  effects.phase = effects.bank = effects.fov = 0;
  water?.dispose();
  water = null;
  document.body.classList.remove('is-opening', 'has-water-frame', 'cover-settled');
  $('#launch').hidden = true;
  $('#experience').inert = false;
  index = destinationIndex;
  history.replaceState(null, '', '#' + systems[index].id);
  Object.assign(pose, destination(index));
  if (!fallback) revealSystems(index);
  setStory();
  gs.fromTo('.story-inner', {opacity:0,y:0}, {opacity:1,y:0,filter:'none',duration:reduced.matches?0:.42,ease:'power2.out'});
  $('#headline').focus({preventScroll:true});
}
function enableEntry(){
  $('#enter-universe').disabled = false;


}
function openingSequence(){
  document.body.classList.remove('is-loading');
  $('#experience').inert = true;
  enableEntry();
  Object.assign(pose, destination(0));
  revealSystems(-1);
}
function enterUniverse(){
  if (!opening || entering) return;
  const requested = Math.max(0, linkedSystem);
  if (reduced.matches || fallback || requested > 0 || !water?.info().imageReady) {
    finishOpening(requested);
    return;
  }
  entering = true;
  $('#enter-universe').disabled = true;

  const arrival = destination(0);
  Object.assign(pose, {...arrival, x:arrival.x + (mobile ? 1.5 : 3.4), y:arrival.y + 1.9, z:arrival.z + 9.5});
  const cover = gs.timeline({onComplete: () => finishOpening(0)});
  flight = cover;
  cover.to('#launch', {opacity:0, duration:.65, ease:'power2.in'}, 0);
  cover.to(water.state, {exit:1, duration:2.5, ease:'power3.inOut'}, .09);
  cover.to(pose, {...arrival, duration:3.1, ease:'power3.inOut'}, .04);
  cover.to(effects,{phase:1,fov:23,duration:1.25,ease:'power2.in'},.2).to(effects,{phase:0,fov:0,duration:1.45,ease:'power3.out'},1.45);
  revealSystems(0, cover, 1.35, 1.2);
}
function focusSatellite(i,j){
 detailFlight?.kill();gs.set('.detail-layout',{opacity:1,scale:1,filter:'none'});const sg=satellites[i]?.[j];if(!sg||fallback)return;sg.getWorldPosition(projected);const point=projected.clone();
 const target=mobile?{x:point.x,y:point.y+1,z:point.z+9,tx:point.x,ty:point.y-1,tz:point.z}:{x:point.x+.8,y:point.y+.8,z:point.z+8.6,tx:point.x+2.3,ty:point.y,tz:point.z};
 detailFlight=gs.timeline();detailFlight.to(pose,{...target,duration:reduced.matches?0:1.15,ease:'power3.inOut'},0);satellites[i].forEach((sat,k)=>detailFlight.to(sat.userData.focus,{scale:k===j?2.2:1,duration:reduced.matches?0:1.15,ease:'power3.inOut'},0));
 if(!reduced.matches)detailFlight.fromTo('.detail-layout',{opacity:0,scale:.92,filter:'blur(10px)'},{opacity:1,scale:1,filter:'blur(0px)',duration:.65,ease:'power3.out'},.5);
}
function openDetail(i,section=0){if(flying||opening||detailState)return;const d=systems[i];detailState={i,j:section,returnPose:{...pose}};document.body.classList.add('is-detail');$('#detail-location').textContent=d.name;$('#detail-tabs').replaceChildren();d.sections.forEach((s,j)=>{const b=document.createElement('button');b.textContent=s.label;b.setAttribute('role','tab');b.id='detail-tab-'+j;b.setAttribute('aria-controls','detail-content');b.onclick=()=>{detailState.j=j;renderDetail(i,j);focusSatellite(i,j);};$('#detail-tabs').append(b);});renderDetail(i,section);$('#details').showModal();focusSatellite(i,section);}
function leaveDetail(){if(!detailState)return;detailFlight?.kill();detailExhibit?.destroy();detailExhibit=null;const current=detailState;detailState=null;document.body.classList.remove('is-detail');flying=true;document.body.classList.add('is-flying');detailFlight=gs.timeline({onComplete:()=>{flying=false;document.body.classList.remove('is-flying');lastWheel=0;}});detailFlight.to(pose,{...current.returnPose,duration:reduced.matches?0:.75,ease:'power3.inOut'},0);satellites[current.i]?.forEach(sat=>detailFlight.to(sat.userData.focus,{scale:1,duration:reduced.matches?0:.75},0));}
function renderDetail(i,j){const d=systems[i],s=d.sections[j];$$('#detail-tabs button').forEach((b,k)=>{b.setAttribute('aria-selected',String(k===j));b.tabIndex=k===j?0:-1;});const div=$('#detail-content');div.setAttribute('role','tabpanel');div.setAttribute('aria-labelledby','detail-tab-'+j);div.innerHTML=`<h2 id="detail-title">${s.title}</h2>`+(s.text?`<p>${s.text}</p>`:'')+(s.facts?'<dl class="project-facts">'+s.facts.map(a=>`<div><dt>${a[0]}</dt><dd>${a[1]}</dd></div>`).join('')+'</dl>':'')+(s.tags?'<div class="tag-row">'+s.tags.map(t=>`<span>${t}</span>`).join('')+'</div>':'')+(s.steps?s.steps.map(a=>`<h3>${a[0]}</h3><p>${a[1]}</p>`).join(''):'')+(s.bullets?'<ul>'+s.bullets.map(b=>`<li>${b}</li>`).join('')+'</ul>':'')+(s.proof?`<button class="proof-button" data-proof="${s.proof}">进入证书展厅</button>`:'')+(s.contact?'<p><a class="contact-email" href="mailto:3282016034@qq.com">3282016034@qq.com</a></p><button class="copy-button">复制邮箱</button>':'');if(s.awards){const grid=document.createElement('div');grid.className='award-list';certificateData.filter(c=>c.category==='competition').forEach(c=>{const a=document.createElement('article');a.className='award-entry';a.innerHTML=`<h3>${c.title}</h3><strong>${c.id==='robot-vision-third'?'智能机器人视觉系统挑战赛初赛三等奖':c.award}</strong><p>${c.context} ${c.experience}</p><button class="proof-button" data-proof="${c.id}">查看证书</button>`;grid.append(a);});grid.insertAdjacentHTML('beforeend','<article class="award-entry"><h3>高教社杯全国大学生数学建模竞赛</h3><strong>广东省二等奖</strong><p>将实际问题转化为可分析的模型，实践数学建模与问题求解。</p></article>');div.append(grid);}detailExhibit?.destroy();const visual=$('#detail-visual');visual.className='detail-visual';if((s.proof||i===4)&&certificateData.length){detailExhibit=certificateGallery(visual,certificateData,s.proof||(i===4&&j===1?'outsourcing-national-third':undefined));}else detailExhibit=projectExhibit(visual,d,j);$('#detail-scroll').scrollTop=0;$('.detail-layout').scrollTop=0;if(reduced.matches)gs.set('#detail-content',{opacity:1,y:0});if(!reduced.matches)gs.fromTo('#detail-content',{opacity:.15,y:12},{opacity:1,y:0,duration:.3,ease:'power2.out',overwrite:true});}
function toast(t){$('#toast').textContent=t;gs.to('#toast',{opacity:1,duration:.2});gs.to('#toast',{opacity:0,duration:.3,delay:2.5});}
fetch('assets/certificates.json').then(r=>r.json()).then(data=>{certificateData=data;if(detailState)renderDetail(detailState.i,detailState.j);}).catch(()=>toast('证书资料暂未加载，请稍后重试'));
$('#close-detail').onclick=()=>$('#details').close();$('#details').addEventListener('close',leaveDetail);$('#proof').addEventListener('close',()=>{proofExhibit?.destroy();proofExhibit=null;});$('#close-proof').onclick=()=>$('#proof').close();$$('dialog').forEach(d=>{d.addEventListener('click',e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close();}});d.addEventListener('close',()=>{lastWheel=0;});});
document.addEventListener('click',async e=>{const goBtn=e.target.closest('[data-go]');if(goBtn)go(+goBtn.dataset.go);const proof=e.target.closest('[data-proof]');if(proof){const c=certificateData.find(x=>x.id===proof.dataset.proof);if(!c){toast('证书正在加载，请稍后再试');return;}$('#proof-title').textContent='荣誉星环 · 证书展厅';proofExhibit?.destroy();proofExhibit=certificateGallery($('#proof-gallery'),certificateData,c.id);$('#proof').showModal();if(!reduced.matches)gs.fromTo('#proof',{scale:.9,opacity:0},{scale:1,opacity:1,duration:.7,ease:'power3.out',overwrite:true});}if(e.target.closest('.copy-button'))try{await navigator.clipboard.writeText('3282016034@qq.com');toast('邮箱已复制');}catch{toast('邮箱：3282016034@qq.com');}});
$('#cosmos').addEventListener('click',e=>{if(flying||opening||overview||fallback||$('#details').open)return;screenPointer.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);raycaster.setFromCamera(screenPointer,camera);const hit=raycaster.intersectObjects(clickObjects).find(x=>x.object.userData.system===index&&x.object.parent.visible&&(x.object.userData.planet||meshes[index].core.visible));if(hit)openDetail(index,hit.object.userData.section);});
$('#detail-tabs').addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();const tabs=$$('#detail-tabs button'),at=tabs.indexOf(document.activeElement),next=(at+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;tabs[next].click();tabs[next].focus();});
systems.forEach((system, i) => {
  const button = document.createElement('button');
  button.dataset.go = i;
  button.setAttribute('aria-label', system.name);
  $('#route').append(button);
  const indexButton = document.createElement('button');
  indexButton.dataset.go = i;
  indexButton.textContent = system.name;
  indexButton.style.setProperty('--item-accent', colors[i]);
  $('#overview-index').append(indexButton);
});

function updateSectionLinks(system){
  const links = system.sections.map((section, i) => {
    const button = document.createElement('button');
    button.textContent = section.label;
    button.onclick = () => openDetail(index, i);
    return button;
  });
  $('#section-links').replaceChildren(...links);
  $('#story').scrollTop = 0;
}
$('#overview').onclick=toggleOverview;$('#prev').onclick=()=>overview?go(index):go(index-1);$('#next').onclick=()=>overview?go(index):go(index+1);$('#next-inline').onclick=()=>go(index+1);$('#explore').onclick=()=>openDetail(index,0);$('#enter-universe').onclick=enterUniverse;
addEventListener('wheel',e=>{if($('#details').open||$('#proof').open||canScrollStory(e.target,e.deltaY)||e.ctrlKey||e.metaKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;if(e.cancelable)e.preventDefault();if(Math.abs(e.deltaY)<2)return;const now=performance.now(),gap=now-lastWheel,dir=Math.sign(e.deltaY),mag=Math.abs(e.deltaY),fresh=dir!==wheelDir||gap>850||(gap>210&&mag>=wheelMagnitude);lastWheel=now;wheelDir=dir;wheelMagnitude=mag;if(opening)return;if(flying||overview||!fresh)return;go(index+dir);},{passive:false});
function canScrollStory(target, delta){
  if (flying) return false;
  const story = target.closest('#story');
  if (!story || story.scrollHeight <= story.clientHeight + 4) return false;
  if (!delta) return true;
  return delta < 0 ? story.scrollTop > 0 : story.scrollTop + story.clientHeight < story.scrollHeight - 2;
}
let touch=null;addEventListener('touchstart',e=>{if(e.target.closest('dialog')||canScrollStory(e.target)||e.touches.length!==1)return;touch={x:e.touches[0].clientX,y:e.touches[0].clientY,fired:false};},{passive:true});addEventListener('touchmove',e=>{if(!touch||e.target.closest('dialog'))return;const dx=e.touches[0].clientX-touch.x,dy=e.touches[0].clientY-touch.y;if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>8){if(e.cancelable)e.preventDefault();if(!touch.fired&&Math.abs(dy)>25){touch.fired=true;if(!opening&&!flying&&!overview)go(index+(dy<0?1:-1));}}},{passive:false});addEventListener('touchend',()=>touch=null,{passive:true});
addEventListener('keydown', event => {
  if (opening || event.altKey || event.ctrlKey || event.metaKey || event.target.closest('dialog,input,textarea,select,[contenteditable]')) return;
  const key = event.key;
  if (key === 'Escape') {
    if (overview) go(index);
    return;
  }
  if (!['ArrowDown','PageDown','ArrowUp','PageUp','Home','End',' '].includes(key)) return;
  if (key === ' ' && event.target.closest('button,a')) return;
  const story = $('#story');
  if (story.contains(event.target) && story.scrollHeight > story.clientHeight + 4 && ['ArrowDown','ArrowUp','PageDown','PageUp'].includes(key)) return;
  event.preventDefault();
  if (key === 'Home') go(0);
  else if (key === 'End') go(systems.length-1);
  else if (!flying && !overview) go(index + (['ArrowDown','PageDown',' '].includes(key) ? 1 : -1));
});
addEventListener('pointermove',e=>{pointer.x=e.clientX/innerWidth-.5;pointer.y=.5-e.clientY/innerHeight;},{passive:true});
addEventListener('resize',()=>{labelMetricsDirty=true;mobile=innerWidth<701;if(renderer){renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.2:1.6));camera.aspect=innerWidth/innerHeight;camera.fov=mobile?53:48;camera.updateProjectionMatrix();water?.resize();dustUniforms.forEach(u=>{if(u.uScale)u.uScale.value=innerHeight*(devicePixelRatio>1?1.2:1);});}satellites.forEach((sats,i)=>sats.forEach((sat,j)=>{sat.position.set(...satellitePosition(i,j));sat.userData.anchor.copy(sat.position);}));if(detailState)focusSatellite(detailState.i,detailState.j);else if(!opening&&!flying)Object.assign(pose,destination(index,overview));},{passive:true});
document.addEventListener('visibilitychange',()=>{paused=document.hidden;if(paused){cancelAnimationFrame(raf);raf=0;}else start();});reduced.addEventListener('change',()=>{if(reduced.matches){if(opening){if(entering)finishOpening();return;}flight?.kill();Object.assign(pose,destination(index,overview));finishFlight();gs.set('.story-inner',{opacity:1,y:0,filter:'none'});if(detailState)focusSatellite(detailState.i,detailState.j);}});
window.universe={enter:enterUniverse,go,overview:toggleOverview,skip:()=>finishOpening(),detail:openDetail,getState:()=>({version:'space-5',certificates:{ready:meshes[4]?.core.userData.ready||0,failed:meshes[4]?.core.userData.failed||[],cards:meshes[4]?.core.children.filter(c=>c.userData.certificateIndex!==undefined).map(c=>({index:c.userData.certificateIndex,visible:c.visible,ready:c.userData.ready,opacity:c.children[0]?.material.opacity,world:c.position.toArray()}))||[]},water:water?.info()||null,entering,detail:detailState?{i:detailState.i,j:detailState.j}:null,hover:interaction.strength,transition:{phase:effects.phase,bank:effects.bank,fov:effects.fov},index,overview,flying,opening,fallback,frames,position:{x:pose.x,y:pose.y,z:pose.z},systems:systems.length,renderer:renderer?.info.render.calls,resources:renderer?{...renderer.info.memory}:null,reveal:meshes.map(m=>Number(m.state.reveal.toFixed(3)))})};
bindExploreButton();setStory();try{init3D();openingSequence();}catch(e){console.error(e);showFallback();}
