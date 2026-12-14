import * as THREE from 'three';

// RG stores velocity in viewport heights/second, B suspended soot, A horizontal displacement.
const advance = `
uniform sampler2D previous;
uniform vec2 startPoint,endPoint;
uniform float aspect,dt,elapsed;
varying vec2 uvFlow;
void main(){
  vec2 scale=vec2(aspect,1.);
  vec2 p=uvFlow*scale;
  vec2 stroke=endPoint-startPoint;
  float distanceMoved=length(stroke);
  vec2 dir=stroke/max(distanceMoved,.00001);
  vec2 side=vec2(-dir.y,dir.x);
  vec2 d=p-startPoint-stroke*clamp(dot(p-startPoint,stroke)/max(dot(stroke,stroke),.000001),0.,1.);
  float radius=.046+.018*sin(19.*p.x+13.*p.y+elapsed);
  vec2 r=d/radius;
  float force=min(distanceMoved*6.,.42);
  // A moving obstacle pushes air ahead and rolls it back along both sides.
  vec2 kick=force*exp(-dot(r,r))*(dir*(1.-2.*pow(abs(dot(r,side)),2.))
              +side*2.*dot(r,dir)*dot(r,side));
  vec4 here=texture2D(previous,uvFlow);
  vec2 wind=vec2(.055+.016*sin(p.y*17.+elapsed),.035+.055*here.b);
  vec2 back=uvFlow-dt*(here.xy+kick+wind)/scale;
  vec4 old=texture2D(previous,back);
  vec2 velocity=old.xy*exp(-1.18*dt)+kick;
  float wake=exp(-dot(r,r)*.62)*smoothstep(.08,.76,abs(dot(r,side)));
  float soot=min(1.,old.b*exp(-.84*dt)+wake*force*2.8);
  float displacement=clamp(old.a*exp(-.76*dt)+velocity.x*dt,-.18,.18);
  float border=smoothstep(0.,.022,min(min(p.x,aspect-p.x),min(p.y,1.-p.y)));
  gl_FragColor=vec4(velocity,soot,displacement)*border;
}`;

export function createSmokeFlow(renderer: THREE.WebGLRenderer) {
  const make=()=>new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false});
  let read=make(),write=make(),active=false;
  const startPoint=new THREE.Vector2(),endPoint=new THREE.Vector2();
  const uniforms={
    previous:{value:read.texture},startPoint:{value:startPoint},endPoint:{value:endPoint},
    aspect:{value:1},dt:{value:0},elapsed:{value:0},
  };
  const material=new THREE.ShaderMaterial({
    uniforms,fragmentShader:advance,
    vertexShader:'varying vec2 uvFlow; void main(){uvFlow=uv;gl_Position=vec4(position.xy,0.,1.);}',
  });
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
  quad.frustumCulled=false;
  const camera=new THREE.OrthographicCamera();
  return {
    resize(aspect:number){
      uniforms.aspect.value=aspect;
      const h=Math.round(320/Math.max(1,aspect));
      for(const buffer of [read,write]){
        buffer.setSize(Math.max(1,Math.round(h*aspect)),Math.max(1,h));
        renderer.setRenderTarget(buffer);
        renderer.clear();
      }
      renderer.setRenderTarget(null);
      active=false;
    },
    move(point:THREE.Vector2){
      endPoint.set((point.x+.5)*uniforms.aspect.value,point.y+.5);
      if(!active) startPoint.copy(endPoint);
      active=true;
    },
    release(){active=false;startPoint.copy(endPoint);},
    step(dt:number){
      const steps=Math.max(1,Math.ceil(dt*90));
      const destination=endPoint.clone(),origin=startPoint.clone();
      uniforms.dt.value=dt/steps;
      for(let i=1;i<=steps;i++){
        endPoint.lerpVectors(origin,destination,i/steps);
        uniforms.elapsed.value+=dt/steps;
        uniforms.previous.value=read.texture;
        renderer.setRenderTarget(write);
        renderer.render(quad,camera);
        [read,write]=[write,read];
        startPoint.copy(endPoint);
      }
      renderer.setRenderTarget(null);
      return read.texture;
    },
    dispose(){read.dispose();write.dispose();quad.geometry.dispose();material.dispose();},
  };
}
