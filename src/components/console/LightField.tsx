import { createSmokeFlow } from './smokeFlow';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const fragmentShader = `
  uniform vec2 viewport;
  uniform vec2 pointer;
  uniform float time;
  uniform vec3 tint;
  varying vec2 uvScreen;

  // Intersect the exact facet planes so the silhouette and joins stay sharp.
  bool traceGem(vec3 start, vec3 ray, out float nearT, out float farT,
                out vec3 entryNormal, out vec3 exitNormal) {
    nearT = -100.;
    farT = 100.;
    for (int i = 0; i < 25; i++) {
      vec3 n = vec3(0.,1.,0.);
      float offset = .38;
      if (i > 0) {
        int facet = i-1;
        float angle = float(facet%8)*.78539816;
        float slope = facet < 8 ? .91 : (facet < 16 ? 0. : -1.10);
        n = vec3(cos(angle),slope,sin(angle));
        offset = .98 + (facet < 8 ? .91*.055 : (facet < 16 ? 0. : 1.10*.045));
      }
      float side = dot(n,ray);
      float gap = offset-dot(n,start);
      if (abs(side)<.00001) {
        if(gap<0.) return false;
      } else {
        float t = gap/side;
        if (side<0. && t>nearT) { nearT=t; entryNormal=normalize(n); }
        if (side>0. && t<farT) { farT=t; exitNormal=normalize(n); }
      }
      if(nearT>farT) return false;
    }
    return farT>max(nearT,0.);
  }

  // White studio lights reveal the cut, with narrow laser reflections
  // travelling through the same optical path as the softboxes.
  vec3 studio(vec3 ray) {
    float key = pow(max(0.,dot(ray,normalize(vec3(-.62,.88,.48)))),10.);
    float strip = exp(-abs(ray.y+.42*ray.x-.20)*21.) * smoothstep(-.2,.35,ray.z);
    float rim = pow(max(0.,dot(ray,normalize(vec3(.85,.7,-.5)))),24.);
    float fill = pow(max(0.,dot(ray,normalize(vec3(-.94,-.22,.30)))),2.5);
    float bounce = pow(max(0.,dot(ray,normalize(vec3(.72,.03,-.91)))),3.);
    float laser = exp(-abs(ray.y-.68*ray.x+.22*sin(time*.34))*72.);
    return vec3(.07 + key*1.5 + strip*.91 + rim*1.1 + fill*.45 + bounce*.33)
         + vec3(.12,.52,1.)*laser*.56;
  }

  // Closest points on a camera ray and a laser segment in world space.
  // The camera ray stops at the diamond, so rear beams are physically occluded.
  vec3 laserField(vec3 origin, vec3 ray, float surfaceT) {
    vec3 light = vec3(0.);
    for (int i=0; i<12; i++) {
      float beam = float(i);
      float bank = i<6 ? -1. : 1.;
      float z = i<3 ? 1.45-beam*.36 : -1.05-(beam-3.)*.54;
      vec3 source = vec3(bank*5.5, .75*sin(beam*1.87), z);
      vec3 end = vec3(-bank*5.5, 1.8*cos(beam*2.17+time*(.18+.009*beam)), z+.82*sin(beam*3.9));
      vec3 delta = end-source;
      float lengthOfBeam = length(delta);
      vec3 axis = delta/lengthOfBeam;
      vec3 offset = origin-source;
      float alignment = dot(ray,axis);
      float alongView = dot(ray,offset);
      float alongBeam = dot(axis,offset);
      float atBeam = clamp((alongBeam-alignment*alongView) /
                            max(.0001,1.-alignment*alignment),0.,lengthOfBeam);
      float atRay = max(.01,alignment*atBeam-alongView);
      if(atRay>=surfaceT) continue;
      float gap = length(offset+ray*atRay-axis*atBeam);
      // Projected beam width changes with distance. The closest beams carry
      // a softer halo, as they sit forward of the focal plane.
      float pixel = max(.002, atRay*1.46/viewport.y);
      float defocus = .004*max(0.,abs(atRay-3.8)-.65);
      float core = exp(-gap/(pixel+defocus)) * pixel/(pixel+defocus);
      float halo = exp(-gap/(.019+defocus*3.));
      float haze = exp(-gap/.070);
      vec3 hue = i%3==0 ? vec3(1.,.052,.15) : mix(vec3(.07,.47,1.),tint,.16);
      float power = (.76+.13*sin(beam*2.9+time*.42))*exp(-atRay*.105);
      light += power*(hue*(core*1.4+halo*.33+haze*.065)+vec3(core*.47));
    }
    return light;
  }

  vec3 dispersedRay(vec3 inside, vec3 exitNormal, vec3 fallback, float ior) {
    vec3 direction = refract(inside,-exitNormal,ior);
    return dot(direction,direction)>.01 ? direction : fallback;
  }
  void main() {
    float aspect = viewport.x/viewport.y;
    vec2 p = (uvScreen-.5)*vec2(aspect,1.);
    p.y -= .019*sin(time*.85);
    p *= max(1., .69/aspect);
    vec3 origin = vec3(0.,0.,3.8);
    p.y -= .025;
    vec3 ray = normalize(vec3(p*4.1,-2.8));
    // Orbit the viewpoint and its rays together. Near beams sweep farther
    // across the image than distant ones as the viewpoint shifts.
    float yaw = .19+pointer.x*.86+.12*sin(time*.31);
    float pitch = -.37+pointer.y*.54+.045*sin(time*.44);
    mat2 yRotate = mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw));
    mat2 xRotate = mat2(cos(pitch),-sin(pitch),sin(pitch),cos(pitch));
    origin.xz = yRotate*origin.xz; ray.xz = yRotate*ray.xz;
    origin.yz = xRotate*origin.yz; ray.yz = xRotate*ray.yz;
    // Rotate the diamond independently from the room and its beams.
    float spin = time*.23;
    mat2 rotateGem = mat2(cos(spin),-sin(spin),sin(spin),cos(spin));
    vec3 gemOrigin = origin, gemRay = ray;
    gemOrigin.xz = rotateGem*gemOrigin.xz;
    gemRay.xz = rotateGem*gemRay.xz;
    float enterT, leaveT;
    vec3 normal, farNormal;
    vec3 color = vec3(0.);
    bool hitGem = traceGem(gemOrigin,gemRay,enterT,leaveT,normal,farNormal);
    float surfaceT = hitGem ? enterT : 100.;
    if(hitGem) {
      vec3 hit = gemOrigin + gemRay*enterT;
      float ior = 2.40;
      vec3 inside = refract(gemRay,normal,1./ior);
      vec3 point = hit + inside*.001;
      vec3 transmitted = vec3(0.);
      float path = 0.;
      for(int bounce=0; bounce<3; bounce++) {
        vec3 exitNormal, unusedNormal;
        if(!traceGem(point,inside,enterT,leaveT,unusedNormal,exitNormal)) break;
        path += leaveT;
        vec3 outRay = refract(inside,-exitNormal,ior);
        if(dot(outRay,outRay)>.01) {
          // Wavelengths leave each facet at slightly different angles.
          vec3 redRay = dispersedRay(inside,exitNormal,outRay,2.36);
          vec3 blueRay = dispersedRay(inside,exitNormal,outRay,2.45);
          transmitted = vec3(studio(redRay).r,studio(outRay).g,studio(blueRay).b);
          break;
        }
        point += inside*leaveT;
        inside = reflect(inside,exitNormal);
        point += inside*.001;
      }
      vec3 reflected = studio(reflect(gemRay,normal));
      float fresnel = .17+.83*pow(1.-abs(dot(gemRay,normal)),5.);
      vec3 absorption = vec3(exp(-path*.055));
      color = mix(transmitted*absorption,reflected,fresnel);
      color += reflected*.20 + vec3(.035);
      color = pow(clamp(color,0.,1.),vec3(.70));
    }
    color += laserField(origin,ray,surfaceT);
    gl_FragColor = vec4(color,1.);
  }
`;

// Each five-bit row maps directly to five glass panes, top to bottom.
const letters: Record<string, number[]> = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30],
  C:[15,16,16,16,16,16,15], D:[30,17,17,17,17,17,30],
  E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15], H:[17,17,17,31,17,17,17],
  I:[31,4,4,4,4,4,31], J:[7,2,2,2,2,18,12],
  K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,25,21,19,19,17],
  O:[14,17,17,17,17,17,14], P:[30,17,17,30,16,16,16],
  Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4],
  U:[17,17,17,17,17,17,14], V:[17,17,17,17,17,10,4],
  W:[17,17,17,21,21,21,10], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31],
};
const messages = ['HARRY WEBB', 'SOFTWARE ENGINEER'];

const windowShader = `
  uniform vec2 viewport;
  uniform float time;
  uniform float columns;
  uniform sampler2D nameMask;
  uniform float messageCount;
  uniform vec2 titleSize;
  uniform float motionEnabled;
  uniform sampler2D flowMap;
  uniform vec2 journey;
  varying vec2 uvScreen;

  float hash(vec2 id) {
    return fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);
  }

  float fogNoise(vec2 p) {
    vec2 id=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(id),hash(id+vec2(1,0)),f.x),
               mix(hash(id+vec2(0,1)),hash(id+vec2(1)),f.x),f.y);
  }

  float smoke(vec2 p) {
    float density=0.;
    float weight=.53;
    for(int i=0;i<4;i++){
      density+=weight*fogNoise(p);
      p=mat2(1.63,-1.21,1.21,1.63)*p+3.7;
      weight*=.49;
    }
    return density;
  }

  // Keep each particle's orbit and glow inside its moving cell.
  vec3 cinders(vec2 screen,float scale,float seed,vec2 speed,float emberRatio,float t) {
    vec2 field=(screen-speed*t)*scale;
    field.x+=.42*sin(screen.y*6.+t*.53+seed);
    vec2 id=floor(field)+seed;
    float n=hash(id);
    if(n>.32) return vec3(0.);
    float a=hash(id+13.7), b=hash(id+41.3);
    float phase=t*(.55+b*.85)+a*6.283;
    vec2 orbit=vec2(sin(phase),cos(phase*.71));
    vec2 d=fract(field)-.5-.36*(vec2(a,b)-.5)-.095*orbit;
    float size=.52+.67*hash(id+7.);
    d/=size;
    float aa=min(.06,scale/viewport.y/size);
    float flicker=.5+.5*sin(phase*2.3+sin(phase*4.1));
    if(hash(id+19.)<emberRatio) {
      // Hot core, copper shell and a cooling taper following the wind.
      d.x-=d.y*(.38+.26*cos(phase));
      float r=length(d*vec2(1.,.72));
      float core=1.-smoothstep(.009,.024+aa,r);
      float halo=exp(-r*22.)*(1.-smoothstep(.12,.19,r));
      float trail=clamp(-d.y/(.07+.11*b),0.,1.);
      float streak=(1.-smoothstep(.0,.016*(1.-trail)+aa,abs(d.x+.012*sin(4.*trail))))
                   *(1.-trail)*step(d.y,0.);
      return (.45+.65*flicker)*(vec3(1.,.68,.28)*core
             +vec3(.95,.085,.009)*halo+vec3(.74,.12,.012)*streak);
    }
    // A chipped flake narrows as it turns edge-on, exposing a lighter face.
    float angle=phase+sin(phase*.63);
    vec2 q=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*d;
    q.x/=.26+.74*abs(cos(phase*.82));
    q.x+=.36*q.y;
    float shard=max(abs(q.x)-.025+.24*q.y,abs(q.y+.32*q.x)-.051);
    shard=max(shard,.5*q.x-q.y-.043);
    float flake=1.-smoothstep(-aa,aa,shard);
    float facet=smoothstep(-aa,aa,q.x+.19*q.y);
    return flake*mix(vec3(.29,.26,.25),vec3(.85,.77,.68),facet)
           *(.32+.65*flicker);
  }

  void main() {
    vec2 scale = vec2(viewport.x/viewport.y,1.);
    vec2 screen = (uvScreen-.5)*scale;
    float cellSize = scale.x/columns*(1.+2.8*journey.x*journey.x);
    vec2 offset = .5*mod(titleSize,2.);
    vec2 index = floor(screen/cellSize+offset);
    vec2 center = (index+.5-offset)*cellSize;
    vec2 local = (screen-center)/cellSize;
    vec2 corner = abs(local)-.38;
    float edge = length(max(corner,0.))+min(max(corner.x,corner.y),0.)-.085;
    float pane = 1.-smoothstep(-.012,.022,edge);
    float rim = exp(-abs(edge+.018)*37.)*pane;
    float variation = hash(index);
    // Every cell samples a smaller patch of the same moving field.
    vec2 samplePoint = center + (screen-center)*(.38+.13*variation+.18*rim);
    vec2 p = mix(screen,samplePoint,pane);
    float t=time*motionEnabled;
    float clockTime=mix(7.,t+2.25*(1.-exp(-t*1.6)),motionEnabled);
    float page=mod(floor(clockTime/15.),messageCount);
    float phase=mod(clockTime,15.);
    vec4 flow=texture2D(flowMap,uvScreen)*motionEnabled;
    // Neighbouring blocks hold different smoke frames while input stays live.
    float pixelSize = max(3. / viewport.y, cellSize * .24);
    vec2 smokePixel = floor(screen / pixelSize);
    vec2 block = floor(smokePixel / vec2(4., 2.));
    float seed = hash(block);
    float cadence = mix(7., 13., seed);
    float tick = floor(t * cadence + seed);
    float heldTime = (tick - seed) / cadence;
    float stale = smoothstep(.68, .96, hash(block + floor(tick / 4.)));
    float delay = min(t, t - heldTime + stale * .31) * motionEnabled;
    float smokeTime = t - delay;
    vec2 snapped = (smokePixel + .5) * pixelSize;
    vec2 samplePosition = mix(p, snapped, .72 + .28 * stale);
    samplePosition.x += stale * pixelSize * (seed - .5) * 3. * motionEnabled;

    vec2 smokePoint=samplePosition-vec2(flow.a,flow.y*.12+flow.b*.035);
    vec2 drift=smokePoint*3.+vec2(0.,journey.y*3.)-vec2(smokeTime*.27,smokeTime*.09);
    float curl=smoke(drift);
    float soot=smoke(drift*1.55+vec2(curl*2.8,-curl*2.)+vec2(0.,smokeTime*.14));
    float wisps=smoke(drift*3.+vec2(soot*3.,curl*2.));
    float density=.68*soot+.32*wisps;

    // The same turbulent boundary drives both the visible plume and the tiles.
    // Travel across the entire viewport with room for both soft edges
    // and turbulent displacement before the clock wraps.
    float arrival=3.35+4.0*uvScreen.x+2.3*(smokePoint.x-samplePosition.x)+1.65*(density-.5)+.24*sin(screen.y*8.);
    float age=phase-arrival;
    float tail=age-4.1+.65*(curl-.5);
    float heldAge=age-delay;
    float heldTail=tail-delay;
    float plume=exp(-heldAge*heldAge*2.)+.48*exp(-heldTail*heldTail*2.);
    float band=smokePoint.y+.18*sin(smokePoint.x*3.-smokeTime*.17)+.63*(curl-.5);
    float heat=exp(-abs(band)*4.)*smoothstep(.28,.76,density);
    float veins=exp(-abs(density-.56)*38.);
    vec3 light=vec3(.13,.115,.13)*density*density;
    light+=vec3(.68,.024,.012)*heat*(.64+.52*veins);
    light+=plume*smoothstep(.22,.72,density)*
           (vec3(.39,.09,.065)+vec3(.22,.22,.23)*wisps);
    float stirred=flow.b*smoothstep(.18,.68,density+.14*wisps);
    light+=stirred*(vec3(.46,.14,.085)+vec3(.34,.31,.29)*wisps);
    // Long, torn edges of light travel through the smoke as the visitor scrolls.
    vec2 silk = smokePoint + vec2(0., .13*sin(journey.y*12.));
    float sweep = .29*sin(3.3*silk.x + .19*smokeTime) + .09*cos(5.*silk.x-.12*smokeTime);
    float seam = silk.y-sweep+.21*(curl-.5)+.045*(wisps-.5);
    float intensity = (.28+.72*soot)*(.6+.4*sin(4.*silk.x+.22*smokeTime));
    float thread = exp(-abs(seam)*105.);
    float folds = exp(-abs(seam)*12.)*(.55+.45*cos(170.*seam+7.*curl));
    light += intensity*(vec3(.95,.09,.025)*folds+vec3(1.,.39,.18)*thread);
    light += vec3(.36,.018,.009)*exp(-abs(seam)*5.)*density;
    light *= 1.-.55*smoothstep(.36,.78,length(uvScreen-.5));
    // Quantise the brighter smoke before compositing the smooth sparks and glass.
    vec3 steppedLight = floor(light * 24. + .5) / 24.;
    light = mix(light, steppedLight, .48 + .32 * stale);
    // Distant dust stays behind the glass. Larger flakes pass closer to it.
    light+=.40*cinders(p,42.,7.,vec2(.009,.016),.14,t);
    light+=.78*cinders(mix(screen,p,.35),21.,23.,vec2(.021,.041),.43,t);
    light+=cinders(screen,10.,53.,vec2(.035,.072),.30,t);
    vec3 color=vec3(.012,.009,.012)+light*(.54+.46*pane);
    color+=rim*(vec3(.085,.068,.067)+light*.44)*(.65+local.y-local.x*.35);

    vec2 pixel = index+floor(titleSize*.5);
    vec2 uv = (pixel+.5)/titleSize;
    if(all(greaterThanEqual(uv,vec2(0.))) && all(lessThan(uv,vec2(1.)))) {
      float onTile = texture2D(nameMask,vec2(uv.x,(uv.y+messageCount-1.-page)/messageCount)).r;
      float reveal=smoothstep(-.22,.38,age+.12*variation)
                  *(1.-smoothstep(-.12,.59,tail+.15*variation));
      reveal=mix(1.,reveal,motionEnabled);
      // The field shows through the centre, with opposing bevels catching light.
      float bevel = smoothstep(.30,.46,max(abs(local.x),abs(local.y)));
      float facing = smoothstep(-.34,.34,local.y-local.x);
      float reflection = local.y+.32*local.x+.16*sin(screen.x*6.+t);
      float gloss = smoothstep(.01,.05,reflection)*(1.-smoothstep(.05,.39,reflection));
      float caustic = exp(-abs(local.y+.34+.07*local.x)*23.);
      vec3 glass = vec3(.52,.45,.43)+light*.59;
      glass += vec3(.23,.24,.25)*gloss+vec3(.19,.22,.26)*caustic;
      glass *= 1.-.29*bevel*(1.-facing);
      glass += bevel*facing*vec3(.38,.39,.41)+rim*vec3(.24,.27,.30);
      glass += vec3(.09,.07,.045)*step(0.,local.y);
      float reflectionBand = uvScreen.x+.24*uvScreen.y-.18*sin(t*.73)-.54;
      glass += vec3(.34,.31,.27)*exp(-abs(reflectionBand)*13.);
      color = mix(color,glass,pane*onTile*reveal*(1.-smoothstep(.02,.56,journey.x+variation*journey.x)));
    }
    float grain = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    gl_FragColor = vec4(color+(grain-.5)*.025,1.);
  }
`;

export default function LightField({ stage, backdrop = false, variant = 'diamond' }: { stage: number; backdrop?: boolean; variant?: 'diamond' | 'windows' }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const activeStage = useRef(stage);
  useEffect(() => { activeStage.current = stage; }, [stage]);

  useEffect(() => {
    const element = canvas.current!;
    const container = element.closest('main');
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: element }); }
    catch { element.closest('main')?.classList.add('without-webgl'); return; }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    const colors = [
      new THREE.Vector3(.67,.29,.70), new THREE.Vector3(.46,.68,.80),
      new THREE.Vector3(.56,.76,.70), new THREE.Vector3(.82,.48,.63),
    ];
    const titleCanvas = document.createElement('canvas');
    const titleContext = titleCanvas.getContext('2d');
    const titleTexture = new THREE.CanvasTexture(titleCanvas);
    const uniforms = {
      viewport: { value: new THREE.Vector2(1,1) },
      journey: { value: new THREE.Vector2() },
      flowMap: { value: null as THREE.Texture | null },
      pointer: { value: new THREE.Vector2() },
      time: { value: 0 },
      tint: { value: colors[activeStage.current].clone() },
      columns: { value: 64 },
      messageCount: { value: messages.length },
      nameMask: { value: titleTexture },
      titleSize: { value: new THREE.Vector2(1,1) },
      motionEnabled: { value: 1 },
    };
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: 'varying vec2 uvScreen; void main(){ uvScreen=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: variant === 'windows' ? windowShader : fragmentShader,
    });
    const geometry = new THREE.PlaneGeometry(2,2);
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(geometry, material));
    const camera = new THREE.OrthographicCamera();
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const target = new THREE.Vector2();
    const flow = variant === 'windows' && renderer.extensions.has('EXT_color_buffer_float')
      ? createSmokeFlow(renderer) : null;
    const aim = (event: PointerEvent) => {
      target.set(event.clientX/window.innerWidth-.5,.5-event.clientY/window.innerHeight);
      if (!motion.matches) flow?.move(target);
    };
    const release = () => flow?.release();
    const resize = () => {
      renderer.setSize(element.clientWidth, element.clientHeight, false);
      renderer.getDrawingBufferSize(uniforms.viewport.value);
      if (variant !== 'windows' || !titleContext) return;
      const width = element.clientWidth;
      const height = Math.max(1,element.clientHeight);
      flow?.resize(width/height);
      const stacked = width < height*.95;
      const pages = messages.map(message => stacked || message.length > 12 ? message.split(' ') : [message]);
      const rows = Math.max(...pages.map(lines => lines.length))*9-2;
      const cols = Math.max(...pages.flat().map(line => line.length))*6-1;
      titleCanvas.width = cols;
      titleCanvas.height = rows*pages.length;
      titleContext.fillStyle = '#000';
      titleContext.fillRect(0,0,cols,titleCanvas.height);
      titleContext.fillStyle = '#fff';
      pages.forEach((lines,page) => lines.forEach((line,row) => {
        const left = Math.floor((cols-line.length*6+1)/2);
        const top = page*rows+row*9+Math.floor((rows-lines.length*9+2)/2);
        Array.from(line).forEach((char,column) => {
          letters[char]?.forEach((bits,y) => {
            for (let x=0;x<5;x++) {
              if (bits & (16>>x)) titleContext.fillRect(left+column*6+x,top+y,1,1);
            }
          });
        });
      }));
      titleTexture.magFilter = titleTexture.minFilter = THREE.NearestFilter;
      titleTexture.generateMipmaps = false;
      uniforms.titleSize.value.set(cols,rows);
      uniforms.columns.value = Math.max(cols+12,Math.ceil((rows+8)*width/height));
      titleTexture.needsUpdate = true;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    let frame = 0;
    let previous = performance.now();
    const render = (now: number) => {
      const dt = Math.min(.05,(now-previous)/1000);
      previous = now;
      uniforms.journey.value.set(backdrop ? 1 : Number(container?.dataset.depart || 0), Number(container?.dataset.travel || 0));
      uniforms.motionEnabled.value = motion.matches ? 0 : 1;
      if (motion.matches) {
        flow?.release();
        uniforms.pointer.value.set(0,0);
        uniforms.tint.value.copy(colors[activeStage.current]);
      } else {
        uniforms.time.value += dt;
        if (flow) uniforms.flowMap.value = flow.step(dt);
        uniforms.pointer.value.lerp(target, 1-Math.exp(-3*dt));
        uniforms.tint.value.lerp(colors[activeStage.current], 1-Math.exp(-2*dt));
      }
      renderer.render(scene,camera);
      frame = requestAnimationFrame(render);
    };
    window.addEventListener('pointermove', aim);
    window.addEventListener('blur', release);
    document.addEventListener('pointerleave', release);
    frame = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('pointermove',aim);
      window.removeEventListener('blur',release);
      document.removeEventListener('pointerleave', release);
      flow?.dispose();
      titleTexture.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  }, [variant, backdrop]);

  return <canvas className="light-field" ref={canvas} aria-hidden="true" />;
}
