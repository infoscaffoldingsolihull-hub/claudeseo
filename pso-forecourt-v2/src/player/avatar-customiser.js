// AVATAR CUSTOMISER (WS13.1) — a quick look picker at the start of the game:
// build, height, skin tone, hair (style + colour), hijab / cap / Sindhi topi,
// beard, outfit and colours, ajrak shawl, glasses, and the first name the
// welcome and farewell screens use (ctx.settings.playerName).
// Open with ctx.act('avatar'). The choice persists in localStorage.
import { createHumanoid, SKINS, HAIR_COLS } from '../people/humanoid.js';
import { el } from '../ui/hud.js';

const KEY = 'pso-v2-avatar';
export const AVATAR_DEFAULT = { gender: 'm', build: 1.0, height: 1.74, skin: 2, hairStyle: 'short', hairColor: 0, head: 'none', headColor: '#1d3f6e', beard: 'trim', outfit: 'jeansT', top: '#2f6aa8', bottom: '#2a2f38', ajrak: false, glasses: false };
const OUTFITS = [['shalwar', 'Shalwar kameez'], ['kameezW', 'Kameez & dupatta'], ['jeansT', 'Jeans & T-shirt'], ['jeans', 'Jeans & shirt'], ['polo', 'Polo & trousers'], ['abaya', 'Abaya']];
const HAIRS = [['short', 'Short'], ['side', 'Side parting'], ['crop', 'Crop'], ['bald', 'Shaved'], ['long', 'Long'], ['bun', 'Bun'], ['ponytail', 'Ponytail']];
const HEADS = [['none', 'None'], ['hijab', 'Hijab'], ['cap', 'Cap'], ['topi', 'Sindhi topi']];
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const num = (s) => parseInt(String(s).replace('#', ''), 16);

function load() { try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); return j ? { ...AVATAR_DEFAULT, ...j } : null; } catch { return null; } }
function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* private mode */ } }

/** createHumanoid options for an avatar description. */
export function avatarOptions(a, rng) {
  const o = {
    rng, gender: a.gender, height: a.height * (a.gender === 'f' ? 0.94 : 1), build: a.build, skin: SKINS[a.skin % SKINS.length],
    hair: { style: a.head === 'hijab' ? 'covered' : a.hairStyle, color: HAIR_COLS[a.hairColor % HAIR_COLS.length] },
    beard: a.gender === 'm' ? (a.beard === 'none' ? 'none' : a.beard) : 'none',
    style: a.outfit, outfit: { top: num(a.top), bottom: num(a.bottom), accent: 0xffffff },
    ajrak: !!a.ajrak, glasses: !!a.glasses,
  };
  if (a.head === 'hijab') o.hijab = num(a.headColor);
  if (a.head === 'cap') o.cap = num(a.headColor);
  if (a.head === 'topi') o.topi = true;
  if (a.outfit === 'kameezW') o.dupatta = num(a.bottom);
  return o;
}

export function installAvatarCustomiser(ctx) {
  let A = load();
  const saved = !!A;
  A = A || { ...AVATAR_DEFAULT };
  const rng = ctx.rng('avatar');

  function apply() {
    const p = ctx.player; if (!p) return false;
    const old = p.avatar;
    if (old && old.root.parent && old.root.parent !== ctx.scene) return false; // seated in a vehicle
    let next;
    try { next = createHumanoid(avatarOptions(A, rng)); } catch (e) { ctx.diag?.errors?.push({ name: 'avatar', msg: String(e.message) }); return false; }
    next.root.name = 'player-avatar';
    if (old) { next.root.position.copy(old.root.position); next.root.rotation.copy(old.root.rotation); next.root.visible = old.root.visible; old.root.removeFromParent(); old.dispose?.(); }
    ctx.scene.add(next.root);
    p.avatar = next;
    ctx.bus.emit('avatar:change', { ...A, name: ctx.settings.playerName });
    return true;
  }

  const row = (label, input) => el('div', { class: 'row' }, el('label', {}, label), input);
  function select(opts, val, on) { const s = el('select', { onchange: (e) => on(e.target.value) }); for (const [v, l] of opts) { const o = el('option', { value: v }, l); if (String(v) === String(val)) o.selected = true; s.append(o); } return s; }
  function swatches(cols, idx, on) {
    const box = el('div', { style: 'display:flex;gap:5px;flex-wrap:wrap' });
    cols.forEach((c, i) => box.append(el('button', { class: 'btn', 'aria-label': `Colour ${i + 1}`, style: `width:26px;height:26px;min-width:0;padding:0;border-radius:50%;background:${hex(c)};outline:${i === idx ? '2px solid #FFD520' : 'none'};outline-offset:2px`, onclick: () => on(i) })));
    return box;
  }
  const colour = (val, on, label) => el('input', { type: 'color', value: val, 'aria-label': label, oninput: (e) => on(e.target.value) });
  let pending = 0;
  const change = (k, v) => { A[k] = v; save(A); clearTimeout(pending); pending = setTimeout(() => { apply(); ctx.panels.isOpen('avatar') && ctx.panels.refresh(); }, 60); };

  ctx.panels.register('avatar', {
    title: 'Your avatar',
    render(b) {
      if (ctx.mode !== 'foot') b.append(el('p', { class: 'small' }, 'Step out of the vehicle (F) or land the drone (B) to see changes on your avatar.'));
      const name = el('input', { type: 'text', maxlength: 16, value: ctx.settings.playerName || 'Guest', 'aria-label': 'Your first name', oninput: (e) => { ctx.settings.playerName = (e.target.value || 'Guest').trim().slice(0, 16) || 'Guest'; ctx.saveSettings?.(); } });
      b.append(row('Name (for the welcome and farewell screens)', name));
      b.append(row('Body', select([['m', 'Man'], ['f', 'Woman']], A.gender, (v) => { change('gender', v); if (v === 'f' && A.outfit === 'shalwar') change('outfit', 'kameezW'); if (v === 'm' && (A.outfit === 'kameezW' || A.outfit === 'abaya')) change('outfit', 'shalwar'); })));
      b.append(row('Build', select([[0.88, 'Slim'], [1.0, 'Average'], [1.14, 'Broad']], A.build, (v) => change('build', Number(v)))));
      b.append(row('Height', el('input', { type: 'range', min: 1.55, max: 1.92, step: 0.01, value: A.height, 'aria-label': 'Height', onchange: (e) => change('height', Number(e.target.value)) })));
      b.append(row('Skin tone', swatches(SKINS, A.skin, (i) => change('skin', i))));
      b.append(row('Hair', select(HAIRS, A.hairStyle, (v) => change('hairStyle', v))));
      b.append(row('Hair colour', swatches(HAIR_COLS, A.hairColor, (i) => change('hairColor', i))));
      b.append(row('Headwear', el('div', { style: 'display:flex;gap:6px;align-items:center' }, select(HEADS, A.head, (v) => change('head', v)), A.head === 'hijab' || A.head === 'cap' ? colour(A.headColor, (v) => change('headColor', v), 'Headwear colour') : null)));
      if (A.gender === 'm') b.append(row('Beard', select([['none', 'Clean-shaven'], ['trim', 'Trimmed'], ['full', 'Full']], A.beard, (v) => change('beard', v))));
      b.append(row('Outfit', select(OUTFITS.filter(([v]) => A.gender === 'f' || (v !== 'kameezW' && v !== 'abaya')), A.outfit, (v) => change('outfit', v))));
      b.append(row('Outfit colours', el('div', { style: 'display:flex;gap:6px' }, colour(A.top, (v) => change('top', v), 'Top colour'), colour(A.bottom, (v) => change('bottom', v), 'Bottom colour'))));
      const aj = el('input', { type: 'checkbox', 'aria-label': 'Ajrak shawl', onchange: (e) => change('ajrak', e.target.checked) }); aj.checked = A.ajrak;
      const gl = el('input', { type: 'checkbox', 'aria-label': 'Glasses', onchange: (e) => change('glasses', e.target.checked) }); gl.checked = A.glasses;
      b.append(row('Ajrak shawl', aj), row('Glasses', gl));
      b.append(el('div', { style: 'display:flex;gap:8px;margin-top:10px' },
        el('button', { class: 'btn', onclick: () => { A = { ...AVATAR_DEFAULT }; save(A); apply(); ctx.panels.refresh(); } }, 'Reset'),
        el('button', { class: 'btn', onclick: () => { ctx.panels.close(); if (ctx.player) { ctx.player.view = 'third'; ctx.toast('Camera: third person — see your new look', '', 2); } } }, 'View in third person'),
        el('button', { class: 'btn primary', onclick: () => { ctx.panels.close(); ctx.toast(`Hello ${ctx.settings.playerName || 'Guest'}! Change your look any time from the Avatar menu.`, 'good', 3); } }, 'Done')));
      b.append(el('p', { class: 'small' }, 'Your avatar casts a shadow and shows in the full-body and third-person views (V). Choices are stored only in this browser.'));
    },
  });
  ctx.act.on('avatar', () => ctx.panels.toggle('avatar'));
  ctx.bus.on('boot:done', () => { if (saved) apply(); });
  ctx.bus.on('game:start', ({ choice } = {}) => {
    if (saved || choice === 'exhibition' || new URLSearchParams(location.search).get('autostart')) return;
    setTimeout(() => { if (!ctx.panels.isOpen() && ctx.mode === 'foot') ctx.panels.open('avatar'); }, 1800);
  });
  return { apply, get look() { return { ...A }; } };
}
