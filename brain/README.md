# GetSimulated Brain

Otak AI untuk GetSimulated. Terpisah dari simulator: simulator hanya membaca satu file JSON (`assets/knowledge/pack.json`), brain hanya membaca `assets/js/core.js` (solver) dan `assets/js/generator.js` (pembuat rangkaian), lalu menulis ke `brain/data/` dan `assets/knowledge/`. Folder ini **tidak** di-upload ke InfinityFree.

## Cara kerja (satu putaran, tiap hari lewat `.github/workflows/learn.yml`)
1. **Smoke test**: solver `core.js` dijalankan tanpa browser (`src/sim.js`) dan semua eksperimen dicek terhadap teori.
2. **Rapikan**: fakta lama diseragamkan (nama komponen baku bahasa Indonesia, angka `quantity` yang tidak tertulis di kalimatnya dibuang, fakta kembar digabung).
3. **Belajar**: pilih topik yang paling lama belum dipelajari (`topics.json`), ambil teks dari Wikipedia, minta LLM mengekstrak fakta (`src/extract.js`), validasi ketat, lalu gabungkan ke `data/facts.json`.
4. **Lab**: hasil eksperimen disimpan ke `data/experiments.json`. Ini perilaku yang terbukti di simulator.
5. **Terbit**: `assets/knowledge/pack.json` disusun ulang. Jika ada perubahan, workflow commit dan memicu `deploy.yml`.

## Eksperimen (`src/experiments.js`)
- **Dasar:** pembagi tegangan, hambatan dalam baterai, konstanta waktu RC, LED + resistor, BC547 sebagai saklar, LED tanpa resistor meledak.
- **`gen-*`:** menguji pembuat rangkaian (`assets/js/generator.js`). Untuk beberapa contoh parameter tiap pola (LED, pembagi tegangan, RC, saklar BC547, saklar BS170, penyearah), rangkaian dibuat oleh `GEN.generate`, dijalankan di solver dengan model panas aktif, lalu diperiksa: nilai terukur cocok dengan perhitungan, tidak ada komponen meledak, dan (rangkaian DC) suhu keadaan tunak di bawah 90% suhu rusak. Parameter di luar contoh itu belum diuji satu per satu.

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
`GEMINI_API_KEY`, `GROQ_API_KEY`. Model bawaan: Gemini `gemini-flash-latest` lalu `gemini-flash-lite-latest`; Groq `openai/gpt-oss-20b` lalu `openai/gpt-oss-120b`. Bisa diganti lewat `GEMINI_MODEL` / `GROQ_MODEL` (boleh beberapa nama dipisah koma, dicoba berurutan), urutan penyedia lewat `LLM_ORDER`. Pengaturan hemat: `MAX_TOPICS`, `LLM_BUDGET` (di `learn.yml`). Model yang kena 503 atau 404 dilewati selama sisa putaran; penyedia yang kena 429/401/403 dilewati seluruhnya.

## Batasan
- Sumber baru Wikipedia. Datasheet dan forum belum ada (perlu cek robots.txt dan hak cipta).
- Fakta Wikipedia berbentuk kalimat. Untuk fitur PCB nanti dibutuhkan pustaka komponen terstruktur (footprint, pin, rating); itu belum ada.
- Belum ada telemetri dari pengguna dan belum ada pemuat pack di simulator.
- Teks web diperlakukan sebagai data tidak terpercaya, tetapi tidak ada sistem yang kebal prompt injection; itu sebabnya ada validasi keluaran dan status `unverified`.
