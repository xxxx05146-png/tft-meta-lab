import { readFile } from 'node:fs/promises';

const [table, query = '', channel = 'pbe'] = process.argv.slice(2);
const tables = ['champions', 'traits', 'items', 'augments', 'encounters', 'compositions'];
if (!tables.includes(table) || !['pbe','live'].includes(channel)) {
  throw Error('Cách dùng: npm run db:find -- <'+tables.join('|')+'> [tên hoặc ID] [pbe|live]');
}
const read = async name => JSON.parse(await readFile(new URL(`./set-19/${channel}/${name}.json`,import.meta.url),'utf8'));
const normalize = value => String(value ?? '').toLowerCase().normalize('NFD').replace(/\p{Mark}/gu,'').replaceAll('đ','d');
const rows = await read(table);
const names = table === 'compositions' ? new Map((await Promise.all([read('champions'),read('traits')])).flat()
  .map(row=>[row.id,row.name])) : new Map();
const resolved = rows.map(row=>table === 'compositions'
  ? { ...row,name:row.nameParts.map(part=>names.get(part.id) ?? part.id).join(' · ') } : row);
console.log(JSON.stringify(resolved.filter(row=>[row.id,row.apiId,row.name,row.nameEn,
  ...(row.champions ?? []).map(id=>names.get(id))].some(value=>normalize(value).includes(normalize(query)))),null,2));
