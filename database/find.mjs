import { readFile } from 'node:fs/promises';

const [table, query = '', channel = 'live'] = process.argv.slice(2);
const tables = ['champions', 'traits', 'items', 'augments', 'encounters', 'compositions', 'unit-stats', 'item-stats', 'academy-guides'];
if (!tables.includes(table) || !['pbe','live'].includes(channel)) {
  throw Error('Cách dùng: npm run db:find -- <'+tables.join('|')+'> [tên hoặc ID] [pbe|live]');
}
const read = async name => JSON.parse(await readFile(new URL(`./set-19/${channel}/${name}.json`,import.meta.url),'utf8'));
const normalize = value => String(value ?? '').toLowerCase().normalize('NFD').replace(/\p{Mark}/gu,'').replaceAll('đ','d');
const rows = await read(table);
const lookupTables = { compositions: ['champions','traits'], 'unit-stats': ['champions'], 'item-stats': ['items'] };
const names = lookupTables[table] ? new Map((await Promise.all(lookupTables[table].map(read))).flat()
  .map(row=>[row.id,row.name])) : new Map();
const resolved = rows.map(row=>table === 'compositions'
  ? { ...row,name:row.nameParts.map(part=>names.get(part.id) ?? part.id).join(' · ') } : { ...row, name: row.name ?? names.get(row.id) });
console.log(JSON.stringify(resolved.filter(row=>[row.id,row.apiId,row.name,row.nameEn,
  ...(row.champions ?? []).map(id=>names.get(id))].some(value=>normalize(value).includes(normalize(query)))),null,2));
