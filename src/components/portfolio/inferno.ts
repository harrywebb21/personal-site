import * as THREE from 'three';
import { makeFoundry } from './foundry';

// A distant ash basin. Clip-space placement keeps the horizon continuous
// during the crossing; depth testing lets the 3D folds eclipse its light.
export function createInferno(uniforms: Record<string, THREE.IUniform>, noiseField: string) {
  const foundry = makeFoundry();
  const geometry = new THREE.PlaneGeometry(2, 2);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, foundry: { value: foundry } }, depthWrite: false, depthTest: false,
    vertexShader: `
      varying vec2 sky;
      void main() {
        sky = position.xy;
        sky.x *= projectionMatrix[1][1] / projectionMatrix[0][0];
        // A distant skyline shifts less with camera translation than the lip.
        sky -= vec2(cameraPosition.x, cameraPosition.y - 1.65) * .15;
        gl_Position = vec4(position.xy, .9999, 1.);
      }`,
    fragmentShader: `
      uniform float time, pressure, opening;
      uniform vec2 pointer;
      uniform sampler2D foundry;
      varying vec2 sky;
      ${noiseField}
      float cloud(vec2 p) {
        mat2 rot = mat2(.82,.57,-.57,.82);
        float f = .54 * noise(p);
        p = rot*p*2.07 + 9.7; f += .28*noise(p);
        p = rot*p*2.13 + 8.1; f += .13*noise(p);
        return f + .05*noise(rot*p*2.1);
      }
      float ridge(float x, float seed) {
        return .55*noise(vec2(2.3*x,seed)) + .25*noise(vec2(8.*x,seed))
             + .12*noise(vec2(22.*x,seed)) + .08*noise(vec2(69.*x,seed));
      }
      // A tiled particle field with one wind-blown cinder per occupied cell.
      float cinders(vec2 p, float scale, float speed) {
        vec2 grid = p*scale + vec2(time*.12, -time*speed);
        vec2 id = floor(grid);
        float seed = hash(id);
        vec2 q = fract(grid) - (.22 + .56*vec2(seed,hash(id+17.)));
        q.x += .09*sin(time*.7 + id.y)*q.y;
        return (1.-smoothstep(.016,.11,length(q*vec2(2.1,.8)))) * step(.87,seed);
      }
      void main() {
        vec2 p = sky * (1. - .14*opening);
        float t = time*.066;
        vec2 drift = pointer * pressure * .012;
        vec2 air = p * vec2(2.0,3.1) + vec2(-t,.32*t);
        vec2 roll = vec2(cloud(air + drift),cloud(air*.87 + 7.1));
        float density = cloud(air + 2.8*roll);
        float shadow = cloud(air + 2.8*roll + vec2(.05,-.12));
        float scatter = clamp(.5 + (shadow-density)*4.5,0.,1.);
        float furnace = exp(-dot((p-vec2(-.72,-.37))*vec2(1.45,3.5),
                                 (p-vec2(-.72,-.37))*vec2(1.45,3.5)));
        furnace += .67*exp(-length((p-vec2(1.06,-.25))*vec2(1.4,3.7)));
        vec3 light = vec3(.11,.105,.12) + furnace*vec3(.62,.105,.029);
        vec3 color = vec3(.012,.013,.023) + furnace*vec3(.09,.014,.004);
        color += smoothstep(.26,.71,density)*(.25+.75*scatter)*light;
        // Partially buried glowing seams trace two overlapping banks of slag.
        float horizon = -.52 + .23*ridge(p.x,12.);
        // Slag spatters arc from the vents in staggered showers. The short
        // trails follow the tangent of the arc and die away as the slag cools.
        vec2 sector = vec2(floor(p.x*1.6), 42.);
        for (int i = 0; i < 7; i++) {
          float id = float(i);
          float cycle = time*.22 + hash(sector) + id*.043;
          float age = fract(cycle)*2.4;
          float salt = hash(sector + vec2(id, floor(cycle)));
          vec2 launch = vec2((sector.x+.48)/1.6, -.43);
          vec2 velocity = vec2(.10+.22*salt, .45+.55*salt);
          vec2 tip = launch + age*velocity - vec2(0.,age*age*.92);
          vec2 trail = normalize(velocity - vec2(0.,1.84*age));
          vec2 delta = p-tip;
          float behind = clamp(-dot(delta,trail),0.,.015+.027*salt);
          float gap = length(delta+behind*trail);
          float spark = exp(-gap*430.) * exp(-behind*64.) * (1.-smoothstep(.57,1.,age));
          color += spark*vec3(.94,.30,.062);
        }
        // Kiln vents breathe in different phases; each plume drifts downwind.
        float kiln = floor((p.x+.18)*2.2);
        float rise = max(0.,p.y-horizon);
        float axis = fract((p.x+.18)*2.2)-.48-rise*(.34+.2*sin(kiln));
        float boil = cloud(vec2(axis*9.,rise*8.-time*.43)+kiln*11.);
        float vent = exp(-abs(axis+.09*sin(11.*rise-t+kiln)) / (.044+.16*rise))
                   * exp(-rise*5.) * smoothstep(.22,.76,boil);
        color += vent*vec3(.53,.108,.025);
        vec2 cityUV = vec2(p.x*.245+.52, (p.y+.455)/.73);
        vec4 iron = texture2D(foundry, cityUV);
        float ironMask = iron.a * step(0.,cityUV.y) * step(cityUV.y,1.);
        float stoke = .65+.35*sin(time*1.1+floor(cityUV.x*68.));
        vec3 ironColor = vec3(.028,.021,.026) + iron.r*vec3(.10,.050,.035)
                       + iron.g*stoke*vec3(.84,.25,.042);
        color = mix(color,ironColor,ironMask*.94);
        float bank = smoothstep(horizon+.004,horizon+.009,p.y);
        color = mix(vec3(.050,.027,.034),color,bank);
        color += vec3(.58,.115,.024)*furnace*exp(-abs(p.y-horizon)*84.)*smoothstep(.30,.65,noise(p*34.));
        float nearRidge = -.84 + .28*ridge(p.x*1.6,31.);
        float basin = smoothstep(nearRidge,nearRidge+.008,p.y);
        vec2 fogUV = p*vec2(2.8,9.) + vec2(t*.75,-t*.16) - drift*1.8;
        float fog = cloud(fogUV + 1.7*roll);
        color += vec3(.29,.103,.069)*exp(-abs(p.y+.55)*5.)*smoothstep(.26,.72,fog);
        color = mix(vec3(.019,.016,.023),color,basin);
        // Broken veins of molten rock seen in perspective across the near bank.
        float range = max(.07, -p.y-.30);
        vec2 rock = vec2(p.x/range,1./range)*4.;
        float crust = cloud(rock*.9);
        float seam = abs(crust-.51);
        float lava = exp(-seam*170.) * smoothstep(.46,.72,noise(rock*.65+t*.13));
        color += (1.-basin)*(vec3(.07,.042,.045)*crust + lava*vec3(.63,.094,.017));
        color += vec3(.65,.21,.061)*(cinders(p,34.,1.35)*.6 + cinders(p+8.,13.,.85)*.8)
               * (.2 + furnace) * smoothstep(-1.,-.3,p.y);
        float grit = hash(floor(gl_FragCoord.xy));
        gl_FragColor = vec4(color + (grit-.5)*.012,1.);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, dispose() { geometry.dispose(); material.dispose(); foundry.dispose(); } };
}
