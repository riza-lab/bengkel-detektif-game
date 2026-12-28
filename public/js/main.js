import { html, render, useState, useEffect, useRef, useCallback } from '../vendor/preact.js';
import * as api from './api.js';
import * as simpan from './simpan.js';
import { Kasus } from './kasus.js';

const KARTU_MENU = ['Kartu_1_Aki', 'Kartu_4_Busi', 'Kartu_2_Radiator', 'Kartu_3_KampasRem', 'Kartu_5_OliMesin'];
const PELAN = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- Bagian kecil yang dipakai berulang ---------- */

function useSimpanan() {
  const [, paksa] = useState(0);
  useEffect(() => simpan.dengarkan(() => paksa((n) => n + 1)), []);
  return simpan.semua();
}

function KodeLanjut({ kode }) {
  const [tersalin, setTersalin] = useState(false);
  const salin = async () => {
    try { await navigator.clipboard.writeText(kode); setTersalin(true); setTimeout(() => setTersalin(false), 2000); } catch { /* salin manual */ }
  };
  return html`<div class="kode">
    <div><small>Kode Lanjut</small><b>${kode}</b></div>
    <button class="kecil" onClick=${salin} aria-live="polite">${tersalin ? 'Tersalin' : 'Salin kode'}</button>
  </div>`;
}

function RincianKasus({ simpanan }) {
  const aktif = simpan.kasusAktif(simpanan);
  return html`<ul class="rinci">${simpanan.data.kasus.map((k) => {
    if (k.status === 'selesai') return html`<li key=${k.urutan}><b>${k.urutan}. ${k.pelanggan}</b><span class="selesai">${k.skor} / ${k.nilai_maks}</span><em>${k.jawaban}</em></li>`;
    if (k.status === 'berjalan') {
      const n = aktif.kartu_dipindai.length;
      return html`<li key=${k.urutan}><b>${k.urutan}. ${k.pelanggan}</b><span class="berjalan">Sedang dikerjakan</span><em>Skor sementara ${aktif.skor}, ${n ? `${n} kartu sudah dipindai` : 'belum ada kartu yang dipindai'}</em></li>`;
    }
    return html`<li key=${k.urutan}><b>${k.urutan}. ${k.pelanggan}</b><span class="belum">Belum dimulai</span></li>`;
  })}</ul>`;
}

/* ---------- Layar ---------- */

const Logo = () => html`<main class="logo">
  <img src="logo.svg" alt="" width="150" height="150" />
  <h1 class="merek">Bengkel<br />Detektif <b>AR</b></h1>
</main>`;

function Menu({ ke, lanjutkan }) {
  const daftar = useSimpanan();
  const belum = daftar.find((s) => s.data.status === 'berjalan');
  const aktif = simpan.kasusAktif(belum);
  return html`<main class="layar menu">
    <header><img src="logo.svg" alt="" /><h1 class="merek">Bengkel<br />Detektif <b>AR</b></h1></header>
    <p class="redup">Baca keluhan pelanggan, pindai Kartu Gejala, lalu temukan penyebab kerusakan mobilnya.</p>
    <div class="kipas" aria-hidden="true">${KARTU_MENU.map((k, i) => html`<img key=${k} src=${`bawaan/${k}.jpg`} alt="" style=${`--i:${i}`} />`)}</div>
    <div class="susun dorong">
      ${aktif && html`<button class="tombol" onClick=${() => lanjutkan(belum.id)}><span>Lanjutkan kasus ${aktif.urutan}<small>${belum.data.nama}</small></span></button>`}
      <button class=${`tombol ${aktif ? 'kedua' : ''}`} onClick=${() => ke('nama')}>${aktif ? 'Mulai permainan baru' : 'Mulai'}</button>
      <button class="tombol kedua" onClick=${() => ke('tersimpan')}>Data tersimpan</button>
    </div>
  </main>`;
}

function Nama({ ke, mulai }) {
  const [nama, setNama] = useState('');
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const isian = useRef();
  useEffect(() => { isian.current.focus(); }, []);
  const kirim = async (e) => {
    e.preventDefault();
    if (!nama.trim()) { setGalat('Isi namamu dulu.'); isian.current.focus(); return; }
    setSibuk(true); setGalat('');
    try { await mulai(nama.trim()); } catch (x) { setGalat(x.message); setSibuk(false); }
  };
  return html`<main class="layar">
    <h1>Siapa nama mekaniknya?</h1>
    <form class="susun" onSubmit=${kirim} novalidate>
      <label>Nama
        <input ref=${isian} value=${nama} onInput=${(e) => { setNama(e.target.value); setGalat(''); }} maxlength="20" autocomplete="off" enterkeyhint="go"
          aria-invalid=${!!galat} aria-describedby="galat-nama" />
      </label>
      <p id="galat-nama" class="salah" role="alert">${galat}</p>
      <button class="tombol" disabled=${sibuk}>${sibuk ? 'Menyiapkan kasus…' : 'Lanjut'}</button>
      <button type="button" class="kecil" onClick=${() => ke('menu')}>Kembali ke menu</button>
    </form>
  </main>`;
}

function Perbaikan({ kasus, selesai }) {
  const [persen, setPersen] = useState(0);
  const [beres, setBeres] = useState(false);
  const lanjut = useRef(selesai);
  lanjut.current = selesai;
  useEffect(() => {
    let batal = false;
    const mulai = performance.now(), lama = 2500;
    const langkah = (t) => {
      if (batal) return;
      const p = Math.min(1, Math.max(0, (t - mulai) / lama));
      setPersen(p * 100);
      if (p < 1) requestAnimationFrame(langkah);
      else { setBeres(true); setTimeout(() => !batal && lanjut.current(), 1500 + (PELAN ? 0 : 400)); }
    };
    requestAnimationFrame(langkah);
    return () => { batal = true; };
  }, []);
  const sesudah = api.urlAset(kasus.foto_selesai_path);
  return html`<main class="layar perbaikan">
    <div class=${`mobil ${beres ? 'beres' : 'kerja'}`}>
      <img src=${api.urlAset(kasus.foto_path)} alt=${`Mobil ${kasus.pelanggan}`} />
      ${sesudah
        ? html`<img class="sesudah" src=${sesudah} alt="" />`
        : html`<svg class="lencana" viewBox="0 0 100 100" aria-hidden="true" style=${`left:${kasus.titik_x ?? 50}%;top:${kasus.titik_y ?? 50}%`}>
            <circle cx="50" cy="50" r="46" fill="#12966c" stroke="#fff" stroke-width="7" /><path d="M29 52l15 15 28-32" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" /></svg>`}
      <div class="kilau"></div>
    </div>
    <h1 role="status">${beres ? 'Mobil sudah normal!' : `Memperbaiki ${kasus.jawaban}…`}</h1>
    <progress max="100" value=${persen} aria-label="Proses perbaikan"></progress>
  </main>`;
}

function SkorKasus({ simpanan, urutan, lanjut, ke }) {
  const k = simpanan.data.kasus.find((x) => x.urutan === urutan);
  const salah = k.tebakan.length - 1, bayar = Math.max(0, k.kartu_dipindai.length - 1);
  const habis = simpanan.data.status === 'selesai';
  return html`<main class="layar">
    <h1>Kasus ${k.pelanggan} selesai</h1>
    <p class="skor-besar">${k.skor}<small> / ${k.nilai_maks}</small></p>
    <ul class="rinci">
      <li><b>Penyebab</b><span>${k.jawaban}</span></li>
      <li><b>${k.kartu_dipindai.length} kartu dipindai</b><span>${bayar ? `-${bayar * k.potong_scan}` : '0'}</span></li>
      <li><b>${salah ? `${salah} jawaban salah` : 'Tanpa jawaban salah'}</b><span>${salah ? `-${salah * k.potong_salah}` : '0'}</span></li>
      <li><b>Total sementara</b><span>${simpanan.data.total_skor} / ${simpanan.data.skor_maks}</span></li>
    </ul>
    <${KodeLanjut} kode=${simpanan.data.kode_lanjut} />
    <div class="susun dorong">
      <button class="tombol" onClick=${lanjut}>${habis ? 'Lihat skor akhir' : `Lanjut ke kasus ${urutan + 1}`}</button>
      <button class="kecil" onClick=${() => ke('menu')}>Simpan dan kembali ke menu</button>
    </div>
  </main>`;
}

function SkorAkhir({ simpanan, ke }) {
  const d = simpanan.data;
  return html`<main class="layar">
    <div><p class="redup">Mekanik ${d.nama}</p><h1 class="peringkat">${d.peringkat}</h1></div>
    <p class="skor-besar">${d.total_skor}<small> / ${d.skor_maks}</small></p>
    <${RincianKasus} simpanan=${simpanan} />
    <div class="susun dorong">
      <button class="tombol" onClick=${() => ke('nama')}>Main lagi</button>
      <button class="tombol kedua" onClick=${() => ke('menu')}>Ke menu</button>
    </div>
  </main>`;
}

function Tersimpan({ ke, lanjutkan }) {
  const daftar = useSimpanan();
  const [kode, setKode] = useState('');
  const [galat, setGalat] = useState('');
  const [info, setInfo] = useState('');
  const [sibuk, setSibuk] = useState(false);
  useEffect(() => {
    Promise.allSettled(simpan.semua().map((s) => simpan.segarkan(s.id))).then((h) => {
      if (h.some((x) => x.status === 'rejected')) setInfo('Tidak tersambung. Yang tampil adalah data terakhir di HP ini.');
      else if (h.some((x) => x.value === false)) setInfo('Permainan yang sudah dihapus admin tidak ditampilkan lagi.');
    });
  }, []);
  const buka = async (e) => {
    e.preventDefault();
    const isi = kode.trim();
    if (isi.length !== 6) { setGalat('Kode Lanjut terdiri dari 6 huruf atau angka.'); return; }
    setSibuk(true); setGalat('');
    try {
      const data = await api.lanjutDenganKode(isi);
      if (!data) setGalat('Kode tidak ditemukan. Periksa lagi hurufnya.');
      else { simpan.catat(data); setKode(''); }
    } catch (x) { setGalat(x.message); }
    setSibuk(false);
  };
  return html`<main class="layar">
    <div class="kepala"><h1>Data tersimpan</h1><button class="kecil" onClick=${() => ke('menu')}>Menu</button></div>
    ${info && html`<p class="kotak-pesan" role="status">${info}</p>`}
    ${!daftar.length && html`<div class="susun"><p class="redup">Belum ada permainan tersimpan di HP ini.</p><button class="tombol" onClick=${() => ke('nama')}>Mulai</button></div>`}
    ${daftar.map((s) => html`<section class="simpanan" key=${s.id}>
      <div class="kepala">
        <div><h2>${s.data.nama}</h2><p class="redup">${s.data.status === 'selesai' ? s.data.peringkat : 'Belum selesai'}</p></div>
        <p class="total">${s.data.total_skor}<small> / ${s.data.skor_maks}</small></p>
      </div>
      <${RincianKasus} simpanan=${s} />
      <${KodeLanjut} kode=${s.data.kode_lanjut} />
      <button class=${`tombol ${s.data.status === 'selesai' ? 'kedua' : ''}`} onClick=${() => lanjutkan(s.id)}>${s.data.status === 'selesai' ? 'Lihat hasil' : `Lanjutkan kasus ${simpan.kasusAktif(s).urutan}`}</button>
    </section>`)}
    <form class="susun" onSubmit=${buka} novalidate>
      <label>Punya Kode Lanjut dari HP lain?
        <input class="kode-isi" value=${kode} onInput=${(e) => { setKode(e.target.value); setGalat(''); }} maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false"
          aria-invalid=${!!galat} aria-describedby="galat-kode" />
      </label>
      <p id="galat-kode" class="salah" role="alert">${galat}</p>
      <button class="tombol kedua" disabled=${sibuk}>${sibuk ? 'Mencari…' : 'Buka permainan'}</button>
    </form>
  </main>`;
}

const BelumSiap = () => html`<main class="layar">
  <h1>Game belum tersambung</h1>
  <p>Buka file <b>config.js</b>, lalu isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY dari project Supabase kamu.</p>
</main>`;

function Gagal({ pesan, ulang, ke }) {
  return html`<main class="layar"><h1>Belum bisa dibuka</h1><p>${pesan}</p>
    <div class="susun"><button class="tombol" onClick=${ulang}>Coba lagi</button><button class="kecil" onClick=${() => ke('menu')}>Kembali ke menu</button></div></main>`;
}

/* ---------- Pengatur layar ---------- */

function App() {
  const [layar, setLayar] = useState({ nama: 'logo' });
  const ke = useCallback((nama, lain = {}) => { setLayar({ nama, ...lain }); scrollTo(0, 0); }, []);

  useEffect(() => {
    // Gambar menu dimuat selama logo tampil.
    KARTU_MENU.forEach((k) => { new Image().src = `bawaan/${k}.jpg`; });
    tunggu(2500).then(() => ke('menu'));
  }, []);

  const mulai = async (nama) => {
    const data = await api.mulaiPermainan(nama);
    simpan.catat(data);
    ke('kasus', { id: data.id });
  };
  const lanjutkan = async (id) => {
    ke('memuat');
    try {
      if (!(await simpan.segarkan(id))) return ke('gagal', { id, pesan: 'Permainan ini sudah dihapus oleh admin.' });
    } catch (e) {
      return ke('gagal', { id, pesan: e.message });
    }
    ke(simpan.ambil(id).data.status === 'selesai' ? 'akhir' : 'kasus', { id });
  };

  const s = layar.id && simpan.ambil(layar.id);
  switch (layar.nama) {
    case 'logo': return html`<${Logo} />`;
    case 'menu': return html`<${Menu} ke=${ke} lanjutkan=${lanjutkan} />`;
    case 'nama': return html`<${Nama} ke=${ke} mulai=${mulai} />`;
    case 'tersimpan': return html`<${Tersimpan} ke=${ke} lanjutkan=${lanjutkan} />`;
    case 'memuat': return html`<main class="layar"><p class="redup" role="status">Memuat permainan…</p></main>`;
    case 'gagal': return html`<${Gagal} pesan=${layar.pesan} ke=${ke} ulang=${() => (simpan.ambil(layar.id) ? lanjutkan(layar.id) : ke('menu'))} />`;
    case 'kasus': return html`<${Kasus} key=${`${layar.id}-${simpan.kasusAktif(s)?.urutan}`} id=${layar.id} ke=${ke}
      benar=${(urutan) => ke('perbaikan', { id: layar.id, urutan })} />`;
    case 'perbaikan': return html`<${Perbaikan} kasus=${s.data.kasus.find((k) => k.urutan === layar.urutan)} selesai=${() => ke('skor', { id: layar.id, urutan: layar.urutan })} />`;
    case 'skor': return html`<${SkorKasus} simpanan=${s} urutan=${layar.urutan} ke=${ke}
      lanjut=${() => ke(s.data.status === 'selesai' ? 'akhir' : 'kasus', { id: layar.id })} />`;
    case 'akhir': return html`<${SkorAkhir} simpanan=${s} ke=${ke} />`;
  }
}

render(api.konfigSiap ? html`<${App} />` : html`<${BelumSiap} />`, document.getElementById('app'));
