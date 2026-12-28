// Semua komunikasi dengan database Supabase ada di file ini.
const K = window.KONFIG || {};
const ALAMAT = String(K.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
const KUNCI = String(K.SUPABASE_PUBLISHABLE_KEY || '').trim();

export const konfigSiap = /^https?:\/\//.test(ALAMAT) && KUNCI !== '' && !KUNCI.startsWith('ISI_');

/** jenis: 'jaringan' (boleh dicoba lagi) atau 'server' (permintaan ditolak). */
export class GalatApi extends Error {
  constructor(jenis, pesan, kode) {
    super(pesan);
    this.jenis = jenis;
    this.kode = kode;
  }
}

async function rpc(fungsi, isi = {}) {
  let jawaban;
  try {
    jawaban = await fetch(`${ALAMAT}/rest/v1/rpc/${fungsi}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KUNCI },
      body: JSON.stringify(isi),
      signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined,
    });
  } catch {
    throw new GalatApi('jaringan', 'Tidak tersambung ke server. Cek internetmu.');
  }
  if (jawaban.status >= 500) throw new GalatApi('jaringan', 'Server sedang tidak bisa dihubungi. Coba lagi sebentar.');
  const teks = await jawaban.text();
  let data = null;
  try { data = teks ? JSON.parse(teks) : null; } catch { /* bukan JSON */ }
  if (!jawaban.ok) {
    if (jawaban.status === 401) throw new GalatApi('server', 'Kunci Supabase di config.js salah.', '401');
    if (data?.code === 'PGRST202') throw new GalatApi('server', 'Database belum disiapkan. Jalankan schema.sql di Supabase.', data.code);
    throw new GalatApi('server', data?.message || `Permintaan ditolak (${jawaban.status}).`, data?.code);
  }
  return data;
}

export const ambilRilis = () => rpc('ambil_rilis');
export const mulaiPermainan = (nama) => rpc('mulai_permainan', { p_nama: nama });
export const muatPermainan = (id) => rpc('muat_permainan', { p_id: id });
export const lanjutDenganKode = (kode) => rpc('lanjut_dengan_kode', { p_kode: kode });
export const denyut = (id) => rpc('denyut', { p_id: id });
export const simpanProgres = (id, p) => rpc('simpan_progres', {
  p_id: id, p_urutan: p.urutan, p_kartu_dipindai: p.kartu_dipindai, p_tebakan: p.tebakan,
});

/** Path berawalan "bawaan/" ada di situs ini. Path lain ada di Supabase Storage. */
export function urlAset(path) {
  if (!path) return null;
  return path.startsWith('bawaan/') ? path : `${ALAMAT}/storage/v1/object/public/aset/${path}`;
}
