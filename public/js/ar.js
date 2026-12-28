// Kamera, pelacakan kartu (MindAR), dan tampilan model 3D (three.js).
import { Controller } from '../vendor/mindar/mindar-image.prod.js';
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Matrix4, Vector3, Quaternion, HemisphereLight, DirectionalLight,
  PMREMGenerator, RoomEnvironment, SRGBColorSpace, ACESFilmicToneMapping, Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture,
} from '../vendor/ar-lib.js';
import { buatModel, buangModel } from './model3d.js';
import { sidikGambar, kenali } from './kenali.js';

const SISI_PENDEK = 480;      // ukuran gambar yang diproses; video tetap tampil tajam
const BINGKAI_PEMANASAN = 3;  // bingkai berturut-turut sebelum model muncul
const BINGKAI_HILANG = 8;     // toleransi sebelum kartu dianggap hilang
const PERIKSA_ULANG = 12;     // tiap berapa bingkai isi kartu diperiksa lagi

export class GalatKamera extends Error {
  constructor(jenis) { super(jenis); this.jenis = jenis; }
}

const bingkaiBerikut = () => new Promise((r) => requestAnimationFrame(r));
const pelan = matchMedia('(prefers-reduced-motion: reduce)');

export class PemindaiKartu {
  /** kartu: [{ id, nama, model_jenis, urlModel, urlFoto }], urutannya sama dengan isi file .mind */
  constructor({ urlMind, kartu, saatKartu }) {
    Object.assign(this, { urlMind, kartu, saatKartu });
    this.aktif = false;
    this.terlihat = -1;
  }

  /** Unduh marker, gambar pembanding, dan model. Boleh dipanggil lebih dulu. */
  siapkan() {
    this.persiapan ??= (async () => {
      const mind = fetch(this.urlMind).then((r) => {
        if (!r.ok) throw new Error('marker');
        return r.arrayBuffer();
      });
      const [buffer, sidik, model] = await Promise.all([
        mind,
        Promise.all(this.kartu.map((k) => sidikGambar(k.urlFoto))),
        Promise.all(this.kartu.map((k) => buatModel(k))),
      ]);
      Object.assign(this, { buffer, sidik, model });
      this._bangunAdegan();
    })().catch((e) => { this.persiapan = null; throw e; });
    return this.persiapan;
  }

  _bangunAdegan() {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.kamera = new PerspectiveCamera();
    this.adegan = new Scene();
    const pmrem = new PMREMGenerator(this.renderer);
    this.adegan.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    pmrem.dispose();
    this.adegan.add(new HemisphereLight(0xffffff, 0xffe2c0, 0.9));
    const lampu = new DirectionalLight(0xffffff, 2);
    lampu.position.set(-0.5, 1, 1.5);
    this.adegan.add(lampu);

    this.jangkar = new Group(); // mengikuti posisi kartu
    this.jangkar.matrixAutoUpdate = false;
    this.jangkar.visible = false;
    this.adegan.add(this.jangkar);
    this.jangkar.add(bayangan());
    this.model.forEach((m) => { m.visible = false; m.userData.skala = m.scale.x; this.jangkar.add(m); });
  }

  async mulai(wadah) {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new GalatKamera('tidak-aman');
    this.berhenti();
    const giliran = (this.giliran = (this.giliran || 0) + 1);
    const batal = () => giliran !== this.giliran;
    let aliran;
    try {
      aliran = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
    } catch (e) {
      throw new GalatKamera({ NotAllowedError: 'ditolak', SecurityError: 'ditolak', NotFoundError: 'tidak-ada', OverconstrainedError: 'tidak-ada' }[e.name] || 'dipakai');
    }
    const lepas = () => aliran.getTracks().forEach((t) => t.stop());
    if (batal()) return lepas();
    this.aliran = aliran;
    const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, autoplay: true, srcObject: aliran });
    video.setAttribute('playsinline', '');
    this.video = video;
    this.wadah = wadah;
    wadah.append(video);
    await video.play().catch(() => {});
    while (!video.videoWidth && !batal()) await bingkaiBerikut();
    try { await this.siapkan(); } catch { this.berhenti(); throw new GalatKamera('aset'); }
    if (batal()) return lepas();

    wadah.append(this.renderer.domElement);
    this._siapkanPelacak();
    this._ukur = () => this._sesuaikan();
    addEventListener('resize', this._ukur);
    video.addEventListener('resize', this._ukur); // HP diputar
    this._sesuaikan();
    this.aktif = true;
    this.renderer.setAnimationLoop((t) => this._gambar(t));
    this._lacak(giliran);
  }

  _siapkanPelacak() {
    const { videoWidth: vw, videoHeight: vh } = this.video;
    const s = SISI_PENDEK / Math.min(vw, vh);
    const w = Math.round((vw * s) / 2) * 2, h = Math.round((vh * s) / 2) * 2;
    if (this.pelacak?.inputWidth === w && this.pelacak.inputHeight === h) return;
    this.pelacak?.dispose();
    this.pelacak = new Controller({ inputWidth: w, inputHeight: h, maxTrack: 1 });
    this.ukuranKartu = this.pelacak.addImageTargetsFromBuffer(this.buffer).dimensions;
    this.kanvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    this.lukis = this.kanvas.getContext('2d', { willReadFrequently: true });
    // Mengubah koordinat piksel kartu menjadi satuan "lebar kartu = 1", titik nol di tengah.
    this.pusat = this.ukuranKartu.map(([kw, kh]) =>
      new Matrix4().compose(new Vector3(kw / 2, kh / 2, 0), new Quaternion(), new Vector3(kw, kw, kw)));
    this.lukis.drawImage(this.video, 0, 0, w, h);
    this.pelacak.dummyRun(this.kanvas);
  }

  async _lacak(giliran) {
    const semua = this.kartu.map((_, i) => i);
    let kini = null; // { i, pose, muncul, hitung, ragu }
    let hilang = 0;
    const jalan = () => this.aktif && giliran === this.giliran;
    while (jalan()) {
      if (this.video.readyState < 2) { await bingkaiBerikut(); continue; }
      const p = this.pelacak;
      this.lukis.drawImage(this.video, 0, 0, this.kanvas.width, this.kanvas.height);
      const masukan = p.inputLoader.loadInput(this.kanvas);
      try {
        if (!kini) {
          const temuan = await this._temukan(p, masukan, semua);
          if (temuan) kini = { ...temuan, muncul: 0, hitung: 0, ragu: 0 };
        }
        if (kini) {
          const pose = await p._trackAndUpdate(masukan, kini.pose, kini.i);
          if (!jalan()) break;
          if (pose) {
            kini.pose = pose;
            if (++kini.hitung % PERIKSA_ULANG === 0) {
              const h = this._cocokkan(kini.pose, kini.i);
              kini.ragu = h && h.indeks === kini.i && h.nilai[kini.i] > 0.35 ? 0 : kini.ragu + 1;
            }
            if (kini.ragu >= 2) kini = null;
          } else kini = null;
        }
      } finally { masukan.dispose(); }
      if (!jalan()) break;

      if (kini) {
        hilang = 0;
        if (this.terlihat === kini.i || ++kini.muncul >= BINGKAI_PEMANASAN) this._tampilkan(kini.i, p.getWorldMatrix(kini.pose, kini.i));
      } else if (this.terlihat !== -1 && ++hilang > BINGKAI_HILANG) this._sembunyikan();
      await bingkaiBerikut();
    }
  }

  async _temukan(p, masukan, semua) {
    const { featurePoints } = p.cropDetector.detectMoving(masukan);
    const awal = await p._workerMatch(featurePoints, semua);
    if (awal.targetIndex === -1) return null;
    const urutan = [awal.targetIndex, ...semua.filter((i) => i !== awal.targetIndex)];
    for (const i of urutan) {
      const kasar = i === awal.targetIndex ? awal.modelViewTransform : (await p._workerMatch(featurePoints, [i])).modelViewTransform;
      if (!kasar) continue;
      const pose = (await p._trackAndUpdate(masukan, kasar, i)) || kasar; // posisi dihaluskan supaya perbandingannya tepat
      const h = this._cocokkan(pose, i);
      if (!h?.yakin) continue;
      if (h.indeks === i) return { i, pose };
      const benar = (await p._workerMatch(featurePoints, [h.indeks])).modelViewTransform;
      const cek = benar && this._cocokkan(benar, h.indeks);
      if (cek?.yakin && cek.indeks === h.indeks) return { i: h.indeks, pose: benar };
      const [a, b] = [this.ukuranKartu[i], this.ukuranKartu[h.indeks]];
      if (a[0] === b[0] && a[1] === b[1]) return { i: h.indeks, pose };
    }
    return null;
  }

  _cocokkan(pose, i) {
    const gambar = this.lukis.getImageData(0, 0, this.kanvas.width, this.kanvas.height);
    return kenali(gambar, pose, this.pelacak.projectionTransform, this.ukuranKartu[i], this.sidik);
  }

  _tampilkan(i, matriks) {
    const baru = this.terlihat !== i;
    const m = new Matrix4().fromArray(matriks).multiply(this.pusat[i]);
    if (baru || !this.sasaran) this.jangkar.matrix.copy(m);
    this.sasaran = m;
    if (!baru) return;
    this.terlihat = i;
    this.model.forEach((x, j) => { x.visible = j === i; });
    this.munculPada = performance.now();
    this.jangkar.visible = true;
    this.saatKartu(this.kartu[i]);
  }

  _sembunyikan() {
    if (this.terlihat === -1) return;
    this.terlihat = -1;
    this.sasaran = null;
    if (this.jangkar) this.jangkar.visible = false;
    this.saatKartu(null);
  }

  _gambar(t) {
    if (this.sasaran) {
      // Halus saat kartu diam, cepat menyusul saat kartu bergerak.
      const a = this.jangkar.matrix.elements, b = this.sasaran.elements;
      const jauh = Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]) / Math.abs(b[14] || 1);
      const k = Math.min(1, 0.18 + jauh * 25);
      for (let i = 0; i < 16; i++) a[i] += (b[i] - a[i]) * k;
      this.jangkar.matrixWorldNeedsUpdate = true;
      const m = this.model[this.terlihat], u = Math.min(1, (performance.now() - this.munculPada) / 400);
      m.scale.setScalar(m.userData.skala * (pelan.matches ? 1 : u * u * (3 - 2 * u)));
      m.rotation.y = pelan.matches ? 0.5 : (t / 1000) * 0.9;
      m.position.set(0, 0.1 + (pelan.matches ? 0 : Math.sin(t / 650) * 0.025), 0.45);
    }
    this.renderer.render(this.adegan, this.kamera);
  }

  _sesuaikan() {
    const { wadah, video, pelacak } = this;
    if (!video?.videoWidth || !pelacak) return;
    if (video.videoWidth > video.videoHeight !== pelacak.inputWidth > pelacak.inputHeight) this._siapkanPelacak();
    const W = wadah.clientWidth, H = wadah.clientHeight;
    const proy = this.pelacak.getProjectionMatrix();
    const tinggiVideo = Math.max(H, (W * video.videoHeight) / video.videoWidth); // object-fit: cover
    this.kamera.fov = (2 * Math.atan(((1 / proy[5]) * H) / tinggiVideo) * 180) / Math.PI;
    this.kamera.aspect = W / H;
    this.kamera.near = proy[14] / (proy[10] - 1);
    this.kamera.far = proy[14] / (proy[10] + 1);
    this.kamera.updateProjectionMatrix();
    this.renderer.setSize(W, H);
  }

  /** Matikan kamera. Marker dan model tetap siap untuk kasus berikutnya. */
  berhenti() {
    this.giliran = (this.giliran || 0) + 1;
    this.aktif = false;
    this.renderer?.setAnimationLoop(null);
    this.aliran?.getTracks().forEach((t) => t.stop());
    this.video?.remove();
    this.renderer?.domElement.remove();
    removeEventListener('resize', this._ukur);
    this.aliran = this.video = null;
    this._sembunyikan();
  }

  /** Lepaskan semua memori. */
  buang() {
    this.berhenti();
    this.pelacak?.dispose();
    this.model?.forEach(buangModel);
    this.adegan?.environment?.dispose();
    this.renderer?.dispose();
    this.pelacak = this.persiapan = this.renderer = null;
  }
}

function bayangan() {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(15,12,40,.5)');
  g.addColorStop(1, 'rgba(15,12,40,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const m = new Mesh(new PlaneGeometry(0.95, 0.95), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
  m.position.set(0, 0.05, 0.01);
  return m;
}
