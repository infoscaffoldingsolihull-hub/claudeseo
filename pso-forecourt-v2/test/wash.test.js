import test from 'node:test';
import assert from 'node:assert/strict';
import { createWashMachine, WASH_STAGES, STAGE_IDS, stageAt, surfaceAt, LITRES_PER_CAR, TUNNEL_END } from '../src/sim/wash.js';

function runOne(m, job, maxT = 400) {
  const seen = []; let t = 0;
  while (t < maxT) {
    for (const e of m.tick(0.1)) { if (e.type === 'stage' && e.job === job) seen.push(e.stage); if (e.type === 'done' && e.job === job) return { seen, t }; }
    t += 0.1;
  }
  return { seen, t };
}

test('a car passes every stage exactly once, in order', () => {
  const m = createWashMachine();
  const job = m.start({ id: 'car1' });
  const { seen, t } = runOne(m, job);
  assert.deepEqual(seen, STAGE_IDS);
  assert.ok(job.done);
  assert.ok(t > 40 && t < 120, `cycle time ${t.toFixed(1)} s is watchable`);
  assert.equal(m.washed, 1);
});

test('conveyor stages tile the tunnel without gaps or overlaps', () => {
  const conv = WASH_STAGES.filter((s) => s.s0 !== undefined && s.s0 >= 0 && s.id !== 'finish');
  for (let i = 1; i < conv.length; i++) assert.equal(conv[i].s0, conv[i - 1].s1, `${conv[i].id} starts where ${conv[i - 1].id} ends`);
  assert.equal(conv[conv.length - 1].s1, TUNNEL_END);
  assert.equal(stageAt(-1), 'conveyor'); assert.equal(stageAt(7), 'foam'); assert.equal(stageAt(12), 'brushes'); assert.equal(stageAt(30), 'finish');
});

test('car gets cleaner monotonically; foam appears then is rinsed off; car ends dry', () => {
  let last = 1, foamPeak = 0;
  for (const id of STAGE_IDS) for (let k = 0; k <= 1; k += 0.25) {
    const s = surfaceAt(id, k);
    assert.ok(s.dirt <= last + 1e-9, `dirt never increases (${id} ${k})`); last = s.dirt;
    foamPeak = Math.max(foamPeak, s.foam);
  }
  assert.equal(foamPeak, 1);
  assert.equal(surfaceAt('rinse', 1).foam, 0);
  assert.equal(surfaceAt('finish', 1).wet, 0);
  assert.equal(surfaceAt('finish', 1).dirt, 0);
});

test('queue: cars wait their turn; queue has a cap', () => {
  const m = createWashMachine({ queueMax: 2 });
  const a = m.start(), b = m.start();
  assert.equal(m.start(), null, 'third car refused');
  runOne(m, a); assert.ok(a.done); assert.ok(!b.done);
  runOne(m, b); assert.ok(b.done);
});

test('stage water use adds up to the litres-per-car constant', () => {
  assert.equal(WASH_STAGES.reduce((s, x) => s + x.litres, 0), LITRES_PER_CAR);
  assert.ok(LITRES_PER_CAR > 100 && LITRES_PER_CAR < 250, 'in the range reported for tunnel washes');
  assert.equal(WASH_STAGES.find((s) => s.id === 'rinse').reclaimable, false, 'spot-free rinse never uses reclaimed water');
});

test('reuse shares: only wash arches take reclaim; only the RO rinse is soft', () => {
  for (const s of WASH_STAGES) {
    assert.ok((s.reuse || 0) >= 0 && (s.reuse || 0) <= 1, s.id);
    if (s.soft) assert.equal(s.reuse || 0, 0, `${s.id}: soft stage cannot use reclaim`);
  }
  const share = WASH_STAGES.reduce((a, s) => a + s.litres * (s.reuse || 0), 0) / LITRES_PER_CAR;
  assert.ok(share > 0.4 && share < 0.8, `reclaim share ${share.toFixed(2)}`);
});
