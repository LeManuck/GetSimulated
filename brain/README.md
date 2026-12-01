# GetSimulated Brain

Otak AI untuk GetSimulated. Terpisah dari simulator: simulator hanya membaca satu file JSON (`assets/knowledge/pack.json`), brain hanya membaca `assets/js/core.js` (solver) dan menulis ke `brain/data/` dan `assets/knowledge/`. Folder ini **tidak** di-upload ke InfinityFree.

## Cara kerja (satu putaran, tiap hari lewat `.github/workflows/learn.yml`)
1. **Smoke test**: solver `core.js` dijalankan tanpa browser (`src/sim.js`) dan 5 eksperimen dicek terhadap teori.
2. **Belajar**: pilih topik yang paling lama belum dipelajari (`topics.json`), ambil teks dari Wikipedia, minta LLM mengekstrak fakta (`src/extract.js`), validasi ketat, lalu gabungkan ke `data/facts.json`.
3. **Lab**: hasil eksperimen disimpan ke `data/experiments.json`. Ini perilaku yang terbukti di simulator.
4. **Terbit**: `assets/knowledge/pack.json` disusun ulang. Jika ada perubahan, workflow commit dan memicu `deploy.yml`.

## Status kepercayaan fakta
`unverified` (satu sumber) → `cross-checked` (2+ sumber) → `reviewed` (kamu set `"reviewed": true` di `data/facts.json` setelah memeriksa). Simulator sebaiknya hanya menampilkan `unverified` dengan label "belum diverifikasi".

## Menjalankan di komputer
```
cd brain
node src/smoke.js                       # tanpa key, hanya lab
GEMINI_API_KEY=... node src/learn.js    # belajar 3 topik (maks 8 panggilan LLM)
```
Butuh Node 20+. Tanpa dependensi.

## Secret GitHub (opsional)
`GEMINI_API_KEY`, `GROQ_API_KEY`. Model bisa diganti lewat `GEMINI_MODEL` / `GROQ_MODEL`, urutan lewat `LLM_ORDER`. Pengaturan hemat: `MAX_TOPICS`, `LLM_BUDGET` (di `learn.yml`).

## Batasan v1
- Sumber baru Wikipedia. Datasheet dan forum belum ada (perlu cek robots.txt dan hak cipta).
- Eksperimen masih tetap (5 buah). Belum ada eksperimen yang dibuat otomatis oleh LLM.
- Belum ada telemetri dari pengguna dan belum ada pemuat pack di simulator.
- Teks web diperlakukan sebagai data tidak terpercaya, tetapi tidak ada sistem yang kebal prompt injection; itu sebabnya ada validasi keluaran dan status `unverified`.
