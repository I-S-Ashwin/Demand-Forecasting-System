import * as T from "three";

// Local to an actor. Clones share geometry but never eyelid weights.
export function expression(figure: T.Object3D, seed: number) {
  const lids: T.Mesh[] = [];
  figure.traverse((part: any) => {
    if (part.morphTargetDictionary?.Blink !== undefined) lids.push(part);
  });
  let elapsed = 0;
  let next = 1.7 + (seed * 1.31) % 2.7;
  return (dt: number) => {
    elapsed += dt;
    if (elapsed < next) return;
    const t = elapsed - next;
    const amount = t < .072 ? T.MathUtils.smoothstep(t, 0, .072)
      : 1 - T.MathUtils.smoothstep(t, .082, .194);
    for (const part of lids) part.morphTargetInfluences[part.morphTargetDictionary.Blink] = amount;
    if (t >= .194) next = elapsed + 2.9 + Math.sin(elapsed * 1.73 + seed) * .94;
  };
}

export function studio(scene: T.Scene, key: T.DirectionalLight, sky: T.HemisphereLight) {
  key.position.set(-2.8, 3.7, 4.8);
  key.color.set(0xffead5);
  key.intensity = 2.42;
  key.shadow.camera.position.set(0,0,0);
  Object.assign(key.shadow.camera, {left:-1.9,right:1.9,top:2.4,bottom:-1.4,near:.1,far:13});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .0012;
  key.shadow.bias = -.000085;
  sky.intensity = .82;
  scene.environmentIntensity = .36;
  const rim = new T.DirectionalLight(0xffca91, 3.8);
  rim.position.set(1.5, 2, -2.5);
  scene.add(rim);
}
