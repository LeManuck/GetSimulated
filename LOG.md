# LOG PERUBAHAN

> ⚠️ **WAJIB DIISI**: setiap kali me-review ATAU mengubah isi repo ini (kode, dokumen, konfigurasi),
> tambahkan entri baru di **bagian paling atas** log ini (tepat di bawah garis ini), terbaru di atas.
> Format: tanggal, siapa, apa yang dilakukan, file yang tersentuh, catatan/masalah.

---

## 2026-12-03: Dropdown "Contoh rangkaian" disembunyikan, digantikan tombol "Buat Rangkaian" (Claude)
**Permintaan** (pemilik repo): karena pembuat rangkaian sudah bisa dipakai, opsi contoh rangkaian tidak diperlukan lagi.

**Dilakukan** (langsung ke `main`; file: `index.html`, `LOG.md`; tidak ada file JS atau CSS yang diubah)
- `index.html`: `<select id="ex">` diberi `hidden` dan `style="display:none"`, dengan komentar penjelasan. Elemennya sengaja TIDAK dihapus: `app.js` mengisinya saat startup, dan menghapus elemen yang diacu kode bisa membuat startup gagal (error pada `null`). Menyembunyikan tidak berisiko dan bisa dibalikkan dengan menghapus dua atribut itu. `gen-ui.js` menyisipkan tombol "Buat Rangkaian" tepat sebelum elemen itu, sehingga posisinya di header tidak berubah.
- Butir tips "Buat Rangkaian" di Bantuan ditambah daftar pola yang tersedia.
- `EX` di `core.js` TIDAK diubah dan masih dipakai: kanvas awal memuat contoh pertama (LED + resistor) saat startup, sehingga layar tidak kosong.

**Pengujian**
- BELUM diuji di browser. Dibuat lewat konektor GitHub; dicek dengan membaca bahwa `hidden` dan `display:none` tidak memengaruhi `insertBefore` di `gen-ui.js` dan tidak mengubah kode yang mengisi `#ex`. Mohon cek: header tidak lagi menampilkan "Contoh rangkaian…", tombol "Buat Rangkaian" tetap muncul, kanvas awal tetap berisi rangkaian LED + resistor, dan console tanpa error.
- Hasil CI Brain untuk PR pembuat rangkaian belum saya lihat; entri 2026-12-02 di bawah masih berlaku apa adanya (pembuat dan antarmukanya belum terbukti di browser).

**Catatan / keterbatasan**
- Yang hilang bagi pengguna: akses satu klik tanpa form ke lima contoh lama. Keenam pola pembuat mencakup semuanya (LED + resistor, pengisian RC, penyearah, saklar BC547, saklar BS170) plus pembagi tegangan, tetapi nilai komponennya dihitung dari parameter, jadi rangkaian yang dihasilkan bisa sedikit berbeda dari contoh lama (misalnya resistor dibulatkan ke deret E12).
- Penghapusan penuh (dropdown, pengisiannya di `app.js`, dan kemungkinan `EX`) belum dilakukan; perlu membaca `app.js` dulu dan memastikan kanvas awal tidak bergantung pada `EX`.

---

## 2026-12-02: Pembuat rangkaian (tanpa LLM) dengan 6 pola, diuji otomatis di solver; plus perapian brain (Claude)
**Permintaan** (pemilik repo): arah ke depan adalah alat otomatis (pembuat rangkaian, lalu penempatan dan router PCB) yang dibuat sendiri, bukan bergantung pada LLM. Dimulai dari pembuat rangkaian; brain dirapikan sekalian. Pembagian peran: algoritma untuk hal yang harus pasti benar (rumus desain, verifikasi), LLM hanya untuk belajar dan, nanti, bahasa bebas.

**Dilakukan** (branch `generator-v1`, lewat PR; file baru: `assets/js/generator.js`, `assets/js/gen-ui.js`; diubah: `index.html`, `brain/src/sim.js`, `experiments.js`, `extract.js`, `store.js`, `learn.js`, `llm.js`, `brain/README.md`, `LOG.md`; `core.js`, `editor.js`, `app.js`, `scope.js`, `style.css`, `README.md` tidak diubah)
- **`generator.js`**: pembuat rangkaian murni rumus, bisa dimuat sebagai skrip biasa di browser (`GEN` global) maupun lewat `require` di Node. `GEN.generate(id, params)` mengembalikan komponen dan kabel dalam format yang sama dengan `EX`, daftar komponen, langkah perhitungan, peringatan, dan nilai yang diharapkan. Nilai resistor dan kapasitor dibulatkan ke deret E12 (ke atas bila arus tidak boleh melebihi target, ke bawah untuk resistor basis). Tata letak tiap pola memakai koordinat yang sudah terbukti di contoh rangkaian; hanya nilai komponen yang berubah.
- **6 pola:** `led` (LED + resistor, R = (Vs − Vf) / I), `pembagi` (pencarian pasangan E12 terbaik untuk Vout yang diminta), `rc` (τ = R × C), `bjt` (saklar BC547 untuk LED, hFE paksa 10), `mosfet` (saklar BS170 untuk LED, gate 100 kΩ ke GND), `penyearah` (setengah gelombang, C = 1 / (f × R × riak)).
- **Pagar keamanan di pembuat:** parameter divalidasi dengan rentang; daya resistor di atas 0,4 W atau daya LED di atas 0,08 W ditolak (batas panas simulator: resistor 0,25 W, LED 0,06 W); arus lonjakan penyearah di atas 3 A ditolak (sumber AC simulator bisa meledak karena model panasnya I² × 1 Ω); MOSFET ditolak bila Vds perkiraan di atas 0,5 V.
- **`gen-ui.js`**: tombol "Buat Rangkaian" di header (disisipkan sebelum dropdown contoh) membuka jendela berisi pilihan pola, form parameter, langkah perhitungan, tabel komponen, peringatan, dan tombol "Pasang di kanvas" (memuat rangkaian dengan cara yang sama seperti `exm()`, termasuk `snap()` sehingga bisa di-undo). Gaya memakai variabel warna `style.css` (ikut tema terang/gelap). Dimuat paling akhir dan dibungkus `try/catch`, jadi kegagalan file ini tidak mengganggu simulator.
- **`index.html`**: dua tag skrip baru (`generator.js`, `gen-ui.js`, `?v=20261202`) setelah `app.js`, plus satu butir tips di Bantuan. Skrip lama tidak diubah.
- **Eksperimen `gen-*` di `experiments.js`** (6 eksperimen, dua sampai tiga kasus parameter masing-masing): rangkaian dibuat oleh `GEN.generate`, dijalankan di solver headless dengan model panas aktif, lalu diperiksa: nilai terukur cocok dengan perhitungan pembuat (arus LED dalam 5%, Vout pembagi dalam 1%, τ dalam 3%, Vce dan Vds jenuh, riak dan Vmax penyearah), tidak ada komponen meledak, dan untuk rangkaian DC suhu keadaan tunak di bawah 90% suhu rusak. Ini membuat CI menguji pembuat dan solver sekaligus.
- **`sim.js`**: ditambah `tss(c)` dan `tmax(c)` (suhu keadaan tunak dan batas rusak) untuk pemeriksaan suhu di atas.
- **Perapian brain:** (1) `extract.js`: prompt meminta nama komponen bahasa Indonesia, `canon()` menyeragamkan nama (capacitor → kapasitor, light-emitting diode → led, dan seterusnya), `qtyOk()` hanya menerima angka di `quantity` bila angka itu tertulis di kalimat faktanya (membuang `0` dan angka karangan seperti "dua terminal"); (2) `store.js`: `cleanStore()` merapikan fakta lama (ganti nama, buang angka sampah, hitung ulang id, gabung duplikat dengan sumber digabung dan `reviewed` dipertahankan), dipanggil dari `learn.js` sebelum belajar; (3) `llm.js`: model yang kena 503 dilewati selama sisa putaran (di log run #3, Gemini utama hampir selalu 503 sehingga tiap topik memakai 2 panggilan).

**Pengujian**
- BELUM dijalankan. Dibuat lewat konektor GitHub tanpa Node dan tanpa browser. CI Brain pada PR akan menjalankan semua eksperimen termasuk `gen-*` dan menjadi uji pertama untuk pembuat dan solver; cek tab Actions pada PR sebelum merge.
- `gen-ui.js` dan perubahan `index.html` belum pernah dijalankan di browser (hanya dibaca). Satu bug sudah ketahuan saat membaca ulang dan diperbaiki sebelum commit akhir (array peringatan harus diratakan sebelum `append`).
- Risiko yang paling mungkin: (1) `generator.js` dimuat Node lewat `require` dan mengandalkan tidak ada `package.json` ber-`"type": "module"` di folder induknya (sekarang tidak ada); (2) rentang toleransi dihitung manual (Vmax penyearah antara Vpuncak − 1,3 V dan Vpuncak − 0,3 V, riak maksimum 1,6x perhitungan; drop dioda 1N4148 di simulator pada arus pengisian mungkin di luar rentang itu); (3) pemeriksaan suhu keadaan tunak memakai daya sesaat, bukan rata-rata, jadi hanya berlaku untuk rangkaian DC; (4) tata letak visual di kanvas (tabrakan label, rute kabel) tidak diperiksa kecuali lewat solver; (5) parameter di luar contoh uji (misalnya arus atau tegangan ekstrem) hanya dijaga oleh pagar di atas, bukan diuji satu per satu; (6) perapian fakta lama baru berjalan pada run "Brain belajar" berikutnya setelah merge, dan akan menghasilkan satu commit yang mengubah `facts.json` dan `pack.json` (nama komponen dan hilangnya angka sampah).
- Di browser mohon coba setelah deploy: klik "Buat Rangkaian", hitung tiap pola dengan nilai bawaan, pasang ke kanvas, jalankan simulasi (LED harus menyala, Vout pembagi sesuai, RC mengisi, penyearah menghasilkan tegangan searah), lalu undo; coba nilai di luar rentang dan pastikan pesan galat tampil; cek console untuk error.

**Catatan / keterbatasan**
- Pembuat belum memakai `pack.json` dan belum memakai LLM; itu disengaja. Bahasa bebas ("buatkan lampu kedip") baru bisa dengan LLM di atas fondasi ini, dan hanya sebagai lapisan opsional.
- BJT dan MOSFET dikunci ke BC547 dan BS170 karena tata letak kabel bergantung urutan kaki; kode lain butuh tata letak sendiri.
- Fakta Wikipedia berbentuk kalimat dan tidak membantu penempatan atau router PCB. Untuk itu nanti perlu pustaka komponen terstruktur (footprint, pin, rating) dan format netlist; arah belajar brain sebaiknya bergeser ke sana.
- `README.md` utama dan badge versi (v1.12) belum diperbarui untuk fitur ini.

---

## 2026-12-01: Brain: perbaiki model LLM dan penanganan galat setelah run pertama "Brain belajar" (Claude)
**Masalah** (dari log run "Brain belajar" #2 yang dikirim pemilik repo): kedua API key terbaca, tetapi tidak ada satu topik pun berhasil dipelajari (`brain/data/state.json` kosong, `pack.json` 0 fakta); run memakan 2 menit dan 8 jatah panggilan habis di 2 topik.
- Gemini (`gemini-flash-latest`): HTTP 503 "high demand" berulang dan satu timeout.
- Groq: HTTP 404, model `llama-3.3-70b-versatile` tidak ada atau tidak bisa diakses (nama itu saya ambil dari direktori pihak ketiga, bukan dari dokumentasi Groq).
- Kode lama mengulang model yang sama setelah galat (termasuk 404) dan terus mencoba topik berikutnya walau jelas semua penyedia gagal, sehingga jatah terbuang.

**Dilakukan** (langsung ke `main`; file: `brain/src/llm.js`, `brain/src/learn.js`, `LOG.md`; tidak menyentuh situs, `core.js`, atau workflow)
- `llm.js`: tiap penyedia punya daftar model yang dicoba berurutan. Groq: `openai/gpt-oss-20b` lalu `openai/gpt-oss-120b` (nama dari daftar produksi di console.groq.com/docs/models). Gemini: `gemini-flash-latest` lalu `gemini-flash-lite-latest`. `GEMINI_MODEL` / `GROQ_MODEL` kini boleh berisi beberapa nama dipisah koma.
- `llm.js`: tidak ada lagi pengulangan model yang sama dan tidak ada jeda tidur. 404, 400, 5xx, atau timeout langsung ke model berikutnya; 404 membuat model itu dilewati sepanjang putaran; 429 (kuota) atau 401/403 (key salah) membuat penyedia itu dilewati sepanjang putaran. Timeout per panggilan dari 60 detik menjadi 40 detik. Pesan galat dipadatkan jadi satu baris agar log mudah dibaca.
- `learn.js`: berhenti bila 2 topik berturut-turut gagal (kemungkinan penyedia sedang gangguan) supaya jatah tidak terbuang; topik yang gagal tetap tidak ditandai sudah dipelajari.

**Pengujian**
- Dijalankan lewat workflow "Brain belajar" #3 oleh pemilik repo: Gemini utama kena 503, fallback ke `gemini-flash-lite-latest` berhasil, 3 topik dipelajari (Resistor 9 fakta, Kapasitor 6, Induktor 10), pack berisi 25 fakta dan 6/6 eksperimen lulus, hasil ter-commit dan ter-deploy otomatis. Nama model Groq baru belum tercoba karena Gemini sudah berhasil.
- Catatan dari pemeriksaan `facts.json` setelah run itu: LLM mengisi `quantity` dengan nilai 0 dan satuan karangan, nama komponen bercampur bahasa (capacitor vs induktor), dan model utama yang kena 503 tetap dicoba ulang tiap topik; diperbaiki di entri 2026-12-02.

**Catatan / keterbatasan**
- Jatah gratis tetap kecil; `LLM_BUDGET` (bawaan 8) dan `MAX_TOPICS` (bawaan 3) di `learn.yml` mengaturnya. Dengan daftar model baru, satu topik bisa memakai sampai 4 percobaan (2 penyedia x 2 model) bila semua gagal.
- Bila Groq masih menolak, daftar model yang valid untuk key itu bisa dilihat lewat endpoint `https://api.groq.com/openai/v1/models` (butuh key), lalu isi `GROQ_MODEL` lewat environment di `learn.yml`.

---

## 2026-12-01: Perbaikan bug tanda hambatan dalam baterai di solver (`core.js`), ditemukan oleh lab brain (Claude)
**Masalah** (ditemukan CI Brain pada PR #1): eksperimen "LED tanpa resistor meledak" gagal (terukur: tidak ada komponen rusak setelah 3 detik waktu simulasi, dan eksperimen itu memakan sekitar 11 detik waktu nyata). Empat eksperimen lain lulus dengan angka sesuai teori.

**Penyebab**: di `step()`, baris hambatan dalam baterai/sumber AC adalah `A[k][k] -= .01`. Dengan konvensi stamp di sini (`x[k]` = arus yang keluar dari kutub +, lihat baris KCL `A[b][k] -= 1`), itu menghasilkan tegangan terminal `V = E + 0,01 × I`, yaitu tegangan NAIK saat dibebani; seharusnya `E − 0,01 × I`. Pada beban ringan selisihnya mikroskopis (mA × 10 mΩ), jadi tidak terlihat. Pada korsleting + ke − besarnya tetap 900 A (hanya tandanya terbalik, jadi baterai tetap meledak). Tetapi LED langsung ke baterai tidak punya solusi stabil: Newton berosilasi 120 iterasi per langkah (lambat) dan arus akhir kecil, sehingga LED tidak pernah memanas. Ini berarti klaim "LED tanpa resistor meledak" di v1.10.0 sebenarnya tidak berlaku di versi sebelumnya (catatan v1.10.0 memang menyebut itu belum diuji).

**Dilakukan** (branch `brain-v1`, digabung ke `main` lewat PR #1; file: `assets/js/core.js`, `index.html`, `brain/src/experiments.js`, `LOG.md`)
- `core.js`: `A[k][k] -= .01` menjadi `A[k][k] += .01` (plus komentar penjelasan di tempatnya). Tidak ada perubahan lain di file itu. Efek yang diharapkan: tegangan terminal baterai turun sedikit saat dibebani (9 V dengan 10 Ω menjadi sekitar 8,991 V); arus korsleting yang ditampilkan kini +900 A (sebelumnya −900 A); LED langsung ke baterai konvergen ke sekitar 2,4 V dan sekitar 660 A sehingga baterai dan LED meledak; simulasi untuk kasus itu tidak lagi memakai 120 iterasi per langkah. Contoh rangkaian bawaan praktis tidak berubah (selisih di bawah 0,01%).
- `index.html`: `?v=` pada CSS dan keempat skrip dinaikkan dari `20261129` ke `20261201` agar browser mengambil `core.js` baru.
- `brain/src/experiments.js`: eksperimen baru `hambatan-dalam-baterai` (baterai 9 V dengan resistor 10 Ω, tegangan terminal harus sekitar 8,991 V; versi lama menghasilkan sekitar 9,009 V, jadi eksperimen ini mendeteksi bug yang sama secara langsung) dan diagnostik tambahan (arus dan suhu LED) pada eksperimen ledakan.

**Pengujian**
- Diagnosis dibuat dengan membaca kode (aljabar stamp dan perilaku Newton). CI Brain pada PR #1 kemudian lulus, dan run "Brain belajar" pertama melaporkan 6/6 eksperimen lulus: `hambatan-dalam-baterai` 8,991 V, `led-tanpa-resistor-meledak` meledak pada detik 0,016 dengan baterai dan LED sama-sama rusak, dan langkah eksperimen turun dari 11 detik menjadi hitungan detik.
- Di browser BELUM diuji: mohon cek (1) contoh LED + resistor masih menyala normal dan tidak meledak; (2) LED langsung ke baterai tanpa resistor meledak dan simulasi tidak berat; (3) korsleting + ke − baterai masih meledak; (4) tegangan baterai dengan beban kecil (misalnya 10 Ω) sedikit di bawah 9 V.

**Catatan / keterbatasan**
- Mengedit `core.js` lewat konektor berarti menulis ulang seluruh file (tidak ada alat tambal); baris lain disalin apa adanya. Satu komentar di blok model BJT tidak sengaja tertulis ganda ("hFE dari tabel TR" dua kali); itu hanya komentar dan tidak memengaruhi kode.
- Perubahan ini mengubah perilaku simulator, bukan hanya brain.

---

## 2026-12-01: Brain v1, otak AI terpisah (folder `brain/`) dengan workflow belajar terjadwal (Claude)
**Permintaan** (pemilik repo): AI yang terus belajar elektronika (komponen, sifat, tipe, wiring) dari web, bisa mencoba sendiri di simulasi, dan terpisah dari simulator supaya perubahan di satu sisi tidak merepotkan sisi lain. Hosting gratis (InfinityFree hanya PHP, tanpa Node/Python/cron), jadi otak berjalan di GitHub Actions, bukan di server situs. API LLM gratis: Gemini (utama) dan Groq (cadangan).

**Dilakukan** (branch `brain-v1`, digabung ke `main` lewat PR #1; file baru: `brain/**`, `.github/workflows/brain-ci.yml`, `.github/workflows/learn.yml`; diubah: `.github/workflows/deploy.yml`, `LOG.md`; `assets/**`, `index.html`, `README.md` tidak diubah)
- **`brain/src/sim.js`**: memuat `assets/js/core.js` apa adanya ke `node:vm` dengan DOM palsu, sehingga solver MNA berjalan tanpa browser dan tanpa menyalin atau mengubah `core.js`. Pemuat rangkaian meniru `exm()` di `editor.js` (komponen dan kabel berformat sama dengan `EX`).
- **`brain/src/experiments.js`** (lab): 5 eksperimen yang membandingkan hasil solver dengan teori: pembagi tegangan, konstanta waktu RC, LED + resistor, BC547 sebagai saklar jenuh, dan LED tanpa resistor meledak. Dipakai sebagai smoke test CI dan sebagai bagian `experiments` di knowledge pack.
- **`brain/src/llm.js`**: klien Gemini dan Groq dengan pindah penyedia otomatis saat limit atau galat, batas jumlah panggilan (`LLM_BUDGET`, bawaan 8; percobaan gagal ikut dihitung), tanpa key di URL atau log.
- **`brain/src/wiki.js`, `extract.js`**: sumber v1 hanya Wikipedia (API resmi). LLM diminta mengekstrak fakta dengan kalimat sendiri; teks web diperlakukan sebagai data tidak terpercaya, dan keluaran divalidasi (skema, panjang, tanpa tautan atau markup, filter pola instruksi).
- **`brain/src/store.js`, `learn.js`**: fakta digabung ke `brain/data/facts.json` dengan status `unverified` / `cross-checked` / `reviewed`; `assets/knowledge/pack.json` disusun sebagai kontrak data ke simulator dan hanya berubah bila isinya berubah. `topics.json` berisi 50 topik awal; tiap putaran memproses `MAX_TOPICS` (bawaan 3) topik yang paling lama belum dipelajari.
- **`brain-ci.yml`**: menjalankan smoke test tiap push atau PR yang menyentuh `brain/**` atau `core.js` (tanpa secret). **`learn.yml`**: terjadwal harian 03:17 UTC dan manual; smoke test, belajar, commit hasil ke `main`, lalu memicu `deploy.yml` lewat `gh workflow run` (commit oleh `GITHUB_TOKEN` tidak memicu workflow lain). Secret opsional: `GEMINI_API_KEY`, `GROQ_API_KEY`.
- **`deploy.yml`**: `brain/**` ditambahkan ke daftar yang tidak di-upload ke InfinityFree (kedua blok exclude). Selain itu tidak diubah.

**Pengujian**
- BELUM dijalankan saat dibuat (konektor GitHub tanpa Node dan tanpa jaringan). Setelah itu CI pertama pada PR #1 menunjukkan asumsi bahwa `let/const` tingkat atas `core.js` tetap terlihat di `vm` itu benar, dan 4 dari 5 eksperimen lulus; kegagalan kelima ternyata bug solver (lihat entri di atas).
- Risiko yang tersisa: (1) toleransi eksperimen dihitung manual; (2) eksperimen ledakan bergantung pada asumsi satu pembaruan panas per 160 langkah (16 ms waktu simulasi), yang bisa berbeda dari loop di `app.js`; (3) bentuk jawaban API Wikipedia, Gemini, dan Groq ditulis dari ingatan; run pertama menunjukkan nama model Groq yang saya pilih salah (diperbaiki di entri atas).

**Catatan / keterbatasan**
- Belum ada: pemuat pack di simulator, telemetri dari pengguna, eksperimen yang dibuat otomatis oleh LLM, sumber selain Wikipedia. Konsekuensinya situs belum menampilkan apa pun dari pack.
- "Belajar" di sini berarti knowledge base yang bertambah per batch, bukan melatih ulang model. Fakta dari web tetap `unverified` sampai dicek silang atau ditandai `reviewed` manual; eksperimen hanya membuktikan perilaku solver, bukan kebenaran fakta web.
- Kuota gratis LLM kecil (Gemini dan Groq berubah tanpa pemberitahuan); `LLM_BUDGET` dan `MAX_TOPICS` mengatur pemakaian. Isi Wikipedia berlisensi CC BY-SA 4.0; tiap fakta menyimpan tautan sumber.

---

## 2026-11-29: v1.12.0, Satu Komponen Transistor dengan Pilihan Kode Komponen Nyata (Claude)
**Permintaan** (pemilik repo): transistor, MOSFET, dan sejenisnya digabung menjadi satu komponen seperti Dioda; selector-nya berisi kode komponen (bukan nilai threshold), dan kode itu menentukan urutan pinout, bentuk, dan sebagainya sesuai aslinya.

**Dilakukan** (file: `assets/js/core.js`, `assets/js/editor.js`, `assets/js/app.js`, `index.html`, `README.md`, `LOG.md`; `scope.js` dan `style.css` tidak diubah)
- **Satu jenis `Q` ("Transistor")** menggantikan jenis `Q/U/M/N` dari v1.11. Kode komponen disimpan di `c.ct` (seperti tipe kapasitor). Tabel `TR` di `core.js` memuat tiap kode: jenis (`npn`, `pnp`, `nmos`, `pmos`), kemasan (`TO92`, `TO220`), urutan kaki (`o`, dari atas ke bawah pada gambar = kiri ke kanan bila dilihat dari sisi datar TO-92 atau sisi depan TO-220), hFE (BJT) atau Vth dan k (MOSFET), tegangan gate maksimum, dan daya maksimum tanpa heatsink.
- **13 kode:** NPN 2N3904 (TO-92, E-B-C), BC547 (C-B-E), BC337 (C-B-E), PN2222A (E-B-C), TIP31C (TO-220, B-C-E); PNP 2N3906 (E-B-C), BC557 (C-B-E), TIP32C (B-C-E); MOSFET N 2N7000 (TO-92, S-G-D), BS170 (D-G-S), IRLZ44N (TO-220, G-D-S), IRF540N (G-D-S); MOSFET P IRF9540N (G-D-S). Contoh sengaja menyertakan pasangan dengan urutan kaki berbeda (2N3904 vs BC547, 2N7000 vs BS170).
- **Urutan kaki dan bentuk mengikuti kode.** `term()` menaruh kaki tengah di titik (x, y), kaki atas dan bawah satu kotak ke samping, lalu memetakan huruf kaki ke nomor pin listrik lewat `SLOT` (kontrol = 0, C/D = 1, E/S = 2), jadi solver, nama pin, dan kabel tetap memakai nomor yang sama. Gambar TO-92 (badan hitam sisi datar dan ujung setengah bulat) dan TO-220 (badan kotak dengan pelat logam berlubang dan kaki lebih panjang) bertuliskan kode komponen; pusat badan (`bmx`), letak label, area klik, dan kotak yang ditutup untuk rute kabel menyesuaikan kemasan.
- **Simbol skema mengikuti urutan kaki:** tiga pola (`ucd` standar, `dcu` dicerminkan vertikal bila emitor/source di atas, `cud` simbol digeser bila kontrol di atas, mis. B-C-E dan G-D-S, dengan satu persilangan jalur) dalam fungsi `sch3()` di `app.js`.
- **Parameter per kode:** hFE (50 sampai 250), Vth, dan k diturunkan dari Rds(on) lembar data (misalnya 2N7000 k = 0,0127 A/V², IRLZ44N k = 6,9 A/V², jauh berbeda dari k = 0,2 yang dipakai v1.11), tegangan gate maksimum per kode (16 V untuk IRLZ44N, 20 V lainnya), dan batas panas dari daya maksimum tanpa heatsink (`thp()`: Pr = pm × 60/125, Tmax 150 °C).
- **Inspektor:** selector "Kode" dikelompokkan (NPN, PNP, MOSFET N, MOSFET P), disertai keterangan komponen, kemasan, urutan kaki, dan hFE atau Vth. Mengganti kode menggeser kaki, sehingga kabel yang menempel diroute ulang dan simulasi diulang. Tidak ada lagi preset nilai hFE/Vth. Pick Parts hanya satu entri "Transistor" (kode transistor bisa dicari).
- **Migrasi simpanan:** `migrate()` mengubah komponen v1.11 jenis `U`, `M`, `N` menjadi `Q` dengan kode setara (2N3906, 2N7000, IRF9540N) saat memuat atau undo. Posisi kaki berbeda, jadi kabel yang menempel perlu diperiksa ulang.
- **Contoh rangkaian** memakai BC547 (urutan C-B-E) dan BS170 (D-G-S), tata letak sama seperti sebelumnya. Badge v1.12, `?v=` di `index.html` ke `20261129`, `README.md` memuat tabel kode lengkap.

**Pengujian**
- BELUM diuji. Dibuat lewat konektor GitHub tanpa browser dan tanpa Node. Dicek manual: pemetaan huruf kaki ke posisi dan ke nomor pin listrik, konsistensi koordinat kaki pada kedua contoh, jalur skema untuk tiga pola urutan, dan bahwa komponen berkaki dua tidak berubah.
- **Urutan kaki ditulis dari ingatan terhadap lembar data dan belum diverifikasi ulang terhadap dokumen asli.** Yang saya yakini: 2N3904/2N3906/PN2222A = E-B-C, BC547/BC557/BC337 = C-B-E, TIP31/TIP32 = B-C-E, 2N7000 = S-G-D, BS170 = D-G-S, IRF/IRLZ TO-220 = G-D-S. Mohon cocokkan dengan lembar data sebelum dipakai sebagai acuan nyata. Kode yang pinoutnya saya ragukan (BS250, dan 2N2222A kaleng logam) sengaja tidak dimasukkan.
- Mohon coba: (1) taruh Transistor dari Pick Parts dan ganti kodenya satu per satu di Inspektor, perhatikan bentuk, urutan kaki, dan nama pin yang muncul saat kaki ditekan; (2) buka contoh NPN dan MOSFET, LED harus menyala dan mati lewat saklar; (3) ganti BC547 di contoh dengan 2N3904 (kaki terbalik): kabel diroute ulang tetapi rangkaian tidak lagi benar sampai kaki disambung ulang sesuai nama; (4) uji TO-220 (TIP31C, IRF540N) termasuk memutarnya; (5) lihat mode Skema untuk ketiga pola kaki; (6) cek console browser.

**Catatan / keterbatasan**
- Parameter adalah nilai tipikal dan model tetap sederhana: tidak ada efek Early, kapasitansi sambungan, Vceo/Vds maksimum, arus kolektor maksimum, atau dioda bodi MOSFET. Daya maksimum tanpa heatsink untuk TO-220 diambil 2 W (nilai perkiraan), jauh lebih rendah dari 40 W atau lebih dengan heatsink.
- Mengganti kode di rangkaian yang sudah dikabel mengubah posisi kaki, sehingga rangkaian bisa salah sambung diam-diam; periksa nama kaki dengan menekan pin.
- Tabel kode mudah diperluas (tambahkan baris di `TR` di `core.js` dan nama di README).

---

## 2026-11-28: v1.11.1, Perbaikan Bentuk: Transistor dan MOSFET Seperti Kemasan TO-92 Asli (Claude)
**Masalah** (dilaporkan pemilik repo): bentuk transistor dan MOSFET di v1.11 aneh karena meniru bentuk simbol skematik (kaki C dan E menyebar diagonal), bukan bentuk aslinya.

**Dilakukan** (file: `assets/js/core.js`, `assets/js/editor.js`, `assets/js/app.js`, `index.html`, `README.md`, `LOG.md`; `scope.js` dan `style.css` tidak diubah)
- **Geometri pin diganti total.** Tiga kaki kini berderet sejajar seperti kemasan TO-92 sungguhan (jarak antar kaki 1 kotak grid = 24 px): kaki tengah = pin 0 (Basis/Gate) tepat di titik (x, y) komponen, kaki atas = pin 1 (Kolektor/Drain) dan kaki bawah = pin 2 (Emitor/Source) untuk putaran 0, badan di sebelah kanan kaki. Rumus `term()` diubah (pin 1 = (x + d₁, y − d₀), pin 2 = (x − d₁, y + d₀) dengan `d = D[r]`). Urutan nomor pin (0 = B/G, 1 = C/D, 2 = E/S) TIDAK berubah, jadi solver, nama pin, dan model transistor tidak tersentuh. (Urutan kaki per kode komponen ditambahkan di v1.12.0.)
- **Gambar fisik:** tiga kaki logam sejajar masuk ke badan plastik hitam yang sisi kakinya datar dan ujungnya setengah bulat, dengan strip pantulan tipis dan kode komponen sungguhan di badan (2N3904 NPN, 2N3906 PNP, 2N7000 MOSFET N, BS250 MOSFET P). MOSFET sekarang juga memakai kemasan TO-92, bukan TO-220.
- **Simbol skema:** simbol standar digambar di sebelah kanan dan kaki C/D dan E/S dihubungkan ke pin lewat garis siku; panah emitor keluar (NPN) atau masuk (PNP); panah substrat MOSFET menunjukkan jenis kanal, substrat dihubungkan ke source.
- **Label** diletakkan di atas badan (ikut berputar), `ctr()` baru menentukan pusat badan untuk efek ledakan dan asap, dan cahaya panas serta tanda silang komponen rusak digambar di pusat badan (bukan di titik tengah kaki).
- **Kabel dan klik:** kotak yang ditutup badan komponen (`B3`) diperbarui menjadi 12 kotak (kaki dan badan), dan deteksi klik (`HIT3` di `editor.js`) memakai tiga kaki ditambah dua garis badan.
- **Contoh rangkaian diposisikan ulang** karena pin bergeser: "Transistor NPN sebagai saklar" dan "MOSFET N sebagai saklar" (resistor tarik-bawah gate dipindah ke sisi kiri agar tidak menabrak pin source; saklar kini ke gate lewat satu kabel). Nilai listriknya sama dengan v1.11.
- `?v=` di `index.html` dinaikkan ke `20261128-2`; bantuan menjelaskan susunan kaki; `README.md` diperbarui.

**Pengujian**
- BELUM diuji. Dibuat lewat konektor GitHub tanpa browser dan tanpa Node. Dicek manual: rumus `term()` terhadap transformasi putaran kanvas (`lw()`), koordinat pin pada kedua contoh (pin yang berimpit dengan pin komponen lain menyatu tanpa kabel), dan bahwa komponen berkaki dua tidak berubah. Risiko yang paling mungkin: kabel otomatis berbelok aneh di dekat badan, label menimpa komponen lain bila berputar, dan simpanan lama berisi transistor v1.11 (posisi pinnya bergeser, kabelnya diroute ulang saat dimuat).

**Catatan / keterbatasan**
- Urutan kaki fisik nyata berbeda antar tipe (2N3904 = E-B-C, BC547 = C-B-E, 2N7000 = S-G-D, BS170 = D-G-S). Pada versi ini simulator memakai satu susunan tetap; diperbaiki di v1.12.0.
- Simpanan (Simpan/Muat di browser) dari v1.11 yang memuat transistor atau MOSFET tetap bisa dibuka, tetapi pin bergeser sehingga kabel yang menempel perlu diperiksa ulang.

---

## 2026-11-27: v1.11.0, Komponen Berkaki Tiga: Transistor Bipolar NPN/PNP dan MOSFET N/P (Claude)
**Dilakukan** (file: `assets/js/core.js`, `assets/js/editor.js`, `assets/js/app.js`, `index.html`, `README.md`, `LOG.md`; langsung ke `main`; `scope.js` dan `style.css` tidak diubah)
- **Infrastruktur tiga kaki.** Jenis baru: `Q` = NPN, `U` = PNP (BJT), `M` = MOSFET N, `N` = MOSFET P (digabung menjadi satu jenis `Q` di v1.12.0). Urutan pin: 0 = Basis/Gate, 1 = Kolektor/Drain, 2 = Emitor/Source. `term()` kini mengembalikan tiga titik untuk komponen ini (bentuk awalnya diganti di v1.11.1). `build()` menyimpan simpul pin 3 di `e.e`. Rute kabel menutup kotak badan (`B3`) agar kabel tidak melewati transistor. Deteksi klik memakai garis-garis badan (`HIT3` di `editor.js`, dengan `lw()` mengubah titik lokal ke dunia).
- **Model BJT (Ebers-Moll):** Is = 1e-14 A, Vt = 25,85 mV, beta balik 2, hFE = nilai komponen (preset 50/100/200/300 atau diketik, bawaan 100; kini per kode, lihat v1.12.0). Keadaan sambungan `c.q1` (Vbe) dan `c.q2` (Vbc) dikali polaritas, sehingga NPN dan PNP memakai rumus yang sama. Arus terminal dilinierkan (companion model) lalu dimasukkan ke matriks MNA; eksponen dilinierkan di atas 40 agar tidak meluap; Newton membatasi langkah (naik maksimum 0,1 V, turun maksimum 0,5 V per iterasi).
- **Model MOSFET (level 1, hukum kuadrat):** k = 0,2 A/V² (kini per kode, lihat v1.12.0), modulasi panjang kanal 0,02, threshold Vth; daerah cutoff/linear/jenuh kontinu; simetris (drain dan source bertukar bila tegangan terbalik); kebocoran kecil 1 nS agar solver stabil; gate tidak menarik arus. Keadaan `c.q1 = Vg − Vs`, `c.q2 = Vd − Vs`, langkah Newton dibatasi 3 V.
- **Panas dan ledakan:** batas panas transistor ditambahkan. Daya BJT = Vce × Ic + Vbe × Ib; daya MOSFET = Vds × Id, dan |Vgs| di atas batas menembus isolator gate (pemanasan cepat, pesan penyebab khusus). Transistor yang langsung ke baterai tanpa beban meledak (disertai baterai lewat I² × 1 Ω).
- **Tampilan:** mode Gambar dan mode Skema untuk komponen baru, label di kanvas berisi jenis, hFE atau Vth, serta tegangan dan arus (Vce/Ic atau Vds/Id). (Bentuk awal mirip simbol skematik; diperbaiki di v1.11.1.)
- **Inspektor:** pilihan preset hFE atau Vth plus input bebas, indikator suhu, dan satu baris tambahan: BJT menampilkan Vce, Ic, Vbe, Ib; MOSFET menampilkan Vds, Id, Vgs. Nama pin (Basis/Kolektor/Emitor, Gate/Drain/Source) tampil saat pin ditekan.
- **Pick Parts:** empat entri baru (digabung menjadi satu di v1.12.0), dengan kata kunci pencarian (2n3904, bc547, 2n7000, irf, dan sebagainya).
- **Contoh rangkaian baru:** "Transistor NPN sebagai saklar" dan "MOSFET N sebagai saklar" (saklar ke basis/gate, LED dan resistor di kolektor/drain). Perhitungan manual: LED sekitar 21 mA, transistor jenuh dengan daya sekitar 3 mW, tidak meledak.
- Badge v1.11, `?v=` di `index.html` dinaikkan ke `20261128`, bantuan dan Panduan Cepat menyebut komponen baru. `README.md`: fitur, tabel batas, dan daftar contoh diperbarui.

**Pengujian**
- BELUM diuji sama sekali. Perubahan ini besar (solver, geometri, gambar, input) dan dibuat lewat konektor GitHub tanpa browser dan tanpa Node, jadi `node --check`, uji konvergensi, dan uji tampilan belum dijalankan. Risiko yang paling mungkin: (1) kesalahan sintaks atau nama variabel yang membuat seluruh situs kosong, cek console browser lebih dulu; (2) Newton tidak konvergen untuk rangkaian tertentu (simulasi lambat atau nilai aneh); (3) label atau simbol tidak pas saat komponen diputar; (4) rute kabel melewati badan transistor di susunan padat.
- Yang dicek manual hanya: rotasi pin (rumus `term()` cocok dengan transformasi kanvas), penempatan pin pada contoh, tanda arus pada penurunan companion model BJT/MOSFET, dan bahwa komponen berkaki dua tidak berubah perilakunya.

**Catatan / keterbatasan**
- Belum ada: efek Early BJT, kapasitansi sambungan (tidak ada respons frekuensi tinggi), dioda bodi MOSFET (MOSFET dengan drain lebih negatif dari source tetap bersifat simetris, bukan dioda), mode transistor Darlington, JFET, dan op-amp.
- Karena `hFE` tetap konstan, Vce jenuh pada simulasi sekitar 0,1 V atau kurang, sedikit lebih rendah dari lembar data (sekitar 0,2 V).
- Penguat (sinyal AC pada basis) secara teori bisa disimulasikan, tetapi belum ada contohnya dan belum diuji.

---

## 2026-11-27: v1.10.2, Koreksi: LED/Dioda Terbalik Tidak Lagi Meledak (Claude)
**Masalah** (pertanyaan pemilik repo): apakah LED yang dipasang terbalik memang meledak? Di v1.10.0 LED terbalik pada tegangan lebih dari 5 V diberi pemanasan tambahan 0,5 W (suhu naik sekitar 500 °C), sehingga selalu meledak, bahkan ketika ada resistor seri.

**Penilaian**: itu berlebihan. Pada tegangan rendah LED terbalik umumnya hanya tidak menyala karena arus baliknya nyaris nol. Tegangan balik maksimum LED memang sekitar 5 V; di atas itu bisa terjadi tembus balik (breakdown) yang merusak LED bila arusnya tidak dibatasi, tetapi biasanya LED mati diam-diam, bukan meledak. Dengan resistor seri, arus tembusnya terbatas dan LED sering selamat. Model simulator tidak punya tembus balik, jadi tidak ada dasar memanaskan LED yang arusnya nol.

**Dilakukan** (file: `assets/js/core.js`, `index.html`, `README.md`, `LOG.md`; `app.js`, `style.css`, `editor.js`, `scope.js` tidak diubah)
- `pwr()`: baris penalti LED terbalik (`v < -5` menambah 0,5 W) dihapus. LED dan dioda kini dipanaskan hanya oleh v × i, sehingga terbalik = arus nyaris nol = suhu tetap rendah = hanya tidak menyala.
- `whyOf()`: pesan "tegangan balik terlalu besar" dihapus (sudah tidak mungkin terjadi).
- `README.md`: fitur dan tabel batas diperbarui (LED meledak karena arus maju berlebih, bukan karena terbalik; catatan bahwa model tembus balik belum ada). `?v=` di `index.html` dinaikkan ke `20261127-2`.
- Yang TETAP meledak: kapasitor elektrolit/tantalum terbalik (pada kenyataannya memang bisa menggembung dan meledak), kapasitor melewati tegangan kerja, korsleting baterai, LED tanpa resistor (arus maju berlebih), dan resistor/induktor/dioda kelebihan daya.

**Pengujian**
- BELUM diuji. Dibuat lewat konektor GitHub tanpa browser dan tanpa Node. Perubahan hanya menghapus dua kondisi; mohon coba: balik LED di contoh LED+resistor (LED harus mati/tidak menyala dan tidak meledak), dan pastikan korsleting baterai serta Elco terbalik masih meledak.

**Catatan / keterbatasan**
- Belum ada model tembus balik: LED terbalik pada tegangan tinggi (misalnya 24 V tanpa resistor) tidak dirusak sama sekali. Menambahnya berarti mengubah model dioda di solver (konduksi balik di sekitar −5 V) dan baru layak dikerjakan bila diminta.
- Belum ada peringatan di status kanvas untuk LED terbalik; bisa ditambahkan di `app.js` bila diinginkan.

---

## 2026-11-27: v1.10.1, Perbaikan: Baterai Tidak Meledak Saat Kutub + Disambung Langsung ke − (Claude)
**Masalah** (dilaporkan pemilik repo): baterai yang kutub + dan −nya disambung langsung dengan kabel tidak meledak.

**Penyebab**: panas komponen dihitung dari `|tegangan terminal × arus|`. Pada korsleting, kabel membuat kedua kutub satu simpul, sehingga tegangan terminal = 0 V walau solver menghitung arus sekitar 900 A (9 V / 10 mΩ hambatan dalam di solver). Hasilnya daya = 0 × 900 = 0 W, jadi suhu tidak pernah naik.

**Dilakukan** (file: `assets/js/core.js`, `index.html`, `README.md`, `LOG.md`; `app.js`, `style.css`, `editor.js`, `scope.js` tidak diubah)
- `pwr()` untuk Baterai dan Sumber AC kini memakai **rugi hambatan dalam 1 Ω × I²** (hanya untuk perhitungan panas; hitungan listrik di solver tetap memakai 10 mΩ). Korsleting 900 A menjadi sekitar 810 kW, jadi baterai meledak pada bingkai pertama.
- Daya nominal Baterai dan Sumber AC diturunkan dari 5 W ke **2 W** (batas meledak 100 °C tetap). Akibatnya, secara kasar, arus terus-menerus sekitar 1,6 A atau lebih akan memanaskan baterai sampai meledak dalam beberapa detik; beban ringan (puluhan mA) tidak berpengaruh. Contoh rangkaian bawaan tidak terpengaruh (arus 21,7 mA atau lebih kecil, panas sekitar 0,5 mW).
- Komentar kode dan `README.md` (tabel batas komponen) diperbarui. Nilai `?v=` di `index.html` dinaikkan ke `20261127` agar browser mengambil `core.js` yang baru.
- Indikator suhu baterai di Inspektor menampilkan "Daya" = nilai efektif ini (I² × 1 Ω), bukan daya keluaran v × i, sehingga angka di kartu DMM "Daya (P)" dan di indikator suhu bisa berbeda untuk baterai.

**Pengujian**
- BELUM diuji. Dibuat lewat konektor GitHub tanpa browser dan tanpa Node. Perhitungan manual: korsleting 900 A menghasilkan P efektif 8,1 × 10⁵ W, jadi suhu target jauh di atas batas dan batas 100 °C terlewati dalam satu bingkai (dt bingkai maks 0,1 s, konstanta waktu 1,5 s). Mohon coba: sambungkan kutub + dan − baterai langsung dengan kabel (baterai harus meledak), lalu Reset Simulasi, dan cek contoh bawaan masih tidak meledak.

**Catatan / keterbatasan**
- Rangkaian yang mengorsleting sumber lewat komponen lain (misalnya baterai langsung ke LED atau ke resistor sangat kecil) kini juga memanaskan baterai lewat I² × 1 Ω, jadi baterai ikut meledak selain komponen lainnya.
- Sumber AC yang dikorsleting meledak dengan cara yang sama.

---

## 2026-11-26: v1.10.0, Model Panas per Komponen, Ledakan Saat Rangkaian Salah, Indikator Suhu (Claude)
**Dilakukan** (file: `assets/js/core.js`, `assets/js/app.js`, `assets/css/style.css`, `index.html`, `README.md`, `LOG.md`; langsung ke `main`; `editor.js` dan `scope.js` tidak diubah)
- **Model panas.** Tiap komponen (Resistor, Induktor, LED, Dioda, Kapasitor, Baterai, Sumber AC) punya suhu `c.T`. Daya efektif dirata-rata dari 50 langkah simulasi per bingkai, lalu suhu mendekati `25 °C + P × 60 / Pnominal` dengan konstanta waktu 1,5 detik nyata. Pada daya nominal suhu naik 60 °C. Saklar dan GND tidak dimodelkan.
- **Ledakan.** Saat suhu mencapai batas (`Tmax`), komponen meledak: kilatan, 36 percikan api, asap yang terus keluar sekitar 6 detik, tanda silang gosong di komponen, label menjadi "RUSAK / meledak", dan pesan penyebab di status kanvas. Komponen rusak menjadi **rangkaian terbuka** (dikeluarkan dari solver); jaringan dibangun ulang dengan `build(true)` tanpa mengulang simulasi, jadi tegangan kapasitor dan waktu simulasi tetap berjalan.
- **Kesalahan rangkaian yang memicu ledakan** (diperkirakan, belum diuji di browser): baterai dikorsleting (arus ratusan ampere), LED langsung ke baterai tanpa resistor, resistor 0,25 W di arus besar (misalnya 22 Ω di 9 V), induktor langsung di baterai (tanpa hambatan), Elco/Tantalum terpasang terbalik dengan arus cukup besar (pemanasan 20 W per ampere), kapasitor melewati tegangan kerja (Elco 16 V, Keramik 50 V, Tantalum 10 V, Film 63 V), LED terbalik di atas 5 V. (Catatan: korsleting baterai langsung ternyata belum terdeteksi pada versi ini, diperbaiki di v1.10.1; LED terbalik dikoreksi di v1.10.2.)
- **Indikator suhu kecil** di panel Inspektor, di dalam blok pengaturan nilai komponen (di bawah selector/input nilai): batang gradasi hijau ke merah, angka °C, dan satu baris keterangan (daya dan nominal, atau tegangan dan batas untuk kapasitor, plus suhu rusak). Untuk komponen rusak tampil "Rusak" dengan batang abu-abu penuh, ditambah kotak peringatan "Komponen rusak" berisi penyebab.
- **Cahaya oranye** di belakang komponen yang mulai panas (mulai 55 °C, makin terang mendekati batas), dan peringatan di status kanvas bila ada komponen di atas 80% suhu rusak, atau bila ada komponen rusak ("Perbaiki rangkaian, lalu tekan Reset Simulasi").
- **Semantik build():** `build()` tanpa argumen kini juga memulihkan semua komponen rusak dan mendinginkan suhu (mengulang simulasi dari nol), sehingga mengedit rangkaian, undo/redo, memuat, Reset Simulasi, dan memilih contoh rangkaian otomatis "mengganti komponen baru". Satu konsekuensinya: menggeser komponen rusak ikut memulihkannya. `build(true)` dipakai hanya oleh ledakan.
- Tips di jendela Bantuan dan Panduan Cepat menyebut panas dan ledakan. Badge versi v1.10, `?v=` di `index.html` dinaikkan ke `20261126`. `README.md`: fitur baru dan tabel batas komponen.
- Contoh rangkaian bawaan dihitung manual agar tidak meledak: LED+resistor (LED sekitar 65 °C, resistor sekitar 62 °C, baterai sekitar 27 °C), RC (daya kecil), penyearah (daya kecil, Elco di polaritas benar, tegangan puncak 5 V < 16 V).

**Pengujian**
- BELUM diuji. Dibuat lewat konektor GitHub tanpa browser dan tanpa Node, jadi `node --check` dan uji di browser belum dijalankan; kode hanya ditinjau manual. Parameter (nominal, batas, konstanta waktu) adalah perkiraan dan belum dikalibrasi lewat simulasi.
- Mohon coba setelah deploy: (1) contoh LED+resistor: pastikan tidak ada ledakan dan indikator suhu bergerak; (2) hubungkan baterai langsung ke GND (korsleting): baterai harus meledak; (3) ganti resistor 330 Ω menjadi 10 Ω di contoh 1: resistor lalu LED harus meledak; (4) balik Elco di contoh RC; (5) tekan Reset Simulasi dan pastikan semua pulih; (6) cek console browser untuk error.

**Catatan / keterbatasan**
- Fisika disederhanakan: tidak ada hambatan dalam baterai nyata (hanya 10 mΩ), tidak ada sekering, tidak ada efek suhu pada nilai komponen, dan induktor ideal tanpa hambatan akan meledak jika langsung ke sumber DC.
- Suhu hanya berubah selama simulasi berjalan (tidak mendingin saat dijeda).
- Bila ledakan terlalu mudah atau terlalu sulit terpicu, parameter ada di tabel `TH` dan `CAPV` di `core.js` (`Pr`, `Tmax`) serta `THAU`.
- Efek ledakan dibatasi sekitar 400 partikel; komponen rusak tetap tampil gosong sampai rangkaian diedit atau direset.

---

## 2026-11-25: Pisahkan index.html menjadi CSS dan beberapa file JS di folder assets/ (Claude)
**Dilakukan** (file: `index.html`, `assets/css/style.css` baru, `assets/js/core.js` baru, `assets/js/scope.js` baru, `assets/js/editor.js` baru, `assets/js/app.js` baru, `README.md`, `LOG.md`; dikirim langsung ke `main` atas permintaan pemilik repo)
- `index.html` dari satu file ±85 KB menjadi kerangka HTML (±9 KB) yang memuat `assets/css/style.css` dan empat skrip klasik berurutan: `core.js` (data komponen, state, util, rute kabel, solver MNA), `scope.js` (osiloskop: akuisisi, pemicu, Autoset, `drawScope`), `editor.js` (pointer/zoom, undo/redo, simpan/muat, keyboard), `app.js` (toolbar, Pick Parts, Inspektor, gambar kanvas, loop, boot).
- Isi kode **dipindah apa adanya** tanpa mengubah logika. Satu-satunya perpindahan: `drawScope()` dari bagian gambar ke `scope.js`, dan blok solver (`fmt` sampai `step`) digabung ke `core.js` tepat setelah data/state. Skrip klasik berbagi lingkup global, jadi `onclick="..."` di HTML dan referensi antar-file tetap berfungsi.
- Alasan: browser bisa meng-cache CSS/JS terpisah dan server hanya menyajikan file statis kecil. Simulasi tetap berjalan di browser pengunjung (bukan di server); PHP tidak dipakai karena tidak mengurangi beban dan justru menambah proses server.
- Link CSS/JS memakai `?v=20261125` untuk pembatalan cache; nilai ini harus diganti saat file di `assets/` berubah.
- `README.md`: bagian struktur file, cara menjalankan, deploy, dan catatan cache diperbarui. Workflow `deploy.yml` TIDAK diubah: ia sudah meng-upload seluruh isi repo kecuali `.git*`, `.github/`, `README.md`, `LOG.md`, jadi folder `assets/` ikut terkirim.
- Urutan kerja: pekerjaan pertama dibuat di branch `split-files` (tidak dipakai lagi), lalu isi yang identik (SHA blob file sama) dikirim ke `main`. Setiap commit ke `main` memicu satu run deploy; run diantrekan oleh `concurrency`, dan run terakhir yang berisi keadaan lengkap.

**Pengujian**
- BELUM diuji. Dibuat lewat konektor GitHub tanpa browser dan tanpa Node, jadi `node --check` per file dan uji di browser belum dijalankan. Pemisahan hanya ditinjau manual (urutan pemuatan dan kode yang berjalan saat dimuat dicek dengan membaca).
- Mohon coba setelah deploy: buka situs, pastikan tidak ada error di console, lalu cek contoh rangkaian, tarik kabel dari pin, ganti tipe kapasitor, osiloskop (Autoset), simpan/muat, dan tema gelap.

**Catatan / keterbatasan**
- Karena langsung ke `main`, deploy ke InfinityFree berjalan otomatis. Bila ada error, cara tercepat memulihkan adalah mengembalikan `index.html` ke commit sebelumnya (`a7e6160`), yang masih berisi seluruh kode dalam satu file.
- Urutan `<script>` di `index.html` wajib `core`, `scope`, `editor`, `app`. `app.js` memuat kode boot (`exm(0)`, `loop()`) sehingga harus terakhir.
- Bila situs lama tertinggal di cache pengunjung, naikkan nilai `?v=` pada link di `index.html`.
- Branch `split-files` masih ada di GitHub dan boleh dihapus.

---

## 2026-11-25: Deploy otomatis ke InfinityFree lewat GitHub Actions (Claude)
**Dilakukan** (file: `.github/workflows/deploy.yml` baru, `README.md`, `LOG.md`; `index.html` tidak diubah)
- Workflow **"Deploy ke InfinityFree"**: setiap push ke `main` (atau tombol Run workflow di tab Actions) meng-upload isi repo ke `/htdocs/` lewat FTP memakai `SamKirkland/FTP-Deploy-Action@v4.3.5` (protokol ftp, port 21). Dikecualikan dari upload: `.git*`, `.github/`, `README.md`, `LOG.md`, jadi yang tampil di situs hanya `index.html`.
- Butuh tiga **Repository secret** yang diisi pemilik repo sendiri (konektor tidak bisa mengisi secret): `FTP_SERVER` (hostname FTP dari panel InfinityFree > Manage > FTP Details, bukan domain situs), `FTP_USERNAME`, `FTP_PASSWORD`.
- Bila upload pertama gagal (FTP InfinityFree kadang menolak sesaat), workflow menunggu 20 detik lalu mencoba sekali lagi. Run yang bersamaan diantrekan (`concurrency`), tidak dibatalkan.
- Action menyimpan satu file pelacak `.ftp-deploy-sync-state.json` di `htdocs` agar run berikutnya hanya mengunggah file yang berubah.
- `README.md`: ditambah bagian "Deploy otomatis ke InfinityFree" berisi langkah pengaturan satu kali.

**Pengujian**
- BELUM diuji. Workflow dibuat lewat konektor GitHub tanpa bisa menjalankannya. Commit pembuatan workflow ini sendiri memicu satu run; hasilnya (berhasil/gagal, tergantung secret sudah benar atau belum) dilihat di tab **Actions**.

**Catatan / keterbatasan**
- Bila FTP InfinityFree menolak koneksi dari server GitHub, atau `server-dir`/hostname perlu disesuaikan, workflow perlu diubah setelah melihat pesan error di log Actions.
- Password FTP tersimpan sebagai secret GitHub dan tidak boleh ditulis di repo atau log.
- Hanya file yang ada di repo yang diupload; file yang ditambah langsung di server lewat panel tidak dilacak.

---

## 2026-11-24: v1.9.0, Polaritas Kapasitor Berpengaruh, Nama Pin Saat Ditekan, Panduan Disederhanakan (Claude)
**Dilakukan** (file: `index.html`, `README.md`, `LOG.md`)
- **Polaritas Elco dan Tantalum kini memengaruhi simulasi.** Kapasitor berkutub dimodelkan sebagai kapasitor ideal dengan **dioda proteksi terbalik** di dalamnya (anoda pin 2, katoda pin 1, sekitar 1 V pada 10 mA). Dipasang benar (pin 1 = +) berperilaku seperti kapasitor biasa; dipasang terbalik, tegangannya terjepit sekitar −1 V dan arus mengalir lewat dioda itu. Arus yang ditampilkan sudah memasukkan arus dioda. Status kanvas menampilkan **"Peringatan: kapasitor berkutub terpasang terbalik"** bila tegangannya di bawah −0,5 V. Keramik dan Film tidak berkutub (tanpa dioda).
- Selama dioda terbalik jelas mati (< 0,3 V), solver tidak menambah iterasi, sehingga kapasitor yang terpasang benar tidak memperlambat simulasi.
- Teks keterangan polaritas di Inspektor kapasitor dihapus.
- **Nama pin muncul saat pin ditekan.** Tekan sebuah pin untuk melihat balon nama dan kutubnya di pin itu; tetap terlihat 2,5 detik setelah dilepas. Saat menyambung kabel, pin tujuan yang disorot juga menampilkan namanya. Nama sesuai komponen aslinya: Baterai (− Negatif / + Positif), Sumber AC (Terminal − / +), LED dan Dioda (Anoda (+) / Katoda (−)), Elco dan Tantalum (+ Positif / − Negatif), Resistor, Induktor, dan Kapasitor tanpa kutub (Kaki 1 / Kaki 2), Saklar (Kontak 1 / 2), GND. Balon merah untuk kutub positif, biru untuk negatif, abu-abu untuk netral; ukurannya tetap saat zoom. Inspektor kabel ikut memakai nama pin ini ("Dari ... Ke ...").
- **Panduan disederhanakan.** Panduan Cepat dipangkas jadi intro pendek dan dua butir (menyambung kabel; memilih, menekuk, dan menghapus kabel); butir menaruh komponen otomatis dan butir geser/putar dihapus, dan kalimat "Rutenya diatur otomatis" dibuang. Jendela Bantuan (?) dirapikan: tabel pintasan dengan keterangan singkat, serta lima tips pendek (kabel, menekuk kabel, nama pin, menghapus, osiloskop). Teks di Inspektor kabel dipersingkat.
- Badge versi v1.9; README diperbarui.

**Pengujian**
- Model polaritas diuji terpisah di Node dengan salinan stamping solver: Elco terpasang benar mengisi sampai 5,000 V tanpa iterasi tambahan; Elco terbalik terjepit di −0,953 V dengan arus −4,05 mA (rangkaian 5 V lewat 1 kΩ); kapasitor tanpa kutub mencapai −5,000 V (tidak dijepit).
- BELUM diuji: kode kanvas/DOM (balon nama pin, teks panduan, peringatan di status) dan tampilan di browser; `node --check` seluruh `index.html` juga belum dijalankan karena konektor GitHub tidak punya browser. Mohon coba: tekan pin tiap jenis komponen, sambungkan kabel dan lihat nama pin tujuan, balik arah Elco di contoh RC lalu lihat peringatan dan tegangan terjepit.

**Catatan / keterbatasan**
- Model terbalik hanya penjepit dioda: tidak ada tegangan kerja maksimum, ESR, arus bocor normal, kerusakan/meledak, atau perbedaan khusus Tantalum.
- Nama pin muncul saat pin ditekan (bukan saat kursor hanya melayang), jadi tidak tampil di layar sentuh tanpa menyentuh pin.

---

## 2026-11-24: v1.8.0, Osiloskop Stabil dengan Pemicu, Volt/div, dan Time/div (Claude)
**Masalah**: jejak osiloskop bergeser terus dari kanan ke kiri (buffer bergulir) sehingga gelombang non-datar sulit dibaca.

**Dilakukan** (file: `index.html`, `README.md`, `LOG.md`)
- **Tampilan diam seperti DSO sungguhan.** Sampel diambil pada laju sesuai Time/div (600 titik per layar, interpolasi linear antar langkah simulasi) ke buffer pra-pemicu. Saat sinyal melewati level pemicu pada tepi yang dipilih, satu bingkai 600 titik ditangkap dengan titik pemicu di **tengah layar**; bingkai hanya diganti saat ada pemicu baru, jadi sinyal berulang tampil diam. Koreksi sub-sampel meletakkan titik persilangan tepat di tengah (tidak ada getaran satu sampel).
- **Volt/div**: 10 mV sampai 50 V (12 langkah). **Time/div**: 100 µs sampai 500 ms (12 langkah). Layar kini graticule 10 x 8 div dengan tanda 1/5 div di sumbu tengah (kanvas dipertinggi dari 100 px ke 200 px).
- **Pemicu**: mode **Auto** (bila tidak ada pemicu selama setengah layar, bingkai digambar sendiri; sinyal DC tampil datar), **Normal** (hanya menampilkan bingkai bila terpicu, bingkai terakhir ditahan), **Single** (menangkap satu bingkai lalu berhenti). Tepi naik / turun, **Level** (slider dalam div layar, tegangan ditampilkan di sampingnya), dan penanda level (segitiga kuning di kanan + garis putus-putus), penanda posisi pemicu (atas tengah), penanda 0 V (segitiga biru di kiri).
- **Posisi Y** (geser jejak vertikal, ±4 div), tombol **Run/Stop**, dan **Autoset** (memilih Volt/div, Posisi Y, level di tengah sinyal, dan Time/div dari frekuensi sumber AC atau frekuensi hasil ukur).
- Status di header layar: AUTO, TRIG'D, WAIT, STOP, PAUSE, STANDBY. Baris hasil ukur di bawah layar: Vpp, Max, Min, dan frekuensi (dari bingkai terakhir), serta peringatan bila sinyal di luar layar atau Time/div terlalu cepat untuk dt yang dipilih.
- Buffer osiloskop direset saat komponen lain dipilih, rangkaian berubah/direset, atau Time/div diganti. Sebelum simulasi dimulai (t < 0) jejak sengaja kosong.
- `S.hist` dihapus; bantuan (tombol ?), README, dan badge versi (v1.8) diperbarui. Mesin simulasi tidak diubah.

**Pengujian**
- Logika akuisisi (pemicu, bingkai, mode Auto/Normal/Single, hasil ukur) diuji terpisah di Node dengan sinyal sintetis: sinus 50 Hz terpicu stabil (frekuensi terukur 50 Hz, bingkai identik pada level 2 V), sinyal DC 9 V tampil datar di Auto, mode Single berhenti setelah satu bingkai, sinyal tanpa persilangan di Auto digambar sendiri. Koreksi sub-sampel ditambahkan setelah uji itu dan tidak diuji ulang.
- BELUM diuji: kode kanvas/DOM (gambar graticule, kontrol, slider) dan tampilan di browser. Perubahan dibuat lewat konektor GitHub tanpa lingkungan browser, jadi `node --check` seluruh `index.html` juga belum dijalankan. Mohon dicoba: pilih sumber AC lalu Autoset, ubah Volt/div dan Time/div, coba Normal dan Single, geser Level dan Posisi Y, dan pilih kapasitor di contoh RC dengan Time/div 50 ms.

**Catatan / keterbatasan**
- Contoh penyearah (setengah gelombang): level bawaan 0 V tidak pernah terlewati sinyal 0–4 V, jadi Auto menggambar bingkai sendiri (tidak terkunci). Tekan **Autoset** agar level pindah ke tengah sinyal.
- Pemicu hanya mendeteksi persilangan pada laju sampel osiloskop; resolusi waktu dibatasi dt simulasi (garis diinterpolasi linear di antara langkah).
- Time/div besar lambat di waktu nyata (jendela 5 s pada 500 ms/div dengan laju simulasi sekitar 0,3x). Tidak ada mode roll, kopling AC/DC, posisi horizontal, atau kursor ukur.

---

## 2026-11-23: v1.7.0, Tipe Kapasitor (Elco, Keramik, Tantalum, Film) dengan Nilai Manual (Claude)
**Dilakukan** (file: `index.html`, `README.md`, `LOG.md`)
- Kapasitor kini punya **tipe**: Elco (elektrolit), Keramik, Tantalum, Film/Mylar. Dipilih lewat selector **Tipe** di Inspektor. Tipe disimpan di komponen (`ct`) sehingga ikut undo/redo, simpan/muat, dan contoh rangkaian (contoh RC dan penyearah memakai Elco). Komponen atau simpanan lama tanpa tipe dianggap Elco.
- **Kapasitansi diisi manual** (selector nilai preset dihapus khusus kapasitor, `p` pada `T.C` dibuang). Nilai bawaan tetap **10 µF**. Akhiran SI sama seperti sebelumnya (p, n, u, m, ...).
- Tampilan Gambar: Elco = silinder biru dengan pita (−) dan tanda (+); Keramik = cakram oranye; Tantalum = manik kuning dengan pita gelap dan tanda (+); Film/Mylar = kotak merah. Tanda (+)/(−) digambar tegak walau komponen diputar.
- Tampilan Skema: Elco dan Tantalum memakai simbol berkutub (plat lurus = + di pin 1, plat lengkung = − di pin 2, plus tanda +); Keramik dan Film tetap dua plat lurus.
- Label di kanvas menampilkan tipe, contoh "Elco 10µF".
- Pick Parts: kapasitor tetap satu entri; kata kunci pencarian ditambah (elco, elektrolit, keramik, tantalum, film, mylar, mkt).
- Badge versi v1.7; fitur di `README.md` diperbarui. Mesin simulasi tidak diubah.

**Pengujian**
- BELUM dijalankan. Perubahan dibuat lewat konektor GitHub tanpa lingkungan eksekusi, jadi `node --check` dan uji di browser belum dilakukan; kode hanya ditinjau manual. Mohon buka `index.html` dan coba: taruh kapasitor, ganti tipe, ketik nilai, putar, ganti tampilan Gambar/Skema, undo/redo, simpan/muat.

**Catatan / keterbatasan**
- Tipe hanya mengubah tampilan. Kapasitor tetap ideal: tidak ada ESR, arus bocor, tegangan kerja maksimum, atau peringatan pemasangan terbalik pada Elco/Tantalum. (Diperbarui di v1.9.0: polaritas kini memengaruhi simulasi.)
- Konvensi polaritas kapasitor: pin 1 = (+) (sesuai contoh RC dan penyearah). Ini berbeda dari Baterai yang (+)-nya di pin 2.

---

## 2026-11-22: v1.6.0, Kabel Bisa Ditekuk dan Dipindah Ujungnya (gaya Wokwi) (Claude)
**Dilakukan** (file: `index.html`, `LOG.md`)
- **Model kabel diubah menjadi daftar titik (polyline).** Tiap kabel (tautan pin-ke-pin) menyimpan titik-titik `pts`; segmen digambar dan dihitung secara listrik dari titik itu (`rebuildWires`). Titik dibagi dengan segmen sehingga menggeser titik langsung memperbarui gambar.
- **Kabel terpilih punya pegangan**: ujung 1 dan 2 (lingkaran besar putih di pin), titik tekuk (titik biru), dan **titik tengah kecil di setiap garis lurus**.
- **Menekuk kabel**: seret titik tengah sebuah garis untuk menyisipkan titik tekuk baru; garis terbagi dua dan masing-masing mendapat titik tengah sendiri sehingga bisa ditekuk lagi, tanpa batas. Segmen boleh miring (tidak dipaksa siku-siku), titik menempel ke grid.
- **Menyatu kembali**: saat titik tekuk dilepas dan sudah sejajar dengan tetangganya (`tidy`), titik itu dihapus dan dua garis menyatu menjadi satu, sehingga hanya ada satu titik tengah.
- **Memindah kabel dari pin ke pin**: seret ujung kabel (yang sedang menempel di pin) ke pin lain; selama menyeret tampil pratinjau rute otomatis putus-putus dan kabel asli memudar. Saat dilepas di pin lain, tautan berpindah dan kabel **diroute ulang otomatis** dari ujung satunya (berlaku untuk ujung 1 maupun 2). Dilepas di area kosong atau pin yang sama = tidak berubah. Dilarang jika kedua ujung berada di pin yang sama.
- Menggeser atau memutar komponen tetap meroute ulang kabel yang terhubung (tekukan manual pada kabel itu direset).
- Penyimpanan (undo/redo/simpan/muat) kini menyimpan `pts`. Simpanan v1.5 (tanpa `pts`) diroute ulang saat dimuat; simpanan v1.4 (segmen tunggal) diubah menjadi kabel dengan ujung bebas.
- Badge versi v1.6; teks panduan, bantuan, dan Inspektor kabel diperbarui. Mesin simulasi tidak diubah.

**Pengujian**
- `node --check` lolos. Uji headless dengan simulasi event pointer: pilih kabel, tekuk lewat titik tengah, tekukan kedua, meluruskan kembali (kabel menyatu menjadi 1 segmen), memindah ujung ke pin lain (rute ortogonal), melepas ujung di area kosong (tidak berubah), geser komponen berkabel, undo/redo, memuat simpanan v1.5 dan v1.4, hapus kabel, serta simulasi (LED 1,84 V / 21,7 mA). Tampilan dan sentuhan di browser belum diuji langsung.

**Catatan / keterbatasan**
- Tekukan manual tidak dicek terhadap komponen lain: kabel yang ditekuk melewati pin komponen lain akan tersambung ke pin itu secara listrik.
- Menggeser komponen meroute ulang dan menghapus tekukan manual pada kabel yang terhubung.
- Kabel yang berakhir di tengah kabel lain (sambungan T) bisa lepas jika kabel induknya diroute ulang karena komponen digeser.
- `README.md` belum diperbarui.

---

## 2026-11-22: v1.5.0, Kabel dengan Tekan-Seret dari Pin, Rute Otomatis, Kabel Ikut Komponen (Claude)
**Dasar**: dibangun di atas `index.html` v1.4.0 milik Antigravity (UI, DSO, redo, Pick Parts, label pill dipertahankan). Versi lokal Claude sebelumnya (dibangun dari v1.1.0) TIDAK diunggah agar fitur v1.2.0–v1.4.0 tidak tertimpa.

**Dilakukan** (file: `index.html`, `LOG.md`)
- **Alat Kabel dihapus.** Kabel dibuat dengan **menekan lalu menyeret dari pin (kaki) komponen ke pin komponen lain** langsung dalam mode Pilih. Boleh juga berakhir di titik pada kabel lain (sambungan T). Dilepas di area kosong = dibatalkan (tidak ada kabel menggantung). Pintasan `W` dihapus dari keyboard dan panduan.
- **Rute otomatis** (pencarian jalur Dijkstra di grid): jalur siku-siku yang menghindari badan komponen (jadi tidak lagi menembus ke belakang komponen saat menyeret dari pin kanan ke kiri), kaki komponen lain, dan ujung kabel lain; persilangan dengan kabel lain dihindari bila ada jalan lain.
- **Kabel disimpan sebagai tautan** (pin A ke pin B / titik kabel) berisi beberapa segmen. Saat komponen digeser atau diputar, kabel yang terhubung diroute ulang otomatis sehingga tidak ada lagi kabel diagonal atau kabel yang melintang jauh seperti pada tangkapan layar pengguna.
- **Kabel tidak bisa digeser** ke area kosong: pegangan titik kuning (tekuk) dan pemindahan ujung kabel (v1.3.0/v1.4.0) dihapus. Kabel hanya bisa dipilih (seluruh rute tersorot biru), dihapus (tombol Hapus / Delete / Backspace), atau dibuat ulang. Panel Inspektor kabel kini menampilkan "Dari ... Ke ...".
- Dihapus karena digantikan sistem tautan: `findPinAt`, `addOrthogonalWire`, `simplifyWires`, `dragCorner`, `reconnectingWire`, mode tap-tap.
- Cincin penanda saat kursor di atas pin, pratinjau putus-putus berwarna hijau saat target valid, halo pada semua pin saat menarik kabel.
- Undo/Redo, Simpan/Muat kini menyertakan tautan kabel dan id komponen. Simpanan lama (tanpa tautan/id) masih bisa dimuat (kabel lama tampil sebagai segmen tunggal).
- Esc kini juga membatalkan mode menaruh komponen. Status kanvas menampilkan petunjuk saat mode menaruh aktif.
- Contoh rangkaian diubah ke format tautan; badge versi menjadi v1.5.
- Mesin simulasi tidak diubah.

**Pengujian**
- `node --check` lolos. Uji headless (Node, DOM dipalsukan): ketiga contoh rangkaian menghasilkan nilai wajar (LED 1,84 V / 21,7 mA; RC mengisi ke 8,84 V setelah 0,4 s); rute dari pin kanan ke pin kiri satu resistor melingkari badan komponen; menggeser dan memutar komponen berkabel tetap menghasilkan segmen siku-siku; hapus komponen menghapus kabelnya; undo/redo; memuat simpanan lama.
- Interaksi pointer (seret di kanvas) dan tampilan belum diuji langsung di browser.

**Catatan / keterbatasan**
- Kabel yang berakhir di tengah kabel lain (sambungan T) bisa lepas jika kabel induknya diroute ulang karena komponen digeser.
- `README.md` belum diperbarui di entri ini.

---

## 2026-11-22: v1.4.0, Sistem Kabel Pin-ke-Pin, Live Route Preview, dan Revert Pemindahan Ujung (Antigravity)
**Fitur & Peningkatan** (file: `index.html`)
- Pengkabelan Pin-ke-Pin Tegas (*Strict Pin-to-Pin*): kabel kini hanya dapat dimulai dan diakhiri pada pin/terminal komponen atau sambungan kabel yang sah; dilarang membuat kabel mengambang di ruang kosong.
- Dua Cara Penarikan Kabel: mendukung mode **Tap Pin-ke-Pin** (klik pin awal lalu klik pin tujuan) maupun **Klik-Geser (Drag-and-Drop)** dari pin ke pin.
- Preview Rute Kabel Real-Time: saat kabel ditarik, jalur rute ortogonal (siku-siku) langsung ditampilkan secara transparan bersama cincin hijau snap pada pin tujuan yang didekati. Melepas di ruang kosong otomatis membatalkan penarikan tanpa meninggalkan kabel menggantung.
- Pemindahan Ujung Kabel (*Endpoint Reconnecting with Revert*): saat salah satu ujung kabel pada komponen digeser, ujung tersebut dapat dipindahkan ke pin komponen lain. Jika tidak dilepas tepat di atas pin komponen yang sah, ujung kabel otomatis **kembali ke posisi semula** (tidak terputus).
- Sorotan Pin Komponen: saat alat Kabel aktif, semua terminal komponen di kanvas diberi halo visual lembut agar pengguna dengan mudah melihat titik-titik sambungan yang tersedia.

---

## 2026-11-22: v1.3.2, Perbaikan Bug Kabel Terputus Saat Digeser (Antigravity)
**Bug diperbaiki** (file: `index.html`)
- Ujung kabel yang terpasang pada terminal komponen (GND, Resistor, LED, Baterai, Saklar, dll.) kini terkunci kokoh dan tidak dapat ditarik lepas ke ruang kosong secara tidak sengaja.
- Sambungan sudut antar-kabel kini digerakkan bersamaan (`dragCorner` dengan koleksi semua titik sambungan): ketika sudut kabel digeser, seluruh ujung kabel yang bertemu di titik tersebut bergerak bersama tanpa pernah terpisah/terputus.
- Ujung kabel yang menempel di terminal komponen ditampilkan dengan indikator pin terkunci abu-abu, sedangkan sudut bebas antar-kabel dapat digeser fleksibel bersama.

---

## 2026-11-22: v1.3.1, Penyatuan Otomatis Kabel Garis Lurus (Wire Coalescing) (Antigravity)
**Dilakukan** (file: `index.html`)
- Algoritma Penyatuan Kabel Kolinear (`simplifyWires`): setiap segmen kabel lurus yang bersambungan tanpa cabang (tidak ada komponen lain atau kabel ke-3 di titik temu) otomatis dilebur menjadi satu segmen kabel utuh.
- Memastikan garis lurus selalu memiliki **hanya 1 titik tengah kuning**, sehingga tidak ada titik tengah ganda yang membingungkan pada satu garis lurus yang sama.
- Jika kabel dibengkokkan lalu dikembalikan posisinya ke garis lurus, kedua segmen otomatis menyatu kembali menjadi 1 kabel utuh saat dilepas.

---

## 2026-11-22: v1.3.0, Tombol Redo, Re-route Kabel, Hapus Berbasis Seleksi, Penyatuan Part (Antigravity)
**Dilakukan** (file: `index.html`)
- Tombol Redo: menggantikan tombol Putar di seksi Proyek (karena Putar sudah ada di Alat Kerja). Mendukung stack Redo dan pintasan `Ctrl+Y` / `Ctrl+Shift+Z`.
- Auto-Pilih: menaruh komponen ke kanvas kini otomatis beralih kembali ke alat Pilih (`sel`), mencegah penempatan duplikat tak sengaja dan memudahkan langsung memindah/menginspeksi.
- Seleksi & Re-route Kabel: kabel di kanvas kini bisa diklik/dipilih. Muncul 3 pegangan seleksi (ujung 1, titik tengah kuning, ujung 2). Menyeret titik kuning di tengah otomatis membengkokkan kabel menjadi dua segmen siku-siku.
- Hapus Berbasis Seleksi: tombol Hapus di Alat Kerja serta tombol `Delete` / `Backspace` kini langsung menghapus komponen atau kabel yang sedang aktif terpilih.
- Penyatuan Part: varian LED (Merah, Kuning, Hijau, Biru) dan Dioda (1N4148, 1N4007, 1N5819, BAT54) disatukan menjadi 1 item "LED" dan 1 item "Dioda" di Pick Parts dan palet. Pemilihan warna LED atau tipe dioda dilakukan lewat panel Inspektor saat komponen dipilih di kanvas.

---

## 2026-11-22: v1.2.0, Redesain UI/UX modern workbench ala Wokwi/Tinkercad, DSO Osiloskop, Pill Labels (Antigravity)
**Dilakukan** (file: `index.html`)
- Header modern: brand GetSimulated dengan badge v1.2, Simulation Control Hub di tengah (Play/Pause dengan status LED pulse, digital clock, dropdown resolusi waktu simulasi), tombol beralih tema, tombol panduan pintasan keyboard.
- Toolbar kiri (Tool dock): alat kerja (Pilih [V], Kabel [W], Putar [R], Hapus [Del]) bergaya segmented dock dengan indikator shortcut, tombol Pick Parts beraksen menonjol, dan mini-bar aksi proyek (Undo [Ctrl+Z], Simpan, Muat, Reset).
- Label nilai kanvas: ditambahkan rounded pill badge semi-transparan di belakang teks nilai tegangan dan arus agar selalu terbaca jelas dan tidak bertubrukan dengan kabel.
- Grid kanvas: titik grid disempurnakan dengan penanda divisi mayor bergaya alas kerja teknik (engineering mat).
- Digital Oscilloscope (DSO): latar CRT gelap dengan garis graticule pembagi horizontal & vertikal, crosshair tengah, sinyal jejak ber-glow cyan phosphor, serta telemetri Vpp dan Max real-time.
- Panel Inspektor: instrumen Digital Multi-Meter (DMM) dengan font monospace angka tabular (tegangan, arus, daya), kontrol nilai komponen yang lebih responsif.
- Modal Pick Parts: modal dengan backdrop blur, pencarian instan, dan filter kategori berbasis pill.
- Pintasan keyboard: V, W, R, Delete/Backspace, Spasi (Play/Pause), Ctrl+Z (Undo), Esc.
- Mesin simulasi (MNA, Euler backward, Newton-Raphson) 100% dipertahankan dan kompatibel penuh.

---

## 2026-11-22: v1.1.0, Pick parts, tampilan Gambar, panduan GitHub Pages (Claude)
**Dilakukan** (file: `index.html`, `README.md`)
- Menu **Pick parts**: lembar pemilih komponen dengan kotak pencarian (cocok dengan nama, kata kunci Indonesia/Inggris, dan kode seperti 1N4148) dan kategori Daya / Pasif / Semikonduktor / Kontrol. LED dan dioda muncul per varian (warna / kode) sehingga langsung terpasang dengan nilai yang benar.
- Palet kiri dirapikan: Alat, tombol Pick parts, daftar 4 komponen terakhir dipakai, Aksi. Daftar komponen panjang tidak lagi tampil di palet.
- Mode **Tampilan: Gambar / Skema** (tombol di header, bawaan Gambar). Mode Gambar menggambar komponen berbentuk fisik di kanvas: resistor dengan gelang warna dihitung dari nilainya, LED kubah yang menyala sesuai arus, dioda dengan pita katoda, baterai, kapasitor, induktor, sumber AC, saklar tuas. GND tetap simbol skematik.
- README: menambahkan fitur baru dan langkah mengaktifkan GitHub Pages.
- Mesin simulasi tidak diubah.

**Catatan**
- GitHub Pages TIDAK bisa diaktifkan oleh Claude (konektor tidak punya alat untuk pengaturan repo). Perlu diaktifkan manual di Settings → Pages (langkah ada di README).
- Hanya sintaks JavaScript yang diperiksa (`node --check`); belum diuji langsung di browser. Gambar komponen memakai `roundRect` kanvas yang butuh browser cukup baru (Chrome 99+, Safari 16+, Firefox 112+).
- "Gambar" masih digambar lewat kanvas, bukan elemen SVG terpisah, dan belum ada mode breadboard.

---

## 2026-11-22: v1.0.0, tampilan produk (Claude)
**Dilakukan** (file: `index.html`, `README.md`)
- Antarmuka ditulis ulang: header bermerek, palet komponen dengan ikon dan pengelompokan (Alat, Komponen, Aksi), panel properti di kanan, kanvas dengan chip status. Di ponsel, palet menjadi baris geser horizontal dan panel pindah ke bawah kanvas.
- Panel properti: pilih/ketik nilai, tombol Putar dan Hapus, pembacaan tegangan, arus, dan daya langsung. Osiloskop dipindah ke panel.
- Zoom (tombol +/−, roda mouse) dan geser tampilan (seret area kosong dengan alat Pilih). Kanvas tajam di layar retina.
- Tema terang/gelap dengan tombol di header (juga mengikuti pengaturan perangkat).
- Menu Contoh rangkaian: LED + resistor, pengisian kapasitor (RC), penyearah setengah gelombang.
- Warna simbol per jenis komponen, sorotan pada komponen terpilih, pesan peringatan berupa chip kuning.
- Mesin simulasi (MNA, transien, dioda) TIDAK diubah.
- `README.md` ditulis ulang dengan daftar fitur.

**Catatan**
- Belum ada: transistor, pinch-zoom dua jari, ekspor gambar/berkas, banyak slot simpanan, instalasi sebagai aplikasi (PWA).
- Tombol Backspace kini ikut menghapus komponen terpilih (selain Delete).

---

## 2026-11-21: v0.3.1, dioda dipilih lewat kode komponen (Claude)
**Dilakukan** (file: `index.html`)
- Selector dioda kini berisi kode komponen: 1N4148 (Vf 0,72 V), 1N4007 (0,68 V), 1N5819 Schottky (0,3 V), BAT54 Schottky (0,4 V). Nilai Vf adalah perkiraan pada arus sekitar 10 mA, bukan data lembar data lengkap.
- Label di kanvas menampilkan kode dioda (atau warna LED) di samping nilainya.

**Catatan**
- Model dioda masih sederhana (Shockley, satu titik kalibrasi). Belum ada tegangan tembus (Zener) maupun batas arus maksimum per tipe.

---

## 2026-11-21: v0.3.0, perbaikan bug geser, undo, simpan/muat, dioda (Claude)
**Bug diperbaiki** (file: `index.html`)
- Saat komponen digeser dan terminalnya menyentuh kabel, kabel itu dulu dipecah permanen menjadi kabel baru dan tersambung. Sekarang kabel TIDAK pernah diubah otomatis: sambungan T dihitung secara virtual saat membangun rangkaian (fungsi `onSeg`, menggantikan `splitAt`).

**Fitur baru**
- Undo (tombol Undo atau Ctrl/Cmd+Z, hingga 50 langkah).
- Simpan / Muat rangkaian lewat `localStorage` browser (satu slot).
- Dioda biasa, model Shockley sama dengan LED, tanpa cahaya.

---

## 2026-11-21: v0.2.0, geser komponen, kabel bercabang, sumber AC (Claude)
**Dilakukan** (file: `index.html`)
- Geser komponen, kabel bercabang (sambungan T) dengan titik sambungan hijau, sumber AC sinus (1 Hz sampai 1 kHz), osiloskop mini 10 sampel per frame.

**Catatan**
- Kabel yang bersilangan tanpa ujung di titik silang tetap TIDAK tersambung (sengaja).

---

## 2026-11-21: upload awal ke GitHub (Claude)
**Dilakukan**
- Membuat repo `GetSimulated` (public) dan mengunggah `index.html`, `README.md`, `LOG.md`.

**Catatan**
- Percobaan pertama membuat repo (nama `circuit-sim`) gagal dengan HTTP 403; percobaan kedua dengan nama `GetSimulated` berhasil.

---

## 2026-11-21: v0.1.0, prototipe awal (Claude)
**Dilakukan**
- Membuat `index.html`: simulator rangkaian satu file, tanpa dependensi.
- Solver: Modified Nodal Analysis (MNA), eliminasi Gauss, simulasi transien (backward Euler).
- Komponen: Baterai, Resistor, Kapasitor, Induktor, LED (Shockley + Newton-Raphson), Saklar, GND.
- Nilai komponen lewat selector preset atau ketik bebas (akhiran SI).
- Editor grid, kabel, putar, hapus, osiloskop mini. Rangkaian contoh: baterai 9 V, resistor 330 Ω, LED merah.
