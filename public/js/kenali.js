// Memastikan kartu yang terbaca memang kartu itu.
//
// Kartu-kartu memakai bingkai yang mirip, sehingga MindAR sesekali mencocokkan
// satu kartu dengan data kartu lain. Posisi kartunya tetap benar karena bingkainya
// sama. Jadi isi kartu di kamera diluruskan memakai posisi itu, lalu dibandingkan
// dengan semua gambar kartu. Yang paling mirip adalah kartu sebenarnya.
const KOLOM = 40, BARIS = 60, TEPI = 0.09;
const MIRIP_MINIMAL = 0.38;  // korelasi -1 sampai 1
const SELISIH_MINIMAL = 0.08;

const titik = [];
for (let b = 0; b < BARIS; b++)
  for (let k = 0; k < KOLOM; k++)
    titik.push([TEPI + (1 - 2 * TEPI) * ((k + 0.5) / KOLOM), TEPI + (1 - 2 * TEPI) * ((b + 0.5) / BARIS)]);

const abu = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

function bakukan(v) {
  let r = 0, s = 0;
  for (const x of v) r += x;
  r /= v.length;
  for (let i = 0; i < v.length; i++) { v[i] -= r; s += v[i] * v[i]; }
  s = Math.sqrt(s) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= s;
  return v;
}

/** Sidik gambar kartu asli. */
export async function sidikGambar(url) {
  const g = new Image();
  g.crossOrigin = 'anonymous';
  g.src = url;
  await g.decode();
  const w = 160, h = Math.round((160 * g.naturalHeight) / g.naturalWidth);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  x.drawImage(g, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  return bakukan(Float32Array.from(titik, ([u, v]) => abu(d, (Math.floor(v * h) * w + Math.floor(u * w)) * 4)));
}

/** Kemiripan isi kartu di gambar kamera (yang posenya diketahui) dengan tiap sidik. */
export function kenali(gambar, pose, proyeksi, [lebar, tinggi], sidik) {
  const { data, width: W, height: H } = gambar, K = proyeksi, M = pose;
  const v = new Float32Array(titik.length);
  let diLuar = 0;
  for (let i = 0; i < titik.length; i++) {
    const x = titik[i][0] * lebar, y = titik[i][1] * tinggi;
    const a = M[0][0] * x + M[0][1] * y + M[0][3], b = M[1][0] * x + M[1][1] * y + M[1][3], c = M[2][0] * x + M[2][1] * y + M[2][3];
    const px = Math.round((K[0][0] * a) / c + K[0][2]), py = Math.round((K[1][1] * b) / c + K[1][2]);
    if (px < 0 || py < 0 || px >= W || py >= H) { diLuar++; continue; }
    v[i] = abu(data, (py * W + px) * 4);
  }
  if (diLuar > titik.length * 0.3) return null;
  bakukan(v);
  const nilai = sidik.map((s) => { let n = 0; if (s) for (let i = 0; i < v.length; i++) n += s[i] * v[i]; return n; });
  const urut = nilai.map((n, i) => [n, i]).sort((p, q) => q[0] - p[0]);
  const yakin = urut[0][0] >= MIRIP_MINIMAL && (urut.length < 2 || urut[0][0] - urut[1][0] >= SELISIH_MINIMAL);
  return { indeks: urut[0][1], nilai, yakin };
}
