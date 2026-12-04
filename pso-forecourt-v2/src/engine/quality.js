// Quality tiers (§7). Exhibition = tuned for a mid-range laptop iGPU at 1080p.
export const TIERS = {
  low:        { id: 'low', name: 'Low', px: 0.75, shadow: 1024, cascades: 1, grass: 100e3, clouds: '2d', rain: 20e3, bloom: true, ssao: false, npc: 14, traffic: 24, trees: 0.5, fur: false, reflections: false, screensHz: 3, treeLOD: 2.5e3, maxLights: 4 },
  medium:     { id: 'medium', name: 'Medium', px: 1.0, shadow: 2048, cascades: 1, grass: 400e3, clouds: '2d', rain: 30e3, bloom: true, ssao: false, npc: 24, traffic: 40, trees: 0.75, fur: true, reflections: false, screensHz: 4, treeLOD: 8e3, maxLights: 6 },
  exhibition: { id: 'exhibition', name: 'Exhibition', px: 1.0, shadow: 2048, cascades: 1, grass: 600e3, clouds: 'vol', rain: 30e3, bloom: true, ssao: false, npc: 30, traffic: 48, trees: 1, fur: true, reflections: true, screensHz: 4, treeLOD: 12e3, maxLights: 6 },
  high:       { id: 'high', name: 'High', px: 1.25, shadow: 4096, cascades: 1, grass: 900e3, clouds: 'vol', rain: 45e3, bloom: true, ssao: true, npc: 40, traffic: 60, trees: 1, fur: true, reflections: true, screensHz: 6, treeLOD: 20e3, maxLights: 8 },
  ultra:      { id: 'ultra', name: 'Ultra', px: 1.5, shadow: 4096, cascades: 1, grass: 1.5e6, clouds: 'vol', rain: 60e3, bloom: true, ssao: true, npc: 48, traffic: 72, trees: 1, fur: true, reflections: true, screensHz: 8, treeLOD: 30e3, maxLights: 10 },
};
export const TIER_ORDER = ['low', 'medium', 'exhibition', 'high', 'ultra'];

/** Pick a starting tier from the GPU string and URL. Lite build caps at medium. */
export function detectTier(renderer, lite) {
  const q = new URLSearchParams(location.search).get('quality');
  if (q && TIERS[q]) return q;
  if (lite) return 'low';
  let gpu = '';
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  } catch { /* ignore */ }
  gpu = String(gpu).toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(gpu)) return 'low';
  if (/rtx|radeon rx|geforce gtx 1[0-9]{3}|apple m[1-9] (pro|max|ultra)|arc a7/.test(gpu)) return 'high';
  return 'exhibition';
}
