import { readFile } from 'node:fs/promises';

const statsHost = 'https://api-hc.metatft.com';
const academyHost = 'https://tftacademy.com';
const current = 'queue=1100&patch=current&days=3';
export const liveUrls = {
  'unit-distribution': `${statsHost}/tft-stat-api/units_distribution?${current}`,
  'item-distribution': `${statsHost}/tft-stat-api/items?${current}`,
  'unit-items': `${statsHost}/tft-comps-api/unit_items_processed?queue=1100`,
  'academy-guides': `${academyHost}/api/tierlist/comps?set=19`,
};

export async function fetchData(url, format = 'json') {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(25_000) });
      if (response.ok) return format === 'html' ? await response.text() : await response.json();
      if (response.status < 500 && response.status !== 429) throw new Error(`HTTP ${response.status} từ ${url}`, { cause: 'permanent' });
      throw new Error(`HTTP ${response.status} từ ${url}`);
    } catch (error) {
      if (attempt === 2 || error.cause === 'permanent') throw error;
      await new Promise(resolve => setTimeout(resolve, 1_000 * (attempt + 1)));
    }
  }
}

function placements(distribution) {
  if (distribution?.length !== 8 || !distribution.every(n => Number.isSafeInteger(n) && n >= 0)) {
    throw Error('Phân phối hạng của MetaTFT không hợp lệ.');
  }
  const count = distribution.reduce((total, n) => total + n, 0);
  if (!count) return { count, distribution, averagePlace: null, topFourRate: null, firstPlaceRate: null };
  return {
    count, distribution,
    averagePlace: distribution.reduce((total, n, i) => total + n * (i + 1), 0) / count,
    topFourRate: distribution.slice(0, 4).reduce((total, n) => total + n, 0) / count,
    firstPlaceRate: distribution[0] / count,
  };
}

function board(units) {
  return (units ?? []).map(u => ({
    champion: u.apiName, items: u.items ?? [], stars: u.stars ?? null,
    boardIndex: u.boardIndex ?? null, replaces: u.predecessors ?? [],
  }));
}

export async function loadLiveTables({ load, patch, catalog }) {
  const [units, items, pairs, academy, playbooks] = await Promise.all([
    load('unit-distribution'), load('item-distribution'), load('unit-items'), load('academy-guides'),
    readFile(new URL('./set-19/playbooks.vi.json', import.meta.url), 'utf8').then(JSON.parse),
  ]);
  for (const [label, source] of Object.entries({ units, items })) {
    if (!source.games?.length || source.games.some(g => g.patch !== patch) || !source.results?.length) {
      throw Error(`MetaTFT ${label} chưa cung cấp thống kê riêng cho bản ${patch}.`);
    }
  }
  if (items.tft_set !== 'TFTSet19' || String(items.queue_id) !== '1100' ||
      pairs.tft_set !== 'TFTSet19' || String(pairs.queue_id) !== '1100' ||
      pairs.region_patch_adjustment?.selected_patch?.patch !== patch || !(pairs.overall?.count > 0)) {
    throw Error('Nguồn đồ hoặc tướng–đồ chưa khớp mùa, bản vá hoặc hàng chờ xếp hạng.');
  }

  const aliases = new Map();
  for (const unit of catalog.units) {
    for (const id of [unit.apiName, unit.characterName, ...(unit.assetNames ?? [])]) {
      if (id) aliases.set(id, unit.apiName);
    }
  }
  const itemIds = new Set(catalog.items.map(item => item.apiName));
  const unitStats = new Map();
  for (const row of units.results) {
    const id = aliases.get(row.unit) ?? row.unit;
    if (!unitStats.has(id)) unitStats.set(id, []);
    unitStats.get(id).push({ equippedItems: Number(row.numItems), sourceId: row.unit, ...placements(row.places) });
  }
  const guides = academy.guides?.filter(g => g.set === 19 && g.isPublic && g.compSlug?.startsWith('set-19-'));
  if (!guides?.length) throw Error('TFT Academy chưa có hướng dẫn công khai mùa 19.');
  const sourceDay = value => new Date(value).toISOString();
  const tables = {
    'unit-stats': Array.from(new Set([...unitStats.keys(), ...Object.keys(pairs.units)])).map(id => {
      const sample = pairs.units[id];
      const byEquippedItems = unitStats.get(id) ?? [];
      const distribution = Array.from({ length: 8 }, (_, i) => byEquippedItems.reduce((total, row) => total + row.distribution[i], 0));
      return {
        id, catalogMatch: aliases.has(id),
        ...placements(distribution), byEquippedItems,
        commonItems: sample?.items?.map(item => item.itemName) ?? [],
        itemSample: sample ? { count: sample.count, averagePlace: sample.avg, picksPerObservation: sample.pick } : null,
      };
    }),
    'item-stats': items.results.map(row => {
      const sample = pairs.itemNames[row.itemName];
      return {
        id: row.itemName, catalogMatch: itemIds.has(row.itemName), ...placements(row.places),
        commonHolders: sample?.units?.map(unit => unit.unit) ?? [],
        holderSample: sample ? { count: sample.count, averagePlace: sample.avg, copiesPerObservation: sample.pick } : null,
      };
    }),
    'academy-guides': guides.map(g => ({
      id: g.compSlug, name: g.metaTitle || g.title, set: g.set, sourceUpdatedAt: sourceDay(g.updated),
      url: `${academyHost}/tierlist/comps/${g.compSlug}`,
      difficulty: g.difficulty, tier: g.tier, strategy: g.style, carry: g.mainChampion?.apiName ?? null,
      earlyBoard: board(g.earlyComp), finalBoard: board(g.finalComp), levelUp: board(g.levelUpUnits),
      maxCap: board(g.maxCap), openingItems: (g.carousel ?? []).map(item => item.apiName),
      augments: (g.augments ?? []).filter(a => !a.disabled).map(a => a.apiName),
      stagesAvailable: (g.tips ?? []).filter(t => t.tip?.trim()).map(t => t.stage),
      playbookVi: playbooks[g.compSlug] ?? null,
    })),
  };
  return {
    tables,
    metadata: {
      patch, queue: 1100, requestedDays: 3,
      unitStats: { sourceUpdatedAt: sourceDay(units.updated), sourceSamples: units.games },
      itemStats: { sourceUpdatedAt: sourceDay(items.updated), sourceSamples: items.games },
      unitItems: { sourceUpdatedAt: sourceDay(pairs.updated), sourceObservations: pairs.overall.count },
      academy: { set: 19, guidesWithVietnamesePlaybook: tables['academy-guides'].filter(g => g.playbookVi).length },
    },
  };
}
