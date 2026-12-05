// PSO AUTOCARE (WS5.6): three bays with two-post lifts, an oil-change pit
// (interior-mapped, so it reads as a real recess without cutting the ground),
// tyre changer + wheel balancer, battery tester, OBD tablet, Carient oil wall,
// mechanics in PSO coveralls with tools IN HAND running varied jobs from the pure
// scheduler in src/sim/care.js, and a waiting window with a live job board.
import * as THREE from 'three';
import { createCareShop, JOB_TYPES, nextService } from '../../sim/care.js';
import { createHumanoid } from '../../people/humanoid.js';
import { createKit, canvasTex, fitText, nightEmissive, istd } from './common.js';
import { palette, extinguisher, bins, chair, pot } from './props.js';
import { createDemoCar } from './democar.js';
import { FONTS } from '../../engine/textures.js';
import { drawLogo } from '../../ui/brandassets.js';
import { ZONES } from '../../site/plan.js';
import { surfaces, SPAN } from './surfaces.js';
import { autocareSign, installHolo } from './signage.js';

// Everything is derived from ZONES.autocare: walls sit 0.3 m inside the zone, the open front faces
// south (-Z) onto the service lane, three 4.5 m bays from the west, a glazed waiting room in the
// south-east corner and an open tyre corner behind it.
const A = ZONES.autocare;
const X0 = A.x0 + 0.3, X1 = A.x1 - 0.3, Z0 = A.z0 + 0.3, Z1 = A.z1 - 0.3, H = 5.6;
const BAY_W = 4.5;
export const BAYS = [0, 1, 2].map((i) => ({ no: i + 1, x: X0 + 0.3 + BAY_W / 2 + i * BAY_W, z: Z0 + 7 }));
const BAYS_X1 = X0 + 0.3 + 3 * BAY_W;
export const WAIT = { x0: BAYS_X1 + 0.3, x1: X1, z0: Z0, z1: Z0 + 8 };
export const BOARD = { x: (WAIT.x0 + X1) / 2, y: 2.3, z: Z0 + 0.08 };
const LIFT_H = 1.85;

/** Interior-mapped pit: a flat quad whose shader ray-casts a 1.4 m deep tiled box. */
function pitMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uSize: { value: new THREE.Vector3(1.0, 1.4, 3.8) } },
    vertexShader: 'varying vec3 vLocal; varying vec3 vCamLocal; void main(){ vLocal = position; vCamLocal = (inverse(modelMatrix) * vec4(cameraPosition,1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uSize; varying vec3 vLocal; varying vec3 vCamLocal;
      void main(){
        vec3 ro = vLocal; vec3 rd = normalize(vLocal - vCamLocal);
        // box x in [-w/2,w/2], y in [-d,0], z in [-l/2,l/2]; find exit point
        vec3 hi = vec3(uSize.x*0.5, 0.0, uSize.z*0.5), lo = vec3(-uSize.x*0.5, -uSize.y, -uSize.z*0.5);
        vec3 t1 = (lo - ro) / rd, t2 = (hi - ro) / rd; vec3 tf = max(t1, t2);
        float t = min(min(tf.x, tf.y), tf.z);
        vec3 p = ro + rd * t;
        vec3 col; float depth = -p.y / uSize.y;
        if (abs(p.y + uSize.y) < 0.002) { // floor: oily concrete
          col = vec3(0.16, 0.16, 0.15) * (0.8 + 0.2 * fract(sin(dot(floor(p.xz*8.0), vec2(12.9,78.2)))*43758.5));
          col *= 1.0 - 0.5 * smoothstep(0.35, 0.0, length(p.xz - vec2(0.0, 0.4)));
        } else { // walls: white tiles with a yellow band at the top, a strip light on one side
          vec2 w = abs(p.x) > uSize.x*0.5 - 0.002 ? p.zy : p.xy;
          vec2 g = fract(w * vec2(6.0, 6.0)); float grout = step(g.x, 0.05) + step(g.y, 0.05);
          col = mix(vec3(0.82, 0.83, 0.8), vec3(0.55), clamp(grout, 0.0, 1.0));
          if (p.y > -0.18) col = mix(vec3(0.95, 0.78, 0.1), vec3(0.1), step(0.5, fract((w.x + p.y) * 3.0)));
          if (abs(p.x) > uSize.x*0.5 - 0.002 && p.x > 0.0 && abs(p.y + 0.6) < 0.05) col = vec3(2.2, 2.1, 1.9);
          // steps at the far end
          if (p.z < -uSize.z*0.5 + 0.002) col *= 0.7 + 0.3 * step(0.5, fract(p.y * 4.0));
        }
        col *= mix(1.0, 0.35, depth);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** Tool meshes held in a hand (parented to h.hand('R')). */
function makeTools(P) {
  const t = {};
  const g = (name, mesh) => { mesh.name = `tool:${name}`; mesh.visible = false; t[name] = mesh; return mesh; };
  const red = istd({ color: 0xd32f2f, roughness: 0.4 });
  const carient = istd({ color: 0x12509e, roughness: 0.4 });
  g('wrench', new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.012).translate(0, -0.1, 0.03), P.steelIn));
  g('filter', new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.11, 12).translate(0, -0.07, 0.04), istd({ color: 0x0b6b3a, roughness: 0.4 })));
  g('jug', new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.25, 0.1).translate(0, -0.1, 0.07), carient));
  g('dipstick', new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.5, 4).translate(0, -0.22, 0.03), P.yellowIn));
  g('sticker', new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.004).translate(0, -0.06, 0.04), istd({ color: 0xffffff, roughness: 0.5 })));
  g('tester', new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.05).translate(0, -0.08, 0.05), red));
  g('tablet', new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.012).translate(0, -0.1, 0.06), P.darkIn));
  g('impact', new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.2).translate(0, -0.08, 0.08), istd({ color: 0xf26522, roughness: 0.5 })));
  g('lever', new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 6).translate(0, -0.18, 0.03), P.steelIn));
  g('gauge', new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.02).translate(0, -0.06, 0.03), P.yellowIn));
  g('brush', new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.04).translate(0, -0.08, 0.03), P.woodDark));
  return t;
}
const POSE = { reach: 'wipe', pour: 'nozzle' };

export function buildAutoCare(ctx, root, nightList, rng) {
  const P = palette(), SF = surfaces();
  const grp = new THREE.Group(); grp.name = 'autocare'; root.add(grp);
  const detail = new THREE.Group(); detail.name = 'autocare-detail'; grp.add(detail);
  const k = createKit('autocare'), kd = createKit('autocare-detail'), glassK = createKit('autocare-glass');
  const C = ctx.colliders;
  // ---------- shell: flake-epoxy bays, render walls with a brick back wall, roof, blue fascia + 3D sign
  k.box(P.concrete, X0 - 0.3, -0.05, A.z0, X1 + 0.3, 0.025, Z1, 3);
  k.box(SF.epoxy, X0, 0.025, Z0 + 0.3, BAYS_X1, 0.03, Z1, SPAN.epoxy);
  k.box(SF.epoxy, WAIT.x0, 0.025, WAIT.z1 + 0.2, X1, 0.03, Z1, SPAN.epoxy);
  k.box(SF.marble, WAIT.x0, 0.025, Z0, X1, 0.032, WAIT.z1, SPAN.marble);
  k.box(SF.brick, X0 - 0.3, 0, Z1, X1 + 0.3, H, Z1 + 0.3, SPAN.brick);
  k.box(SF.render, X0 - 0.3, 0, Z0, X0, H, Z1, SPAN.render); k.box(SF.render, X1, 0, Z0, X1 + 0.3, H, Z1, SPAN.render);
  k.box(SF.renderIn, X0, 0.03, Z1 - 0.02, X1, 1.2, Z1, SPAN.render);
  k.box(P.membrane, X0 - 0.3, H, Z0 - 0.3, X1 + 0.3, H + 0.3, Z1 + 0.3, 2);
  k.box(P.psoBlue, X0 - 0.3, H - 1.0, Z0 - 0.3, X1 + 0.3, H + 0.35, Z0 + 0.05, 1);
  const orangeBand = nightEmissive(nightList, 0xf26522, 0.25, 1.6, { name: 'autocare-band' });
  k.box(orangeBand, X0 - 0.3, H - 1.0, Z0 - 0.33, X1 + 0.3, H - 0.88, Z0 - 0.3, 1);
  // roundel + strapline flat panels either side of the 3D letters
  const rTex = canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); drawLogo(g, 'roundel', 8, 8, w - 16, h - 16); });
  const rM = new THREE.MeshStandardMaterial({ map: rTex, transparent: true, emissiveMap: rTex, emissive: 0xffffff, emissiveIntensity: 0.3 }); rM.userData.night = { day: 0.3, night: 1.2 }; nightList.push(rM); rM.name = 'autocare-roundel';
  k.add(rM, new THREE.PlaneGeometry(1.05, 1.05), { pos: [X0 + 1.0, H - 0.32, Z0 - 0.31], rot: [0, Math.PI, 0] });
  const subTex = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#12509E'; g.fillRect(0, 0, w, h); fitText(g, 'Oil change with Carient · tyres · battery · diagnostics', w / 2, h * 0.36, w - 20, 44, { weight: 600 }); fitText(g, 'آٹو کیئر · کیریئنٹ آئل چینج', w / 2, h * 0.78, w - 20, 34, { font: FONTS.nastaliq, weight: 400, rtl: true, color: '#ffd2b8' }); });
  const subM = new THREE.MeshStandardMaterial({ map: subTex, emissiveMap: subTex, emissive: 0xffffff, emissiveIntensity: 0.25 }); subM.userData.night = { day: 0.25, night: 0.9 }; nightList.push(subM); subM.name = 'autocare-strap';
  k.add(subM, new THREE.PlaneGeometry(5.6, 0.7), { pos: [(WAIT.x0 + X1) / 2, H - 0.5, Z0 - 0.31], rot: [0, Math.PI, 0] });
  installHolo(ctx);
  const acSign = autocareSign(nightList, { height: 0.82 });
  acSign.group.position.set((X0 + 2.0 + WAIT.x0 - 0.4) / 2, H - 0.86, Z0 - 0.31); acSign.group.rotation.y = Math.PI; grp.add(acSign.group);
  // piers between bays + rolled-up shutters
  const piers = [X0, ...BAYS.map((b) => b.x + BAY_W / 2)];
  for (const x of piers) k.box(SF.render, Math.max(X0 - 0.3, x - 0.3), 0, Z0 - 0.3, x + 0.3, H - 1.0, Z0 + 0.3, SPAN.render);
  for (const b of BAYS) k.cyl(P.steel, b.x - (BAY_W - 0.6) / 2, H - 1.3, Z0, 0.22, BAY_W - 0.6, 16, 0.22, [0, 0, Math.PI / 2]);
  // waiting room: glazed front + glazed partition onto the bays, solid wall to the tyre corner behind
  k.box(P.darkOut, WAIT.x0, 0, Z0 - 0.05, X1, 0.5, Z0 + 0.1, 1);
  glassK.add(P.glass, new THREE.PlaneGeometry(X1 - WAIT.x0 - 2, H - 1.5), { pos: [(WAIT.x0 + X1) / 2 + 1, 0.5 + (H - 1.5) / 2, Z0], rot: [0, Math.PI, 0] });
  glassK.add(P.glass, new THREE.PlaneGeometry(WAIT.z1 - Z0, 2.4), { pos: [WAIT.x0, 1.6, (Z0 + WAIT.z1) / 2], rot: [0, -Math.PI / 2, 0] });
  k.box(P.darkOut, WAIT.x0 - 0.1, 0, Z0, WAIT.x0 + 0.1, 0.4, WAIT.z1, 1); k.box(P.darkOut, WAIT.x0 - 0.1, 2.8, Z0, WAIT.x0 + 0.1, H - 1, WAIT.z1, 1);
  k.box(SF.renderIn, WAIT.x0 - 0.1, 0, WAIT.z1, X1, H - 1, WAIT.z1 + 0.2, SPAN.render);
  k.box(P.whiteIn, WAIT.x0, H - 1.0, Z0, X1, H - 0.95, WAIT.z1, 2);
  C.addBox(WAIT.x0 - 0.1, Z0, WAIT.x0 + 0.1, WAIT.z1, { tag: 'glass' }); C.addBox(WAIT.x0, WAIT.z1, X1, WAIT.z1 + 0.2, { tag: 'wall' });
  C.addBox(X0 - 0.3, Z1, X1 + 0.3, Z1 + 0.3, { tag: 'wall' }); C.addBox(X0 - 0.3, Z0, X0, Z1, { tag: 'wall' }); C.addBox(X1, Z0, X1 + 0.3, Z1, { tag: 'wall' });
  C.addBox(WAIT.x0, Z0 - 0.05, X1 - 2.2, Z0 + 0.1, { tag: 'glass' });
  for (let i = 0; i < 5; i++) chair(kd, P, WAIT.x0 + 1.0 + i * 1.0, WAIT.z1 - 1.7, Math.PI, P.fabricTeal, P.blackIn);
  kd.cyl(P.steel, X1 - 0.6, 0, WAIT.z1 - 0.5, 0.18, 1.1, 12); kd.cyl(P.blueIn, X1 - 0.6, 1.1, WAIT.z1 - 0.5, 0.13, 0.4, 12); // water cooler
  pot(kd, P, WAIT.x0 + 0.6, WAIT.z1 - 0.45, 1.1, rng);
  const waitLed = nightEmissive(nightList, 0xfff6ea, 1.0, 2.0, { name: 'wait-led' }); k.box(waitLed, WAIT.x0 + 1, H - 1.02, Z0 + 1.7, X1 - 1, H - 1.0, WAIT.z1 - 1.8, 1);
  // ---------- bays: lifts, pit, equipment
  const steelBlue = istd({ color: 0x1d4e9e, roughness: 0.45, metalness: 0.4 }); steelBlue.name = 'lift-blue';
  const lifts = [];
  for (const b of BAYS) {
    // yellow bay markings
    for (const dx of [-BAY_W / 2 + 0.12, BAY_W / 2 - 0.12]) k.box(P.psoYellow, b.x + dx - 0.06, 0.031, Z0 + 0.5, b.x + dx + 0.06, 0.034, Z1 - 1.5, 1);
    for (const dx of [-1.6, 1.6]) { k.box(steelBlue, b.x + dx - 0.18, 0, b.z - 0.18, b.x + dx + 0.18, 3.9, b.z + 0.18, 1); k.box(steelBlue, b.x + dx - 0.3, 0, b.z - 0.3, b.x + dx + 0.3, 0.05, b.z + 0.3, 1); }
    k.box(steelBlue, b.x - 1.8, 3.9, b.z - 0.15, b.x + 1.8, 4.1, b.z + 0.15, 1);
    C.addBox(b.x - 1.8, b.z - 0.3, b.x - 1.4, b.z + 0.3, { tag: 'lift' }); C.addBox(b.x + 1.4, b.z - 0.3, b.x + 1.8, b.z + 0.3, { tag: 'lift' });
    const carriage = new THREE.Group(); carriage.position.set(b.x, 0, b.z); grp.add(carriage);
    const ck = createKit(`carriage${b.no}`);
    for (const dx of [-1.6, 1.6]) { ck.box(P.psoYellow, dx - 0.22, 0.1, -0.22, dx + 0.22, 0.5, 0.22, 1); for (const dz of [-1, 1]) ck.add(P.steel, new THREE.BoxGeometry(1.1, 0.06, 0.1), { pos: [dx * 0.72, 0.12, dz * 0.6], rot: [0, dx * dz * 0.25, 0] }); }
    ck.build(carriage, { cast: true });
    // tool cabinet + Carient oil dispenser on the back wall
    k.box(P.red, b.x - 2.0, 0, Z1 - 0.7, b.x - 0.8, 1.0, Z1 - 0.1, 1);
    for (let d = 0; d < 5; d++) k.box(P.steel, b.x - 1.95, 0.15 + d * 0.17, Z1 - 0.72, b.x - 0.85, 0.17 + d * 0.17, Z1 - 0.7, 1);
    k.box(P.steelIn, b.x + 0.2, 1.2, Z1 - 0.06, b.x + 2.0, 2.6, Z1, 1);   // pegboard
    C.addBox(b.x - 2.0, Z1 - 0.7, b.x - 0.8, Z1, { tag: 'cabinet' });
    lifts.push({ bay: b, carriage, lift: 0, target: 0, car: null, carT: 0, mech: null, job: null });
  }
  // the pit (bay 1, between the posts; cars are raised over it on the lift)
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 3.8).rotateX(-Math.PI / 2), pitMaterial()); pit.position.set(BAYS[0].x, 0.036, BAYS[0].z); pit.name = 'oil-pit'; grp.add(pit);
  for (const dx of [-0.56, 0.56]) k.box(P.psoYellow, BAYS[0].x + dx - 0.06, 0.03, BAYS[0].z - 1.96, BAYS[0].x + dx + 0.06, 0.05, BAYS[0].z + 1.96, 1);
  C.addBox(BAYS[0].x - 0.5, BAYS[0].z - 1.9, BAYS[0].x + 0.5, BAYS[0].z + 1.9, { y1: 0.5, tag: 'pit' });
  // Carient bulk dispensers (oil bar) + waste-oil tank (bunded)
  const oz = Z1 - 7.5, ox = X0 + 0.55;
  for (let i = 0; i < 3; i++) { k.cyl(i === 2 ? P.psoGreen : P.psoBlue, ox, 0, oz + i * 1.1, 0.42, 1.2, 16); k.cyl(P.steel, ox, 1.2, oz + i * 1.1, 0.1, 0.25, 8); }
  const carTex = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#12509E'; g.fillRect(0, 0, w, h); fitText(g, 'Carient · Blaze 4T · DEO', w / 2, h * 0.4, w - 20, 50); fitText(g, 'PSO lubricants on tap', w / 2, h * 0.8, w - 20, 26, { weight: 500 }); });
  k.add(istd({ map: carTex }), new THREE.PlaneGeometry(2.6, 0.65), { pos: [X0 + 0.02, 2.4, oz + 1.1], rot: [0, Math.PI / 2, 0] });
  k.box(P.darkOut, X0 + 0.1, 0, oz + 3.1, X0 + 1.1, 1.1, oz + 4.7, 1); k.box(P.psoYellow, X0, 0, oz + 3.0, X0 + 1.2, 0.15, oz + 4.8, 1);   // bunded waste-oil tank
  C.addBox(X0, oz - 0.5, X0 + 1.2, oz + 4.8, { tag: 'tanks' });
  // tyre changer + wheel balancer (bay 3 corner), battery tester cart, drain caddy, OBD stand
  const tcx = WAIT.x0 + 1.6, tcz = WAIT.z1 + 2.6;   // tyre corner behind the waiting room
  k.box(P.red, tcx - 0.45, 0, tcz - 0.4, tcx + 0.45, 0.9, tcz + 0.4, 1); k.cyl(P.steel, tcx, 0.9, tcz, 0.35, 0.08, 18); k.box(P.steel, tcx + 0.35, 0.9, tcz - 0.05, tcx + 0.45, 1.7, tcz + 0.05, 1);
  const wheelOnChanger = new THREE.Group(); wheelOnChanger.position.set(tcx, 1.12, tcz); grp.add(wheelOnChanger);
  const tyreM = istd({ color: 0x151515, roughness: 0.9 });
  wheelOnChanger.add(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.1, 10, 22).rotateX(Math.PI / 2), tyreM));
  const bx = X1 - 1.2, bz = WAIT.z1 + 2.6;
  k.box(P.red, bx - 0.4, 0, bz - 0.35, bx + 0.4, 1.0, bz + 0.35, 1); k.cyl(P.steel, bx - 0.4, 0.75, bz, 0.04, 0.3, 8, 0.04, [0, 0, Math.PI / 2]);
  const balWheel = new THREE.Group(); balWheel.position.set(bx - 0.7, 0.75, bz); grp.add(balWheel);
  balWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.1, 10, 22).rotateY(Math.PI / 2), tyreM));
  k.box(P.darkIn, bx - 0.1, 1.0, bz - 0.2, bx + 0.3, 1.3, bz + 0.2, 1);
  C.addBox(tcx - 0.5, tcz - 0.45, tcx + 0.5, tcz + 0.45, { tag: 'equipment' }); C.addBox(bx - 1.0, bz - 0.4, bx + 0.45, bz + 0.4, { tag: 'equipment' });
  for (const b of BAYS) { kd.cyl(P.psoYellow, b.x + 2.4, 0, b.z + 2.6, 0.3, 0.75, 14); kd.cyl(P.darkIn, b.x + 2.4, 0.75, b.z + 2.6, 0.32, 0.05, 14, 0.18); } // drain caddies
  kd.box(P.red, BAYS[1].x + 1.2, 0, Z1 - 2.6, BAYS[1].x + 1.8, 0.9, Z1 - 2.1, 1);  // battery tester cart
  extinguisher(k, P, BAYS[0].x + 1.6, Z1 - 0.25, 0); extinguisher(k, P, BAYS[2].x + 1.6, Z1 - 0.25, 0); bins(k, P, X1 - 0.6, A.z0 + 0.0, 0);
  k.boxC(P.red, BAYS[1].x - 0.3, 1.6, Z1 - 0.05, 0.3, 0.38, 0.06, 0);   // fire blanket
  const tyreRack = istd({ color: 0x151515, roughness: 0.85 });
  for (let i = 0; i < 8; i++) kd.add(tyreRack, new THREE.TorusGeometry(0.3, 0.1, 8, 18), { pos: [WAIT.x0 + 3.2 + (i % 4) * 0.25, 0.42, Z1 - 0.5 - Math.floor(i / 4) * 0.6], rot: [0, 0, Math.PI / 2] });
  // ---------- lighting: high-bay emissive strips
  const hb = nightEmissive(nightList, 0xf4f8ff, 1.0, 2.6, { name: 'autocare-highbay' });
  for (const b of BAYS) for (const dz of [3, 13]) k.box(hb, b.x - 1.5, H - 0.08, b.z + dz - 8 - 0.12, b.x + 1.5, H - 0.04, b.z + dz - 8 + 0.12, 1);
  // ---------- job board (screen in the waiting window, facing out)
  const shop = createCareShop({ rng: ctx.rng('autocare') });
  let board = null;
  if (ctx.screens) {
    board = ctx.screens.create({ id: 'autocare-board', w: 2.6, h: 1.46, px: 512, hz: 1, emissive: 1.3, maxDist: 60, draw: (g, W, Hh) => drawBoard(g, W, Hh, shop) });
    board.mesh.position.set(BOARD.x, BOARD.y, BOARD.z); board.mesh.rotation.y = Math.PI; grp.add(board.mesh);
    k.box(P.darkOut, BOARD.x - 1.35, 1.5, Z0 + 0.1, BOARD.x + 1.35, 3.1, Z0 + 0.16, 1);
  }
  k.build(grp, { cast: true }); kd.build(detail, { cast: false }); glassK.build(grp, { cast: false, receive: false });

  // ---------- mechanics (PSO coveralls)
  const mechRng = ctx.rng('mechanics');
  const tools = [];
  lifts.forEach((L, i) => {
    const h = createHumanoid({ rng: mechRng, outfit: { top: 0x12509e, bottom: 0x12509e }, kameez: false, cap: i === 1 ? 0x00a65a : null, beard: i === 0, vest: null });
    h.root.position.set(L.bay.x + 1.9, 0.03, Z0 + 3.7); grp.add(h.root);
    const set = makeTools(P); for (const t of Object.values(set)) h.hand('R').add(t); tools.push(set);
    L.mech = { h, tools: set, target: new THREE.Vector3(L.bay.x + 1.9, 0.03, Z0 + 3.7), face: 0, tool: null, pose: 'idle' };
  });
  // fluid streams (oil pour / drain)
  const oilM = new THREE.MeshStandardMaterial({ color: 0x8a5a10, emissive: 0x3a2400, roughness: 0.1, transparent: true, opacity: 0.85 }); oilM.name = 'oil';
  lifts.forEach((L) => { L.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 1, 6).translate(0, -0.5, 0), oilM); L.stream.visible = false; grp.add(L.stream); });

  const makeCar = (job) => {
    const make = ctx.services.traffic?.createVehicle || ctx.services.traffic?.models?.createVehicle;
    const kind = /SUV|crossover/i.test(job.vehicle) ? 'suv' : /hatch/i.test(job.vehicle) ? 'hatch' : 'sedan';
    if (make) { try { const v = make(kind === 'hatch' ? 'hatch800' : kind, { rng: mechRng }); return { root: v.root, length: v.length || 4.3, bonnet: null, dispose: () => v.dispose?.() }; } catch { /* fallback */ } }
    return createDemoCar(mechRng, kind);
  };
  const station = (L, at) => {
    const b = L.bay, len = L.car?.length || 4.4, front = b.z + len / 2;
    switch (at) {
      case 'front': return [b.x + 1.2, Z0 + 1.2, Math.PI];
      case 'post': return [b.x + 1.95, b.z + 0.6, -Math.PI / 2];
      case 'under': return [b.x + 0.2, b.z + 0.9, 0];
      case 'bonnet': return [b.x, front + 0.45, Math.PI];
      case 'windscreen': return [b.x - 0.55, front - 1.3, Math.PI / 2];
      case 'wheel': return [b.x + 1.25, front - 0.85, -Math.PI / 2];
      case 'door': return [b.x - 1.25, b.z, Math.PI / 2];
      case 'changer': return [tcx - 0.8, tcz, Math.PI / 2];
      case 'balancer': return [bx - 0.7, bz - 0.75, 0];
      default: return [b.x + 1.9, Z0 + 3.7, Math.PI];
    }
  };
  function applyStep(L, step, job) {
    L.target = step.lift * LIFT_H;
    const [x, z, yaw] = station(L, step.at);
    L.mech.target.set(x, 0.03, z); L.mech.face = yaw; L.mech.pose = POSE[step.pose] || step.pose;
    for (const [n, t] of Object.entries(L.mech.tools)) t.visible = n === step.tool;
    if (L.car?.bonnetLid) { L.car.bonnetLid.visible = !!step.bonnet; L.car.bonnet.rotation.x = step.bonnet ? -0.9 : 0; }
    L.fx = step.fx || null;
    ctx.bus.emit('care:stage', { bay: L.bay.no, job: job.id, type: job.type, step: step.id, name: step.name, vehicle: job.vehicle, plate: job.plate, sticker: step.id === 'sticker' ? nextService(job.odometer) : null });
  }
  const tmp = new THREE.Vector3();
  const timeScale = () => ctx.services.buildings?.stationRate?.() ?? 12;
  ctx.addSystem('autocare', (dt, t) => {
    const ev = shop.tick(dt * timeScale());
    for (const e of ev) {
      const L = lifts[e.bay - 1];
      if (e.type === 'start') { L.car?.dispose?.(); L.car?.root.removeFromParent(); L.car = makeCar(e.job); L.car.root.position.set(L.bay.x, 0, Z0 - 6); grp.add(L.car.root); L.carT = 0; L.job = e.job; applyStep(L, e.step, e.job); }
      else if (e.type === 'step') applyStep(L, e.step, e.job);
      else if (e.type === 'done') { L.leaving = 1; for (const tl of Object.values(L.mech.tools)) tl.visible = false; ctx.bus.emit('care:stage', { bay: L.bay.no, job: e.job.id, type: e.job.type, step: 'done', name: 'Ready for collection' }); }
    }
    const near = Math.hypot(ctx.camera.position.x - (X0 + X1) / 2, ctx.camera.position.z - (Z0 + Z1) / 2) < 75;
    for (const L of lifts) {
      L.lift += Math.sign(L.target - L.lift) * Math.min(Math.abs(L.target - L.lift), dt * 0.35);
      L.carriage.position.y = L.lift;
      if (L.car) {
        const r = L.car.root;
        if (L.leaving) { r.position.z -= dt * 1.4; if (r.position.z < Z0 - 7) { L.car.dispose?.(); r.removeFromParent(); L.car = null; L.leaving = 0; L.job = null; } }
        else { const zt = L.bay.z; r.position.z += Math.sign(zt - r.position.z) * Math.min(Math.abs(zt - r.position.z), dt * 1.6); }
        r.position.y = L.lift > 0.02 ? L.lift + 0.12 : 0; r.position.x = L.bay.x; r.rotation.y = 0;
      }
      if (!near) continue;
      // mechanic walks to his station, then works with the tool in hand
      const m = L.mech, h = m.h, p = h.root.position;
      tmp.copy(m.target).sub(p); tmp.y = 0; const d = tmp.length();
      if (d > 0.08) { const sp = Math.min(1.3, d * 2); h.speed = sp; h.setAnim('walk'); p.addScaledVector(tmp.normalize(), Math.min(d, sp * dt)); h.root.rotation.y = Math.atan2(tmp.x, tmp.z); }
      else { h.speed = 0; h.setAnim(m.pose === 'idle' || !L.job ? 'idle' : m.pose); let dy = m.face - h.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.root.rotation.y += dy * Math.min(1, dt * 4); }
      h.update(dt);
      // fluid streams
      const s = L.stream;
      if (L.fx === 'pour' && d < 0.1 && L.car) { s.visible = true; m.tools.jug.getWorldPosition(tmp); s.position.copy(tmp); s.scale.set(1, Math.max(0.05, tmp.y - 0.95), 1); }
      else if (L.fx === 'drain' && L.lift > 1.5) { s.visible = true; s.position.set(L.bay.x, L.lift + 0.15, L.bay.z + 0.5); s.scale.set(1, L.lift + 0.1 - 0.0, 1); }
      else s.visible = false;
      if (L.fx === 'changer' && d < 0.1) wheelOnChanger.rotation.y += dt * 2;
      if (L.fx === 'balancer' && d < 0.1) balWheel.rotation.x += dt * 25;
    }
  }, { order: 31 });

  const api = {
    shop,
    /** Book a job: { type: 'oil'|'tyre'|'battery'|'obd'|'brake', vehicle, plate, customer, source } → { job, eta (game min) } */
    book(job = {}) { const j = shop.book(job); ctx.bus.emit('care:stage', { job: j.id, type: j.type, step: 'booked', name: `${JOB_TYPES[j.type].name} booked`, plate: j.plate }); return { job: j, eta: shop.eta(j) }; },
    board: () => shop.board(),
    lifts,
  };
  ctx.addArea('autocare', 'PSO AutoCare', { x0: A.x0, x1: A.x1, z0: A.z0, z1: A.z1 });
  return { group: grp, detail, api, board };
}

function drawBoard(g, W, H, shop) {
  g.fillStyle = '#081a2e'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#12509E'; g.fillRect(0, 0, W, H * 0.17);
  fitText(g, 'AutoCare · live job board', W * 0.04, H * 0.085, W * 0.62, 30, { align: 'left' });
  fitText(g, 'آٹو کیئر', W * 0.96, H * 0.085, W * 0.3, 28, { align: 'right', font: FONTS.nastaliq, weight: 400, rtl: true });
  shop.board().forEach((r, i) => {
    const y = H * (0.28 + i * 0.2);
    g.fillStyle = r.job ? 'rgba(242,101,34,0.18)' : 'rgba(0,166,90,0.15)'; g.fillRect(W * 0.03, y - H * 0.08, W * 0.94, H * 0.17);
    fitText(g, r.text, W * 0.05, y - H * 0.02, W * 0.9, 26, { align: 'left', color: '#fff' });
    fitText(g, r.step, W * 0.05, y + H * 0.05, W * 0.9, 18, { align: 'left', color: r.job ? '#ffc58f' : '#8fe3b3', weight: 500 });
  });
  fitText(g, `Waiting: ${shop.queue.length} · times are SIMULATED`, W / 2, H * 0.92, W * 0.9, 16, { color: '#8aa0b8', weight: 500 });
}
