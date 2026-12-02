// Penyimpanan fakta, penggabungan, dan penyusunan knowledge pack (kontrak data antara brain dan simulator).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const BRAIN = path.resolve(HERE, '..');
export const ROOT = path.resolve(HERE, '../..');

export function readJson(p, fallback) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return fallback;
    throw e;
  }
}

export function writeJson(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
}

export function factId(f) {
  const norm = f.claim.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return crypto.createHash('sha1').update(f.component + '|' + norm).digest('hex').slice(0, 12);
}

// Status kepercayaan (naik bila ada bukti lebih):
//  unverified    = satu sumber saja, belum dicek manusia
//  cross-checked = ditemukan di 2 sumber atau lebih
//  reviewed      = kamu menandai "reviewed": true di brain/data/facts.json setelah memeriksanya
export const statusOf = f => (f.reviewed ? 'reviewed' : f.sources.length >= 2 ? 'cross-checked' : 'unverified');

export function mergeFacts(store, incoming, source, day) {
  const byId = new Map(store.facts.map(f => [f.id, f]));
  let added = 0, seen = 0;
  for (const f of incoming) {
    const id = factId(f);
    const old = byId.get(id);
    if (old) {
      seen++;
      old.last_seen = day;
      if (!old.sources.some(s => s.url === source.url)) old.sources.push({ title: source.title, url: source.url });
      continue;
    }
    const nf = { id, ...f, sources: [{ title: source.title, url: source.url }], first_seen: day, last_seen: day };
    store.facts.push(nf);
    byId.set(id, nf);
    added++;
  }
  return { added, seen };
}

// Merapikan semua fakta di penyimpanan memakai fungsi `clean` (ganti nama komponen, buang angka yang tidak tertulis di
// kalimatnya). Id dihitung ulang karena bergantung pada nama komponen; fakta yang jadi kembar digabung (sumber digabung,
// penanda "reviewed" dipertahankan). Aman dijalankan berulang: bila tidak ada yang berubah, tidak ada yang ditulis.
export function cleanStore(store, clean) {
  let changed = 0, merged = 0;
  const byId = new Map();
  for (const f of store.facts) {
    const before = JSON.stringify([f.component, f.quantity]);
    clean(f);
    if (JSON.stringify([f.component, f.quantity]) !== before) changed++;
    f.id = factId(f);
    const old = byId.get(f.id);
    if (!old) { byId.set(f.id, f); continue; }
    merged++;
    for (const s of f.sources) if (!old.sources.some(x => x.url === s.url)) old.sources.push(s);
    if (f.first_seen < old.first_seen) old.first_seen = f.first_seen;
    if (f.last_seen > old.last_seen) old.last_seen = f.last_seen;
    if (f.reviewed) old.reviewed = true;
  }
  store.facts = [...byId.values()];
  return { changed, merged };
}

export function buildPack(store, experiments) {
  const facts = store.facts
    .map(f => ({
      id: f.id,
      component: f.component,
      kind: f.kind,
      claim: f.claim,
      ...(f.quantity ? { quantity: f.quantity } : {}),
      status: statusOf(f),
      sources: f.sources,
    }))
    .sort((a, b) => a.component.localeCompare(b.component) || a.claim.localeCompare(b.claim));
  const byStatus = {};
  for (const f of facts) byStatus[f.status] = (byStatus[f.status] || 0) + 1;
  return {
    version: 1,
    generated: null, // diisi learn.js hanya bila isinya berubah, supaya tidak ada commit kosong tiap hari
    license: 'Ringkasan fakta dari Wikipedia (CC BY-SA 4.0); tiap fakta menyertakan tautan sumbernya.',
    stats: {
      facts: facts.length,
      byStatus,
      experimentsOk: experiments.filter(e => e.ok).length,
      experimentsTotal: experiments.length,
    },
    facts,
    experiments: experiments.map(({ id, claim, covers, ok, measured, expected, error }) => ({
      id, claim, covers, ok, measured, expected, ...(error ? { error } : {}),
    })),
  };
}
