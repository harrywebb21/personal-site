import * as THREE from 'three';
import { createInferno } from './inferno';

// A folded sheet curls back into the throat. The same surface forms the
// lip and the inner walls, so highlights follow the folds during the dive.
export function createRupture() {
  const group = new THREE.Group();
  const time = { value: 0 };
  const pointer = { value: new THREE.Vector2() };
  const pressure = { value: 0 };
  const opening = { value: 0 };
  const uniforms = { time, pointer, pressure, opening };
  const controls = `
    uniform float time;
    uniform vec2 pointer;
    uniform float pressure;
    uniform float opening;
  `;
  const noiseField = `
      float hash(vec2 cell) {
        vec3 h = fract(cell.xyx * .1031);
        h += dot(h, h.yzx + 33.33);
        return fract((h.x + h.y) * h.z);
      }
      float noise(vec2 uv) {
        vec2 cell = floor(uv), f = fract(uv);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(cell), hash(cell + vec2(1,0)), f.x),
                   mix(hash(cell + vec2(0,1)), hash(cell + 1.), f.x), f.y);
      }
  `;
  const atmosphere = createInferno(uniforms, noiseField);
  const surfaceShape = `
      const float TAU = 6.2831853;
      vec3 foldedSurface(vec2 uv) {
        float angle = uv.x * TAU;
        float depth = uv.y;
        float lip = exp(-pow((depth - .28) * 5.0, 2.0));
        float breath = sin(time * .48) + .23 * sin(time * 1.17);
        float twist = angle + depth * .63 + .06 * breath;
        float fold = sin(twist * 9. + sin(angle * 3.) * 2.)
                   + .42 * sin(twist * 23. - depth * 5.)
                   + .16 * sin(twist * 57. + sin(angle * 6.));
        float ridges = sin(depth * 46. + 1.8 * sin(angle * 4.) + fold);
        float radius = mix(2.85, .84, pow(depth, .47))
                     + (.15 * sin(angle * 3. + .8) + .08 * sin(angle * 5.)) * (1. - .68*depth)
                     + .14 * fold * (1. - depth) + .052 * ridges + .045 * lip * breath;
        // Pinch the ends into torn points. The walls separate a little out
        // of phase, then spread wide enough for the camera during entry.
        float flank = cos(angle);
        float pull = pow(.5+.5*sin(time*.67+.6*sin(time*.91)), 7.);
        float width = .59 + .12*opening + .09*pull*smoothstep(-.4,.8,flank);
        vec2 aperture = vec2(flank * pow(abs(flank),.85) * width, sin(angle)*1.42);
        radius += opening * (.24 + 1.65 * smoothstep(.08, .85, depth));
        float touch = pressure * exp(-1.8 * dot(radius * aperture - pointer, radius * aperture - pointer));
        radius += touch * lip * (.16 + .085 * sin(angle * 12. - time * 2.));
        vec3 point = vec3(radius * aperture, .44 * lip - depth * depth * 3.8
                   + lip * (.40*cos(angle-.65) + .12*sin(3.*angle))
                   + .38 * touch * lip + .19 * fold * lip + .06 * ridges);
        float crooked = .20*point.y + .22*sin(point.y*2.6+.4)
                      + .105*abs(sin(point.y*5.4-.7)) + .045*sin(point.y*11.);
        point.x += crooked - depth*.21;
        point.z += (.32*flank + .09*pull)*lip;
        return point;
      }
  `;
  const skin = new THREE.PlaneGeometry(1, 1, 300, 100);
  const tissue = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    uniforms,
    vertexShader: `
      ${controls}
      varying vec3 point;
      varying vec2 sheet;
      ${surfaceShape}
      void main() {
        point = foldedSurface(uv);
        sheet = vec2(uv.x * TAU, uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.);
      }`,
    fragmentShader: `
      ${controls}
      varying vec3 point;
      varying vec2 sheet;
      ${noiseField}
      void main() {
        vec3 normal = normalize(cross(dFdx(point), dFdy(point)));
        // Corrosion is anchored to the sheet so the pits stretch as it opens.
        vec2 uv = vec2(sheet.x, sheet.y);
        float crust = noise(uv * vec2(12., 31.));
        float pits = smoothstep(.49, .74, noise(uv * vec2(87., 118.)) + .25 * crust);
        float score = abs(fract(uv.y * 84. + 1.7 * noise(uv * vec2(8., 15.))) - .5);
        float scratches = (1. - smoothstep(.018,.10,score)) * smoothstep(.34,.72,crust);
        float relief = pits * .016 + crust * .052 - scratches * .006;
        normal = normalize(normal - dFdx(relief) * 5. * vec3(1.,0.,0.) - dFdy(relief) * 5. * vec3(0.,1.,0.));
        vec3 view = normalize(cameraPosition - vec3(0.,1.85,0.) - point);
        vec3 key = normalize(vec3(-1.4, 2.3, 1.1) - point);
        vec3 back = normalize(vec3(.9, -.2, -1.6) - point);
        float pale = max(0., dot(normal, normalize(key + view)));
        float red = max(0., dot(normal, normalize(back + view)));
        float grain = fract(sin(dot(floor(gl_FragCoord.xy),vec2(19.31,74.71))) * 4197.);
        float depth = sheet.y;
        float fibers = .5 + .5 * sin(sheet.x * 117. + depth * 46. + sin(sheet.x * 19.) * 4.);
        float skin = smoothstep(.015,.18,depth) * (1. - smoothstep(.53,.92,depth));
        float pulse = .85 + .15 * sin(time*.48);
        vec3 wet = vec3(.43,.42,.40) * (pow(pale, 42.) + .27 * pow(pale, 8.));
        wet += vec3(.58,.046,.034) * pow(red, 9.) * pulse;
        wet += vec3(.083,.017,.022) * (.20 + max(dot(normal,key),0.));
        vec3 col = mix(vec3(.012,.015,.021), vec3(.002,.001,.002), depth);
        col += wet * skin * (.65 + .27*fibers + .08*grain);
        float touch = pressure * exp(-1.15 * dot(point.xy-pointer, point.xy-pointer));
        col *= 1. - .54 * pits;
        col += skin * ((.45 + touch) * scratches * vec3(.22,.16,.14)
             + smoothstep(.56,.85,crust) * vec3(.115,.024,.014)
             + touch * vec3(.25,.075,.058) * (.22 + pow(pale, 7.)));
        float coals = smoothstep(.42, .78, depth) * (1. - smoothstep(.84, 1., depth));
        float heat = smoothstep(.38,.76,crust + .16*sin(time*.8 + sheet.x*4.));
        col += coals * heat * (.28 + opening * 1.35) * vec3(.64,.105,.024);
        // Exposed fault lines briefly catch light farther inside the walls.
        float torn = noise(uv*vec2(6.,21.)) + .31*noise(uv*vec2(26.,81.));
        float vein = exp(-abs(torn-.67)*43.) * smoothstep(.18,.48,depth)
                   * (1.-smoothstep(.83,.99,depth));
        col += vein * (.27+.63*heat) * vec3(.91,.095,.041);
        gl_FragColor = vec4(col, smoothstep(.018,.17,depth));
      }`,
  });
  const mouth = new THREE.Mesh(skin, tissue);
  mouth.frustumCulled = false;
  group.add(mouth);

  // Sample the actual folded mesh. Each character is a billboard in world
  // space, so only the nearest characters grow as the camera crosses the lip.
  const alphabet = ".:`'/-|!";
  const tile = 32;
  const atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = alphabet.length * tile;
  atlasCanvas.height = tile;
  const ink = atlasCanvas.getContext('2d')!;
  ink.fillStyle = '#fff';
  ink.font = 'bold 27px monospace';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  Array.from(alphabet).forEach((character, i) => ink.fillText(character, (i + .5)*tile, tile*.50));
  const atlas = new THREE.CanvasTexture(atlasCanvas);
  const glyphs = new THREE.BufferGeometry();
  const columns = 102, rows = 32;
  const anchors = new Float32Array(columns * rows * 3);
  let seed = 1909;
  for (let i = 0; i < columns * rows; i++) {
    seed = seed * 16807 % 2147483647;
    anchors.set([(i % columns + .5)/columns, (Math.floor(i/columns)+.5)/rows, seed/2147483647], i*3);
  }
  glyphs.setAttribute('position', new THREE.BufferAttribute(anchors, 3));
  const screenHeight = { value: 900 };
  const typeMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...uniforms, glyphAtlas: { value: atlas }, screenHeight },
    vertexShader: `
      ${controls}
      ${surfaceShape}
      uniform float screenHeight;
      varying float character, opacity, highlight;
      void main() {
        vec2 anchor = position.xy;
        float seed = position.z;
        float loose = smoothstep(.94,1.,seed);
        float drift = fract(time*.065 + anchor.x*7. + anchor.y*3.);
        vec3 p = foldedSurface(anchor);
        p.z += .022 + loose * (.24 + drift*3.6);
        p.xy *= 1.-loose*drift*.26;
        p.y -= loose*drift*(.40+opening);
        p.x += loose*.12*sin(time*.45+seed*62.);
        float foldLight = .5 + .5*sin(anchor.x*TAU*9.+anchor.y*4.+sin(anchor.x*TAU*3.));
        float touch = pressure*exp(-1.3*dot(p.xy-pointer,p.xy-pointer));
        highlight = clamp(.66*foldLight + .27*seed + touch*.24,0.,.999);
        character = floor(highlight*8.);
        float lip = smoothstep(.04,.18,anchor.y)*(1.-smoothstep(.58,.96,anchor.y));
        opacity = (.18+.76*highlight)*lip * mix(1.,sin(drift*3.14159),loose);
        vec4 mv = modelViewMatrix*vec4(p,1.);
        gl_Position = projectionMatrix*mv;
        gl_PointSize = clamp(screenHeight*projectionMatrix[1][1]*(.026+.014*highlight+.013*loose)
            / max(.1,-mv.z),2.,44.);
      }`,
    fragmentShader: `
      uniform sampler2D glyphAtlas;
      varying float character, opacity, highlight;
      void main() {
        vec2 cell = vec2((character+gl_PointCoord.x)/8., 1.-gl_PointCoord.y);
        float ink = texture2D(glyphAtlas,cell).a;
        vec3 tint = mix(vec3(.30,.047,.040),vec3(.75,.38,.31),pow(highlight,3.));
        gl_FragColor = vec4(tint,ink*opacity);
      }`,
  });
  const typeCloud = new THREE.Points(glyphs,typeMaterial);
  typeCloud.frustumCulled = false;
  typeCloud.renderOrder = 3;
  group.add(typeCloud);

  // Recessed shadow at the back of the throat.
  const wellGeometry = new THREE.CircleGeometry(5, 64);
  const wellMaterial = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 local;
      void main() {
        local = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      ${controls}
      ${noiseField}
      varying vec2 local;
      void main() {
        vec2 q = (local + vec2(.32,0.)) / vec2(.79,1.28);
        float r = length(q);
        float soot = noise(q*3.+vec2(0.,time*.09));
        // A dim, receding fault is visible past the two nearer black lips.
        float bend = .22*q.y + .16*sin(q.y*4.3+.7) + .075*sin(q.y*12.);
        float offset = abs(q.x-bend-.065*(soot-.5));
        float broken = smoothstep(.27,.67,noise(vec2(q.y*8.,time*.14)));
        float fissure = exp(-offset*49.) * exp(-abs(q.y)*2.1) * broken;
        float buried = exp(-offset*6.) * exp(-abs(q.y)*1.8) * soot;
        vec3 abyss = vec3(.012,.004,.008) + vec3(.29,.014,.018)*buried
                   + vec3(.67,.063,.042)*fissure;
        gl_FragColor = vec4(abyss,1.-smoothstep(1.12+opening*1.8,1.62+opening*1.8,r));

      }`,
  });
  const well = new THREE.Mesh(wellGeometry,wellMaterial);
  well.position.z = -4.05;
  well.renderOrder = -1;
  group.add(well);

  // Smoke and flakes follow the same drafts. Distance runs from the throat
  // to the far end of each plume, allowing entry to draw both layers inward.
  const draft = `
    vec3 plume(float distanceAlong, float stream) {
      float s = distanceAlong * (1. - .48 * opening);
      float a = stream * 2.39996 + .65 + .4*sin(stream*3.7);
      float twist = a + .72*sin(4.*s + stream + time*.17) + .32*sin(8.*s - time*.21);
      float r = .49 + s * (2.8 + .65*sin(stream*1.7));
      vec3 p = vec3(r*cos(twist)*.89, r*sin(twist)*1.12 + .65*s*s, .36 + .46*s - opening*2.);
      vec2 away = p.xy - pointer;
      p.xy += pressure * exp(-dot(away,away)) * vec2(away.x-away.y,away.y+away.x)*.68;
      return p;
    }
  `;
  const ribbon = new THREE.PlaneGeometry(1, 1, 96, 8);
  const smokeSkin = new THREE.InstancedBufferGeometry().copy(ribbon as THREE.InstancedBufferGeometry);
  ribbon.dispose();
  const streamCount = 9;
  smokeSkin.setAttribute('stream', new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: streamCount }, (_, i) => i), 1));
  smokeSkin.instanceCount = streamCount;
  const smoke = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
      ${controls}
      ${draft}
      attribute float stream;
      varying vec2 veil;
      varying float layer;
      void main() {
        float s = uv.x;
        vec3 p = plume(s, stream);
        vec2 tangent = normalize(plume(s+.002, stream).xy - p.xy);
        float width = (.18 + .76*s) * (1. + .25*sin(s*13. + stream));
        p.xy += vec2(-tangent.y,tangent.x) * (uv.y*2.-1.) * width;
        p.z += .05*stream;
        veil = uv;
        layer = stream;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      ${controls}
      ${noiseField}
      varying vec2 veil;
      varying float layer;
      void main() {
        vec2 uv = vec2(veil.x*5. + time*.17 + opening*2., veil.y*2.3) + layer*13.;
        vec2 curl = vec2(noise(uv), noise(uv + 31.));
        vec2 folded = uv + 2.4 * curl;
        float cloud = .64*noise(folded*2.) + .25*noise(folded*5.) + .11*noise(folded*13.);
        // Light the density gradient from below: opaque interiors, torn lit edges.
        float thickness = smoothstep(.22,.73,cloud);
        float lower = noise(folded*2. + vec2(.04,-.20));
        float hotEdge = smoothstep(.01,.40,lower - cloud);
        float billows = smoothstep(.14,.62,curl.y) * thickness;
        float envelope = pow(max(0.,sin(veil.y*3.14159)),1.65) * smoothstep(.0,.16,veil.x) * (1.-smoothstep(.68,1.,veil.x));
        float opacity = envelope * billows * .86;
        float firelight = (.36 + .64*pow(1.-veil.x,1.5)) * (1.+.38*opening);
        vec3 soot = mix(vec3(.065,.045,.054),vec3(.42,.33,.31),1.-thickness);
        soot += vec3(.80,.19,.047) * firelight * (hotEdge + .09*cloud);
        gl_FragColor = vec4(soot, opacity);
      }`,
  });
  const veils = new THREE.Mesh(smokeSkin, smoke);
  veils.frustumCulled = false;
  veils.renderOrder = 1;
  group.add(veils);

  const dust = new THREE.BufferGeometry();
  const seeds = new Float32Array(1150 * 3);
  let state = 7351;
  for (let i = 0; i < seeds.length; i++) {
    state = state * 16807 % 2147483647;
    seeds[i] = state / 2147483647;
  }
  dust.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const ash = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `
      ${controls}
      ${draft}
      varying float opacity;
      varying float ember;
      varying float tumble;
      void main() {
        float age = fract(position.y + time*(.065 + .06*position.z) + opening*.32);
        float stream = floor(position.x*9.);
        float s = 1.-age;
        vec3 p = plume(s, stream);
        float flutter = time*.9 + position.z*80. + age*10.;
        float spread = .05 + s*.35;
        p.xy += spread*vec2(sin(flutter + s*6.),cos(flutter*.79)) + (fract(position.x*9.)-.5)*.18;
        // A few flakes pass close to the lens and move across the deep smoke.
        p.z += position.z*.51 + 2.6*pow(fract(position.x*31.), 7.)*sin(s*3.14159);
        ember = smoothstep(.925,.985, position.z);
        tumble = flutter;
        vec4 mv = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((15. + position.z*27.) / max(1.,-mv.z), 1.5, 8.);
        opacity = sin(age*3.14159) * (.4 + .55*position.z);
      }`,
    fragmentShader: `
      varying float opacity;
      varying float ember;
      varying float tumble;
      void main() {
        vec2 q = gl_PointCoord-.5;
        float a = tumble*.62;
        q = mat2(cos(a),-sin(a),sin(a),cos(a))*q;
        float fleck = abs(q.x)*2.8 + abs(q.y+.24*q.x)*1.25;
        float edge = 1.-smoothstep(.33,.58,fleck);
        vec3 color = mix(vec3(.32,.29,.27)*(.8+.2*sin(tumble)), vec3(.86,.19,.052), ember);
        gl_FragColor = vec4(color, opacity*edge);
      }`,
  });
  const motes = new THREE.Points(dust, ash);
  motes.frustumCulled = false;
  motes.renderOrder = 2;
  group.add(motes);
  return { group, screenHeight, atmosphere: atmosphere.mesh, time, pointer, pressure, opening, dispose() {
    atlas.dispose(); glyphs.dispose(); typeMaterial.dispose();
    wellGeometry.dispose(); wellMaterial.dispose(); atmosphere.dispose(); skin.dispose(); tissue.dispose(); smokeSkin.dispose(); smoke.dispose(); dust.dispose(); ash.dispose();
  }};
}
