import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { nav } from '../../data/site';

function makeDisplay() {
  const atlas = document.createElement('canvas');
  atlas.width = 128; atlas.height = 96 * nav.length;
  const ink = atlas.getContext('2d')!;
  const icons = [
    ['01110','11111','01110','00000','11111','11111'],
    ['01110','01010','11111','11111','00100','11111'],
    ['11110','10011','10101','10001','11111','10101'],
  ];
  nav.forEach(({ label }, i) => {
    const y = i * 96;
    ink.fillStyle = '#bdd27c'; ink.fillRect(0,y,128,96);
    ink.fillStyle = '#293e35';
    icons[i].forEach((row,r) => [...row].forEach((cell,c) => {
      if(cell==='1') ink.fillRect(49+c*6,y+12+r*6,6,6);
    }));
    ink.textAlign = 'center'; ink.font = 'bold 17px monospace';
    ink.fillText(label.toUpperCase(),64,y+74);
  });
  const texture = new THREE.CanvasTexture(atlas);
  texture.magFilter = THREE.NearestFilter;
  const material = new THREE.ShaderMaterial({
    uniforms: { atlas: {value:texture}, stage:{value:0} },
    vertexShader: 'varying vec2 lcd; void main(){lcd=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 lcd; uniform sampler2D atlas; uniform float stage;
      void main(){
        vec3 color = texture2D(atlas, vec2(lcd.x,(lcd.y+2.-stage)/3.)).rgb;
        float row = fract(lcd.y*96.);
        float scan = (1.-smoothstep(.0,.16,row))*(1.-smoothstep(.15,.75,fwidth(lcd.y)*96.));
        gl_FragColor = vec4(color*(.94-.14*scan),1.);
      }`,
  });
  return {material, texture};
}

function disposeMeshes(model: THREE.Object3D) {
  const materials = new Set<THREE.Material>();
  model.traverse(node=>{
    if(!(node instanceof THREE.Mesh)) return;
    node.geometry.dispose();
    for(const m of Array.isArray(node.material)?node.material:[node.material]) materials.add(m);
  });
  materials.forEach(m=>m.dispose());
}

export default function Relic({ stage }: { stage: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const selected = useRef(stage);
  useEffect(()=>{selected.current=stage;},[stage]);
  useEffect(()=>{
    const el = canvas.current!;
    let renderer: THREE.WebGLRenderer;
    try {renderer=new THREE.WebGLRenderer({canvas:el,alpha:true,antialias:true});}
    catch {return;}
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    const scene=new THREE.Scene();
    const studio=new RoomEnvironment();
    const pmrem=new THREE.PMREMGenerator(renderer);
    const reflection=pmrem.fromScene(studio,.04);
    scene.environment=reflection.texture;
    scene.environmentIntensity=.44;
    studio.dispose(); pmrem.dispose();
    scene.add(new THREE.HemisphereLight('#f5eeff','#50427a',.72));
    const key=new THREE.DirectionalLight('#fff3e3',1.65);
    key.position.set(-3,5,6); scene.add(key);
    const camera=new THREE.PerspectiveCamera(33,1,.1,35);
    camera.position.z=7.3;
    const display=makeDisplay();
    const root=new THREE.Group(), handset=new THREE.Group(), cart=new THREE.Group();
    root.add(handset,cart); scene.add(root);
    let disposed=false;
    const loader=new GLTFLoader();
    async function mount(file:string,holder:THREE.Group,height:number,isHandset:boolean) {
      const {scene:model}=await loader.loadAsync('/glb/'+file);
      if(disposed){disposeMeshes(model);return;}
      // Both exports lie flat on the XZ plane, with the controls facing +Y.
      // Runtime console palette; the GLB exports stay untouched.
      model.traverse(node=>{
        if(!(node instanceof THREE.Mesh)) return;
        const parts = Array.isArray(node.material) ? node.material : [node.material];
        for(const part of parts) {
          if(!(part instanceof THREE.MeshStandardMaterial)) continue;
          if(part.color.r>.95 && part.color.g>.95 && part.color.b>.95){
            part.color.set(isHandset?'#aaa4b8':'#635e77');
            part.roughness=.52;part.metalness=.16;
          }
        }
        const button = /^(A|B)(001)?$/.test(node.name);
        const control = /^(D_pad|Dpad|select|start)/i.test(node.name);
        if(button || control){
          node.material=new THREE.MeshStandardMaterial({color:button?'#833966':'#343142',roughness:.48});
        }
      });
      if(isHandset){
        const lcd=new THREE.Mesh(new THREE.PlaneGeometry(6.44,5.48),display.material);
        lcd.position.set(0,1.55,-4.0);lcd.rotation.x=-Math.PI/2;model.add(lcd);
      }
      const upright=new THREE.Group();upright.add(model);model.rotation.x=Math.PI/2;
      const box=new THREE.Box3().setFromObject(upright);
      const scale=height/box.getSize(new THREE.Vector3()).y;
      upright.scale.setScalar(scale);
      upright.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
      holder.add(upright);
    }
    void Promise.allSettled([mount('gameboy.glb',handset,3.06,true),mount('gb_cartridge.glb',cart,.97,false)]).then(results=>{
      for(const result of results) if(result.status==='rejected') console.warn('Console model could not load',result.reason);
    });
    handset.position.set(-.22,-.04,0);
    handset.rotation.set(.08,-.43,-.10);
    cart.position.set(1.14,-.73,.37);cart.rotation.set(-.18,.48,.18);
    const pointer=new THREE.Vector2(),motion=matchMedia('(prefers-reduced-motion: reduce)');
    const move=(e:PointerEvent)=>pointer.set(e.clientX/window.innerWidth-.5,e.clientY/window.innerHeight-.5);
    const resize=()=>{const w=el.clientWidth,h=el.clientHeight;renderer.setSize(w,h,false);
      camera.aspect=w/Math.max(h,1);camera.position.z=Math.max(7.3,4.9/camera.aspect);camera.updateProjectionMatrix();};
    const observer=new ResizeObserver(resize);observer.observe(el);resize();
    let frame=0,elapsed=0,previous=performance.now();
    const draw=(now:number)=>{
      const dt=Math.min(.05,(now-previous)/1000);previous=now;
      if(!motion.matches) elapsed+=dt;
      display.material.uniforms.stage.value=selected.current;
      root.rotation.y=THREE.MathUtils.damp(root.rotation.y,motion.matches?0:pointer.x*.52,5,dt);
      root.rotation.x=THREE.MathUtils.damp(root.rotation.x,motion.matches?0:pointer.y*.22,5,dt);
      root.position.y=.045*Math.sin(elapsed*.85);cart.rotation.y=.48+.18*Math.sin(elapsed*.56);
      renderer.render(scene,camera);frame=requestAnimationFrame(draw);
    };
    window.addEventListener('pointermove',move);frame=requestAnimationFrame(draw);
    return ()=>{disposed=true;cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('pointermove',move);
      disposeMeshes(root);display.material.dispose();display.texture.dispose();reflection.dispose();renderer.dispose();};
  },[]);
  return <canvas className="relic" ref={canvas} role="img" aria-label={'Game Boy and cartridge. LCD showing '+nav[stage].label}/>;
}
