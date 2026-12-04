// IMPOSTOR CAPTURE — renders each tree model's LOD0 once (orthographic, side
// view, unlit albedo x baked AO) into a cell of one atlas render target. The far
// LOD draws every tree in the district with ONE instanced billboard call.
import * as THREE from 'three';

export function captureImpostors(renderer, models, { cell = 256 } = {}) {
  const n = models.length;
  const cols = Math.min(8, n), rows = Math.ceil(n / cols);
  const rt = new THREE.WebGLRenderTarget(cols * cell, rows * cell, { depthBuffer: true, samples: 0 });
  rt.texture.generateMipmaps = true; rt.texture.minFilter = THREE.LinearMipmapLinearFilter; rt.texture.magFilter = THREE.LinearFilter;
  rt.texture.colorSpace = THREE.NoColorSpace; // stores linear albedo
  const prev = { target: renderer.getRenderTarget(), clear: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(),
    autoClear: renderer.autoClear, scissor: renderer.getScissorTest(), vp: renderer.getViewport(new THREE.Vector4()), sc: renderer.getScissor(new THREE.Vector4()),
    shadow: renderer.shadowMap.autoUpdate };
  renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(rt);
  renderer.setClearColor(new THREE.Color(0.06, 0.09, 0.03), 0);
  renderer.autoClear = false;
  renderer.setScissorTest(false);
  renderer.clear(true, true, true);
  renderer.setScissorTest(true);
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, 0, 0.1, 200);
  const cells = [];
  const tmp = [];
  models.forEach((m, i) => {
    const S = Math.max(2 * m.R, m.H) * 1.04;
    const c = i % cols, r = Math.floor(i / cols);
    const bark = new THREE.Mesh(m.geo0.bark, new THREE.MeshBasicMaterial({ map: m.barkMap, vertexColors: true }));
    const leaf = new THREE.Mesh(m.geo0.leaf, new THREE.MeshBasicMaterial({ map: m.atlas, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }));
    // darken the albedo a touch toward the bottom (lost self-shadowing)
    leaf.material.color.setScalar(0.9); bark.material.color.setScalar(0.85);
    scene.add(bark, leaf);
    cam.left = -S / 2; cam.right = S / 2; cam.top = S; cam.bottom = 0; cam.position.set(0, 0, 60); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
    cam.position.set(0, 0, 60); cam.updateMatrixWorld();
    renderer.setViewport(c * cell, r * cell, cell, cell); renderer.setScissor(c * cell, r * cell, cell, cell);
    renderer.render(scene, cam);
    scene.remove(bark, leaf); tmp.push(bark.material, leaf.material);
    // render targets have v = 0 at the bottom row
    cells.push({ u0: c / cols, v0: r / rows, du: 1 / cols, dv: 1 / rows, w: S, h: S });
  });
  renderer.setScissorTest(prev.scissor); renderer.setScissor(prev.sc); renderer.setViewport(prev.vp);
  renderer.setRenderTarget(prev.target); renderer.setClearColor(prev.clear, prev.alpha); renderer.autoClear = prev.autoClear;
  renderer.shadowMap.autoUpdate = prev.shadow;
  for (const m of tmp) m.dispose();
  return { rt, texture: rt.texture, cells };
}
