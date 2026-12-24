import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mergeSnapshots, parseTactics } from '../sources.mjs';
import { study } from '../coach.mjs';

const read = async path => JSON.parse(await readFile(new URL('../' + path, import.meta.url)));
const seed = await read('data/initial.json');
const live = seed.datasets[0];

test('Ứng dụng và bảng xếp hạng dùng cùng mẫu, ngày, cụm và phân phối hạng', async () => {
  const manifest = await read('database/set-19/live/manifest.json');
  const rows = await read('database/set-19/live/compositions.json');
  assert.equal(live.id, 'metatft-live');
  assert.equal(live.set, manifest.set);
  assert.equal(live.patch, manifest.live.patch);
  assert.equal(live.clusterVersion, manifest.clusterVersion);
  assert.equal(live.asOf, manifest.statsUpdatedAt);
  assert.equal(live.total, manifest.totalPlayerObservations);
  assert.equal(live.comps.length, rows.length);
  for (const row of rows) {
    const comp = live.comps.find(c => c.id === row.id);
    assert.deepEqual(comp.distribution, row.distribution);
    assert.equal(comp.count, row.count);
    assert.equal(comp.top4, row.topFourRate);
    assert.equal(comp.place, row.averagePlace);
    assert.equal(comp.playRate, row.playsPerLobby);
  }
  const sample = live.comps.find(c => c.count >= 200);
  const result = study(seed, { units: [sample.units[0].id] });
  assert.equal(result.dataset, 'metatft-live');
  assert.ok(result.recommendations.length);
});

test('Chọn đúng dữ liệu mới cho từng nguồn, kể cả khi vừa thử đồng bộ thất bại', () => {
  const ds = { id: 'metatft-live', set: 19, asOf: '2026-12-23', comps: [{}] };
  const pbe = { ...ds, id: 'metatft-pbe' };
  const base = { datasets: [ds, pbe], attemptedAt: '2026-12-23' };
  const next = { ...pbe, asOf: '2026-12-24' };
  for (const stale of [{ ...ds, set: 18, asOf: '2026-12-24' }, { ...ds, asOf: '2026-12-20' }]) {
    const cache = { attemptedAt: '2026-12-24', datasets: [next, stale] };
    assert.deepEqual(mergeSnapshots(base, cache).datasets, [ds, next]);
  }
  assert.equal(mergeSnapshots(base, { datasets: [{ ...ds, asOf: '2026-12-24' }] }).datasets[0].asOf, '2026-12-24');
});

test('Thiếu tiêu đề tactics.tools không làm lệch tên, chiến thuật và mẫu', () => {
  const groups = ['Ashe','Zac'].map((id,i) => ({ full: { code: id + 'TFTSet19', count: 201+i,
    comps: [{units: [id]}], carryUnits: [[id, 1]], place: 4, top4: 120, win: 20 } }));
  const data = { props: { pageProps: { initialData: { groups, count: 800, place: 4.5 } } } };
  const html = '<div class="text-lg pl-1 font-montserrat font-semibold">Zac</div>Fast Level 9'
    + '<script id="__NEXT_DATA__">' + JSON.stringify(data) + '</script>';
  const ds = parseTactics(html, null);
  assert.deepEqual(ds.comps.map(c => [c.name, c.count, c.level]), [['Ashe',201,null],['Zac',202,null]]);
});
