// PLAYER MOTORCYCLE — a procedural 125 cc commuter (the commonest bike on
// Hyderabad roads): tubular frame, teardrop tank, long seat with a cloth
// cover, chrome exhaust, spoked wheels, round headlamp, live round dial,
// indicators and a side-stand on the left. Plus the rider's full-face helmet
// whose visor raises (Q) and collects dust that the Helmet Care Station cleans.
// Local frame faces -Z; origin on the ground between the wheels.
import * as THREE from 'three';
import { std, materials } from '../engine/materials.js';
import { canvasTexture } from '../engine/textures.js';
import { bag, tube, tyreGeo, plateTexture, lampMat } from './parts.js';
import { drawBikeDial } from './cockpit.js';

function spokedWheel(B, r, tyreMat, rimMat, hubMat) {
  const g = new THREE.Group();
  const ty = new THREE.Mesh(B.g(tyreGeo(r, 0.1, 24)), tyreMat); ty.castShadow = true; g.add(ty);
  const rimM = B.mesh(new THREE.TorusGeometry(r * 0.68, 0.012, 6, 28), rimMat, { shadow: false }); rimM.rotation.y = Math.PI / 2; g.add(rimM);
  const hub = B.mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), hubMat, { shadow: false }); hub.rotation.z = Math.PI / 2; g.add(hub);
  const sg = new THREE.CylinderGeometry(0.0025, 0.0025, r * 0.66, 4); B.g(sg);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, s = new THREE.Mesh(sg, rimMat);
    s.position.set((i % 2 ? 1 : -1) * 0.025, Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34); s.rotation.x = a; g.add(s);
  }
  return g;
}

export function buildBike({ color = 0xb3161c, plate } = {}) {
  const B = bag();
  const L = materials();
  const root = new THREE.Group(); root.name = 'player-bike';
  const lean = new THREE.Group(); root.add(lean); // rolls about the contact line
  const paint = B.m(std({ physical: true, color, metalness: 0.4, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }));
  const black = B.m(std({ color: 0x111214, roughness: 0.55, metalness: 0.3 }));
  const frameM = B.m(std({ color: 0x1b1c1f, roughness: 0.45, metalness: 0.5 }));
  const chrome = L.chrome;
  const alloy = B.m(std({ color: 0xa9adb3, metalness: 0.9, roughness: 0.3 }));
  const engineM = B.m(std({ color: 0x55595f, metalness: 0.7, roughness: 0.45 }));
  const seatM = B.m(std({ color: 0x151515, roughness: 0.75 }));
  const cloth = B.m(std({ color: 0x8a1b1b, roughness: 0.95 }));
  const R = 0.3;
  // wheels
  const rearW = spokedWheel(B, R, L.rubber, chrome, alloy); rearW.position.set(0, R, 0.64); lean.add(rearW);
  const fork = new THREE.Group(); fork.position.set(0, 0.876, -0.37); fork.rotation.x = 0.45; lean.add(fork); // steering head, raked
  const steer = new THREE.Group(); fork.add(steer);
  const frontW = spokedWheel(B, R, L.rubber, chrome, alloy);
  // axle position in steering-head space: down the fork tubes
  frontW.position.set(0, -0.64, 0); steer.add(frontW);
  for (const sx of [-1, 1]) steer.add(tube(B, [sx * 0.07, 0.05, 0], [sx * 0.07, -0.64, 0], 0.018, chrome));
  const fender = B.mesh(new THREE.TorusGeometry(R + 0.03, 0.03, 4, 16, Math.PI * 0.7), paint, { shadow: false }); fender.rotation.y = Math.PI / 2; fender.position.set(0, -0.64, 0); steer.add(fender);
  // handlebar, grips, mirrors, headlamp, dial
  steer.add(tube(B, [-0.36, 0.14, 0.08], [0.36, 0.14, 0.08], 0.012, chrome));
  for (const sx of [-1, 1]) {
    steer.add(tube(B, [sx * 0.3, 0.14, 0.08], [sx * 0.39, 0.14, 0.09], 0.02, black));
    steer.add(tube(B, [sx * 0.2, 0.14, 0.08], [sx * 0.26, 0.42, 0.06], 0.006, chrome));
    const mir = B.mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 14), black, { shadow: false }); mir.position.set(sx * 0.27, 0.44, 0.06); mir.rotation.x = Math.PI / 2; steer.add(mir);
  }
  const lampBowl = B.mesh(new THREE.SphereGeometry(0.085, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), chrome); lampBowl.rotation.x = -Math.PI / 2; lampBowl.position.set(0, 0.02, -0.12); steer.add(lampBowl);
  const head = lampMat(B, 0xfff6e8, 0.15);
  const lens = B.mesh(new THREE.CircleGeometry(0.08, 18), head, { shadow: false }); lens.position.set(0, 0.02, -0.122); lens.rotation.y = Math.PI; steer.add(lens);
  const amberL = lampMat(B, 0xffa21a, 0.02), amberR = lampMat(B, 0xffa21a, 0.02);
  for (const [sx, m] of [[-1, amberL], [1, amberR]]) {
    const ind = B.mesh(new THREE.SphereGeometry(0.025, 8, 6), m, { shadow: false }); ind.scale.set(1, 0.8, 1.4); ind.position.set(sx * 0.14, 0.04, -0.06); steer.add(ind);
  }
  const dialCanvas = document.createElement('canvas'); dialCanvas.width = dialCanvas.height = 256;
  const dialTex = B.t(canvasTexture(dialCanvas, { mips: false })); dialTex.wrapS = dialTex.wrapT = THREE.ClampToEdgeWrapping;
  const dialPod = B.mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.05, 18), black, { shadow: false }); dialPod.position.set(0, 0.17, 0.02); dialPod.rotation.x = 0.75; steer.add(dialPod);
  const dial = B.mesh(new THREE.CircleGeometry(0.062, 24), B.m(new THREE.MeshBasicMaterial({ map: dialTex, toneMapped: false })), { shadow: false });
  dial.position.set(0, 0.188, 0.04); dial.rotation.x = -Math.PI / 2 + 0.75; steer.add(dial);
  // frame: backbone, down tube, rear subframe, swingarm
  lean.add(tube(B, [0, 0.88, -0.37], [0, 0.78, 0.2], 0.028, frameM));
  lean.add(tube(B, [0, 0.84, -0.36], [0, 0.35, -0.2], 0.025, frameM));
  lean.add(tube(B, [0, 0.35, -0.2], [0, 0.3, 0.15], 0.025, frameM));
  for (const sx of [-1, 1]) {
    lean.add(tube(B, [sx * 0.09, 0.36, 0.12], [sx * 0.07, R, 0.64], 0.02, frameM)); // swingarm
    lean.add(tube(B, [sx * 0.09, 0.78, 0.25], [sx * 0.07, 0.4, 0.62], 0.016, chrome)); // shock
    lean.add(tube(B, [sx * 0.1, 0.8, 0.2], [sx * 0.1, 0.78, 0.82], 0.014, frameM)); // seat rail
  }
  // tank, side panels, seat with cloth cover, tail
  const tank = B.mesh(new THREE.SphereGeometry(0.2, 18, 12), paint); tank.scale.set(0.82, 0.62, 1.25); tank.position.set(0, 0.9, -0.12); lean.add(tank);
  const stripe = B.mesh(new THREE.SphereGeometry(0.201, 18, 12, 0, Math.PI * 2, 1.1, 0.18), B.m(std({ color: 0xf2f2f2, roughness: 0.3 })), { shadow: false }); stripe.scale.copy(tank.scale); stripe.position.copy(tank.position); lean.add(stripe);
  const seat = B.mesh(new THREE.BoxGeometry(0.26, 0.09, 0.66), seatM); seat.position.set(0, 0.87, 0.36); lean.add(seat);
  const clothM = B.mesh(new THREE.BoxGeometry(0.29, 0.05, 0.4), cloth); clothM.position.set(0, 0.905, 0.42); lean.add(clothM);
  for (const sx of [-1, 1]) { const sp = B.mesh(new THREE.BoxGeometry(0.03, 0.2, 0.34), paint); sp.position.set(sx * 0.12, 0.68, 0.32); lean.add(sp); }
  const tailC = B.mesh(new THREE.BoxGeometry(0.2, 0.08, 0.28), paint); tailC.position.set(0, 0.83, 0.82); tailC.rotation.x = -0.25; lean.add(tailC);
  const tail = lampMat(B, 0xff1a10, 0.25);
  const tl = B.mesh(new THREE.BoxGeometry(0.12, 0.05, 0.03), tail, { shadow: false }); tl.position.set(0, 0.84, 0.97); lean.add(tl);
  const rearFender = B.mesh(new THREE.TorusGeometry(R + 0.04, 0.035, 4, 16, Math.PI * 0.55), black, { shadow: false }); rearFender.rotation.y = -Math.PI / 2; rearFender.position.set(0, R, 0.64); lean.add(rearFender);
  const ptex = B.t(plateTexture(plate || { text: 'QAA-000', year: 2024 }, { w: 384, h: 160, moto: true }));
  const pl = B.mesh(new THREE.PlaneGeometry(0.22, 0.1), B.m(std({ map: ptex, roughness: 0.5, wet: 0.5 })), { shadow: false }); pl.position.set(0, 0.68, 1.0); pl.rotation.x = -0.2; lean.add(pl);
  const rAmL = lampMat(B, 0xffa21a, 0.02), rAmR = lampMat(B, 0xffa21a, 0.02);
  for (const [sx, m] of [[-1, rAmL], [1, rAmR]]) { const ind = B.mesh(new THREE.SphereGeometry(0.022, 8, 6), m, { shadow: false }); ind.position.set(sx * 0.14, 0.8, 0.95); lean.add(ind); }
  // engine, exhaust, foot pegs, chain guard
  const eng = B.mesh(new THREE.BoxGeometry(0.22, 0.24, 0.3), engineM); eng.position.set(0, 0.36, -0.05); lean.add(eng);
  for (let i = 0; i < 5; i++) { const fin = B.mesh(new THREE.BoxGeometry(0.24, 0.012, 0.2), engineM, { shadow: false }); fin.position.set(0, 0.5 + i * 0.025, -0.15); fin.rotation.x = 0.5; lean.add(fin); }
  const cover = B.mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 18), alloy, { shadow: false }); cover.rotation.z = Math.PI / 2; cover.position.set(-0.13, 0.36, -0.02); lean.add(cover);
  lean.add(tube(B, [0.06, 0.4, -0.2], [0.14, 0.24, 0.0], 0.025, chrome));
  lean.add(tube(B, [0.14, 0.24, 0.0], [0.15, 0.32, 0.78], 0.045, chrome, 12));
  const guard = B.mesh(new THREE.BoxGeometry(0.02, 0.08, 0.62), black, { shadow: false }); guard.position.set(-0.1, 0.36, 0.36); lean.add(guard);
  for (const sx of [-1, 1]) lean.add(tube(B, [sx * 0.08, 0.3, 0.02], [sx * 0.22, 0.3, 0.02], 0.012, black));
  // side-stand on the left (-X), pivoting at the frame
  const stand = new THREE.Group(); stand.position.set(-0.1, 0.3, 0.05); lean.add(stand);
  stand.add(tube(B, [0, 0, 0], [0, -0.3, 0], 0.012, frameM));
  const foot = B.mesh(new THREE.BoxGeometry(0.04, 0.012, 0.06), frameM, { shadow: false }); foot.position.set(0, -0.3, 0); stand.add(foot);

  const dialG = dialCanvas.getContext('2d');
  let dialAcc = 1, standT = 1;
  drawBikeDial(dialG, { speed: 0 }, { fuel: 0.4, engineOn: false }); dialTex.needsUpdate = true;
  return {
    root, lean, steer, rearWheel: rearW, frontWheel: frontW, stand, head, tail,
    seat: new THREE.Vector3(0, 0.84, 0.3), eye: new THREE.Vector3(0, 1.5, 0.28), length: 1.95, width: 0.72,
    /** ui: { lights, braking, indicator, time, engineOn, fuel, standDown, cockpit } */
    update(s, ui, dt) {
      rearW.rotation.x = -s.spin; frontW.rotation.x = -s.spin;
      steer.rotation.y = s.steer * 0.45;
      standT += ((ui.standDown ? 1 : 0) - standT) * Math.min(1, dt * 5);
      // stand swings from tucked (rearward, along the frame) to down and out
      stand.rotation.set(-1.35 * (1 - standT), 0, -0.45 * standT);
      // lean: riding lean, or resting on the side-stand (tilted to the left)
      const rest = -0.2 * standT;
      lean.rotation.z = (ui.standDown ? rest : 0) - s.lean;
      head.emissiveIntensity = ui.engineOn ? (ui.lights ? 2.8 : 1.0) : 0.1;
      tail.emissiveIntensity = ui.braking ? 3 : ui.lights ? 1.0 : 0.12;
      const blink = Math.floor(ui.time * 3) % 2 === 0;
      amberL.emissiveIntensity = rAmL.emissiveIntensity = ui.indicator === 'left' && blink ? 3 : 0.02;
      amberR.emissiveIntensity = rAmR.emissiveIntensity = ui.indicator === 'right' && blink ? 3 : 0.02;
      dialAcc += dt;
      if (ui.cockpit && dialAcc > 0.12) { dialAcc = 0; drawBikeDial(dialG, s, ui); dialTex.needsUpdate = true; }
    },
    dispose() { root.removeFromParent(); B.dispose(); },
  };
}

function dirtTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) { // dust specks
    const x = rnd() * 256, y = rnd() * 256, r = 0.6 + rnd() * 2.2;
    g.fillStyle = `rgba(150,130,100,${0.25 + rnd() * 0.4})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  for (let i = 0; i < 14; i++) { // insect splats
    const x = rnd() * 256, y = rnd() * 200; g.fillStyle = `rgba(70,60,30,${0.5 + rnd() * 0.3})`;
    g.beginPath(); g.ellipse(x, y, 2 + rnd() * 3, 1 + rnd() * 2, rnd() * 3, 0, 7); g.fill();
  }
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(160,140,110,0)'); gr.addColorStop(1, 'rgba(160,140,110,0.35)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Full-face helmet for the avatar's head (head-local units, the head sphere has radius ~0.105). */
export function buildHelmet({ color = 0xf2f2f2 } = {}) {
  const B = bag();
  const root = new THREE.Group(); root.name = 'helmet';
  const shell = B.mesh(new THREE.SphereGeometry(0.15, 22, 16), B.m(std({ physical: true, color, roughness: 0.25, clearcoat: 1, metalness: 0.1 })));
  shell.scale.set(0.95, 1.0, 1.08); shell.position.set(0, 0.015, -0.01); root.add(shell);
  const stripe = B.mesh(new THREE.SphereGeometry(0.151, 22, 16, -0.25, 0.5, 0, Math.PI * 0.75), B.m(std({ color: 0x12509e, roughness: 0.3 })), { shadow: false });
  stripe.scale.copy(shell.scale); stripe.position.copy(shell.position); root.add(stripe);
  const chin = B.mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 18, Math.PI), B.m(std({ color: 0x222222, roughness: 0.6 })));
  chin.rotation.set(Math.PI / 2 + 0.2, 0, Math.PI); chin.position.set(0, -0.07, 0.02); chin.scale.set(1.15, 1.2, 1); root.add(chin);
  // visor pivots at the sides; open = rotated up
  const visor = new THREE.Group(); visor.position.set(0, 0.03, 0); root.add(visor);
  const vGeo = new THREE.SphereGeometry(0.158, 24, 12, -0.95, 1.9, Math.PI * 0.36, Math.PI * 0.26);
  vGeo.rotateY(0); // centred on +Z (front)
  const vMat = B.m(new THREE.MeshPhysicalMaterial({ color: 0x404850, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
  const vis = B.mesh(vGeo, vMat, { shadow: false }); vis.scale.set(0.97, 1.0, 1.1); vis.position.set(0, -0.01, -0.01); visor.add(vis);
  const dTex = B.t(dirtTexture());
  const dMat = B.m(new THREE.MeshBasicMaterial({ map: dTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  const dirt = B.mesh(vGeo.clone(), dMat, { shadow: false }); B.g(dirt.geometry); dirt.scale.set(0.975, 1.005, 1.105); dirt.position.copy(vis.position); visor.add(dirt);
  let open = 0;
  return {
    root, visor, dirtMat: dMat, dirt: 0, visorOpen: false,
    update(dt) {
      open += ((this.visorOpen ? 1 : 0) - open) * Math.min(1, dt * 6);
      visor.rotation.x = -open * 1.05;
      dMat.opacity = Math.min(0.95, this.dirt);
    },
    dispose() { root.removeFromParent(); B.dispose(); },
  };
}
