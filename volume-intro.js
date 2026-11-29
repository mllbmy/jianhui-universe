import * as THREE from './assets/vendor/three.module.min.js';
import {noise} from './cinematic.js?v=galaxy-2';

// Intro and idle share one volume and one uninterrupted simulation clock.
export function createWaterIntro(renderer){
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(46,innerWidth/innerHeight,.1,180);
 const state={age:0,exit:0},pointer=new THREE.Vector2();let last=0;
 const count=innerWidth<701?48000:132000;
 const positions=new Float32Array(count*3),seeds=new Float32Array(count),sizes=new Float32Array(count);
 let seed=312;const rand=()=>{seed=seed*16807%2147483647;return(seed-1)/2147483646;};
 for(let k=0;k<count;k++){positions.set([rand(),rand(),rand()],k*3);seeds[k]=rand();sizes[k]=k<130?.45+rand()*.7:.038+Math.pow(rand(),5)*.24;}
 const uniforms={uTime:{value:0},uOpacity:{value:1},uMist:{value:0},uScale:{value:innerHeight*renderer.getPixelRatio()},uPointer:{value:pointer},uAspect:{value:camera.aspect},uExit:{value:0}};
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('aSeed',new THREE.BufferAttribute(seeds,1));geometry.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
 const material=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:`attribute float aSeed,aSize;uniform float uTime,uScale,uAspect,uExit,uMist;uniform vec2 uPointer;varying float vLight,vBlur,vSeed;${noise}
 void main(){float y=fract(position.y-uTime*(.008+aSeed*.004))*48.-24.;float arm=floor(position.x*7.);float angle=arm*.8976+y*.21+uTime*.055;float spread=fract(position.x*7.);float width=2.3+spread*2.3;float z=sin(angle)*width+(position.z-.5)*5.;float x=-6.2+cos(angle)*width+sin(y*.27+uTime*.2)*1.2;
 vec3 field=vec3(x*.38,y*.22,z*.3);x+=(fbm(field+uTime*.06)-.5)*3.1;z+=(fbm(field+17.)-.5)*3.;vec3 p=vec3(x,y,z);if(aSize>.3){p=vec3((position.x-.5)*40.,y,8.+position.z*13.);}
 if(uAspect<1.)p.x+=5.2;vec2 diff=p.xy-uPointer*vec2(27.*uAspect,27.);float force=exp(-dot(diff,diff)*.12);p.xy+=vec2(-diff.y,diff.x)*force*.22;p.z+=force*1.3;p.z+=uExit*24.;
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float depth=abs(-mv.z-25.);vBlur=smoothstep(7.,19.,depth);gl_PointSize=clamp((aSize+vBlur*.07+uMist*1.2)*uScale/max(1.,-mv.z),.8,95.);vLight=(.5+aSeed*.85)*smoothstep(-24.,-18.,y)*(1.-smoothstep(18.,24.,y));vLight*=mix(1.,.28,vBlur);vLight*=.8+force*.7;if(aSize>.3)vLight=.16;vSeed=aSeed;if(mv.z>-.3){gl_PointSize=0.;vLight=0.;}}`,
 fragmentShader:`uniform float uOpacity,uMist;varying float vLight,vBlur,vSeed;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float falloff=exp(-r*r*mix(9.,4.,max(vBlur,uMist)))*(1.-smoothstep(.75,1.,r));vec3 c=mix(vec3(.09,.40,.85),vec3(.59,.86,1.),smoothstep(.2,.8,vSeed));c=mix(c,vec3(.95,.98,1.),step(.94,vSeed));c=mix(c,vec3(.07,.35,.68),uMist);gl_FragColor=vec4(c,falloff*vLight*uOpacity*mix(1.,.065,uMist));\n#include <colorspace_fragment>}`});
 const points=new THREE.Points(geometry,material);points.frustumCulled=false;scene.add(points);
 const mistGeo=new THREE.BufferGeometry();for(const [key,value] of Object.entries(geometry.attributes))mistGeo.setAttribute(key,value);mistGeo.setDrawRange(130,innerWidth<701?2600:6500);
 const mistMat=material.clone();mistMat.uniforms={...uniforms,uMist:{value:1}};const mist=new THREE.Points(mistGeo,mistMat);mist.frustumCulled=false;scene.add(mist);
 const atmosphere=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:false,
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,.999,1.);}`,
 fragmentShader:`varying vec2 vUv;uniform float uTime,uOpacity,uAspect;${noise}void main(){vec2 p=vUv;float center=uAspect<1.?.5:.32;float beam=exp(-pow((p.x-center+sin(p.y*5.+uTime*.1)*.025)/.22,2.));float n=fbm(vec3(p*vec2(8.,4.),uTime*.025));vec3 c=vec3(.002,.006,.014)+vec3(.02,.11,.20)*beam*(.25+n*.7);c+=vec3(.006,.022,.045)*pow(p.y,3.)*beam;gl_FragColor=vec4(c,uOpacity);}`}));atmosphere.renderOrder=-10;atmosphere.frustumCulled=false;scene.add(atmosphere);
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*x*(x*(x*6-15)+10);};
 return {scene,camera,state,complete(){state.age=6;},resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();uniforms.uAspect.value=camera.aspect;uniforms.uScale.value=innerHeight*renderer.getPixelRatio();},
 update(time,mouse,reduced){const dt=last?Math.min(.06,Math.max(0,time-last)):0;last=time;state.age=reduced?6:state.age+dt;const arrival=smooth(state.age/4.2);pointer.lerp(new THREE.Vector2(mouse.x,mouse.y),.04);uniforms.uTime.value=reduced?0:state.age;uniforms.uOpacity.value=1-smooth(state.exit);uniforms.uExit.value=state.exit;
 camera.position.set((1-arrival)*4+(reduced?0:mouse.x*.7),(1-arrival)*2+(reduced?0:mouse.y*.35),25+(1-arrival)*9-state.exit*9);camera.lookAt(0,0,0);camera.updateMatrixWorld();},
 info(){return {variant:'procedural-volume',particles:count,sourceImage:false,imageReady:true,labelReady:state.age>1.1,age:state.age,exit:state.exit};},
 dispose(){geometry.dispose();material.dispose();mistGeo.dispose();mistMat.dispose();atmosphere.geometry.dispose();atmosphere.material.dispose();}};
}
