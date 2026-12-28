// Autosave. Data utama ada di Supabase; HP menyimpan salinan terakhir dan
// perubahan yang belum sempat terkirim ("tunda").
import * as api from './api.js';

const KUNCI = 'bda.permainan';
const JEDA_COBA_LAGI = 3000;

let daftar = baca();       // [{ id, data, tunda, diubah }]
const pendengar = new Set();
const sedangKirim = new Map();

function baca() {
  try {
    const isi = JSON.parse(localStorage.getItem(KUNCI));
    return Array.isArray(isi) ? isi.filter((x) => x?.id && x.data) : [];
  } catch {
    return [];
  }
}
function tulis() {
  try { localStorage.setItem(KUNCI, JSON.stringify(daftar)); } catch { /* penyimpanan penuh atau diblokir */ }
  pendengar.forEach((f) => f());
}

export const dengarkan = (f) => { pendengar.add(f); return () => pendengar.delete(f); };
export const semua = () => [...daftar].sort((a, b) => b.diubah - a.diubah);
export const ambil = (id) => daftar.find((x) => x.id === id);

/** Simpan keadaan terbaru dari server. */
export function catat(data, { sentuh = true } = {}) {
  const lama = ambil(data.id);
  if (lama) { lama.data = data; if (sentuh) lama.diubah = Date.now(); }
  else daftar.push({ id: data.id, data, tunda: null, diubah: sentuh ? Date.now() : Date.parse(data.terakhir_aktif) || 0 });
  tulis();
}
export function lupakan(id) {
  daftar = daftar.filter((x) => x.id !== id);
  tulis();
}

/** Kasus yang sedang dikerjakan, sudah digabung dengan perubahan yang belum terkirim. */
export function kasusAktif(simpanan) {
  const k = simpanan?.data.kasus.find((x) => x.status === 'berjalan');
  if (!k) return null;
  const t = simpanan.tunda?.urutan === k.urutan ? simpanan.tunda : null;
  const gabung = t ? { ...k, kartu_dipindai: t.kartu_dipindai, tebakan: t.tebakan } : k;
  // Tebakan yang belum diperiksa server belum memotong skor.
  return { ...gabung, skor: hitungSkor({ ...gabung, tebakan: k.tebakan }) };
}

/** Rumus yang sama dengan fungsi simpan_progres di database. */
export function hitungSkor(k) {
  if (k.status === 'selesai') return k.skor;
  const kartuBerbayar = Math.max(0, k.kartu_dipindai.length - 1); // kartu pertama gratis
  return Math.max(0, k.nilai_maks - k.potong_scan * kartuBerbayar - k.potong_salah * k.tebakan.length);
}

/** Catat perubahan di HP dulu, lalu kirim. Mengembalikan data dari server. */
export function ubah(id, perubahan) {
  const s = ambil(id);
  const k = kasusAktif(s);
  if (!k) return Promise.resolve(s?.data);
  s.tunda = {
    urutan: k.urutan,
    kartu_dipindai: perubahan.kartu_dipindai ?? k.kartu_dipindai,
    tebakan: perubahan.tebakan ?? k.tebakan,
  };
  s.diubah = Date.now();
  tulis();
  return kirim(id);
}

/** Mengirim sampai berhasil. Selama jaringan putus, dicoba lagi otomatis. */
export function kirim(id) {
  if (!sedangKirim.has(id)) {
    sedangKirim.set(id, prosesKirim(id).finally(() => sedangKirim.delete(id)));
  }
  return sedangKirim.get(id);
}
async function prosesKirim(id) {
  for (;;) {
    const s = ambil(id);
    if (!s?.tunda) return s?.data;
    const dikirim = s.tunda;
    try {
      const data = await api.simpanProgres(id, dikirim);
      const kini = ambil(id);
      if (!kini) return data;
      if (kini.tunda === dikirim) kini.tunda = null; // tidak ada perubahan baru selama mengirim
      kini.gagal = false;
      kini.data = data;
      tulis();
    } catch (e) {
      if (e.jenis !== 'jaringan') { s.tunda = null; tulis(); throw e; }
      s.gagal = true;
      tulis();
      await tungguJaringan();
    }
  }
}
function tungguJaringan() {
  return new Promise((selesai) => {
    const beres = () => { clearTimeout(t); removeEventListener('online', beres); selesai(); };
    const t = setTimeout(beres, JEDA_COBA_LAGI);
    addEventListener('online', beres);
  });
}

/** Perbarui satu permainan dari server. Mengembalikan false kalau sudah dihapus admin. */
export async function segarkan(id) {
  if (ambil(id)?.tunda) { await kirim(id); return true; }
  const data = await api.muatPermainan(id);
  if (!data) { lupakan(id); return false; }
  catat(data, { sentuh: false });
  return true;
}
