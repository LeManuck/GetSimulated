<div align="center">

# ⚡ GetSimulated

**Simulator rangkaian elektronik interaktif yang berjalan sepenuhnya di browser**

[![Simulator CI](https://github.com/LeManuck/GetSimulated/actions/workflows/ci.yml/badge.svg)](https://github.com/LeManuck/GetSimulated/actions/workflows/ci.yml)
![Dependencies](https://img.shields.io/badge/dependencies-none-brightgreen)
![Built with](https://img.shields.io/badge/built%20with-HTML%20%7C%20CSS%20%7C%20JavaScript-f7df1e)
![Solver](https://img.shields.io/badge/solver-MNA%20%2B%20Newton--Raphson-blue)
![Languages](https://img.shields.io/badge/UI-English%20%7C%20Indonesian-lightgrey)

[English](README.md) | **Bahasa Indonesia**

[Ringkasan](#-ringkasan) • [Fitur](#-fitur) • [Mulai cepat](#-mulai-cepat) • [Komponen](#-komponen-yang-didukung) • [Arsitektur](#-arsitektur) • [Pengembangan](#-pengembangan) • [Roadmap](#-roadmap)

</div>

---

## 📖 Ringkasan

GetSimulated adalah simulator rangkaian berbasis web: HTML, CSS, dan JavaScript statis **tanpa dependensi dan tanpa kode sisi server**. Semuanya, termasuk solver, berjalan di browser pengunjung, di desktop maupun ponsel. Pasang komponen, sambungkan kabel, lihat tegangan dan arus di osiloskop, dan lihat apa yang terjadi bila rangkaian salah: komponen memanas lalu **meledak**.

> [!NOTE]
> Situs live ada di <https://getsimulated.page.gd>, di-deploy otomatis dari `main` lewat FTP (lihat [Hosting dan deploy](#-pengembangan)). Kamu juga bisa langsung membuka `index.html` di komputer.

---

## ✨ Fitur

| Kategori | Unggulan |
|---|---|
| 🧲 **Simulasi** | Modified Nodal Analysis, simulasi transien backward Euler, Newton-Raphson untuk dioda, LED, BJT, dan MOSFET. |
| 🔌 **Komponen** | Baterai, sumber AC, resistor, kapasitor (4 tipe), induktor, LED (4 warna), dioda (4 kode), saklar, GND, dan **14 kode transistor nyata** dengan urutan kaki dan kemasan yang benar. Setiap komponen adalah file JSON di [katalog komponen](library/parts/README.md) yang mudah diedit. |
| 📥 **Pustaka komponen** | Impor komponen buatan sendiri dari file `.gspart` di browser, mulai dari file kosong berkomentar atau salinan komponen katalog, dan kirim komponen ke katalog publik dengan satu tombol (perlu akun GitHub). Lihat [`library/parts/IMPORT.md`](library/parts/IMPORT.md). |
| 🔥 **Panas dan kerusakan** | Setiap komponen punya suhu. Korsleting, LED tanpa resistor, kapasitor berkutub terbalik, atau tegangan berlebih membuat komponen panas lalu meledak, lengkap dengan kilatan, percikan, dan asap. |
| 🪛 **Editor** | Seret dari pin untuk menyambung kabel, rute otomatis, kabel bisa ditekuk, sambungan T, putar, undo/redo, zoom dan geser, simpan/muat di browser. |
| 📈 **Osiloskop** | 10 × 8 div, Volt/div dan Time/div, pemicu Auto/Normal/Single, tepi dan level, posisi Y, Autoset, hasil ukur Vpp/Max/Min/frekuensi. |
| 🧮 **Pembuat rangkaian** | Menghitung nilai komponen dari rumus desain (dibulatkan ke E12) lalu memasang rangkaiannya di kanvas: LED + resistor, pembagi tegangan, pengisian RC, saklar BC547, saklar BS170, penyearah setengah gelombang. |
| 🖼️ **Dua tampilan** | Tampilan Gambar (resistor bergelang warna, LED menyala, transistor TO-92 / TO-220) dan tampilan Skema dengan simbol standar. |
| 🌐 **Bahasa** | Indonesia dan English, tema terang dan gelap. |

---

## 🚀 Mulai cepat

1. Buka [situs live](https://getsimulated.page.gd), atau unduh repositori ini lalu buka `index.html` (folder `assets/` harus berada di sebelahnya).
2. Tekan **Pick Parts**, pilih komponen, lalu klik kanvas untuk menaruhnya.
3. **Tekan dan seret dari pin** (titik biru di ujung komponen) ke pin lain untuk menyambung kabel.
4. Pilih komponen untuk melihat tegangan, arus, daya, dan suhunya. Tekan **Reset Simulasi** setelah memperbaiki rangkaian yang rusak.

**Detail yang berguna**

- Keyboard: `V` pilih, `R` putar, `Delete` hapus, `Spasi` jalan/jeda, `Ctrl+Z` / `Ctrl+Y` undo/redo, `Esc` batal.
- Tekan sebuah pin untuk melihat namanya (Anoda/Katoda, Basis/Kolektor/Emitor, Gate/Drain/Source, dan seterusnya).
- Nilai menerima akhiran SI: `p n u m k M G` (misalnya `4.7k`, `100n`).
- Bahasa: tambahkan `?lang=en` atau `?lang=id` di alamat; tanpa itu dipakai bahasa browser.

> [!IMPORTANT]
> Urutan kaki dan parameter transistor adalah nilai tipikal dan **belum** dicek ulang dengan lembar data aslinya. Cocokkan dengan lembar data sebelum dipakai sebagai acuan perangkat keras nyata.

---

## 🔩 Komponen yang didukung

Daftar di bawah hanyalah cuplikan. Sumber kebenarannya adalah folder [`library/parts/components/`](library/parts/components/): satu file JSON per komponen.

<details>
<summary><b>Kode transistor</b> (klik untuk membuka)</summary>

Urutan kaki ditulis dari atas ke bawah pada gambar (= kiri ke kanan dilihat dari sisi datar TO-92 atau sisi depan TO-220). B/G = Basis/Gate, C/D = Kolektor/Drain, E/S = Emitor/Source. hFE, Vth, dan k adalah nilai tipikal lembar data (k diturunkan dari Rds(on)), bukan jaminan. Transistor bipolar yang punya rentang atau grup gain (misalnya BC547 grup A, B, C) menampilkan pilihan **Penguatan (hFE)** di inspektor.

| Kode | Jenis | Kemasan | Kaki (atas → bawah) | hFE atau Vth, k | Daya maks tanpa heatsink |
|---|---|---|---|---|---|
| 2N3904 | NPN | TO-92 | E · B · C | hFE 150 | 0,625 W |
| BC547 | NPN | TO-92 | C · B · E | hFE 250 | 0,5 W |
| BC548 | NPN | TO-92 | C · B · E | hFE 295 | 0,5 W |
| BC337 | NPN | TO-92 | C · B · E | hFE 250 | 0,625 W |
| PN2222A | NPN | TO-92 | E · B · C | hFE 200 | 0,625 W |
| TIP31C | NPN daya | TO-220 | B · C · E | hFE 50 | 2 W |
| 2N3906 | PNP | TO-92 | E · B · C | hFE 120 | 0,625 W |
| BC557 | PNP | TO-92 | C · B · E | hFE 250 | 0,5 W |
| TIP32C | PNP daya | TO-220 | B · C · E | hFE 50 | 2 W |
| 2N7000 | MOSFET N | TO-92 | S · G · D | Vth 2,1 V, k 0,0127 | 0,4 W |
| BS170 | MOSFET N | TO-92 | D · G · S | Vth 2,1 V, k 0,0127 | 0,83 W |
| IRLZ44N | MOSFET N level logika | TO-220 | G · D · S | Vth 1,7 V, k 6,9 | 2 W |
| IRF540N | MOSFET N | TO-220 | G · D · S | Vth 3 V, k 1,6 | 2 W |
| IRF9540N | MOSFET P | TO-220 | G · D · S | Vth 3 V (kanal P), k 0,6 | 2 W |

Urutan kaki yang berbeda itu disengaja: 2N3904 (E-B-C) dan BC547 (C-B-E) sama-sama NPN TO-92 tetapi kaki kolektornya berlawanan; 2N7000 (S-G-D) dan BS170 (D-G-S) sama-sama MOSFET N TO-92 dengan drain dan source terbalik. Sambungkan kabel berdasarkan nama pin, bukan posisi.

Komponen yang ditambahkan belakangan oleh job proposal atau dikirim lewat Pustaka komponen (lihat di bawah) membawa `"proposed": true` di filenya sampai ada yang mengeceknya dengan lembar data, dan tidak ada di tabel ini.

</details>

<details>
<summary><b>Komponen lain</b></summary>

- **Warna LED:** merah (Vf 1,8 V), kuning (2,0 V), hijau (2,1 V), biru (3,0 V).
- **Dioda:** 1N4148 (0,72 V), 1N4007 (0,68 V), 1N5819 Schottky (0,3 V), BAT54 Schottky (0,4 V); Vf pada arus sekitar 10 mA.
- **Kapasitor:** elco/elektrolit (16 V), keramik (50 V), tantalum (10 V), film/mylar (63 V). Elco dan tantalum berkutub (pin 1 = +): bila terbalik, tegangan terjepit sekitar −1 V, arus mengalir, dan muncul peringatan. Kapasitansi diketik manual (bawaan 10 µF).

</details>

<details>
<summary><b>Model panas dan batas kerusakan</b></summary>

Pada daya nominal, suhu naik 60 °C di atas suhu ruang (25 °C), dengan konstanta waktu pemanasan sekitar 1,5 detik. Komponen meledak saat mencapai batasnya, lalu berperilaku sebagai rangkaian terbuka sampai rangkaian diedit atau direset.

| Komponen | Daya nominal | Meledak di | Catatan |
|---|---|---|---|
| Resistor | 0,25 W | 170 °C | |
| Induktor | 0,5 W (rugi kawat 0,5 Ω × I²) | 160 °C | |
| LED | 0,06 W | 120 °C | rusak karena arus maju berlebih (sekitar 50 mA ke atas); terbalik hanya tidak menyala |
| Dioda | 1 W | 150 °C | |
| Kapasitor | 0,25 W | 105 °C | polaritas terbalik dan tegangan berlebih memanaskannya cepat |
| Baterai / Sumber AC | 2 W (rugi hambatan dalam 1 Ω × I²) | 100 °C | sekitar 1,6 A sudah cukup untuk lama-lama meledakkannya |
| Transistor | daya maks tanpa heatsink × 60/125 | 150 °C | MOSFET: tegangan gate melebihi batas kodenya menembus isolator gate |

Nilai ini perkiraan untuk belajar, bukan data lembar data. Tembus balik, efek Early, batas Vceo/Vds, dan dioda bodi MOSFET belum dimodelkan.

</details>

---

## 🏗️ Arsitektur

Semuanya berjalan di browser; server hanya menyajikan file statis. Skrip berbagi variabel global, jadi urutan pemuatan di `index.html` wajib dijaga.

<details>
<summary><b>Struktur repositori</b></summary>

```
index.html               kerangka halaman
assets/css/style.css     gaya tampilan
assets/js/i18n.js        pembantu lokalisasi: loc(), applyI18n(), bahasa aktif
assets/js/lang-id.js     kamus bahasa Indonesia (string English adalah teks sumber)
assets/js/version.js     APP_VERSION dan lencana versi di header
assets/js/parts.js       data komponen untuk simulator (DIHASILKAN dari library/parts/, jangan diedit manual)
assets/js/partcheck.js   aturan validasi komponen, dipakai skrip build dan browser
assets/js/userparts.js   jendela Pustaka komponen: mengimpor komponen pengguna ke browser, mengirim komponen ke katalog
assets/js/core.js        tabel komponen, state, rute kabel, solver MNA, model transistor, model panas
assets/js/scope.js       osiloskop digital
assets/js/editor.js      interaksi kanvas, undo/redo, simpan/muat, keyboard
assets/js/app.js         toolbar, Pick Parts, inspektor, gambar, efek, loop utama, boot
assets/js/generator.js   pembuat rangkaian: rumus desain (bisa juga dipakai dari Node)
assets/js/gen-ui.js      jendela pembuat rangkaian
assets/knowledge/        knowledge pack hasil generate (data, belum dipakai simulator)
library/parts/           katalog komponen: jenis, model, kemasan, template, dan satu file JSON per komponen
library/                 harness solver headless, lab eksperimen, pembaruan data terjadwal, proposal dan kiriman komponen
.github/workflows/       CI, build katalog, pembaruan data terjadwal, proposal dan kiriman komponen, deploy FTP
```

Urutan muat: `i18n.js`, `lang-id.js`, `version.js`, `parts.js`, `partcheck.js`, `userparts.js`, `core.js`, `scope.js`, `editor.js`, `app.js`, `generator.js`, `gen-ui.js`.

</details>

### Menambah komponen

Komponen dari jenis yang sudah ada (transistor bipolar, MOSFET, dioda, warna LED, tipe kapasitor) adalah file JSON biasa di [`library/parts/components/`](library/parts/components/), satu file per komponen. Untuk menambah, salin template yang sesuai dari [`library/parts/templates/`](library/parts/templates/), beri nama file sesuai kode komponen, isi nilai dari lembar data, lalu commit; ini bisa dilakukan di editor web GitHub, bahkan lewat ponsel. Sebuah workflow memvalidasi file itu, membuat ulang `assets/js/parts.js`, dan men-deploy ulang, serta memberi tahu apa yang perlu diperbaiki bila ada nilai di luar batas. Acuan field dan aturan: [`library/parts/README.md`](library/parts/README.md).

**Tanpa menyentuh repositori:** tombol *Pustaka komponen* di header mengimpor file komponen (`.gspart`) ke browsermu, dan *Kirim ke katalog* mengirimnya sebagai isu GitHub; komponen yang valid ditambahkan otomatis ke katalog publik, ditandai sebagai proposed. Format dan alurnya: [`library/parts/IMPORT.md`](library/parts/IMPORT.md).

*Jenis* komponen baru (misalnya JFET atau IC regulator tegangan) atau kemasan baru tetap butuh kode solver dan gambar, karena sebuah jenis menentukan perilaku, bukan hanya angka.

**Proposal otomatis:** workflow mingguan mengambil kode berikutnya dari [`library/part-queue.json`](library/part-queue.json), meminta dua penyedia independen mengusulkan datanya, memverifikasinya di solver, lalu membuka **pull request** dengan daftar periksa. Tidak ada yang digabung otomatis, dan nilainya tidak diambil dari lembar data, jadi setiap proposal wajib dicek dengan lembar data aslinya; mencentang kotak di pull request menandai komponen sebagai reviewed secara otomatis setelah merge. Rincian: [`library/README.md`](library/README.md).

---

## 🛠️ Pengembangan

```bash
cd library
node src/catalog/build.js  # memvalidasi library/parts dan membuat ulang assets/js/parts.js
node src/smoke.js          # menjalankan semua eksperimen di solver headless (Node 20+, tanpa dependensi)
node src/parts/check.js    # memvalidasi setiap komponen dan menjalankan tiap transistor di rangkaian aktif / tidak aktif
```

Smoke test memuat skrip browser ke konteks `node:vm` dengan DOM palsu, membangun tiap rangkaian, menjalankannya, dan membandingkan hasilnya dengan teori. Tes ini juga memeriksa setiap rangkaian yang dihasilkan pembuat rangkaian. CI menjalankan cek sintaks semua file `assets/js/*.js`, validasi katalog, dan kedua tes ini pada setiap push dan pull request.

Tentang lab eksperimen, pembaruan data terjadwal, dan proposal komponen: [`library/README.md`](library/README.md).

<details>
<summary><b>Hosting dan deploy</b></summary>

**InfinityFree (situs live, otomatis):** setiap push ke `main` menjalankan `.github/workflows/deploy.yml` yang meng-upload `index.html` dan `assets/` ke `htdocs` lewat FTP; situsnya disajikan di <https://getsimulated.page.gd>. Pengaturan satu kali: catat detail FTP di panel InfinityFree (Accounts → Manage → FTP Details) lalu tambahkan secret repositori `FTP_SERVER` (hostname FTP, bukan domain situs), `FTP_USERNAME`, dan `FTP_PASSWORD`. `README*.md`, `LOG.md`, `library/`, dan `.github/` tidak diupload. Upload kadang gagal sebentar; workflow mencoba ulang sekali, dan **Run workflow** di tab Actions menjalankannya lagi.

**GitHub Pages (alternatif, opsional):** Settings → Pages → *Deploy from a branch* → `main` / root. Alamatnya biasanya `https://<akun>.github.io/GetSimulated/`.

**Cache:** link CSS dan JS di `index.html` memakai parameter `?v=...`. Naikkan nilainya untuk setiap file di `assets/` yang berubah, dalam perubahan yang sama, agar pengunjung yang kembali mengambil versi baru dan bukan versi dari cache.

</details>

---

## 🗺️ Roadmap

Ide, bukan janji:

- [ ] Verifikasi urutan kaki dan parameter transistor terhadap lembar data, lalu tandai komponen sebagai reviewed
- [ ] Jenis komponen yang didefinisikan sebagai data (IC regulator, op-amp) dengan model makro di solver
- [x] Impor komponen buatan pengguna di browser (Pustaka komponen, v1.14.0) dan kirim ke katalog publik (v1.15.0)
- [ ] Gambar per komponen dan kemasan sebagai data, supaya kemasan baru tidak butuh kode gambar
- [ ] Lebih banyak pola pembuat rangkaian dan kode komponen
- [ ] Tembus balik LED dan dioda, efek Early, dioda bodi MOSFET
- [ ] Memakai knowledge pack di dalam simulator

---

## 🤝 Kontribusi

Pull request diterima, termasuk komponen baru: salin template dari `library/parts/templates/`. Mohon tulis kode dan komentar dalam bahasa English dan lewatkan teks untuk pengguna lewat `loc()`.

> [!IMPORTANT]
> Setiap review atau perubahan wajib dicatat di bagian paling atas [`LOG.md`](LOG.md) (ditulis dalam bahasa English).

---

<div align="center">

[English](README.md) | **Bahasa Indonesia**

</div>
