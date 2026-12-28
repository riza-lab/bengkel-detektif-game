// Layar Kasus: lembar kasus, kamera, dan tombol jawaban.
import { html, useState, useEffect, useRef } from '../vendor/preact.js';
import * as api from './api.js';
import * as simpan from './simpan.js';

const LAMA_TERLIHAT = 500; // kartu harus terlihat selama ini sebelum dihitung

const PESAN_KAMERA = {
  'tidak-aman': ['Kamera tidak bisa dipakai di alamat ini', 'Buka game lewat alamat https:// dari Netlify, memakai Chrome atau Safari.'],
  ditolak: ['Izin kamera ditolak', 'Buka pengaturan situs di browser, izinkan Kamera, lalu coba lagi.'],
  'tidak-ada': ['Kamera tidak ditemukan', 'Buka game ini di HP atau laptop yang punya kamera.'],
  dipakai: ['Kamera sedang dipakai', 'Tutup aplikasi lain yang memakai kamera, lalu coba lagi.'],
  aset: ['Data kartu gagal dimuat', 'Cek internetmu, lalu coba lagi.'],
  rilis: ['Kartu belum diterbitkan', 'Minta admin menekan Terbitkan ke Game di dashboard.'],
};

// Satu pemindai dipakai untuk semua kasus, supaya marker dan model hanya dimuat sekali.
let pemindai = null;
let saatKartu = () => {};
async function siapkanPemindai() {
  if (pemindai) return pemindai;
  const [{ PemindaiKartu, GalatKamera }, rilis] = await Promise.all([import('./ar.js'), api.ambilRilis()]);
  if (!rilis?.kartu?.length) throw new GalatKamera('rilis');
  pemindai ??= new PemindaiKartu({
    urlMind: api.urlAset(rilis.mind_path),
    kartu: rilis.kartu.map((k) => ({ ...k, urlFoto: api.urlAset(k.foto_path), urlModel: api.urlAset(k.model_path) })),
    saatKartu: (k) => saatKartu(k),
  });
  return pemindai;
}

export function Kasus({ id, ke, benar }) {
  const [, segarkan] = useState(0);
  const [lembar, setLembar] = useState(true);
  const [kamera, setKamera] = useState('mati'); // mati | menyala | siap | nama galat
  const [kartu, setKartu] = useState(null);
  const [pesan, setPesan] = useState(null);
  const [memeriksa, setMemeriksa] = useState(false);
  const wadah = useRef();
  const kasusRef = useRef();
  const hidup = useRef(true);

  const s = simpan.ambil(id);
  // Layar ini milik satu kasus. Setelah kasusnya selesai, isi terakhirnya dipertahankan sampai layar berganti.
  const aktif = simpan.kasusAktif(s);
  if (!kasusRef.current || aktif?.urutan === kasusRef.current.urutan) kasusRef.current = aktif;
  const k = kasusRef.current;

  useEffect(() => simpan.dengarkan(() => segarkan((n) => n + 1)), []);
  useEffect(() => {
    hidup.current = true;
    siapkanPemindai().then((p) => p.siapkan()).catch(() => {}); // dimuat lebih dulu; galatnya ditangani saat kamera dibuka
    const detak = () => { if (!document.hidden) api.denyut(id).catch(() => {}); };
    detak();
    const t = setInterval(detak, 30000);
    if (simpan.ambil(id)?.tunda) simpan.kirim(id).then(periksaHasil).catch(tolak);
    return () => { hidup.current = false; clearInterval(t); saatKartu = () => {}; pemindai?.berhenti(); };
  }, []);

  const tolak = (e) => { if (hidup.current) ke('gagal', { id, pesan: e.message }); };
  const periksaHasil = (data) => {
    const kini = data?.kasus.find((x) => x.urutan === kasusRef.current.urutan);
    if (hidup.current && kini?.status === 'selesai') { pemindai?.berhenti(); benar(kini.urutan); return true; }
    return false;
  };

  // Kartu yang terlihat cukup lama dihitung sebagai "dipindai".
  const tertunda = useRef();
  const lihatKartu = (x) => {
    clearTimeout(tertunda.current);
    if (!x) { setKartu(null); return; }
    tertunda.current = setTimeout(() => {
      if (!hidup.current) return;
      setKartu(x);
      const kini = kasusRef.current;
      if (kini.kartu_dipindai.includes(x.id)) { setPesan({ teks: 'Kartu ini sudah pernah dipindai.' }); return; }
      const gratis = kini.kartu_dipindai.length === 0;
      setPesan({ teks: gratis ? 'Kartu pertama gratis.' : `Kartu baru, skor -${kini.potong_scan}.` });
      simpan.ubah(id, { kartu_dipindai: [...kini.kartu_dipindai, x.id] }).then(periksaHasil).catch(tolak);
    }, LAMA_TERLIHAT);
  };

  const bukaKamera = async () => {
    setLembar(false);
    if (kamera === 'siap' || kamera === 'menyala') return;
    setKamera('menyala'); setPesan(null);
    try {
      const p = await siapkanPemindai();
      saatKartu = lihatKartu;
      await p.mulai(wadah.current);
      if (hidup.current) setKamera('siap'); else p.berhenti();
    } catch (e) {
      pemindai?.berhenti();
      if (hidup.current) setKamera(PESAN_KAMERA[e.jenis] ? e.jenis : 'aset');
    }
  };

  const jawab = async () => {
    if (!kartu || memeriksa) return;
    const pilihan = kartu;
    setMemeriksa(true); setPesan({ teks: 'Memeriksa jawaban…' });
    try {
      const data = await simpan.ubah(id, { tebakan: [...kasusRef.current.tebakan, pilihan.id] });
      if (!hidup.current || periksaHasil(data)) return;
      setPesan({ teks: `${pilihan.nama} bukan penyebabnya. Skor -${k.potong_salah}.`, buruk: true });
      navigator.vibrate?.(120);
    } catch (e) { tolak(e); }
    if (hidup.current) setMemeriksa(false);
  };

  const foto = api.urlAset(k.foto_path);
  const galat = PESAN_KAMERA[kamera];
  return html`<main class="kasus">
    <div class="kamera" ref=${wadah}></div>
    ${!lembar && html`
      <div class=${`bidik ${kartu ? 'temu' : ''}`} aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <header class="ringkas">
        <img src=${foto} alt="" />
        <div><b>Kasus ${k.urutan}: ${k.pelanggan}</b><span>${k.keluhan}</span></div>
        <button class="kecil" onClick=${() => setLembar(true)}>Lihat kasus</button>
      </header>
      <section class="panel">
        ${s?.tunda && s.gagal && html`<p class="status-simpan" role="status">Belum tersimpan, menunggu jaringan</p>`}
        <p class="nama">${kartu ? kartu.nama : ''}</p>
        <p class=${`pesan ${pesan?.buruk ? 'buruk' : ''}`} role="status">${pesan?.teks || (kamera === 'siap' ? 'Arahkan kamera ke Kartu Gejala.' : 'Menyalakan kamera…')}</p>
        <div class="angka"><span key=${k.skor} class=${k.skor < k.nilai_maks ? 'turun' : ''}>Skor kasus ${k.skor}</span><span>Total ${s?.data.total_skor ?? 0}</span></div>
        <button class="tombol" disabled=${!kartu || memeriksa} onClick=${jawab}>Selesaikan gejalanya</button>
      </section>
      ${galat && html`<div class="tutup" role="alert"><h1>${galat[0]}</h1><p>${galat[1]}</p>
        <div class="susun"><button class="tombol" onClick=${bukaKamera}>Coba lagi</button><button class="tombol kedua" onClick=${() => setLembar(true)}>Baca kasus lagi</button></div></div>`}
    `}
    ${lembar && html`<div class="lembar">
      <img class="foto" src=${foto} alt=${`Mobil ${k.pelanggan} yang bermasalah`} />
      <div class="isi">
        <div class="atas"><span>Kasus ${k.urutan} dari ${s?.data.kasus.length}</span><span>Skor ${k.skor}</span></div>
        <h1>${k.pelanggan}</h1>
        <blockquote>${k.keluhan}</blockquote>
        <ul class="gejala">${k.gejala.map((g) => html`<li key=${g}>${g}</li>`)}</ul>
        <div class="susun dorong">
          <button class="tombol" onClick=${bukaKamera}>${kamera === 'siap' ? 'Kembali ke kamera' : 'Pindai kartu'}</button>
          <button class="kecil" onClick=${() => ke('menu')}>Simpan dan kembali ke menu</button>
        </div>
      </div>
    </div>`}
  </main>`;
}
