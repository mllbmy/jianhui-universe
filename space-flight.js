import * as THREE from './assets/vendor/three.module.min.js';

export const smootherstep=t=>t*t*t*(t*(t*6-15)+10);

// Both end tangents move along the viewing axis. The departure pulls back from
// the old galaxy; the arrival approaches the new one from outside its disk.
export function createFlightPath(from,to,wide=false){
 const start=new THREE.Vector3(from.x,from.y,from.z),end=new THREE.Vector3(to.x,to.y,to.z);
 const gazeStart=new THREE.Vector3(from.tx,from.ty,from.tz),gazeEnd=new THREE.Vector3(to.tx,to.ty,to.tz);
 const departure=gazeStart.clone().sub(start).normalize(),arrival=gazeEnd.clone().sub(end).normalize();
 const distance=start.distanceTo(end),pullback=THREE.MathUtils.clamp(distance*(wide?.16:.10),2.5,wide?14:7);
 const c1=start.clone().addScaledVector(departure,-pullback);
 const c2=end.clone().addScaledVector(arrival,-Math.min(wide?24:12,distance*.24));
 c1.y+=wide?3:.8;c2.y+=wide?4:1.4;
 const curve=new THREE.CubicBezierCurve3(start,c1,c2,end);curve.arcLengthDivisions=240;
 const position=new THREE.Vector3(),gaze=new THREE.Vector3();
 return {curve,sample(t){
  const progress=smootherstep(t);curve.getPointAt(progress,position);
  gaze.copy(gazeStart).lerp(gazeEnd,progress);
  return {x:position.x,y:position.y,z:position.z,tx:gaze.x,ty:gaze.y,tz:gaze.z};
 }};
}

// These stars live along the actual camera route. Nearby stars cross the view
// faster than distant ones; their small trails follow the world-space tangent.
export function createFlightDust(curve,mobile){
 const group=new THREE.Group(),count=mobile?4200:10000;
 const positions=new Float32Array(count*3),sizes=new Float32Array(count),directions=new Float32Array(count*3);
 let seed=801;const rand=()=>{seed=seed*16807%2147483647;return(seed-1)/2147483646;};
 const samples=new Float32Array(count),radialX=new Float32Array(count),radialY=new Float32Array(count);
 for(let k=0;k<count;k++){
  samples[k]=rand();
  const a=rand()*Math.PI*2,r=3+Math.pow(rand(),.6)*28;
  radialX[k]=Math.cos(a)*r;radialY[k]=Math.sin(a)*r;sizes[k]=.02+Math.pow(rand(),6)*.18;
 }
 const uniforms={uPresence:{value:0},uSpeed:{value:0},uScale:{value:innerHeight}};
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));geometry.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
 const points=new THREE.Points(geometry,new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:`attribute float aSize;uniform float uScale;varying float vFade;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(aSize*uScale/max(1.,-p.z),.7,12.);vFade=smoothstep(1.,4.,-p.z)*(1.-smoothstep(50.,120.,-p.z));}`,
  fragmentShader:`uniform float uPresence;varying float vFade;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(.65,.83,1.,exp(-r*r*10.)*.65*uPresence*vFade);}`
 }));points.frustumCulled=false;group.add(points);
 const n=mobile?500:1200,linePos=new Float32Array(n*6),lineDirection=new Float32Array(n*6),ends=new Float32Array(n*2);
 for(let k=0;k<n;k++)ends[k*2+1]=1;
 const lineGeo=new THREE.BufferGeometry();lineGeo.setAttribute('position',new THREE.BufferAttribute(linePos,3).setUsage(THREE.DynamicDrawUsage));lineGeo.setAttribute('aDirection',new THREE.BufferAttribute(lineDirection,3).setUsage(THREE.DynamicDrawUsage));lineGeo.setAttribute('aEnd',new THREE.BufferAttribute(ends,1));
 const trails=new THREE.LineSegments(lineGeo,new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:`attribute vec3 aDirection;attribute float aEnd;uniform float uSpeed;varying float vFade;void main(){vec3 point=position-aDirection*aEnd*uSpeed*1.5;vec4 p=modelViewMatrix*vec4(point,1.);gl_Position=projectionMatrix*p;vFade=(1.-aEnd*.95)*smoothstep(2.,6.,-p.z)*(1.-smoothstep(15.,50.,-p.z));}`,
  fragmentShader:`uniform float uPresence,uSpeed;varying float vFade;void main(){gl_FragColor=vec4(.45,.72,1.,uPresence*uSpeed*vFade*.45);}`
 }));trails.frustumCulled=false;group.add(trails);
 // Refill the same GPU buffers for every journey; no geometry/material churn on click.
 const up=new THREE.Vector3(0,1,0),point=new THREE.Vector3(),direction=new THREE.Vector3(),right=new THREE.Vector3(),vertical=new THREE.Vector3();
 group.userData.reset=route=>{
  const a=route.v0,b=route.v1,c=route.v2,d=route.v3;
  for(let k=0;k<count;k++){
   const t=route.getUtoTmapping(samples[k]),s=1-t;route.getPoint(t,point);
   direction.set(3*s*s*(b.x-a.x)+6*s*t*(c.x-b.x)+3*t*t*(d.x-c.x),3*s*s*(b.y-a.y)+6*s*t*(c.y-b.y)+3*t*t*(d.y-c.y),3*s*s*(b.z-a.z)+6*s*t*(c.z-b.z)+3*t*t*(d.z-c.z)).normalize();
   right.crossVectors(direction,up).normalize();vertical.crossVectors(right,direction).normalize();
   point.addScaledVector(right,radialX[k]).addScaledVector(vertical,radialY[k]);
   const j=k*3;positions[j]=point.x;positions[j+1]=point.y;positions[j+2]=point.z;directions[j]=direction.x;directions[j+1]=direction.y;directions[j+2]=direction.z;
   if(k<n)for(let end=0;end<2;end++){const at=k*6+end*3;linePos[at]=point.x;linePos[at+1]=point.y;linePos[at+2]=point.z;lineDirection[at]=direction.x;lineDirection[at+1]=direction.y;lineDirection[at+2]=direction.z;}
  }
  geometry.attributes.position.needsUpdate=true;lineGeo.attributes.position.needsUpdate=true;lineGeo.attributes.aDirection.needsUpdate=true;
  uniforms.uPresence.value=0;uniforms.uSpeed.value=0;
 };
 group.userData.update=(progress,pixelRatio)=>{uniforms.uPresence.value=Math.sin(progress*Math.PI);uniforms.uSpeed.value=Math.pow(Math.sin(progress*Math.PI),2);uniforms.uScale.value=innerHeight*pixelRatio;};
 if(curve)group.userData.reset(curve);
 return group;
}
