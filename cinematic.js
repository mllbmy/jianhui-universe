import * as THREE from './assets/vendor/three.module.min.js';

// Procedural volumes shared by the entrance, galaxies and planets.
export const noise = `float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1)),f.x),f.y),f.z);}float fbm(vec3 p){return noise(p)*.57+noise(p*2.03)*.28+noise(p*4.1)*.15;}`;
function random(seed){return()=>{seed=seed*16807%2147483647;return(seed-1)/2147483646;};}
function attributes(p,s,z,padding=.18){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('aSeed',new THREE.BufferAttribute(s,1));g.setAttribute('aSize',new THREE.BufferAttribute(z,1));let radiusSq=0;for(let k=0;k<p.length;k+=3)radiusSq=Math.max(radiusSq,p[k]*p[k]+p[k+1]*p[k+1]+p[k+2]*p[k+2]);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),Math.sqrt(radiusSq)+padding);return g;}
const disc=`float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;`;
// The star clusters and dust rotate together, keeping the spiral coherent over long visits.
const galaxyMotion=`float a=uTime*.052+sin(uTime*.11-radius*.8)*.035;mat2 rot=mat2(cos(a),-sin(a),sin(a),cos(a));p.xz=rot*p.xz;`;

export function createGalaxy(data,index,mobile){
 const group=new THREE.Group(),rand=random(420+index*7919),count=mobile?82000:230000;
 const positions=new Float32Array(count*3),seeds=new Float32Array(count),sizes=new Float32Array(count);
 const gauss=()=>Math.sqrt(-2*Math.log(Math.max(.0001,rand())))*Math.cos(rand()*Math.PI*2);
 const clusters=Array.from({length:44},(_,k)=>{
  const r=2.7+rand()*5.2,a=k%4*Math.PI/2+r*.62;
  return {x:Math.cos(a)*r,y:gauss()*.1,z:Math.sin(a)*r,width:.04+rand()*.13};
 });
 for(let k=0;k<count;k++){
  const r=k%6===0?Math.pow(rand(),1.9)*2.3:Math.pow(rand(),.73)*8.3,arm=k%4,a=arm*Math.PI/2+r*.62+gauss()*(.14+.18*r/8);
  positions.set([Math.cos(a)*r+gauss()*.15,gauss()*(.24+.24*Math.exp(-r*.5)),Math.sin(a)*r+gauss()*.15],k*3);
  if(k%11===0){const c=clusters[Math.floor(k/11)%clusters.length];positions.set([c.x+gauss()*c.width,c.y+gauss()*c.width*.65,c.z+gauss()*c.width],k*3);}
  if(k%13===0)positions[k*3+1]+=gauss()*(.65+r*.06);
  seeds[k]=rand();sizes[k]=.013+Math.pow(rand(),8)*.105;
  if(seeds[k]>.982)sizes[k]*=1.65;
 }
 const uniforms={uTime:{value:0},uScale:{value:innerHeight},uPresence:{value:1},uColor:{value:new THREE.Color(data.accent)},uPointer:{value:new THREE.Vector3(99,99,99)},uHover:{value:0}};
 const material=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:`attribute float aSeed,aSize;uniform float uTime,uScale,uHover;uniform vec3 uPointer;varying float vLight,vRadius,vSeed;${noise}
 void main(){vec3 p=position;float radius=length(p.xz);${galaxyMotion}p.y+=sin(p.x*.8+uTime*.2)*sin(p.z*.6)*.38;vec3 delta=p-uPointer;float force=exp(-dot(delta,delta)*.3)*uHover;p+=normalize(delta+vec3(.01))*.5*force;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uScale/max(1.,-mv.z),.65,12.);float bright=step(.982,aSeed);vLight=(.39+.73*aSeed)*(1.+force)*(.9+.1*sin(uTime*.6+aSeed*150.))*(1.+bright*.7);vRadius=radius;vSeed=aSeed;}`,
 fragmentShader:`uniform vec3 uColor;uniform float uPresence;varying float vLight,vRadius,vSeed;void main(){${disc}float core=exp(-r*r*18.),halo=exp(-r*r*4.)*.28;vec3 c=mix(vec3(.55,.72,1.),uColor,smoothstep(1.,7.,vRadius)*.65);c=mix(c,vec3(1.,.83,.60),(1.-smoothstep(.3,2.8,vRadius))*.6);c=mix(c,vec3(.9,.97,1.),step(.92,vSeed)*.8);gl_FragColor=vec4(c,(core+halo)*vLight*uPresence);\n#include <colorspace_fragment>}`});
 const stars=new THREE.Points(attributes(positions,seeds,sizes,2),material);group.add(stars);
 // Interstellar haze occupies the same spiral volume as the individual stars.
 const n=mobile?4200:11000,p=new Float32Array(n*3),s=new Float32Array(n),sz=new Float32Array(n);
 for(let k=0;k<n;k++){const j=Math.floor(rand()*count);p.set(positions.subarray(j*3,j*3+3),k*3);s[k]=rand();sz[k]=.3+rand()*.65;}
 const mistMat=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:`attribute float aSize,aSeed;uniform float uScale,uTime;varying float vSeed,vRadius;void main(){vec3 p=position;float radius=length(p.xz);${galaxyMotion}vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uScale/max(1.,-mv.z),1.,95.);vSeed=aSeed;vRadius=radius;}`,
 fragmentShader:`uniform vec3 uColor;uniform float uPresence;varying float vSeed,vRadius;void main(){${disc}vec3 c=mix(vec3(.44,.57,.95),uColor,.45);c=mix(c,vec3(.96,.73,.48),1.-smoothstep(0.,2.6,vRadius));gl_FragColor=vec4(c,exp(-r*r*5.)*.028*uPresence*(.4+vSeed));}`});
 group.add(new THREE.Points(attributes(p,s,sz,2),mistMat));group.rotation.set(.62,0,-.44+index*.018);group.scale.setScalar(1.5);
 return {group,uniforms,count,update(time,presence,pointer,hover,distance=20){const lod=1-THREE.MathUtils.smoothstep(distance,50,190)*.85;stars.geometry.setDrawRange(0,Math.floor(count*lod));group.children[1].geometry.setDrawRange(0,Math.floor(n*lod));uniforms.uTime.value=time;uniforms.uPresence.value=presence;uniforms.uScale.value=innerHeight*Math.min(devicePixelRatio,1.6);uniforms.uHover.value=hover;group.rotation.y=.10+Math.sin(time*.035+index)*.10;uniforms.uPointer.value.copy(pointer);group.worldToLocal(uniforms.uPointer.value);}};
}

export function createPlanet(data,j,mobile){
 const group=new THREE.Group(),radius=[.62,.74,.52][j],rand=random(918+j*37);
 const uniforms={uTime:{value:0},uColor:{value:new THREE.Color(data.accent)},uPresence:{value:1},uScale:{value:innerHeight},uHover:{value:0}};
 // A non-rendered hit target keeps clicks reliable between the individual points.
 const hitArea=new THREE.Mesh(new THREE.SphereGeometry(radius*1.2,24,16),new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));hitArea.visible=false;group.add(hitArea);
 const count=mobile?4400:10800,p=new Float32Array(count*3),s=new Float32Array(count),sz=new Float32Array(count);
 for(let k=0;k<count;k++){
  const y=1-2*(k+.5)/count,a=k*2.399963,r=Math.sqrt(1-y*y),shell=k%7===0?1.02+Math.pow(rand(),1.5)*.38:.98+rand()*.04;
  p.set([Math.cos(a)*r*radius*shell,y*radius*shell,Math.sin(a)*r*radius*shell],k*3);s[k]=rand();sz[k]=.020+Math.pow(rand(),4)*.042;
 }
 const surface=new THREE.Points(attributes(p,s,sz),new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:`attribute float aSize,aSeed;uniform float uTime,uScale,uHover;varying float vLight,vSeed;${noise}
 void main(){vec3 p=position;float turn=uTime*.13;mat2 rot=mat2(cos(turn),-sin(turn),sin(turn),cos(turn));p.xz=rot*p.xz;vec3 q=normalize(p);float field=fbm(q*5.+vec3(0,uTime*.04,0));p+=q*sin(uTime*.6+aSeed*30.)*.009;vec3 n=normalize(normalMatrix*q);float facing=smoothstep(-.15,.45,n.z);float light=max(0.,dot(n,normalize(vec3(-.6,.5,1.))));float rim=pow(1.-abs(n.z),2.);float streams=smoothstep(.47,.65,field);
 vLight=(.32+.7*light+.65*rim)*(.55+streams*.95)*1.25*(.5+aSeed*.65)*mix(.12,1.,facing)*(1.+uHover*.45);vSeed=aSeed;
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uScale/max(1.,-mv.z),.75,5.);}`,
 fragmentShader:`uniform vec3 uColor;uniform float uPresence;varying float vLight,vSeed;void main(){${disc}vec3 c=mix(uColor,vec3(.82,.94,1.),.32+step(.91,vSeed)*.45);float glow=exp(-r*r*13.)+exp(-r*r*4.)*.22;gl_FragColor=vec4(c,glow*vLight*uPresence);\n#include <colorspace_fragment>}`}));group.add(surface);
 // Each halo is a tilted, slightly irregular annulus made only from particles.
 const n=mobile?1800:4200,ringP=new Float32Array(n*3),ringS=new Float32Array(n),ringSize=new Float32Array(n);
 for(let k=0;k<n;k++){
  const a=rand()*Math.PI*2,spread=j===1?.38:.25,band=j===2&&k%4===0?1.75:1.32;
  let r=radius*(band+rand()*spread);if(j===1&&r/radius>1.61&&r/radius<1.69)r+=radius*.09;
  ringP.set([Math.cos(a)*r,(rand()-.5)*.045,Math.sin(a)*r],k*3);ringS[k]=rand();ringSize[k]=.016+Math.pow(rand(),5)*.038;
 }
 const halo=new THREE.Points(attributes(ringP,ringS,ringSize),new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:`attribute float aSize,aSeed;uniform float uTime,uScale,uHover;varying float vLight,vSeed;void main(){float a=atan(position.z,position.x)+uTime*.16;float r=length(position.xz);vec3 p=vec3(cos(a)*r,position.y+sin(a*3.+uTime*.3)*.018,sin(a)*r);vLight=(.38+aSeed*.5+pow(.5+.5*sin(a*2.-uTime*.7),10.)*1.2)*(1.+uHover*.4)*.72;vSeed=aSeed;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uScale/max(1.,-mv.z),.65,6.);}`,
 fragmentShader:`uniform vec3 uColor;uniform float uPresence;varying float vLight,vSeed;void main(){${disc}vec3 c=mix(uColor,vec3(.79,.91,1.),.3+vSeed*.4);gl_FragColor=vec4(c,(exp(-r*r*12.)+exp(-r*r*4.)*.18)*vLight*uPresence);\n#include <colorspace_fragment>}`}));
 halo.rotation.set([.12,-.16,.22][j],0,[.08,-.12,.14][j]);group.add(halo);group.userData.radius=radius;
 group.userData.update=(time,presence=1)=>{uniforms.uScale.value=innerHeight*Math.min(devicePixelRatio,1.6);uniforms.uTime.value=time;uniforms.uPresence.value=presence;uniforms.uHover.value=Math.max(0,group.userData.focus.scale-1);};return group;
}

export function createWarp(camera,mobile){
 const count=mobile?700:1700,rand=random(716),positions=new Float32Array(count*6),ends=new Float32Array(count*2);
 for(let k=0;k<count;k++){const a=rand()*Math.PI*2,r=1.7+Math.pow(rand(),.65)*65,z=rand();for(let e=0;e<2;e++){positions.set([Math.cos(a)*r,Math.sin(a)*r,z],k*6+e*3);ends[k*2+e]=e;}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(positions,3));g.setAttribute('aEnd',new THREE.BufferAttribute(ends,1));
 const uniforms={uTime:{value:0},uPower:{value:0},uColor:{value:new THREE.Color('#a0dfff')}};
 const material=new THREE.ShaderMaterial({uniforms,transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:`attribute float aEnd;uniform float uTime,uPower;varying float vAlpha;void main(){vec3 p=position;p.z=-3.-fract(position.z-uTime*.48)*170.;p.z-=aEnd*(2.+uPower*38.);p.xy*=1.-aEnd*uPower*.03;gl_Position=projectionMatrix*vec4(p,1.);vAlpha=(1.-aEnd*.9)*smoothstep(0.,.3,uPower)*(.3+position.z*.7);}`,
 fragmentShader:`uniform float uPower;uniform vec3 uColor;varying float vAlpha;void main(){gl_FragColor=vec4(uColor,vAlpha*uPower*.8);}`});
 const streaks=new THREE.LineSegments(g,material);streaks.frustumCulled=false;streaks.renderOrder=100;camera.add(streaks);
 return {update(time,power,color){uniforms.uTime.value=time;uniforms.uPower.value=power;if(color)uniforms.uColor.value.set(color);streaks.visible=power>.002;}};
}

