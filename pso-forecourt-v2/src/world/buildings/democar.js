// Fallback car for the AutoWash demo loop and the AutoCare bays when the traffic
// workstream's createVehicle() is not available. Faces +Z local, origin at the
// ground between the axles. Returns the same core fields as the vehicle contract.
import * as THREE from 'three';

const COLOURS = [0xf2f2f0, 0xb8bcc0, 0x2a2d31, 0x8a1c1c, 0x1d3e6e, 0xc9c4b5, 0x4d5a4a];
const geo = {};
function bodyGeo(kind) {
  if (geo[kind]) return geo[kind];
  const L = kind === 'suv' ? 4.6 : kind === 'hatch' ? 3.7 : 4.4, H = kind === 'suv' ? 1.75 : 1.45, W = 1.76;
  // side profile (z along length, y up), extruded across the width
  const s = new THREE.Shape();
  const f = L / 2, r = -L / 2;
  s.moveTo(r, 0.32); s.lineTo(r, 0.82); s.lineTo(r + 0.25, kind === 'hatch' ? H - 0.05 : 0.95);
  s.lineTo(r + (kind === 'hatch' ? 0.35 : 0.85), H); s.lineTo(f - 1.75, H); s.lineTo(f - 1.05, 0.98); s.lineTo(f - 0.1, 0.86); s.lineTo(f, 0.62); s.lineTo(f, 0.32); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
  g.translate(0, 0, -W / 2); g.rotateY(-Math.PI / 2); // length -> z
  g.computeVertexNormals();
  geo[kind] = { body: g, L, H, W };
  return geo[kind];
}

export function createDemoCar(rng = Math.random, kind = 'sedan') {
  const k = bodyGeo(kind);
  const root = new THREE.Group(); root.name = `demo-car:${kind}`;
  const paint = new THREE.MeshPhysicalMaterial({ color: COLOURS[Math.floor(rng() * COLOURS.length)], roughness: 0.32, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.08 });
  const body = new THREE.Mesh(k.body, paint); body.castShadow = true; body.receiveShadow = true; root.add(body);
  // glasshouse (dark tinted) slightly inset
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0c1218, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.85 });
  const gh = new THREE.Mesh(new THREE.BoxGeometry(k.W - 0.06, (k.H - 0.98) * 0.92, 1.9), glass);
  gh.position.set(0, 0.98 + (k.H - 0.98) * 0.46, -0.05 - (kind === 'hatch' ? 0.25 : 0)); root.add(gh);
  const tyre = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xbfc3c7, metalness: 1, roughness: 0.3 });
  const wheels = [];
  const wb = k.L / 2 - 0.8;
  for (const [x, z] of [[-0.78, wb], [0.78, wb], [-0.78, -wb], [0.78, -wb]]) {
    const w = new THREE.Group(); w.position.set(x, 0.32, z);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.21, 18), tyre); t.rotation.z = Math.PI / 2; t.castShadow = true; w.add(t);
    const rm = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 12), rim); rm.rotation.z = Math.PI / 2; w.add(rm);
    root.add(w); wheels.push(w);
  }
  const lightM = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xfff4dd, emissiveIntensity: 0.4 });
  const tailM = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2020, emissiveIntensity: 0.4 });
  for (const x of [-0.6, 0.6]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.04), lightM); h.position.set(x, 0.72, k.L / 2 + 0.03); root.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.04), tailM); t.position.set(x, 0.8, -k.L / 2 - 0.03); root.add(t);
  }
  const plateM = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 });
  const pl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.02), plateM); pl.position.set(0, 0.5, -k.L / 2 - 0.05); root.add(pl);
  const bonnet = new THREE.Group(); bonnet.position.set(0, 0.9, k.L / 2 - 1.05); root.add(bonnet);
  const bonnetLid = new THREE.Mesh(new THREE.BoxGeometry(k.W - 0.1, 0.04, 0.95), paint); bonnetLid.position.set(0, 0, 0.47); bonnetLid.visible = false; bonnet.add(bonnetLid);
  return {
    root, type: kind, length: k.L, width: k.W, height: k.H, wheels, paint, bonnet, bonnetLid,
    profile: (t) => (t < 0.22 ? 0.9 : t < 0.6 ? k.H : 1.0), // t: 0 front .. 1 rear
    setLights() {}, update() {},
    dispose() { root.traverse((o) => { if (o.isMesh && o.geometry !== k.body) o.geometry.dispose(); }); [paint, glass, tyre, rim, lightM, tailM, plateM].forEach((m) => m.dispose()); },
  };
}
