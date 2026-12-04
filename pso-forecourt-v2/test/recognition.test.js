import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecognizer, welcomeMessage, farewellMessage, FIRST_NAMES, PRIVACY_NOTICE, RETENTION_S, maskPlate } from '../src/sim/recognition.js';
import { makePlate, isInventedPlate } from '../src/sim/plates.js';
import { mulberry32 } from '../src/core/rng.js';

const rnd = mulberry32(3);
const allText = (m) => [m.title, ...m.lines, m.ur, m.offer?.text || ''].join(' ');

test('read takes 0.4–0.9 s and yields a confidence', () => {
  const r = createRecognizer();
  for (let i = 0; i < 50; i++) {
    const x = r.read({ plate: makePlate(rnd).text, kind: 'car' }, { rnd });
    assert.ok(x.duration >= 0.4 && x.duration <= 0.9); assert.ok(x.confidence > 0.9 && x.confidence < 1);
  }
});
test('opted-out vehicles never leak a name, points or favourite', () => {
  const r = createRecognizer();
  for (let i = 0; i < 200; i++) {
    const plate = makePlate(rnd).text;
    const name = FIRST_NAMES[i % FIRST_NAMES.length];
    const read = r.read({ plate, kind: 'car', optedIn: false, driverName: name }, { rnd });
    assert.equal(read.profile, null); assert.equal(read.optedIn, false);
    const w = welcomeMessage(read, { lane: 2 }), f = farewellMessage(read, { amount: 4850, litres: 17.2, grade: 'Premier', points: 48 });
    for (const m of [w, f]) {
      const t = allText(m);
      assert.ok(!t.includes(name), `name leaked: ${t}`);
      assert.ok(!/points/i.test(t) || !/\d+ points/.test(t), 'points leaked');
      assert.ok(!t.includes('4,850'), 'amount leaked on generic farewell');
      assert.equal(m.personal, false);
    }
  }
});
test('opted-in profile gets a personal welcome with name and points', () => {
  const r = createRecognizer();
  const read = r.read({ plate: 'QAB-123', optedIn: true, driverName: 'Sana' }, { rnd });
  assert.ok(read.optedIn);
  const w = welcomeMessage(read, { lane: 3 });
  assert.equal(w.title, 'Assalam-o-Alaikum, Sana!'); assert.ok(w.lines.some((l) => /points/.test(l)));
  const f = farewellMessage(read, { amount: 4850, litres: 17.2, grade: 'Premier', points: 48, helmet: true });
  assert.match(f.title, /Shukriya, Sana/); assert.ok(f.lines.some((l) => l.includes('4,850')));
});
test('opting out removes personalisation immediately', () => {
  const r = createRecognizer();
  r.read({ plate: 'QCD-456', optedIn: true, driverName: 'Bilal' }, { rnd });
  r.optOut('QCD-456');
  const read = r.read({ plate: 'QCD-456', optedIn: true, driverName: 'Bilal' }, { rnd });
  assert.equal(read.profile, null);
  assert.ok(!allText(welcomeMessage(read)).includes('Bilal'));
});
test('player greeting uses the entered name', () => {
  const r = createRecognizer();
  const read = r.read({ plate: 'QPL-247', isPlayer: true }, { rnd });
  assert.match(welcomeMessage(read, { playerName: 'Arif' }).title, /Arif/);
  assert.match(welcomeMessage(read, {}).title, /Guest/);
});
test('real-looking plates are masked; reads are purged after 24 h', () => {
  assert.equal(maskPlate('LEA-1234'), '•••-•••'); assert.equal(maskPlate('QAB-123'), 'QAB-123');
  let t = 0; const r = createRecognizer({ now: () => t });
  r.read({ plate: 'QAB-123' }, { rnd }); t = RETENTION_S + 5; r.read({ plate: 'QAB-124' }, { rnd });
  assert.equal(r.reads.length, 1);
  assert.match(PRIVACY_NOTICE.en, /24 h/);
});
test('curated names contain no team/supervisor/client names', () => {
  for (const n of ['Arisha', 'Zainab', 'Sania', 'Saqlain', 'Balach', 'Mehwish', 'Tahir']) assert.ok(!FIRST_NAMES.includes(n), n);
  for (let i = 0; i < 100; i++) assert.ok(isInventedPlate(makePlate(rnd).text));
});
