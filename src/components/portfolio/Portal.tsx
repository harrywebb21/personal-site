import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createRupture } from './rupture';

type Phase = 'entrance' | 'travelling' | 'inside';

export default function Portal() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const phaseRef = useRef<Phase>('entrance');
  const [phase, setPhase] = useState<Phase>('entrance');
  const [available, setAvailable] = useState(true);

  useEffect(() => {
    if (!canvas.current) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas.current, antialias: true, powerPreference: 'high-performance' });
    } catch {
      setAvailable(false);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#030406');
    scene.fog = new THREE.FogExp2('#030406', .035);
    const camera = new THREE.PerspectiveCamera(48, 1, .1, 100);
    camera.position.set(0, 1.65, 9);
    const materials: THREE.Material[] = [];
    const geometries: THREE.BufferGeometry[] = [];
    const mat = (color: string, roughness = 1, metalness = 0) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness, metalness }); materials.push(m); return m;
    };
    const concrete = mat('#090a0c');
    const floorMat = mat('#121011', .48, .45);
    const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material) => {
      const geometry = new THREE.BoxGeometry(w, h, d); geometries.push(geometry);
      const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); scene.add(mesh); return mesh;
    };
    // The entrance floats in darkness; the destination floor begins beyond it.
    const destination: THREE.Object3D[] = [addBox(40, .2, 42, 0, -.12, -22, floorMat)];
    const rupture = createRupture();
    const portalGroup = rupture.group;
    portalGroup.position.y = 1.85;
    scene.add(portalGroup, rupture.atmosphere);
    scene.add(new THREE.HemisphereLight('#414044', '#050406', .45));
    const roomLight = new THREE.PointLight('#9ab5c7', 90, 32, 2); roomLight.position.set(0, 5, -15); scene.add(roomLight);
    // A suspended object anchors the destination and gives the movement a clear end point.
    const objectGeometry = new THREE.IcosahedronGeometry(1.3, 1); geometries.push(objectGeometry);
    const objectMaterial = new THREE.MeshStandardMaterial({ color: '#788d9b', metalness: .8, roughness: .25, wireframe: true }); materials.push(objectMaterial);
    const object = new THREE.Mesh(objectGeometry, objectMaterial); object.position.set(0, 2.8, -16); scene.add(object); destination.push(object);
    for (const x of [-6, 6]) for (const z of [-11, -18, -25]) destination.push(addBox(.45, 5, .45, x, 2.5, z, concrete));
    destination.forEach(item => { item.visible = false; });
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const entrance = canvas.current.parentElement!;
    const target = new THREE.Vector2();
    const screenPointer = new THREE.Vector2();
    const ray = new THREE.Raycaster();
    const pane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const hit = new THREE.Vector3();
    let active = 0;
    const aim = (event: PointerEvent) => {
      if (phaseRef.current !== 'entrance') return;
      const bounds = entrance.getBoundingClientRect();
      screenPointer.set(2 * (event.clientX - bounds.left) / bounds.width - 1,
                 1 - 2 * (event.clientY - bounds.top) / bounds.height);
      ray.setFromCamera(screenPointer, camera);
      if (ray.ray.intersectPlane(pane, hit)) {
        target.set(hit.x, hit.y - portalGroup.position.y);
        active = 1;
      }
    };
    const release = () => { active = 0; };
    entrance.addEventListener('pointermove', aim);
    entrance.addEventListener('pointerleave', release);
    entrance.addEventListener('pointercancel', release);
    let frame = 0; let startTravel = 0; let last = 0;
    const resize = () => {
      const width = canvas.current?.clientWidth || 1; const height = canvas.current?.clientHeight || 1;
      renderer.setSize(width, height, false);
      rupture.screenHeight.value = renderer.domElement.height;
      camera.aspect = width / height; camera.updateProjectionMatrix();
    };
    const draw = (now: number) => {
      if (phaseRef.current === 'travelling') {
        if (!startTravel) startTravel = now;
        const t = Math.min(1, (now - startTravel) / (reduced.matches ? 100 : 3600));
        const eased = t * t * (3 - 2 * t);
        // Let the lip pull apart before the camera accelerates through it.
        rupture.opening.value = THREE.MathUtils.smoothstep(t, 0, .58);
        camera.position.z = 9 - eased * 20;
        portalGroup.visible = camera.position.z > -2.7;
        destination.forEach(item => { item.visible = !portalGroup.visible; });
        if (t === 1) { phaseRef.current = 'inside'; setPhase('inside'); }
      }
      const portalTime = reduced.matches ? 0 : now / 1000;
      rupture.time.value = portalTime;
      const follow = 1 - Math.exp(-9 * Math.min(.1, (now - last) / 1000));
      rupture.pointer.value.lerp(target, follow);
      const strength = phaseRef.current === 'entrance' && !reduced.matches ? active : 0;
      rupture.pressure.value += (strength - rupture.pressure.value) * follow;
      if (!reduced.matches) {
        object.rotation.y += Math.min((now - (last || now)) / 1000, .05) * .13;
      }
      // A small orbit around the lip reveals its far wall and the intervening ash.
      const atEntrance = phaseRef.current === 'entrance' && !reduced.matches;
      const leanX = atEntrance ? .18 + active * screenPointer.x * .93 : 0;
      const leanY = atEntrance ? active * screenPointer.y * .44 : 0;
      camera.position.x += (leanX - camera.position.x) * follow * .58;
      camera.position.y += (1.65 + leanY - camera.position.y) * follow * .58;
      last = now;
      camera.lookAt(0, 1.85, phaseRef.current === 'inside' ? -16 : camera.position.z - 10);
      renderer.render(scene, camera); frame = requestAnimationFrame(draw);
    };
    resize(); window.addEventListener('resize', resize); frame = requestAnimationFrame(draw);
    return () => {
      entrance.removeEventListener('pointermove', aim);
      entrance.removeEventListener('pointerleave', release);
      entrance.removeEventListener('pointercancel', release);
      cancelAnimationFrame(frame); window.removeEventListener('resize', resize); geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); rupture.dispose(); renderer.dispose(); };
  }, []);

  const enter = () => { phaseRef.current = 'travelling'; setPhase('travelling'); };
  return <section className={`portal-experience portal-${phase}`} aria-label="Interactive entrance">
    <canvas ref={canvas} className="portal-canvas" aria-hidden="true" />
    <div className="portal-vignette" aria-hidden="true" />
    {phase === 'entrance' && (available
      ? <button className="portal-target" onClick={enter} aria-label="Enter the portal" />
      : <a className="portal-target portal-fallback-link" href="/about" aria-label="Enter the portfolio" />)}
    {phase === 'travelling' && <span className="sr-only" role="status">Crossing the threshold</span>}
    {phase === 'inside' && <nav className="portal-inside-nav" aria-label="Explore the portfolio">
      <a href="/about" aria-label="About"><span aria-hidden="true">◯</span></a>
      <a href="/work" aria-label="Work"><span aria-hidden="true">◇</span></a>
      <a href="/projects" aria-label="Projects"><span aria-hidden="true">△</span></a>
    </nav>}
  </section>;
}
