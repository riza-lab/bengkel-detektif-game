// Model 3D di atas kartu, dirakit dari bentuk dasar. Lebar kartu = 1 satuan.
import {
  Group, Mesh, Box3, Vector3, Shape, Path, Vector2, BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry,
  PlaneGeometry, LatheGeometry, ExtrudeGeometry, RoundedBoxGeometry, MeshStandardMaterial, MeshBasicMaterial,
  TextureLoader, SRGBColorSpace, DoubleSide, GLTFLoader,
} from '../vendor/ar-lib.js';

const UKURAN = 0.72; // sisi terpanjang model terhadap lebar kartu

const bahan = (warna, roughness = 0.6, metalness = 0, lain = {}) =>
  new MeshStandardMaterial({ color: warna, roughness, metalness, ...lain });

function taruh(induk, geometri, material, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) {
  const m = new Mesh(geometri, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  induk.add(m);
  return m;
}
const tetes = (g, mat, x, y, z, r) => {
  const m = taruh(g, new SphereGeometry(r, 16, 12), mat, [x, y, z]);
  m.scale.y = 1.5;
};

function aki() {
  const g = new Group();
  const badan = bahan(0xc9ced8, 0.45), tutup = bahan(0x2a3040, 0.5), merah = bahan(0xe03427, 0.35), biru = bahan(0x2f80d0, 0.35);
  const kerak = bahan(0xeef6f1, 0.95);
  taruh(g, new RoundedBoxGeometry(1.2, 0.8, 0.68, 4, 0.05), badan);
  taruh(g, new RoundedBoxGeometry(1.26, 0.17, 0.74, 4, 0.04), tutup, [0, 0.45, 0]);
  taruh(g, new RoundedBoxGeometry(1.24, 0.1, 0.72, 4, 0.03), tutup, [0, -0.4, 0]);
  for (const x of [-0.2, 0, 0.2]) taruh(g, new CylinderGeometry(0.055, 0.055, 0.03, 20), bahan(0x454d63, 0.5), [x, 0.55, 0.12]);
  for (const [x, m] of [[-0.44, merah], [0.44, biru]]) {
    taruh(g, new CylinderGeometry(0.11, 0.12, 0.08, 24), m, [x, 0.57, 0.1]);
    taruh(g, new CylinderGeometry(0.06, 0.07, 0.14, 24), bahan(0xb9bec7, 0.3, 0.9), [x, 0.67, 0.1]);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      taruh(g, new SphereGeometry(0.028 + (i % 3) * 0.012, 8, 6), kerak, [x + Math.cos(a) * 0.09, 0.625, 0.1 + Math.sin(a) * 0.09]);
    }
  }
  // Indikator daya di kedua sisi: hanya satu bar yang tersisa
  for (const s of [1, -1]) {
    const f = new Group();
    f.rotation.y = s > 0 ? 0 : Math.PI;
    taruh(f, new RoundedBoxGeometry(0.62, 0.3, 0.02, 3, 0.03), tutup, [0, 0, 0.345]);
    taruh(f, new RoundedBoxGeometry(0.56, 0.24, 0.02, 3, 0.02), bahan(0xf4f6fa, 0.6), [0, 0, 0.352]);
    taruh(f, new BoxGeometry(0.1, 0.18, 0.02), merah, [-0.2, 0, 0.36]);
    taruh(f, new BoxGeometry(0.05, 0.12, 0.02), tutup, [0.335, 0, 0.345]);
    g.add(f);
  }
  return g;
}

function radiator() {
  const g = new Group();
  const logam = bahan(0x9aa3ad, 0.4, 0.75), tangki = bahan(0x39404d, 0.5), cairan = bahan(0x47c94f, 0.15, 0, { emissive: 0x0d3a10 });
  taruh(g, new BoxGeometry(1.16, 0.84, 0.05), bahan(0x565e69, 0.7, 0.3));
  for (let i = 0; i < 15; i++) taruh(g, new BoxGeometry(1.16, 0.02, 0.16), logam, [0, -0.39 + i * 0.0557, 0]);
  for (let i = 0; i < 9; i++) taruh(g, new BoxGeometry(0.025, 0.84, 0.12), logam, [-0.52 + i * 0.13, 0, 0]);
  for (const y of [0.5, -0.5]) taruh(g, new RoundedBoxGeometry(1.3, 0.18, 0.26, 4, 0.06), tangki, [0, y, 0]);
  for (const x of [-0.61, 0.61]) taruh(g, new BoxGeometry(0.05, 0.9, 0.2), logam, [x, 0, 0]);
  taruh(g, new CylinderGeometry(0.1, 0.1, 0.09, 24), bahan(0xd2a137, 0.35, 0.8), [0.1, 0.63, 0]);
  taruh(g, new CylinderGeometry(0.14, 0.14, 0.04, 8), bahan(0xd2a137, 0.35, 0.8), [0.1, 0.69, 0]);
  taruh(g, new CylinderGeometry(0.065, 0.065, 0.2, 20), tangki, [-0.7, 0.48, 0], [0, 0, Math.PI / 2]);
  taruh(g, new CylinderGeometry(0.065, 0.065, 0.2, 20), tangki, [0.7, -0.48, 0], [0, 0, Math.PI / 2]);
  for (const z of [0.1, -0.1]) {
    const s = taruh(g, new SphereGeometry(0.09, 20, 14), cairan, [0.26, -0.13, z]);
    s.scale.set(1.3, 0.9, 0.35);
    taruh(g, new CylinderGeometry(0.028, 0.04, 0.3, 12), cairan, [0.26, -0.29, z]);
  }
  tetes(g, cairan, 0.26, -0.7, 0.05, 0.05);
  tetes(g, cairan, 0.2, -0.85, 0, 0.035);
  return g;
}

function kampasRem() {
  const g = new Group();
  const baja = bahan(0xc3c9d1, 0.35, 0.55), gelap = bahan(0x4a5260, 0.5, 0.6), oranye = bahan(0xef7d1a, 0.45), aus = bahan(0x5b4334, 0.95);
  const cakram = new Shape().absarc(0, 0, 0.6, 0, Math.PI * 2);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2, r = i % 3 === 0 ? 0.52 : i % 3 === 1 ? 0.45 : 0.38;
    cakram.holes.push(new Path().absarc(Math.cos(a) * r, Math.sin(a) * r, 0.02, 0, Math.PI * 2));
  }
  taruh(g, new ExtrudeGeometry(cakram, { depth: 0.07, bevelEnabled: false, curveSegments: 48 }), baja, [0, 0, -0.035]);
  taruh(g, new CylinderGeometry(0.29, 0.29, 0.13, 40), gelap, [0, 0, 0.02], [Math.PI / 2, 0, 0]);
  taruh(g, new CylinderGeometry(0.1, 0.1, 0.17, 28), baja, [0, 0, 0.02], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    taruh(g, new CylinderGeometry(0.03, 0.03, 0.18, 6), baja, [Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0.02], [Math.PI / 2, 0, 0]);
  }
  // Kampas di kedua sisi cakram, tinggal lapisan tipis
  const bentuk = (r1, r2, d) => {
    const s = new Shape();
    s.absarc(0, 0, r2, -0.62, 0.62);
    s.absarc(0, 0, r1, 0.62, -0.62, true);
    return new ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 24 });
  };
  taruh(g, bentuk(0.36, 0.6, 0.025), aus, [0, 0, 0.037]);
  taruh(g, bentuk(0.33, 0.68, 0.07), oranye, [0, 0, 0.062]);
  taruh(g, bentuk(0.36, 0.6, 0.025), aus, [0, 0, -0.062]);
  taruh(g, bentuk(0.33, 0.68, 0.07), oranye, [0, 0, -0.132]);
  taruh(g, bentuk(0.61, 0.7, 0.26), oranye, [0, 0, -0.13]);
  return g;
}

function busi() {
  const g = new Group();
  const keramik = bahan(0xf3efe4, 0.25), baja = bahan(0xa8afb8, 0.3, 0.9), jelaga = bahan(0x1d1a18, 0.95), noda = bahan(0x3a302a, 0.9);
  const putar = (titik, m, seg = 36) => taruh(g, new LatheGeometry(titik.map(([x, y]) => new Vector2(x, y)), seg), m);
  putar([[0, 0.98], [0.05, 0.98], [0.065, 0.95], [0.065, 0.9], [0.045, 0.88], [0.045, 0.84], [0.07, 0.82], [0.07, 0.76]], baja);
  const p = [[0.075, 0.78]];
  for (let i = 0; i < 5; i++) { const y = 0.74 - i * 0.055; p.push([0.105, y], [0.105, y - 0.022], [0.088, y - 0.03], [0.088, y - 0.05]); }
  p.push([0.115, 0.44], [0.125, 0.22]);
  putar(p, keramik);
  putar([[0.126, 0.3], [0.128, 0.22]], noda);
  putar([[0.13, 0.24], [0.17, 0.2], [0.17, 0.14]], baja);
  taruh(g, new CylinderGeometry(0.235, 0.235, 0.17, 6), baja, [0, 0.06, 0]);
  putar([[0.2, -0.025], [0.2, -0.07], [0.15, -0.09], [0.15, -0.12]], baja);
  for (let i = 0; i < 9; i++) taruh(g, new TorusGeometry(0.135, 0.016, 8, 36), i > 5 ? noda : baja, [0, -0.14 - i * 0.038, 0], [Math.PI / 2 + 0.05, 0, 0]);
  taruh(g, new CylinderGeometry(0.13, 0.13, 0.36, 30), baja, [0, -0.29, 0]);
  taruh(g, new CylinderGeometry(0.135, 0.13, 0.05, 30), jelaga, [0, -0.485, 0]);
  taruh(g, new CylinderGeometry(0.06, 0.075, 0.08, 20), jelaga, [0, -0.54, 0]);
  taruh(g, new CylinderGeometry(0.025, 0.025, 0.06, 14), jelaga, [0, -0.6, 0]);
  taruh(g, new BoxGeometry(0.05, 0.2, 0.07), jelaga, [0.115, -0.59, 0]);
  taruh(g, new BoxGeometry(0.17, 0.04, 0.07), jelaga, [0.055, -0.685, 0]);
  for (let i = 0; i < 9; i++) taruh(g, new SphereGeometry(0.02 + (i % 3) * 0.01, 8, 6), jelaga, [Math.cos(i * 2.4) * 0.12, -0.5 - (i % 4) * 0.02, Math.sin(i * 2.4) * 0.12]);
  g.rotation.z = -0.3;
  const luar = new Group();
  luar.add(g);
  return luar;
}

function oli() {
  const g = new Group();
  const jeriken = bahan(0x4b5160, 0.45), label = bahan(0xf0b429, 0.5), minyak = bahan(0x17110c, 0.08, 0.2), tutup = bahan(0x8a4b22, 0.5);
  const s = new Shape();
  s.moveTo(-0.42, -0.6); s.lineTo(0.42, -0.6); s.lineTo(0.42, 0.3); s.lineTo(0.2, 0.52); s.lineTo(-0.42, 0.52); s.closePath();
  const pegangan = new Path();
  pegangan.moveTo(0.05, 0.4); pegangan.lineTo(0.18, 0.4); pegangan.lineTo(0.31, 0.27); pegangan.lineTo(0.31, 0.08); pegangan.lineTo(0.2, 0.08); pegangan.lineTo(0.2, 0.22); pegangan.closePath();
  s.holes.push(pegangan);
  taruh(g, new ExtrudeGeometry(s, { depth: 0.36, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 4 }), jeriken, [0, 0, -0.18]);
  for (const z of [0.225, -0.225]) taruh(g, new RoundedBoxGeometry(0.66, 0.5, 0.012, 3, 0.005), label, [0, -0.27, z]);
  for (const [z, r] of [[0.236, 0], [-0.236, Math.PI]]) {
    const m = taruh(g, new SphereGeometry(0.1, 24, 16), minyak, [0, -0.31, z], [0, r, 0]);
    m.scale.set(1, 1.1, 0.12);
    const n = taruh(g, new CylinderGeometry(0.002, 0.085, 0.16, 24), minyak, [0, -0.17, z]);
    n.scale.z = 0.14;
  }
  taruh(g, new CylinderGeometry(0.11, 0.11, 0.1, 28), jeriken, [-0.24, 0.6, 0]);
  taruh(g, new CylinderGeometry(0.135, 0.135, 0.13, 20), tutup, [-0.24, 0.69, 0]);
  taruh(g, new CylinderGeometry(0.05, 0.07, 0.36, 20), jeriken, [0.44, 0.54, 0], [0, 0, -0.75]);
  taruh(g, new SphereGeometry(0.06, 16, 12), minyak, [0.58, 0.67, 0]);
  taruh(g, new CylinderGeometry(0.022, 0.034, 0.24, 12), minyak, [0.6, 0.54, 0]);
  tetes(g, minyak, 0.61, 0.34, 0, 0.042);
  tetes(g, minyak, 0.59, 0.18, 0, 0.03);
  return g;
}

async function gambarKartu(url) {
  const t = await new TextureLoader().setCrossOrigin('anonymous').loadAsync(url);
  t.colorSpace = SRGBColorSpace;
  const g = new Group();
  taruh(g, new PlaneGeometry(t.image.width / t.image.height, 1), new MeshBasicMaterial({ map: t, side: DoubleSide }));
  return g;
}

const RAKITAN = { aki, radiator, kampas_rem: kampasRem, busi, oli };

/** Model di titik tengah, sisi terpanjang = UKURAN. Kalau GLB gagal dimuat, dipakai gambar kartunya. */
export async function buatModel({ model_jenis: jenis, urlModel, urlFoto }) {
  let isi;
  if (jenis === 'glb' && urlModel) {
    try { isi = (await new GLTFLoader().loadAsync(urlModel)).scene; } catch { /* pakai gambar kartu */ }
  }
  isi ??= RAKITAN[jenis] ? RAKITAN[jenis]() : await gambarKartu(urlFoto);
  const kotak = new Box3().setFromObject(isi);
  const ukuran = kotak.getSize(new Vector3());
  isi.position.sub(kotak.getCenter(new Vector3()));
  const bungkus = new Group();
  bungkus.add(isi);
  bungkus.scale.setScalar(UKURAN / Math.max(ukuran.x, ukuran.y, ukuran.z, 1e-6));
  return bungkus;
}

export function buangModel(akar) {
  akar.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const m of [o.material].flat()) { m.map?.dispose(); m.dispose(); }
  });
}
