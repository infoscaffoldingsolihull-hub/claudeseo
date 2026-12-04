// KEY MAP (§6). Pure data. Two contexts share physical keys only where the
// contexts are exclusive (foot vs vehicle); a unit test checks duplicates.
export const FOOT = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', run: 'ShiftLeft', crouch: 'KeyC', jump: 'Space',
  interact: 'KeyE', enterExit: 'KeyF', view: 'KeyV', drone: 'KeyB', phone: 'KeyP', weatherWheel: 'KeyG',
  weatherPrev: 'BracketLeft', weatherNext: 'BracketRight', options: 'KeyO', map: 'KeyM', music: 'KeyU', hideHud: 'KeyH',
  insight: 'KeyI', tour: 'KeyT', kpi: 'KeyK', baseline: 'KeyX', xray: 'KeyZ', drill: 'KeyY', journeyCam: 'KeyJ', help: 'F1',
  menu: 'Escape', photo: 'F2', diagnostics: 'F3',
};
// In a vehicle, the global keys (view, phone, weather, options, map, music, insight, tour, kpi, baseline, xray, journeyCam, help, menu)
// keep working; the movement block is replaced by these. H becomes the horn; HUD hide moves to Ctrl+H.
export const VEHICLE = {
  throttle: 'KeyW', brake: 'KeyS', steerLeft: 'KeyA', steerRight: 'KeyD', boost: 'ShiftLeft', handbrake: 'Space',
  indicatorLeft: 'Comma', indicatorRight: 'Period', lights: 'KeyL', wipers: 'KeyR', engine: 'KeyN', horn: 'KeyH', window: 'KeyQ', enterExit: 'KeyF',
  interact: 'KeyE',
};
export const DRONE = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', up: 'Space', down: 'KeyC', yawLeft: 'KeyQ', yawRight: 'KeyE',
  mode: 'KeyN', gimbalUp: 'KeyR', gimbalDown: 'KeyF', zoomIn: 'Equal', zoomOut: 'Minus', rth: 'KeyL', photo: 'F2', record: 'KeyY', autopilot: 'KeyT', exit: 'KeyB',
};
export const GLOBAL_IN_VEHICLE = ['view', 'phone', 'weatherWheel', 'weatherPrev', 'weatherNext', 'options', 'map', 'music', 'insight', 'tour', 'kpi', 'baseline', 'xray', 'journeyCam', 'help', 'menu', 'drone'];
export const LABELS = {
  forward: 'Move forward', back: 'Move back', left: 'Strafe left', right: 'Strafe right', run: 'Run', crouch: 'Crouch', jump: 'Jump',
  interact: 'Interact', enterExit: 'Enter / exit vehicle', view: 'Cycle camera view', drone: 'Drone mode', phone: 'Phone', weatherWheel: 'Weather wheel',
  weatherPrev: 'Previous weather', weatherNext: 'Next weather', options: 'Options', map: 'Site map', music: 'Music on/off', hideHud: 'Hide HUD',
  insight: 'Capstone Insight card', tour: 'Capstone Tour', kpi: 'Live KPI board', baseline: 'Baseline vs PSO Standard', xray: 'Safety X-ray', drill: 'Safety drill',
  journeyCam: 'Journey Cam', help: 'Help', menu: 'Menu / release mouse', photo: 'Photo', diagnostics: 'Diagnostics',
};
export function keyName(code) {
  if (!code) return '';
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace('BracketLeft', '[').replace('BracketRight', ']').replace('ShiftLeft', 'Shift')
    .replace('Comma', ',').replace('Period', '.').replace('Escape', 'Esc').replace('Equal', '=').replace('Minus', '-');
}
/** Returns a list of [context, action, action, code] collisions. */
export function findDuplicates(...maps) {
  const out = [];
  for (const [name, m] of maps) {
    const seen = new Map();
    for (const [a, c] of Object.entries(m)) { if (seen.has(c)) out.push([name, seen.get(c), a, c]); else seen.set(c, a); }
  }
  // global keys used while driving must not collide with vehicle controls
  for (const g of GLOBAL_IN_VEHICLE) for (const [a, c] of Object.entries(VEHICLE)) if (FOOT[g] === c) out.push(['vehicle+global', g, a, c]);
  return out;
}
