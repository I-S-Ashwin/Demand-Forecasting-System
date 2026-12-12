import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
let hdri: Promise<T.DataTexture>, motion: Promise<number[][][]>;
export function sky() {
  return (hdri ??= new HDRLoader().loadAsync("/sun.hdr").then((t) => {
    t.mapping = T.EquirectangularReflectionMapping;
    return t;
  }));
}
export function rails() {
  return (motion ??= fetch("/camera.json").then((r) => r.json()));
}
export function direct(
  cam: T.PerspectiveCamera,
  path: number[][],
  u: number,
  target: T.Vector3,
) {
  const n = Math.min(u * 210, 209.9999),
    k = Math.floor(n);
  const sample = (j: number) =>
    T.MathUtils.lerp(path[k][j], path[k + 1][j], n - k);
  cam.position.set(sample(0), sample(1), sample(2));
  target.set(sample(3), sample(4), sample(5));
  cam.lookAt(target);
  cam.fov = sample(6) + Math.max(0, 1.4 - cam.aspect) * 21;
  cam.updateProjectionMatrix();
}
export function decorate(
  scene: T.Scene,
  actors: any[],
  resources: any[],
  market: T.Group,
) {
  // Soft contact occlusion under shoes, fittings and pallet stacks.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d");
  const gradient = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, "rgba(11,8,6,.68)");
  gradient.addColorStop(0.43, "rgba(13,10,9,.38)");
  gradient.addColorStop(1, "rgba(13,10,9,0)");
  g.fillStyle = gradient;
  g.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(canvas);
  const material = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
  });
  const plane = new T.PlaneGeometry();
  resources.push(plane, material, map);
  function shade(
    parent: T.Object3D,
    x: number,
    z: number,
    w: number,
    d: number,
  ) {
    const m = new T.Mesh(plane, material);
    m.position.set(x, 0.024, z);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(w, d, 1);
    parent.add(m);
  }
  for (const a of actors) shade(a.group, 0, 0, 0.86, 0.72);
  const shadows = new T.InstancedMesh(plane, material, 120);
  const pose = new T.Object3D();
  pose.rotation.x = -Math.PI / 2;
  let count = 0;
  function foot(x, z, w, d) {
    pose.position.set(x, 0.021, z);
    pose.scale.set(w, d, 1);
    pose.updateMatrix();
    shadows.setMatrixAt(count++, pose.matrix);
  }
  for (const x of [-5.7, -2, 2, 5.7])
    for (let i = 0; i < 6; i++) foot(x, -3.17 - i * 1.07, 2.95, 2.75);
  for (const x of [-4, 4, -14]) foot(x, -1.54, 3.6, 2.2);
  for (const x of [-4, 4]) foot(x, 0.93, 5.8, 2.6);
  for (const x of [11, 17, 22, 28])
    for (const z of [-3, -6, -9]) foot(x, z, 4.4, 3.8);
  for (const x of [-17, -10, -6, 6, 11, 20, 26]) foot(x, 4, 3.3, 3.1);
  for (let x = -7; x <= 7; x += 2) foot(x, -11.58, 5, 2.5);
  shadows.count = count;
  scene.add(shadows);
  resources.push(shadows);
  const glass = new T.MeshStandardMaterial({
    color: 0xbacfd3,
    metalness: 0.53,
    roughness: 0.09,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: T.DoubleSide,
    envMapIntensity: 1.5,
  });
  resources.push(glass);
  for (const [x, w] of [
    [0, 16],
    [14, 10],
    [-14, 10],
    [25, 10],
  ]) {
    for (const s of [-1, 1]) {
      const window = new T.Mesh(plane, glass);
      window.position.set(x + s * (w / 4 + 0.95), 1.82, 0.03);
      window.scale.set(w / 2 - 1.9, 2.45, 1);
      scene.add(window);
    }
  }
  // The painted sign and shelf lights share a limited number of draw calls.
  market.traverse((o: any) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.map) m.map.anisotropy = 8;
    if (m.name === "porcelain") {
      m.roughness = 0.38;
      m.envMapIntensity = 0.24;
    }
    if (m.name === "Packaging") m.envMapIntensity = 0.42;
    if (m.name === "fff6de+") m.emissiveIntensity = 2.1;
    if (m.name === "ffedd0+") m.emissiveIntensity = 0.78;
    if (m.name === "899294") m.roughness = 0.43;
    if (m.name === "46f6af+" || m.name === "56e7c1+" || m.name === "ffc96e+")
      m.emissiveIntensity = 0.94;
    if (o.parent.name.includes("Canopy")) m.side = T.DoubleSide;
  });
}
