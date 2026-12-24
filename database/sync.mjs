import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { fetchData, liveUrls, loadLiveTables } from './live-sources.mjs';
import { collect } from '../sources.mjs';

const set = 'TFTSet19';
const dataHost = 'https://data.metatft.com/lookups';
const statsHost = 'https://api-hc.metatft.com/tft-comps-api';
const riotPatchUrl = 'https://teamfighttactics.leagueoflegends.com/en-us/news/game-updates/';
const outputRoot = fileURLToPath(new URL('./set-19/', import.meta.url));
const channel = process.argv[2] ?? 'pbe';
if (!['pbe', 'live'].includes(channel)) throw Error('Cách dùng: npm run db:sync -- pbe|live');

const queue = channel === 'pbe' ? 'PBE' : '1100';
const urls = {
  catalog: `${dataHost}/${set}_${channel === 'pbe' ? 'pbe' : 'latest'}_vi_vn.json`,
  stats: `${statsHost}/comps_stats?queue=${queue}`,
  ...(channel === 'live' ? liveUrls : {}),
  boards: `${statsHost}/comps_data?queue=${queue}`,
};

// A local dump allows the three network responses to be retained and checked together.
const fixtureDir = process.env.TFT_DB_INPUT_DIR;
async function load(key) {
  return fixtureDir ? JSON.parse(await readFile(join(fixtureDir, key + '.json'), 'utf8')) : fetchData(urls[key]);
}
const stats = await load('stats');
if (stats.tft_set !== set) throw Error(`Thống kê ${channel} đang trả về ${stats.tft_set}. Dữ liệu mùa 19 được giữ nguyên.`);
const [catalog, boards] = await Promise.all([load('catalog'),load('boards')]);
const meta = catalog._metadata;
if (meta?.set !== set || boards.tft_set !== set) {
  throw Error('Nguồn đang trả về mùa khác. Dữ liệu mùa 19 được giữ nguyên.');
}
if ([stats, boards].some(row => String(row.queue_id).toUpperCase() !== queue)) {
  throw Error('MetaTFT trả về sai hàng chờ.');
}
if (String(stats.cluster_id) !== String(boards.cluster_id) || String(stats.queue_id) !== String(boards.queue_id)) {
  throw Error('Hai nguồn thống kê trả về nhóm đội hình khác nhau. Chạy lại sau.');
}
const build = meta.release?.match(/rls-(19\.\d+\.\d+\.\d+)/)?.[1];
if (!build) throw Error('Chưa xác minh được build mùa 19.');
if (channel === 'pbe' && !/\.pbe$/i.test(meta.release)) throw Error('Danh mục chưa khớp kênh PBE.');
const catalogChannel = /pbe/i.test(meta.patch + ' ' + meta.release) ? 'pbe' : 'live';
let live;
if (channel === 'live') {
  const patchPage = await fetchData(riotPatchUrl, 'html');
  const patch = patchPage.match(/\/news\/game-updates\/teamfight-tactics-patch-(\d+)-(\d+)[a-z]?(?=[/"\\])/i)?.slice(1).join('.');
  if (!patch || !build.startsWith(patch + '.')) throw Error('Danh mục chưa khớp bản vá Riot công bố.');
  live = await loadLiveTables({ load, patch, catalog });
}

const byId = (a, b) => a.id.localeCompare(b.id, 'en');
const base = row => ({ id: row.apiName, name: row.name, nameEn: row.en_name ?? null });
const description = row => ({
  descriptionTemplate: row.desc || null,
  values: row.curveValues ?? {},
});
const augmentIds = new Map();
for (const row of catalog.augments) augmentIds.set(row.apiName,(augmentIds.get(row.apiName) ?? 0)+1);
const tables = {
  champions: catalog.units.map(row => ({
    ...base(row), cost:row.cost, shopUnit:row.shopUnit, poolCount:row.poolCount, iconKey:row.squareIcon ?? row.icon,
    role:row.role, traits:row.traitApiNames, stats:row.stats,
    unlock:row.unlock?.manual_conditions || row.unlock?.conditions?.map(c => c.text || c.description).join(' / ') || null,
    ability:row.ability ? { name:row.ability.name, ...description(row.ability), attributes:row.ability.attributeValues ?? {} } : null,
  })),
  traits: catalog.traits.map(row => ({
    ...base(row), ...description(row), iconKey:row.icon, type:row.type, breakpoints:row.effects,
    champions:row.units.map(x=>x.unit),
  })),
  items: catalog.items.map(row => ({
    ...base(row), ...description(row), iconKey:row.icon, recipe:row.composition, tags:row.itemTags,
    traits:row.associatedTraits, statsTemplate:row.statLine ?? null, unique:row.unique,
    upgradesTo:row.upgrade ?? null,
  })),
  augments: catalog.augments.map(row => ({
    ...base(row),
    id:augmentIds.get(row.apiName) === 1 ? row.apiName : [row.apiName, row.en_name, ...row.rounds].join(':'),
    apiId:row.apiName, ...description(row), tier:row.rarity, rounds:row.rounds, traits:row.associatedTraits,
    tags:row.tags, iconKey:row.icon,
  })),
  encounters: catalog.encounters.map(row => ({
    ...base(row), ...description(row), tags:row.tags, iconKey:row.icon,
  })),
};

const total = stats.results.find(row => row.cluster === '')?.places[0];
const clusterDetails = boards.results?.data?.cluster_details;
if (!Number.isInteger(total) || total <= 0 || !clusterDetails) throw Error('Thiếu bảng thống kê.');
tables.compositions = stats.results.filter(row => row.cluster !== '').flatMap(row => {
  const details = clusterDetails[row.cluster];
  if (!details) return [];
  const distribution = row.places.slice(0,8);
  if (distribution.length !== 8 || distribution.some(n => !Number.isInteger(n) || n < 0)) return [];
  const count = distribution.reduce((sum,n) => sum+n,0);
  if (!count || count > total) return [];
  return [{ id:String(row.cluster), nameParts:details.name.map(part=>({id:part.name,type:part.type})),
    champions:details.units_string.split(',').map(x=>x.trim()).filter(Boolean),
    traits:details.traits_string.split(',').map(x=>x.trim()).filter(Boolean),
    leveling:details.levelling || null, count, distribution,
    averagePlace:distribution.reduce((sum,n,i)=>sum+n*(i+1),0)/count,
    topFourRate:distribution.slice(0,4).reduce((sum,n)=>sum+n,0)/count,
    firstPlaceRate:distribution[0]/count, playsPerLobby:8*count/total,
    difficulty:details.difficulty ?? null,
    builds:(details.builds ?? []).filter(b=>b.count >= 30 && Array.isArray(b.buildName))
      .map(b=>({ champion:b.unit, items:b.buildName, count:b.count, averagePlace:b.avg })) }];
});

Object.assign(tables, live?.tables);
for (const [table, rows] of Object.entries(tables)) {
  if (!rows.length || rows.some(row => !row.id) || new Set(rows.map(row=>row.id)).size !== rows.length) {
    throw Error(`Bảng ${table} trống hoặc có ID lỗi.`);
  }
  rows.sort(byId);
}
const counts = Object.fromEntries(Object.entries(tables).map(([name,rows])=>[name,rows.length]));
const manifest = {
  schemaVersion:2, set:19, channel, build, catalogChannel, locale:'vi-VN',
  ...(live ? { live: live.metadata } : {}),
  catalogGeneratedAt:meta.generated, statsUpdatedAt:new Date(stats.updated).toISOString(),
  boardsUpdatedAt:new Date(boards.updated).toISOString(), clusterVersion:String(stats.cluster_id),
  totalPlayerObservations:total, counts:{ ...counts, shopChampions:tables.champions.filter(u=>u.shopUnit).length },
  sources:{ ...urls, riotPatchNotes:riotPatchUrl },
};
// Reuse the same ranked responses so the app and the database agree exactly.
const initial = fileURLToPath(new URL('../data/initial.json', import.meta.url));
let snapshot;
if (live && !fixtureDir) {
  const previous = JSON.parse(await readFile(initial, 'utf8'));
  snapshot = await collect(previous, { liveInput: { stats, boards, patch: live.metadata.patch } });
  const ranked = snapshot.datasets.find(ds => ds.id === 'metatft-live');
  if (snapshot.status['metatft-live'].state !== 'ok' || ranked.asOf !== manifest.statsUpdatedAt ||
      ranked.total !== total || ranked.comps.length !== counts.compositions) {
    throw Error('Dữ liệu xếp hạng của ứng dụng chưa khớp với bảng live.');
  }
}
const out = join(outputRoot, channel);
await mkdir(out,{recursive:true});
for (const [table, rows] of Object.entries(tables)) {
  // One record per line makes individual changes easy to review in git diff.
  const file=join(out,table+'.json');
  await writeFile(file+'.tmp','[\n'+rows.map(row=>'  '+JSON.stringify(row)).join(',\n')+'\n]\n','utf8');
  await rename(file+'.tmp',file);
}
const file=join(out,'manifest.json');
await writeFile(file+'.tmp',JSON.stringify(manifest,null,2)+'\n','utf8');
await rename(file+'.tmp',file);
if (snapshot) {
  await writeFile(initial+'.tmp', JSON.stringify(snapshot)+'\n', 'utf8');
  await rename(initial+'.tmp', initial);
}
console.log(JSON.stringify(manifest,null,2));
