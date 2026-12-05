import * as THREE from 'three';
import { fallback } from '../core/guard.js';

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // r187 removed PCFSoft: it swaps to PCF after the first compile, leaving those programs stale (blank façades)
  renderer.shadowMap.autoUpdate = true;
  renderer.info.autoReset = false;
  // Reading shader logs forces a synchronous wait on every program link; keep it for tests and ?debug only.
  renderer.debug.checkShaderErrors = !!(navigator.webdriver || /[?&]debug\b/.test(location.search));
  const gl = renderer.getContext();
  if (!(gl instanceof WebGL2RenderingContext)) fallback('WebGL1 context: some effects reduced');
  if (!renderer.extensions.has('EXT_color_buffer_half_float') && !renderer.extensions.has('EXT_color_buffer_float')) fallback('No half-float render targets: byte targets used');
  return renderer;
}

/** Context-loss handling: pause, show a notice, resume on restore. */
export function watchContext(canvas, onLost, onRestored) {
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onLost?.(); });
  canvas.addEventListener('webglcontextrestored', () => onRestored?.());
}
