import { expression, studio } from "./portrait";
import Artwork from "./Artwork";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { sky, rails, direct, decorate } from "./atmosphere";
import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { tone, narrate, stopNarration } from "./audio";
import {
  ArrowRight,
  Volume2,
  VolumeX,
  Map,
  SunMoon,
  CloudRain,
  Pause,
  Play,
  Camera,
} from "lucide-react";

export const names = ["Sofía", "Mateo", "Elena", "Diego"];
export const shirts = ["#107862", "#c04c23", "#304a77", "#863e68", "#d8a636"];
export const skins = ["#f0b58c", "#bd7955", "#8b5032", "#613422"];
const beats = [
  ["Quito, Ecuador", "Before the city wakes, the first truck rolls in."],
  ["06:15  /  Receiving", "One order. Sixteen days of sales riding on it."],
  ["Opening time", "By sunrise, the doors are open. And the rush begins."],
  ["The aisles", "Order too little, and someone goes home empty-handed."],
  ["The warehouse", "Order too much, and fresh food goes to waste."],
  [
    "Forecast lab",
    "Last week tells you where to start. What do the forecasts say?",
  ],
  ["Favorita World", "Welcome to Favorita World. Your shift starts now."],
];
const destinations = [
  ["Market", 0, 3.7],
  ["Terminal", 4, -0.5],
  ["Warehouse", 14, -1.8],
  ["Office", -14, -1.8],
  ["Dispatch", 25, -1.8],
] as const;
// The models are compressed with Draco. The decoder files are in public/draco.
const cache = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath("/draco/"));
let market, person;
function load(preview, movie) {
  person ??= cache.loadAsync("/crew.glb");
  if (!preview) market ??= cache.loadAsync("/quito.glb");
  return Promise.all([
    person,
    preview ? null : market,
    sky().catch(() => null),
    movie ? rails() : null,
  ]);
}
function actor(template, scene, look) {
  const figure = template.scene.clone(true),
    group = new T.Group();
  group.add(figure);
  scene.add(group);
  const colors = {
    bb744c: skins[look.skin],
    "127965": shirts[look.shirt],
    "321e18": ["#32211d", "#16171a", "#673628", "#543529"][look.person],
  };
  const materials = new MapCache();
  figure.traverse((m: any) => {
    if (m.name === "GEO-female") m.visible = look.person % 2 === 0;
    if (m.name === "GEO-male") m.visible = look.person % 2 === 1;
    if (m.name.endsWith("short02")) m.visible = look.style === "Crop";
    if (m.name.endsWith("short04")) m.visible = look.style !== "Crop";
    if (m.material?.name?.startsWith("short")) {
      m.material.transparent = false;
      m.material.alphaTest = 0.33;
      m.material.alphaToCoverage = true;
      m.material.color.set("#754b34");
      m.material.roughness = .74;
      m.material.depthWrite = true;
      m.material.side = T.DoubleSide;
    }
    if (["male.jpg", "female.jpg"].includes(m.material?.name)) {
      const face = materials.get(m.material.name) ?? m.material.clone();
      face.color.set(["#fff6ee", "#e1ad91", "#b78163", "#835841"][look.skin]);
      face.roughness = .55;
      materials.set(face.name, face);
      m.material = face;
    }
    if (m.name.startsWith("GEO-Bun")) m.visible = look.style === "Bun";
    if (m.name.startsWith("GEO-Cap")) m.visible = look.style === "Cap";
    if (m.name.startsWith("GEO-Specs")) m.visible = look.glasses;
    if (m.material && colors[m.material.name]) {
      if (!materials.has(m.material.name)) {
        const mat = m.material.clone();
        mat.color.set(colors[m.material.name]);
        materials.set(m.material.name, mat);
      }
      m.material = materials.get(m.material.name);
    }
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  group.scale.set(
    [0.98, 1.06, 0.955, 1.02][look.person],
    [0.96, 1.03, 0.98, 1][look.person],
    1,
  );
  const head = figure.getObjectByName("GEO-Face");
  let previousGlance = 0;
  const blink = expression(figure, group.id % 23);
  const mixer = new T.AnimationMixer(figure);
  const all = new T.AnimationClip(
    "crew",
    -1,
    template.animations.flatMap((c) => c.tracks),
  );
  const clips = [
    [1, 92],
    [92, 123],
    [123, 144],
    [144, 187],
    [187, 219],
    [219, 250],
  ].map(([start, end], i) => {
    // Half-frame boundaries avoid clipping the first key due to float rounding.
    const sub = T.AnimationUtils.subclip(all, String(i), start - 0.5, end - 0.5, 30);
    return mixer.clipAction(sub);
  });
  let active = -1;
  function move(n, dt, glance = 0) {
    if (active !== n) {
      const previous = active >= 0 ? clips[active] : null;
      const matchStride = (active === 1 || active === 2) && (n === 1 || n === 2);
      const phase = previous ? previous.time / previous.getClip().duration : 0;
      previous?.fadeOut(0.18);
      const action = clips[n].reset();
      if (matchStride) action.time = phase * action.getClip().duration;
      if (previous) action.fadeIn(0.18);
      action.play();
      active = n;
    }
    if (head && previousGlance) head.rotateY(-previousGlance);
    mixer.update(dt);
    blink(dt);
    if (head && glance) head.rotateY(glance);
    previousGlance = glance;
  }
  return { group, move, dispose: () => materials.forEach((m) => m.dispose()) };
}
const MapCache = globalThis.Map;
export default function Scene({
  mode,
  look,
  onGo,
  audio,
  toggleAudio,
  lesson = -1,
  onEnter,
  autoWalk = false,
  onReady,
  reduced = false,
  quality = "High",
  ledger = null,
  family,
  store,
}: any) {
  const [portrait, setPortrait] = useState(true);
  const [day, changeDay] = useState(ledger ? 8 : 1);
  const today = ledger?.days[day - 1];
  const depleted = !!today?.lost;
  const host = useRef<HTMLDivElement>(null),
    control = useRef<any>({
      keys: {},
      speed: 1,
      night: false,
      rain: false,
      view: 0,
      heading: 0,
    });
  const [state, set] = useState<any>({
    loading: true,
    beat: 0,
    action: "Forecast lab",
    location: "Market",
  });
  useEffect(() => {
    control.current.entered = false;
    control.current.keys = {};
    control.current.pending = null;
    if (lesson === 1) control.current.jump = ["Terminal", 4, -0.53];
    else if (lesson === 0) control.current.jump = ["Front", 0, 3.8];
    else if (ledger) control.current.jump = ["Shelf", -1.56, -0.21];
  }, [lesson]);
  const c = control.current,
    preview = mode === "preview",
    movie = mode === "movie";
  const update = (patch) => set((old) => ({ ...old, ...patch }));
  const live = useRef({
    audio,
    onGo,
    look,
    day,
    lesson,
    autoWalk,
    onEnter,
    onReady,
  });
  live.current = { audio, onGo, look, day, lesson, autoWalk, onEnter, onReady };
  useEffect(() => {
    const el = host.current;
    let dead = false,
      renderer: T.WebGLRenderer,
      raf,
      actors = [],
      resources = [],
      listeners = [];
    function listen(target, type, fn) {
      target.addEventListener(type, fn);
      listeners.push(() => target.removeEventListener(type, fn));
    }
    load(preview, movie)
      .then(([crew, building, env, paths]) => {
        if (dead) return;
        renderer = new T.WebGLRenderer({
          antialias: quality !== "Low",
          alpha: preview,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(
          Math.min(
            devicePixelRatio,
            { Low: 0.7, Medium: 1, High: 1.45, Ultra: 2 }[quality] || 1,
          ),
        );
        renderer.shadowMap.enabled =
          ["High", "Ultra"].includes(quality);
        renderer.shadowMap.type = T.PCFShadowMap;
        renderer.toneMapping = T.NeutralToneMapping;
        renderer.toneMappingExposure = preview ? 1.17 : 1.04;
        renderer.domElement.setAttribute(
          "aria-label",
          preview
            ? "Character preview"
            : movie
              ? "Quito opening film"
              : "Market scene. Use arrow keys to move.",
        );
        el.appendChild(renderer.domElement);
        const scene = new T.Scene(),
          cam = new T.PerspectiveCamera(preview ? 31 : 54, 1, 0.035, 165);
        if (env) {
          scene.environment = env;
          scene.environmentIntensity = preview ? 0.65 : 0.39;
          scene.environmentRotation.y = 1.8;
          if (!preview) {
            scene.background = env;
            scene.backgroundRotation.y = 1.8;
            scene.backgroundIntensity = 0.86;
          }
        }
        let film: EffectComposer, focus: BokehPass;
        if (
          !preview &&
          (quality === "Ultra" || (movie && quality === "High")) &&
          renderer.extensions.has("EXT_color_buffer_float")
        ) {
          film = new EffectComposer(renderer);
          const render = new RenderPass(scene, cam);
          film.addPass(render);
          if (movie) {
            focus = new BokehPass(scene, cam, {
              focus: 5,
              aperture: 0.00051,
              maxblur: 0.005,
            });
            film.addPass(focus);
          }
          const bloom = new UnrealBloomPass(
            new T.Vector2(640, 360),
            0.065,
            0.29,
            1.36,
          );
          film.addPass(bloom);
          film.addPass(new OutputPass());
          film.addPass(new SMAAPass());
          resources.push(...film.passes, film);
        }
        function resize() {
          cam.aspect = el.clientWidth / Math.max(el.clientHeight, 1);
          cam.updateProjectionMatrix();
          renderer.setSize(el.clientWidth, el.clientHeight);
          film?.setSize(el.clientWidth, el.clientHeight);
        }
        resize();
        listen(window, "resize", resize);
        const sun = new T.DirectionalLight(0xffdfa9, 3),
          ambient = new T.HemisphereLight(0xfff5df, 0xb0b7bc, 1.85);
        sun.position.set(-14, 13, 12);
        sun.castShadow = true;
        sun.shadow.mapSize.setScalar(quality === "Ultra" ? 2048 : 1024);
        Object.assign(sun.shadow.camera, {
          left: -20,
          right: 20,
          top: 18,
          bottom: -18,
          near: 0.1,
          far: 60,
        });
        sun.shadow.normalBias = 0.018;
        sun.shadow.bias = -0.0002;
        sun.shadow.radius = 2.3;
        resources.push(sun.shadow);
        scene.add(sun, ambient);
        if (preview) studio(scene, sun, ambient);
        const portraitLight = new T.PointLight(0xffe4bd, 0, 4.2);
        if (movie) {
          portraitLight.position.set(3.82, 1.97, -1.46);
          scene.add(portraitLight);
        }
        const dayColor = new T.Color(0xffdfa9);
        let truck,
          shower,
          player = actor(crew, scene, look);
        actors.push(player);
        const pos = player.group.position;
        if (!preview) player.group.rotation.y = Math.PI;
        const hand = player.group.getObjectByName("GEO-Hand");
        const carton = new T.Mesh(
          new T.BoxGeometry(0.108, 0.17, 0.094),
          new T.MeshStandardMaterial({ color: 0xffad45 }),
        );
        carton.position.set(-0.06, -0.12, 0.048);
        hand?.add(carton);
        carton.visible = false;
        resources.push(carton.geometry, carton.material);
        if (!preview) {
          if (!env) scene.background = new T.Color(0xffdfac);
          scene.fog = new T.FogExp2(0xf4e0c9, 0.016);
          const market = building.scene.clone();
          market.traverse((m: any) => {
            if (m.isMesh) {
              m.castShadow = true;
              m.receiveShadow = true;
            }
          });
          truck = market.getObjectByName("GEO-Truck");
          scene.add(market);
          const returnVan = truck.clone(true);
          returnVan.rotation.y = Math.PI;
          returnVan.position.z = 10.7;
          returnVan.scale.setScalar(0.78);
          scene.add(returnVan);
          c.van = returnVan;
          c.wheels = [];
          for (const car of [truck, returnVan])
            car.children.forEach((w) => {
              if (w.name.startsWith("GEO-Axle")) c.wheels.push([car, w]);
            });

          for (const x of [-14, 0, 14, 25]) {
            const light = new T.PointLight(0xfff5e3, x === 0 ? 48 : 33, 12);
            light.position.set(x, 3.85, -4);
            scene.add(light);
            const rear = light.clone();
            rear.position.z = -9.3;
            rear.intensity = x === 0 ? 36 : 26;
            scene.add(rear);
          }
          if (quality === "High" || quality === "Ultra") {
            for (const x of [-4, 4]) {
              const produceLight = new T.PointLight(0xffdfa4, 4.5, 3.4);
              produceLight.position.set(x, 2.49, 1.38);
              scene.add(produceLight);
            }
          }
          for (let i = 0; i < 7; i++) {
            const npc = actor(crew, scene, {
              person: i % 4,
              skin: i === 3 ? 1 : i % 4,
              shirt: [1, 2, 3, 0, 1, 2, 0][i],
              style: ["Bun", "Cap", "Crop"][i % 3],
              glasses: i === 2,
            });
            actors.push(npc);
          }
          decorate(scene, actors, resources, market);
          const rain = new T.BufferGeometry();
          const points = Float32Array.from({ length: 5400 }, (_, i) =>
            i % 3 === 0
              ? Math.random() * 52 - 20
              : i % 3 === 1
                ? Math.random() * 12
                : Math.random() * 12,
          );
          rain.setAttribute("position", new T.BufferAttribute(points, 3));
          shower = new T.Points(
            rain,
            new T.PointsMaterial({
              size: 0.04,
              color: 0xd7edff,
              transparent: true,
              opacity: 0.64,
            }),
          );
          scene.add(shower);
          resources.push(rain, shower.material);
          pos.set(0, 0, 3.8);
          cam.position.set(0, 2.2, 6.8);
          if (ledger) {
            // One facing represents 1/24 of the peak closing balance in this order.
            const stock = new T.InstancedMesh(
              new T.BoxGeometry(0.145, 0.225, 0.15),
              new T.MeshStandardMaterial({ color: 0xffffff }),
              24,
            );
            const print = market.getObjectByName("GEO-GroceryPrint") as T.Mesh;
            const packaging = (print?.material as T.MeshStandardMaterial)?.map;
            if (packaging) {
              const skin = packaging.clone();
              skin.repeat.set(0.25, -0.25);
              skin.offset.set(0, 0.25);
              skin.needsUpdate = true;
              stock.material.map = skin;
              resources.push(skin);
            }
            const rack = new T.InstancedMesh(
              new T.BoxGeometry(1.17, 0.036, 0.24),
              new T.MeshStandardMaterial({ color: 0xb36c38 }),
              4,
            );
            const board = new T.Mesh(
              new T.BoxGeometry(1.22, 1.43, 0.045),
              new T.MeshStandardMaterial({ color: 0x15463c }),
            );
            board.position.set(-2, 1.19, -2.65);
            const transform = new T.Matrix4();
            for (let i = 0; i < 4; i++) {
              const y = 0.52 + i * 0.31;
              rack.setMatrixAt(i, transform.makeTranslation(-2, y, -2.55));
              for (let j = 0; j < 6; j++) {
                const k = 6 * i + j;
                stock.setMatrixAt(
                  k,
                  transform.makeTranslation(
                    -2.465 + j * 0.186,
                    y + 0.132,
                    -2.55,
                  ),
                );
                stock.setColorAt(
                  k,
                  new T.Color(
                    packaging
                      ? 0xffffff
                      : [0xffaa38, 0xffda97, 0xd94c33, 0xe9f1d5][i],
                  ),
                );
              }
            }
            const label = document.createElement("canvas");
            label.width = 512;
            label.height = 88;
            const labelMap = new T.CanvasTexture(label);
            labelMap.colorSpace = T.SRGBColorSpace;
            const display = new T.Mesh(
              new T.PlaneGeometry(1.19, 0.205),
              new T.MeshBasicMaterial({ map: labelMap }),
            );
            display.position.set(-2, 1.78, -2.61);
            scene.add(stock, rack, board, display);
            resources.push(stock, rack, labelMap);
            for (const m of [stock, rack, board, display])
              resources.push(m.geometry, m.material);
            const max = Math.max(1, ...ledger.days.map((d) => d.stock));
            c.refresh = (n) => {
              const data = ledger.days[n - 1];
              stock.count = Math.ceil((24 * data.stock) / max);
              const g = label.getContext("2d");
              g.fillStyle = data.stock < 0.01 ? "#bd4026" : "#10322b";
              g.fillRect(0, 0, 512, 88);
              g.fillStyle = "white";
              g.font = "bold 39px sans-serif";
              g.textAlign = "center";
              g.fillText(
                data.stock < 0.01 ? "OUT OF STOCK" : family,
                256,
                57,
                490,
              );
              labelMap.needsUpdate = true;
            };
            pos.set(-1.56, 0, -0.21);
            c.heading = 0.16;
            c.view = 1;
          }
        }
        let previousDay = -1;
        let time = 0,
          last = performance.now(),
          stamp = last,
          frames = 0,
          clipsPhase = 0,
          velocity = 0,
          beat = -1,
          step = 0,
          gesture = 0,
          prompt = "Forecast lab",
          location = "";
        const target = new T.Vector3(),
          goal = new T.Vector3();

        const interact = () => {
          if (c.pending) return;
          gesture = 1.3;
          tone(860);
          setTimeout(() => tone(1120), 130);
          c.speed = 1;
          c.pending = prompt;
        };
        c.interact = interact;
        if (!preview && !movie) {
          listen(window, "keydown", (e) => {
            if (
              document.querySelector(".veil,dialog[open]") ||
              (e.target.tagName === "BUTTON" && e.code === "Space") ||
              e.target.tagName === "SELECT"
            )
              return;
            if (
              [
                "ArrowUp",
                "ArrowDown",
                "ArrowRight",
                "ArrowLeft",
                "Space",
              ].includes(e.code)
            )
              e.preventDefault();
            c.keys[e.code] = true;
            if (live.current.lesson >= 0) {
              if (e.code === "KeyE" && live.current.lesson === 1)
                live.current.onGo("Forecast lab");
              return;
            }
            if (!e.repeat && e.code === "KeyE") interact();
            if (!e.repeat && e.code === "KeyV") c.view = (c.view + 1) % 3;
            if (e.code === "Space") gesture = 1.3;
          });
          listen(window, "keyup", (e) => delete c.keys[e.code]);
          listen(window, "blur", () => (c.keys = {}));
          listen(el, "pointermove", (e) => {
            if (live.current.lesson < 0 && e.buttons === 1)
              c.heading -= e.movementX * 0.005;
          });
        }
        update({ loading: false });
        live.current.onReady?.(true);
        function blocked(x, z) {
          if (x < -18.5 || x > 29.5 || z > 5 || z < -11.4) return true;
          if (z > 0.4) {
            if (
              [-17, -10, -6, 6, 11, 20, 26].some(
                (a) => Math.abs(x - a) < 1.02 && Math.abs(z - 4) < 0.95,
              )
            )
              return true;
            if (Math.abs(Math.abs(x) - 6.94) < 0.61 && z < 2.18) return true;
            return Math.abs(Math.abs(x) - 4) < 1.8 && z < 1.7;
          }
          const b = destinations
            .filter((d) => d[0] !== "Terminal")
            .find((d) => Math.abs(x - d[1]) < (d[0] === "Market" ? 7.6 : 4.6));
          if (Math.abs(x) < 8 && z < -10.72) return true;
          if (!b || (z > -0.45 && Math.abs(x - b[1]) > 1.5)) return true;
          if (Math.abs(x) < 8)
            return (
              (z < -2.4 &&
                z > -9.3 &&
                [2, 5.7].some((a) => Math.abs(Math.abs(x) - a) < 0.94)) ||
              (Math.abs(Math.abs(x) - 4) < 1.26 && Math.abs(z + 1.55) < 0.78)
            );
          if (x < 0)
            return (
              Math.abs(x + 14) < 3.3 &&
              [5, 9].some((a) => Math.abs(z + a) < 0.82)
            );
          return (
            [11, 17, 22, 28].some((a) => Math.abs(x - a) < 1.52) &&
            z < -1.7 &&
            z > -10.3
          );
        }
        // Keep the sound and animation clocks together after a background tab resumes.
        listen(document, "visibilitychange", () => {
          last = performance.now();
          if (movie && document.hidden) stopNarration();
        });
        function frame(now) {
          if (dead) return;
          const dt =
            Math.max(0, Math.min(movie ? 1 : 0.1, (now - last) / 1000)) *
            c.speed;
          last = now;
          time += dt;
          frames++;
          if (now - stamp > 900) {
            update({ fps: Math.round((frames * 1000) / (now - stamp)) });
            stamp = now;
            frames = 0;
          }
          if (preview) {
            const zoom = c.fullLength ? 0 : 1;
            c.framing = reduced ? zoom : T.MathUtils.damp(c.framing ?? zoom, zoom, 7, dt);
            const height = 1.54 * player.group.scale.y;
            cam.position.set(0, T.MathUtils.lerp(1.24, height + .04, c.framing), T.MathUtils.lerp(3.95, 1.16, c.framing));
            cam.lookAt(0, T.MathUtils.lerp(.94, height - .075, c.framing), 0);
            player.group.rotation.y = reduced ? 0 : 0.32 * Math.sin(time * 0.52) - 0.12;
            player.move(0, dt);
          } else {
            const night = c.night;
            const morning = movie ? T.MathUtils.smoothstep(time, 0, 16) : 1;
            if (movie) {
              sun.color.set(0xffb569).lerp(dayColor, morning);
              renderer.toneMappingExposure = 0.9 + 0.18 * morning;
            }
            sun.intensity = night ? 0.09 : c.rain ? 0.62 : 2.75 + 0.7 * morning;
            ambient.intensity = night
              ? 0.17
              : env
                ? 0.32 + 0.18 * morning
                : 1.47;
            scene.environmentIntensity = night
              ? 0.045
              : c.rain
                ? 0.23
                : 0.23 + 0.11 * morning;
            scene.backgroundIntensity = night ? 0.018 : c.rain ? 0.4 : 0.89;
            scene.fog.color.set(
              night ? 0x162031 : c.rain ? 0xadb8c3 : 0xf4e0c9,
            );
            if (!env) (scene.background as T.Color).copy(scene.fog.color);
            truck.position.x = movie
              ? -19 + time * 1.75
              : ((time * 3 + 17) % 76) - 36;
            c.van.position.x = 40 - ((time * 4) % 82);
            c.van.visible = !movie;
            for (const [car, wheel] of c.wheels) {
              const rate = car === truck ? (movie ? 1.75 : 3) : 4;
              wheel.rotation.z = (-time * rate) / (0.43 * car.scale.x);
            }
            if (
              !movie &&
              Math.abs(truck.position.x - pos.x) < 0.18 &&
              time > (c.engine || 0)
            ) {
              tone(56, 1.4, 0.052, "triangle");
              c.engine = time + 4;
            }
            shower.visible = c.rain;
            if (c.rain) {
              const p = shower.geometry.attributes.position;
              for (let i = 0; i < p.count; i++)
                p.setY(i, (p.getY(i) + 12 - dt * 8) % 12);
              p.needsUpdate = true;
            }
            const n = live.current.day;
            if (ledger && n !== previousDay) {
              c.refresh(n);
              previousDay = n;
            }
            for (let i = 1; i < actors.length; i++) {
              const a = actors[i],
                u = (time + i * 2.7) % 16;
              const walking = i <= 3 || i === 7;
              if (i === 3 && ledger?.days[n - 1].lost) {
                a.group.position.set(-0.96, 0, -2.28);
                a.group.rotation.y = -1.24;
                a.move(3, dt * 0.7);
                continue;
              }
              if (walking) {
                const phase = u < 6 ? u : u < 8 ? 6 : u < 14 ? 14 - u : 0;
                const ramp = (t) => (t < 0.45 ? (t * t) / 0.9 : t - 0.225);
                const z = phase < 3 ? ramp(phase) : 5.55 - ramp(6 - phase);
                const speed = Math.min(1, phase / 0.45, (6 - phase) / 0.45);
                const drift = .082 * Math.sin(i * 1.62 + z * .87);
                const turn = (t) => t * t * (3 - 2 * t);
                a.group.position.set(
                  [0, -3.65, 3.8, 0.76, 0, 0, 0, 14.94][i] + drift,
                  0,
                  -2.54 - z,
                );
                a.group.rotation.y =
                  u < 6
                    ? Math.PI
                    : u < 8
                      ? Math.PI + turn((u - 6) / 2) * Math.PI
                      : u < 14
                        ? 0
                        : turn((u - 14) / 2) * Math.PI;
                a.group.rotation.y -= .071 * Math.cos(i * 1.62 + z * .87) * speed;
                a.move(
                  speed > 0.06 ? 1 : 5,
                  speed > 0.06 ? (dt * speed) / 1.34 : dt,
                  speed > 0.06 ? 0 : .14 * Math.sin(Math.PI * (u % 2) / 2),
                );
              } else {
                a.group.position.set(
                  i === 4 ? 4 : i === 5 ? -14 : -1,
                  0,
                  i === 4 ? -2.32 : i === 5 ? -2.6 : -1,
                );
                a.group.rotation.y = i === 6 ? -1.57 : 0;
                // The clerk glances toward the monitor as the camera passes.
                const clerk = movie && i === 4 && time >= 35 && time < 42;
                const glance = clerk ? -.19 * (1 - T.MathUtils.smoothstep(time, 36.2, 39.7)) : 0;
                a.move(i === 4 && !clerk && u < 1.4 ? 3 : 0, dt, glance);
              }
            }
            if (movie) {
              if (time >= 49) {
                live.current.onGo("play");
                return;
              }
              const i = Math.floor(time / 7),
                u = (time % 7) / 7;
              if (i !== beat) {
                beat = i;
                update({ beat });
              }
              if (live.current.audio) narrate(i, time % 7);
              direct(cam, paths[i], u, target);
              portraitLight.intensity = i === 5 ? 5.3 * (1 - T.MathUtils.smoothstep(u, .33, .92)) : 0;
              if (!reduced) {
                const fade = Math.min(
                  T.MathUtils.smoothstep(time, 0, 0.64),
                  1 - T.MathUtils.smoothstep(time, 48.32, 49),
                );
                el.style.opacity = String(fade);
              }
              if (focus)
                focus.uniforms["focus"].value = cam.position.distanceTo(target);
              player.group.visible = i === 6;
              player.group.rotation.y = Math.PI;
              if (i === 6) {
                pos.z = 4.84 - 4.5 * u;
                player.move(1, dt * (4.5 / 7 / 1.34));
              } else player.move(0, dt);
            } else {
              const k = c.keys;
              if (c.jump) {
                player.group.rotation.y = Math.PI;
                pos.set(c.jump[1], 0, c.jump[2]);
                const shelf = c.jump[0] === "Shelf";
                const terminal = c.jump[0] === "Terminal";
                c.jump = null;
                c.heading = shelf ? 0.16 : 0;
                c.view = shelf || terminal ? 1 : 0;
                velocity = 0;
              }
              const guided = live.current.lesson >= 0;
              const x = guided
                ? 0
                : +!!(k.KeyD || k.ArrowRight) - +!!(k.KeyA || k.ArrowLeft);
              const z = guided
                ? live.current.lesson === 0 &&
                  !c.entered &&
                  (live.current.autoWalk || k.KeyW || k.ArrowUp)
                  ? -1
                  : 0
                : +!!(k.KeyS || k.ArrowDown) - +!!(k.KeyW || k.ArrowUp);
              const dir = new T.Vector3(x, 0, z)
                .normalize()
                .applyAxisAngle(T.Object3D.DEFAULT_UP, c.heading);
              const run = !guided && (k.ShiftLeft || k.ShiftRight);
              if (
                guided &&
                reduced &&
                live.current.autoWalk &&
                live.current.lesson === 0
              )
                pos.z = -0.1;
              velocity = T.MathUtils.damp(
                velocity,
                x || z ? (run ? 3.4 : 1.34) : 0,
                x || z ? 6.8 : 12,
                dt,
              );
              let pivoting = false;
              if (x || z) {
                const delta =
                  Math.atan2(dir.x, dir.z) - player.group.rotation.y;
                const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
                pivoting = Math.abs(angle) > 1.3;
                if (pivoting) velocity = Math.min(velocity, .22);
                player.group.rotation.y +=
                  angle *
                  (1 - Math.exp(-10 * dt));
              }
              const ax =
                  pos.x + Math.sin(player.group.rotation.y) * velocity * dt,
                az = pos.z + Math.cos(player.group.rotation.y) * velocity * dt;
              const old = pos.clone();
              if (!blocked(ax, pos.z)) pos.x = ax;
              if (!blocked(pos.x, az)) pos.z = az;
              const moved = old.distanceTo(pos) > dt * 0.075;
              if (moved && time > step) {
                step = time + (run ? 0.32 : 0.5);
                tone(80, 0.11, 0.04, "triangle");
              }
              gesture -= dt;
              carton.visible =
                gesture > 0.1 &&
                gesture < 0.95 &&
                ["Market", "Warehouse", "Dispatch"].includes(location);
              if (c.pending && gesture < 0.48) {
                const p = c.pending;
                c.pending = null;
                live.current.onGo(p);
              }
              player.move(
                gesture > 0
                  ? location === "Office"
                    ? 4
                    : 3
                  : pivoting ? 5 : moved
                    ? run
                      ? 2
                      : 1
                    : 0,
                moved && !pivoting && gesture <= 0
                  ? Math.min(
                      dt * 1.32,
                      old.distanceTo(pos) / (run ? 3.4 : 1.34),
                    )
                  : dt,
              );
              let area =
                pos.z > 0
                  ? "Plaza"
                  : pos.x < -8
                    ? "Office"
                    : pos.x > 20
                      ? "Dispatch"
                      : pos.x > 8
                        ? "Warehouse"
                        : "Market";
              let action =
                area === "Market" && pos.z < -2.4
                  ? "Patterns"
                  : area === "Warehouse" || area === "Dispatch"
                    ? "Inventory"
                    : area === "Office"
                      ? "Impact"
                      : "Forecast lab";
              if (area !== location || action !== prompt || c.last !== c.view) {
                location = area;
                prompt = action;
                c.last = c.view;
                update({ location, action, view: c.view });
              }
              if (live.current.lesson === 0 && !c.entered && pos.z < 0) {
                c.entered = true;
                live.current.onEnter?.();
              }
              const interior = pos.z < 0.4;
              player.group.visible = c.view !== 1;
              const distance = interior ? 2.26 : 4.15;
              goal
                .set(
                  Math.sin(c.heading) * distance,
                  interior ? 1.99 : 2.28,
                  Math.cos(c.heading) * distance,
                )
                .add(pos);
              if (c.view === 2)
                goal.set(pos.x, interior ? 4.32 : 10, pos.z + 0.3);
              if (c.view === 1) goal.copy(pos).y = 1.62;
              if (moved && !reduced && c.view !== 2) {
                const gait = (clipsPhase +=
                  (old.distanceTo(pos) * Math.PI * 2) / (run ? 2.267 : 1.34));
                goal.y += Math.sin(gait * 2) * (c.view === 1 ? 0.009 : 0.014);
              }
              if (c.view === 0) {
                for (let j = 1; j <= 12; j++) {
                  const q = pos.clone().lerp(goal, j / 12);
                  if (
                    blocked(q.x, q.z) &&
                    q.z < 0.5 &&
                    Math.abs(pos.z) > 0.75
                  ) {
                    goal.lerpVectors(pos, goal, (j - 1) / 12);
                    goal.y = 1.84;
                    player.group.visible = j > 4;
                    break;
                  }
                }
              }
              cam.position.lerp(
                goal,
                guided && reduced ? 1 : 1 - Math.exp(-(guided ? 9 : 11) * dt),
              );
              target.set(
                pos.x - Math.sin(c.heading),
                c.view === 1 ? 1.52 : 0.79,
                pos.z - Math.cos(c.heading),
              );
              if (c.view === 2) target.copy(pos);
              cam.lookAt(target);
            }
          }
          if (film) film.render(dt);
          else renderer.render(scene, cam);
          raf = requestAnimationFrame(frame);
        }
        last = performance.now();
        stamp = last;
        raf = requestAnimationFrame(frame);
      })
      .catch((e) => {
        console.error(e);
        update({ error: true });
        live.current.onReady?.(false);
      });
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      listeners.forEach((f) => f());
      actors.forEach((a) => a.dispose());
      resources.forEach((r) => r.dispose());
      renderer?.dispose();
      renderer?.forceContextLoss();
      el.style.opacity = "";
      el.replaceChildren();
      if (movie) stopNarration();
    };
  }, [mode, quality, JSON.stringify(look)]);
  return (
    <div className={"scene " + mode}>
      <div className="canvas" ref={host} />
      {preview && !state.error && !state.loading && (
        <button className="portraitToggle" onClick={() => {
          c.fullLength = portrait;
          setPortrait(!portrait);
        }}>
          {portrait ? "Full outfit" : "Face close-up"}
        </button>
      )}
      {state.error ? (
        <div className="center">
          3D unavailable. Enable WebGL or{" "}
          <button onClick={() => onGo("Forecast lab")}>
            {lesson >= 0 ? "Use 2D tutorial" : "Open Forecast lab"}
          </button>
        </div>
      ) : state.loading ? (
        <div className="loadMarket">
          <Artwork
            name={preview ? "Character" : movie ? "Missions" : "Inventory"}
          />
          <small>Favorita World</small>
          <strong>Preparing Quito…</strong>
        </div>
      ) : null}
      {movie && (
        <>
          <div className="cinemaGrade" />
          <div className="subtitle" key={state.beat}>
            <small>{beats[state.beat][0]}</small>
            <h3>{beats[state.beat][1]}</h3>
          </div>
          <button
            className="skip voiceSwitch"
            onClick={toggleAudio}
            aria-label={audio ? "Mute intro" : "Enable narration"}
          >
            {audio ? <Volume2 /> : <VolumeX />}
            {audio ? "Mute" : "Sound on"}
          </button>
          <button className="skip" onClick={() => onGo("play")}>
            Skip intro <ArrowRight />
          </button>
        </>
      )}
      {!movie && !preview && lesson < 0 && (
        <>
          <div className="hud">
            <strong>
              {state.location} · {state.fps || "–"} FPS
            </strong>
            <button
              title="Change camera"
              onClick={() => {
                c.view = (c.view + 1) % 3;
                update({ view: c.view });
              }}
            >
              <Camera />
              {["Follow", "First person", "Overview"][c.view]}
            </button>
            <button
              aria-pressed={c.night} title="Day or night"
              onClick={() => {
                c.night = !c.night;
                update({ night: c.night });
              }}
            >
              <SunMoon />
            </button>
            <button
              aria-pressed={c.rain} title="Rain"
              onClick={() => {
                c.rain = !c.rain;
                update({ rain: c.rain });
              }}
            >
              <CloudRain />
            </button>
            <button
              title={c.speed ? "Pause" : "Resume simulation"}
              onClick={() => {
                if(c.speed) c.previousSpeed = c.speed;
                c.speed = c.speed ? 0 : (c.previousSpeed || 1);
                update({ speed: c.speed });
              }}
            >
              {c.speed ? <Pause /> : <Play />}
            </button>
            <select
              aria-label="Speed"
              value={c.speed}
              onChange={(e) => {
                c.speed = +e.target.value;
                update({ speed: c.speed });
              }}
            >
              {[0, 0.5, 1, 2].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
          </div>
          <div className="advice">
            {
              {
                Market: depleted
                  ? "Camila · A stockout! Can we bring the delivery forward?"
                  : "Elena · Check the terminal or scan demand in the aisles.",
                Office: "Sofía · Can you beat last week by 10%?",
                Warehouse:
                  "Mateo · A bigger buffer also means more stock left over.",
                Dispatch: "Diego · Try a late truck in the sandbox.",
              }[state.location]
            }
          </div>
          {today && (
            <div className="shelf">
              <small>
                Store {store} · {family}
              </small>
              <strong>
                Day {day} / 16 · {today.stock.toFixed(1)} left
              </strong>
              <span>
                {today.received > 0
                  ? "Received " + today.received.toFixed(1) + " units"
                  : today.lost > 0
                    ? today.lost.toFixed(1) + " units short"
                    : "Demand met"}
              </span>
              <input
                aria-label="Stock day"
                type="range"
                min="1"
                max="16"
                value={day}
                onChange={(e) => changeDay(+e.target.value)}
              />
              <button
                onClick={() => {
                  c.jump = ["Shelf", -1.56, -0.21];
                  c.speed = 1;
                }}
              >
                Inspect shelf
              </button>
            </div>
          )}
          <div className="travel">
            <Map />
            {destinations.map((d) => (
              <button key={d[0]} onClick={() => {c.jump = d; if(!c.speed){c.speed=c.previousSpeed || 1;update({speed:c.speed})}}}>
                <Artwork
                  name={
                    {
                      Market: "Patterns",
                      Terminal: "Forecast lab",
                      Warehouse: "Inventory",
                      Office: "History",
                      Dispatch: "Missions",
                    }[d[0]]
                  }
                />
                {d[0]}
              </button>
            ))}
          </div>
          <div className="controls">
            <button
              className="primary"
              onClick={() => {
                c.speed = 1;
                c.interact?.();
              }}
            >
              E · {state.action} <ArrowRight />
            </button>
            <p>
              WASD move　 Shift run　 Drag to look　 V camera　 Space interact
            </p>
          </div>
          <div className="pad">
            {["KeyW", "KeyA", "KeyS", "KeyD"].map((key, i) => (
              <button
                key={key}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  c.keys[key] = true;
                }}
                onLostPointerCapture={() => delete c.keys[key]}
              >
                {"↑←↓→"[i]}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
