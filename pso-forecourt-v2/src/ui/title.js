// TITLE — slow night fly-in to the canopy while the world builds, a real
// progress bar, and three choices: Explore, Drive, Exhibition.
import { el } from './hud.js';
import { LOGO_URLS } from './brandassets.js';

export const DISCLAIMER = 'Student capstone concept by Group 7A, SZABIST Hyderabad, for Pakistan State Oil. Not an official PSO product. Prices and data marked SIMULATED are illustrative.';

export function createTitle(settings) {
  const bar = el('i');
  const ptext = el('div', { class: 'ptext' }, 'Starting…');
  const choices = el('div', { class: 'choices hidden' });
  const name = el('input', { type: 'text', maxlength: 16, value: settings.playerName || 'Guest', 'aria-label': 'Your first name for the welcome screen' });
  const root = el('div', { id: 'title' },
    el('img', { class: 'roundel', src: LOGO_URLS.roundel, alt: 'PSO' }),
    el('h1', {}, 'PSO Future Forecourt ', el('b', {}, 'V2')),
    el('div', { class: 'sub' }, 'Hyderabad Flagship · a next-generation service station on a Hyderabad commercial road'),
    el('div', { class: 'ur', lang: 'ur' }, 'پی ایس او — مستقبل کا فیول اسٹیشن، حیدرآباد'),
    el('div', { class: 'progress' }, bar), ptext, choices,
    el('div', { class: 'namebox hidden' }, 'Your name for the welcome screen (optional): ', name),
    el('div', { class: 'disc' }, DISCLAIMER));
  document.body.append(root);
  let t = 0;
  const api = {
    active: true,
    progress(p, label) { bar.style.width = `${Math.round(p * 100)}%`; if (label) ptext.textContent = label; },
    ready1() {},
    fail(msg) { ptext.textContent = msg; ptext.style.color = '#ffb4b4'; },
    update(ctx, dt) {
      if (ctx.started) { api.active = false; return; }
      t += dt;
      // orbiting fly-in towards the canopy at night
      const k = Math.min(1, t / 40); const a = -0.9 + t * 0.03;
      const r = 120 - 70 * (1 - Math.pow(1 - k, 3));
      ctx.camera.position.set(Math.sin(a) * r * 0.9, 34 - 24 * k, -30 - Math.cos(a) * r);
      ctx.camera.lookAt(0, 3, -28);
      ctx.focusPoint.set(0, 0, -25);
    },
    choose(ctx, onPick) {
      const opts = [['explore', 'Explore', 'Walk the station (WASD + mouse)'], ['drive', 'Drive', 'Arrive by car, fuel up, order from the window'], ['exhibition', 'Exhibition', 'Guided capstone tour for judges (≈8 min)']];
      for (const [id, label, sub] of opts) {
        choices.append(el('button', { class: 'choice', 'data-choice': id, onclick: () => { settings.playerName = (name.value || 'Guest').trim().slice(0, 16); ctx.saveSettings(); onPick(id); } }, el('b', {}, label), el('span', {}, sub)));
      }
      choices.classList.remove('hidden'); root.querySelector('.namebox').classList.remove('hidden');
      ptext.textContent = 'Ready. Choose how to begin.';
      choices.querySelector('button')?.focus();
    },
  };
  return api;
}
