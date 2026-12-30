/**
 * Tempahan Fasiliti: API Google Apps Script. Data disimpan dalam Google Sheet yang mengandungi skrip ini.
 * Semua penulisan melalui LockService, jadi dua tempahan serentak tidak boleh mengambil slot yang sama.
 */
const ZON = 'Asia/Kuala_Lumpur';
const HELAIAN = {
  Fasiliti: ['ID', 'Nama', 'Lokasi', 'Kapasiti', 'Buka', 'Tutup', 'Nama PIC', 'Telefon PIC', 'Status'],
  PIC: ['ID', 'Nama', 'Telefon', 'E-mel'],
  Skrin: ['ID', 'Nama', 'ID Fasiliti Disorok'],
  Tempahan: ['ID', 'ID Fasiliti', 'Fasiliti', 'Tarikh', 'Mula', 'Tamat', 'Tujuan', 'Nama Pemohon', 'Telefon', 'Status', 'Dibuat', 'Dikemas kini', 'Kod', 'Catatan', 'Tarikh Tamat', 'E-mel']
};
const VERSI = 13;
const HALAMAN = 'https://mrsmarau200-hue.github.io/eFasiliti/'; // pautan dalam e-mel kepada PIC
const HAD_HARI = 14; // tempoh paling panjang bagi satu permohonan
const TEMPOH_ADMIN = 12 * 36e5;
const KATA_MIN = 12;
const KOD_LUPA = { minit: 10, cubaan: 10, had: 5 }; // paling banyak 5 kod dalam 6 jam

/* ---------- Menu dan persediaan ---------- */

/** Jalankan sekali dalam Apps Script (Run). Meminta semua kebenaran yang belum diberi, kemudian menghantar e-mel ujian kepada pemilik. */
function benarkanEmel() {
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  sediakan();
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: 'Ujian e-mel eFasiliti', body: 'E-mel eFasiliti sudah berfungsi.\n\n' + HALAMAN, name: 'eFasiliti MRSM Arau' });
  PropertiesService.getScriptProperties().deleteProperty('emelGagal');
  console.log('Berjaya. Semak e-mel anda, termasuk folder Spam.');
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Tempahan')
    .addItem('Sediakan helaian', 'sediakan')
    .addItem('Benarkan dan uji e-mel', 'benarkanEmel')
    .addItem('Tetapkan kata laluan admin', 'tetapkanKataAdmin')
    .addToUi();
}

function sediakan() {
  const buku = SpreadsheetApp.getActive();
  Object.keys(HELAIAN).forEach(function (nama) { siapkan_(buku, nama); });
}
function siapkan_(buku, nama) {
  const h = buku.getSheetByName(nama) || buku.insertSheet(nama), kepala = HELAIAN[nama];
  h.getRange(1, 1, h.getMaxRows(), kepala.length).setNumberFormat('@');
  h.getRange(1, 1, 1, kepala.length).setValues([kepala]).setFontWeight('bold');
  h.setFrozenRows(1);
}

function tetapkanKataAdmin() { tetapkan_('admin', 'Kata laluan admin baharu (sekurang-kurangnya ' + KATA_MIN + ' aksara)', KATA_MIN); }

function tetapkan_(jenis, soalan, panjang) {
  const ui = SpreadsheetApp.getUi(), r = ui.prompt(soalan, ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const kata = r.getResponseText().trim();
  if (kata.length < panjang) { ui.alert('Terlalu pendek. Tiada perubahan dibuat.'); return; }
  simpanKata_(jenis, kata);
  ui.alert('Disimpan. Semua log masuk ' + jenis + ' yang lama tidak lagi sah.');
}

function simpanKata_(jenis, kata) {
  const garam = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperty('kata_' + jenis, garam + ':' + cincang_(garam, kata));
}

/* ---------- API ---------- */

function doGet() { return balas_({ ok: true, mesej: 'API Tempahan Fasiliti aktif' }); }

function doPost(e) {
  try {
    const p = JSON.parse(e.postData.contents);
    if (p.aksi === 'masuk') return balas_(masuk_(p));
    if (p.aksi === 'lupa') return balas_(lupa_());
    if (p.aksi === 'tetapKata') return balas_(kunci_(function () { return tetapKata_(p); }));
    if (p.aksi === 'kodPic') return balas_(kodPic_(p));
    if (p.aksi === 'masukPic') return balas_(kunci_(function () { return masukPic_(p); }));
    if (p.aksi === 'tetapKataPic') return balas_(kunci_(function () { return tetapKataPic_(p); }));
    // Tempahan terbuka tanpa log masuk. Token hanya untuk admin dan PIC.
    const sesi = p.token ? sesi_(p.token) : null, admin = !!sesi && sesi.jenis === 'admin';
    if (p.token && !sesi) return balas_({ ok: false, ralat: 'token' });
    switch (p.aksi) {
      case 'data': return balas_(data_(p, sesi));
      case 'tempah': return balas_(maklum_(kunci_(function () { return tempah_(p, sesi); })));
      case 'batal': return balas_(maklum_(kunci_(function () { return batal_(p, sesi); })));
      case 'status': return balas_(sesi ? maklum_(kunci_(function () { return tukarStatus_(p, sesi); })) : { ok: false, ralat: 'kebenaran' });
      case 'fasiliti': return balas_(admin ? kunci_(function () { return simpanFasiliti_(p); }) : { ok: false, ralat: 'kebenaran' });
      case 'padamFasiliti': return balas_(admin ? kunci_(function () { return padamFasiliti_(p); }) : { ok: false, ralat: 'kebenaran' });
      case 'pic': return balas_(admin ? kunci_(function () { return simpanPic_(p); }) : { ok: false, ralat: 'kebenaran' });
      case 'padamPic': return balas_(admin ? kunci_(function () { return padamPic_(p); }) : { ok: false, ralat: 'kebenaran' });
      case 'skrin': return balas_(admin ? kunci_(function () { return simpanSkrin_(p); }) : { ok: false, ralat: 'kebenaran' });
      case 'padamSkrin': return balas_(admin ? kunci_(function () { return padamSkrin_(p); }) : { ok: false, ralat: 'kebenaran' });
      case 'staf': return balas_(admin ? staf_() : { ok: false, ralat: 'kebenaran' });
      case 'ujiEmel': return balas_(admin ? ujiEmel_(p) : { ok: false, ralat: 'kebenaran' });
    }
    return balas_({ ok: false, ralat: 'aksi' });
  } catch (x) {
    console.error(x);
    return balas_({ ok: false, ralat: 'pelayan' });
  }
}

function balas_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function kunci_(kerja) {
  const k = LockService.getScriptLock();
  if (!k.tryLock(20000)) return { ok: false, ralat: 'sibuk' };
  try {
    const r = kerja();
    SpreadsheetApp.flush(); // pastikan data tertulis sebelum kunci dilepaskan
    return r;
  } finally { k.releaseLock(); }
}

/* ---------- Log masuk ---------- */

function hex_(b) { return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join(''); }
function cincang_(garam, kata) {
  let h = garam + kata;
  for (let i = 0; i < 200; i++) h = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, garam + h, Utilities.Charset.UTF_8));
  return h;
}
function tanda_(jenis, tamat) {
  // Hash kata laluan ialah sebahagian kunci: menukarnya membatalkan semua token lama.
  const s = PropertiesService.getScriptProperties();
  let r = s.getProperty('rahsia');
  if (!r) { r = Utilities.getUuid() + Utilities.getUuid(); s.setProperty('rahsia', r); }
  return hex_(Utilities.computeHmacSha256Signature(jenis + '.' + tamat, r + s.getProperty('kata_' + jenis)));
}
function masuk_(p) {
  const jenis = 'admin', c = CacheService.getScriptCache(), kk = 'gagal_' + jenis;
  const simpanan = PropertiesService.getScriptProperties().getProperty('kata_' + jenis);
  if (!simpanan) return { ok: false, ralat: 'belum' };
  const gagal = Number(c.get(kk) || 0);
  if (gagal >= 20) return { ok: false, ralat: 'dikunci' };
  const b = simpanan.split(':');
  if (cincang_(b[0], String(p.kata || '').trim().slice(0, 200)) !== b[1]) {
    c.put(kk, String(gagal + 1), 600);
    return { ok: false, ralat: 'kata' };
  }
  return tokenBaharu_();
}
/** Hantar kod sekali guna ke e-mel akaun Google pemilik skrip. Alamat itu tidak pernah dihantar ke halaman. */
function lupa_() {
  const c = CacheService.getScriptCache();
  const r = kunci_(function () {
    if (c.get('lupa')) return { ok: true, sudah: true }; // kod sebelum ini masih sah
    const n = Number(c.get('lupa_had') || 0);
    if (n >= KOD_LUPA.had) return { ok: false, ralat: 'had' };
    const kod = kod_(), garam = Utilities.getUuid();
    c.put('lupa_had', String(n + 1), 21600);
    c.put('lupa_cuba', '0', KOD_LUPA.minit * 60);
    c.put('lupa', garam + ':' + cincang_(garam, kod), KOD_LUPA.minit * 60);
    return { ok: true, kod_: kod };
  });
  const kod = r.kod_;
  delete r.kod_;
  if (!kod) return r;
  let kepada = '';
  try { kepada = Session.getEffectiveUser().getEmail(); } catch (x) { console.error(x); }
  if (kepada && hantarEmel_(kepada, 'Kod kata laluan admin eFasiliti', 'Kod anda: ' + kod + '\n\nMasukkan kod ini di halaman admin eFasiliti untuk menetapkan kata laluan baharu. Kod sah selama ' + KOD_LUPA.minit + ' minit dan boleh digunakan sekali sahaja.\n\nJika anda tidak meminta kod ini, abaikan e-mel ini. Kata laluan anda tidak berubah. Jangan beri kod ini kepada sesiapa.')) return r;
  c.remove('lupa');
  return { ok: false, ralat: 'emelGagal' };
}
function tetapKata_(p) {
  const c = CacheService.getScriptCache(), simpanan = c.get('lupa'), kata = String(p.kata || '').trim();
  if (!simpanan) return { ok: false, ralat: 'kodTamat' };
  if (kata.length < KATA_MIN || kata.length > 200) return { ok: false, ralat: 'pendek' };
  const cuba = Number(c.get('lupa_cuba') || 0) + 1, b = simpanan.split(':');
  if (cincang_(b[0], String(p.kod || '').trim().toUpperCase().slice(0, 20)) !== b[1]) {
    if (cuba >= KOD_LUPA.cubaan) { c.remove('lupa'); return { ok: false, ralat: 'kodTamat' }; }
    c.put('lupa_cuba', String(cuba), KOD_LUPA.minit * 60);
    return { ok: false, ralat: 'kodSalah' };
  }
  simpanKata_('admin', kata);
  c.remove('lupa');
  c.remove('gagal_admin');
  return tokenBaharu_();
}
function tokenBaharu_() {
  const tamat = Date.now() + TEMPOH_ADMIN;
  return { ok: true, token: 'admin.' + tamat + '.' + tanda_('admin', tamat) };
}

/* Log masuk PIC: e-mel dan kata laluan sendiri, ditetapkan dengan kod sekali guna ke e-mel yang didaftarkan admin. PIC hanya boleh mengurus tempahan di tempat jagaannya. */
function kodPic_(p) {
  const c = CacheService.getScriptCache(), emel = teks_(p.emel, 120);
  if (!sahEmel_(emel)) return { ok: false, ralat: 'emel' };
  const r = kunci_(function () {
    const d = picEmel_(emel), kk = d && 'pic_' + d.id;
    if (!d || c.get(kk)) return { ok: true };
    const n = Number(c.get(kk + '_had') || 0);
    if (n >= KOD_LUPA.had) return { ok: true };
    const kod = kod_(), garam = Utilities.getUuid();
    c.put(kk + '_had', String(n + 1), 21600);
    c.put(kk + '_cuba', '0', KOD_LUPA.minit * 60);
    c.put(kk, garam + ':' + cincang_(garam, kod), KOD_LUPA.minit * 60);
    return { ok: true, d: d, kod: kod };
  });
  if (!r.ok) return r;
  if (r.kod && !hantarEmel_(r.d.emel, 'Kod kata laluan PIC eFasiliti', 'Salam ' + r.d.nama + ',\n\nKod anda: ' + r.kod + '\n\nMasukkan kod ini di halaman eFasiliti untuk menetapkan kata laluan baharu. Selepas itu, guna e-mel dan kata laluan untuk mengurus tempahan di tempat jagaan anda. Kod sah selama ' + KOD_LUPA.minit + ' minit dan boleh digunakan sekali sahaja.\n\nJika anda tidak meminta kod ini, abaikan e-mel ini.')) c.remove('pic_' + r.d.id);
  return { ok: true }; // jawapan sentiasa sama supaya e-mel PIC tidak boleh diteka
}
function tetapKataPic_(p) {
  const c = CacheService.getScriptCache(), kata = String(p.kata || '').trim(), d = picEmel_(teks_(p.emel, 120)), kk = d && 'pic_' + d.id, simpanan = d && c.get(kk);
  if (kata.length < KATA_MIN || kata.length > 200) return { ok: false, ralat: 'pendek' };
  if (!simpanan) return { ok: false, ralat: 'kodSalah' };
  const cuba = Number(c.get(kk + '_cuba') || 0) + 1, b = simpanan.split(':');
  if (cincang_(b[0], String(p.kod || '').trim().toUpperCase().slice(0, 20)) !== b[1]) {
    if (cuba >= KOD_LUPA.cubaan) c.remove(kk); else c.put(kk + '_cuba', String(cuba), KOD_LUPA.minit * 60);
    return { ok: false, ralat: 'kodSalah' };
  }
  simpanKata_(jenisPic_(d.emel), kata);
  c.remove(kk);
  c.remove('gagal_' + kk);
  return tokenPic_(d);
}
/** Jawapan sama bagi e-mel yang tidak dikenali, kata laluan yang belum ditetapkan dan kata laluan yang salah. */
function masukPic_(p) {
  const c = CacheService.getScriptCache(), d = picEmel_(teks_(p.emel, 120)), kk = d && 'gagal_pic_' + d.id, gagal = d ? Number(c.get(kk) || 0) : 0;
  if (gagal >= 20) return { ok: false, ralat: 'dikunci' };
  const b = String(d && PropertiesService.getScriptProperties().getProperty('kata_' + jenisPic_(d.emel)) || '-:-').split(':');
  if (cincang_(b[0], String(p.kata || '').trim().slice(0, 200)) !== b[1]) {
    if (d) c.put(kk, String(gagal + 1), 600);
    return { ok: false, ralat: 'kataPic' };
  }
  return tokenPic_(d);
}
function tokenPic_(d) {
  const tamat = Date.now() + TEMPOH_ADMIN;
  return { ok: true, token: 'pic:' + d.id + '.' + tamat + '.' + tandaPic_(d, tamat) };
}
function jenisPic_(emel) { return 'pic_' + emel.toLowerCase(); }
/** Kata laluan dibuang apabila tiada lagi PIC yang menggunakan e-mel itu. */
function buangKataPic_(emel) {
  if (emel && !picEmel_(emel)) PropertiesService.getScriptProperties().deleteProperty('kata_' + jenisPic_(emel));
}
function picEmel_(emel) { return emel && direktori_().filter(function (d) { return sahEmel_(d.emel) && samaNama_(d.emel, emel); })[0]; }
/** E-mel dan hash kata laluan ialah sebahagian tandatangan: menukar salah satunya, atau membuang PIC, menamatkan sesinya. */
function tandaPic_(d, tamat) { return tanda_(jenisPic_(d.emel), d.id + '|' + d.emel.toLowerCase() + '|' + tamat); }
/** { jenis: 'admin' } atau { jenis: 'pic', nama, tempat: [ID fasiliti] }, atau null jika token tidak sah. */
function sesi_(t) {
  if (semakToken_(t)) return { jenis: 'admin' };
  const m = /^pic:(.+)\.(\d+)\.([0-9a-f]+)$/.exec(String(t));
  if (!m || !(Number(m[2]) > Date.now())) return null;
  const dir = direktori_(), d = dir.filter(function (x) { return x.id === m[1]; })[0];
  if (!d || !sahEmel_(d.emel) || tandaPic_(d, m[2]) !== m[3]) return null;
  const nama = dir.filter(function (x) { return samaNama_(x.emel, d.emel); }).map(function (x) { return x.nama; });
  return { jenis: 'pic', nama: d.nama, tempat: fasiliti_().filter(function (f) {
    return pecah_(f.pic).some(function (n) { return n && nama.some(function (x) { return samaNama_(x, n); }); });
  }).map(function (f) { return f.id; }) };
}
function urus_(sesi, fid) { return !!sesi && (sesi.jenis === 'admin' || sesi.tempat.indexOf(fid) >= 0); }
function semakToken_(t) {
  const b = String(t || '').split('.');
  if (b.length !== 3 || b[0] !== 'admin' || !(Number(b[1]) > Date.now())) return null;
  if (!PropertiesService.getScriptProperties().getProperty('kata_admin')) return null;
  return tanda_('admin', b[1]) === b[2] ? 'admin' : null;
}

/* ---------- Baca helaian ---------- */

function helaian_(nama) {
  const h = SpreadsheetApp.getActive().getSheetByName(nama);
  if (!h) throw new Error('Helaian ' + nama + ' tiada. Jalankan menu Tempahan > Sediakan helaian.');
  return h;
}
function baris_(nama) {
  const h = helaian_(nama), n = h.getLastRow() - 1;
  if (n < 1) return [];
  return h.getRange(2, 1, n, HELAIAN[nama].length).getDisplayValues()
    .map(function (v, i) { return { v: v.map(function (x) { return x.trim(); }), baris: i + 2 }; });
}
/** "14:30", "2.30 petang" atau "2:30 PM" kepada minit. */
function minit_(s) {
  const m = /^(\d{1,2})(?:[:.](\d{2}))?(?::\d{2})?\s*(am|pm|pagi|tgh hari|tengah hari|petang|malam)?$/i.exec(s);
  if (!m) return null;
  let j = Number(m[1]);
  const p = (m[3] || '').toLowerCase();
  if (p === 'am' || p === 'pagi') { if (j === 12) j = 0; } else if (p && j < 12) j += 12;
  const t = j * 60 + Number(m[2] || 0);
  return t <= 1440 && Number(m[2] || 0) < 60 ? t : null;
}
/** "2026-12-31" atau "31/12/2026" kepada yyyy-MM-dd, atau null. */
function tarikh_(s) {
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s), a;
  if (m) a = [+m[1], +m[2], +m[3]];
  else { m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s); if (!m) return null; a = [+m[3], +m[2], +m[1]]; }
  const d = new Date(Date.UTC(a[0], a[1] - 1, a[2]));
  if (d.getUTCMonth() !== a[1] - 1 || d.getUTCDate() !== a[2]) return null;
  return a[0] + '-' + dua_(a[1]) + '-' + dua_(a[2]);
}
function dua_(n) { return ('0' + n).slice(-2); }
function jam_(m) { return dua_(Math.floor(m / 60)) + ':' + dua_(m % 60); }

/** Beberapa PIC diasingkan dengan tanda ; dan telefon mengikut susunan nama yang sama. */
function pecah_(s) { return String(s || '').split(';').map(function (x) { return x.trim(); }); }
/** Direktori PIC daripada helaian PIC. Fasiliti merujuk PIC melalui nama, jadi Sheet masih mudah dibaca dan diubah terus. */
function direktori_() {
  if (!SpreadsheetApp.getActive().getSheetByName('PIC')) return [];
  return baris_('PIC').filter(function (r) { return r.v[1]; }).map(function (r) {
    return { id: r.v[0] || 'baris' + r.baris, nama: r.v[1], tel: r.v[2], emel: r.v[3], baris: r.baris };
  });
}
function samaNama_(a, b) { return a.toLowerCase() === b.toLowerCase(); }
function cariPic_(dir, nama) { return dir.filter(function (d) { return samaNama_(d.nama, nama); })[0]; }
/** Semua PIC, termasuk nama yang hanya ditulis dalam helaian Fasiliti. */
function semuaPic_(fas) {
  const l = direktori_();
  fas.forEach(function (f) {
    const tel = pecah_(f.picTel);
    pecah_(f.pic).forEach(function (n, i) { if (n && !cariPic_(l, n)) l.push({ id: 'n:' + n, nama: n, tel: tel[i] || '', emel: '' }); });
  });
  return l;
}
function fasiliti_() {
  const dir = direktori_();
  return baris_('Fasiliti').filter(function (r) { return r.v[1]; }).map(function (r) {
    const v = r.v, buka = minit_(v[4]), tutup = minit_(v[5]), tel = pecah_(v[7]);
    const telPic = pecah_(v[6]).map(function (n, i) { const d = n && cariPic_(dir, n); return d ? d.tel : tel[i] || ''; });
    return {
      id: v[0] || 'baris' + r.baris, nama: v[1], lokasi: v[2], kapasiti: Number(v[3]) || null,
      buka: buka === null ? 480 : buka, tutup: tutup === null ? 1320 : tutup, pic: v[6], picTel: telPic.join('') ? telPic.join('; ') : '',
      tutupSementara: /^tutup/i.test(v[8]), baris: r.baris
    };
  });
}
function tempahan_(fas) {
  const ikutNama = {};
  fas.forEach(function (f) { ikutNama[f.nama.toLowerCase()] = f.id; });
  return baris_('Tempahan').filter(function (r) { return r.v.join('') && !/^batal/i.test(r.v[9]); }).map(function (r) {
    const v = r.v;
    return {
      id: v[0] || 'baris' + r.baris, fid: v[1] || ikutNama[v[2].toLowerCase()] || '', tarikh: tarikh_(v[3]), tarikhTamat: tarikh_(v[14] || v[3]),
      mula: minit_(v[4]), tamat: minit_(v[5]), tujuan: v[6], nama: v[7], tel: v[8], status: status_(v[9]), dibuat: v[10], kod: v[12], catatan: v[13], emel: v[15], baris: r.baris
    };
  });
}
/** Hanya "Diluluskan" dan "Ditolak" dikenali; selain itu permohonan masih menunggu. */
function status_(s) { return /^(di)?(lulus|sah)/i.test(s) ? 'Diluluskan' : /^(di)?tolak/i.test(s) ? 'Ditolak' : 'Menunggu'; }
function rosak_(b) { return !b.fid || !b.tarikh || !b.tarikhTamat || b.tarikhTamat < b.tarikh || b.mula === null || b.tamat === null || b.tamat <= b.mula; }

/* ---------- Tindakan ---------- */

function data_(p, sesi) {
  const admin = !!sesi && sesi.jenis === 'admin';
  const kini = Utilities.formatDate(new Date(), ZON, 'yyyy-MM-dd'), t = tarikh_(String(p.tarikh || '')), fas = fasiliti_(), semua = tempahan_(fas), wujud = {};
  fas.forEach(function (f) { wujud[f.id] = true; });
  // Dashboard PIC meminta tempat jagaannya sahaja. Borang awam masih perlukan jadual semua tempat.
  const nampak = function (fid) { return !p.jagaan || urus_(sesi, fid); };
  const awal = t ? t.slice(0, 8) + '01' : kini, dari = awal < kini ? awal : kini; // kalendar perlukan seluruh bulan yang dibuka
  return {
    ok: true, admin: admin, sesi: sesi || undefined, hari: kini, versi: VERSI,
    fasiliti: fas.filter(function (f) { return nampak(f.id); }).map(function (f) { const c = Object.assign({}, f); delete c.baris; return c; }),
    tempahan: semua.filter(function (b) { return !rosak_(b) && wujud[b.fid] && nampak(b.fid) && b.tarikhTamat >= dari; })
      .map(function (b) { const c = Object.assign({}, b); delete c.baris; delete c.kod; delete c.dibuat; if (!urus_(sesi, b.fid)) { delete c.tel; delete c.emel; } return c; }),
    skrin: skrin_(wujud).map(function (s) { return { id: s.id, nama: s.nama, sorok: s.sorok }; }),
    rosak: admin ? semua.filter(function (b) { return b.status !== 'Ditolak' && (rosak_(b) || (!wujud[b.fid] && b.tarikhTamat >= kini)); }).map(function (b) { return b.baris; }) : [],
    pic: admin ? semuaPic_(fas).map(function (d) { return { id: d.id, nama: d.nama, tel: d.tel, emel: d.emel }; }) : undefined,
    emelGagal: admin ? PropertiesService.getScriptProperties().getProperty('emelGagal') || '' : undefined
  };
}

/** Permohonan yang menunggu atau diluluskan memegang slot; yang ditolak tidak. Tempahan beberapa hari menggunakan masa yang sama pada setiap hari, jadi pertindihan berlaku jika julat tarikh DAN julat masa bertembung. */
function cariTindih_(senarai, b, kecuali) {
  return senarai.filter(function (x) {
    return x.id !== kecuali && x.status !== 'Ditolak' && !rosak_(x) && x.fid === b.fid && x.tarikh <= b.tarikhTamat && b.tarikh <= x.tarikhTamat && b.mula < x.tamat && x.mula < b.tamat;
  })[0];
}

function tempah_(p, sesi) {
  const fas = fasiliti_(), senarai = tempahan_(fas), m = p.b || {};
  const b = {
    fid: String(m.fid || ''), tarikh: tarikh_(String(m.tarikh || '')), tarikhTamat: tarikh_(String(m.tarikhTamat || m.tarikh || '')), mula: Number(m.mula), tamat: Number(m.tamat),
    tujuan: teks_(m.tujuan, 100), nama: teks_(m.nama, 80), tel: teks_(m.tel, 20), catatan: teks_(m.catatan, 300), emel: teks_(m.emel, 120)
  };
  let lama = null, urus = false, oleh = '';
  if (p.id) {
    lama = senarai.filter(function (x) { return x.id === p.id; })[0];
    if (!lama) return { ok: false, ralat: 'tiada' };
    if (!boleh_(lama, p, sesi)) return { ok: false, ralat: 'kebenaran' };
    urus = urus_(sesi, lama.fid);
    oleh = oleh_(lama, p, sesi);
    if (!b.emel) b.emel = lama.emel;
    if (!b.tel) b.tel = lama.tel; // telefon dan e-mel tidak dihantar ke halaman awam, jadi kekalkan yang lama
  }
  const f = fas.filter(function (x) { return x.id === b.fid; })[0];
  if (!f || !b.tarikh || !b.tarikhTamat || b.tarikhTamat < b.tarikh || (Date.parse(b.tarikhTamat) - Date.parse(b.tarikh)) / 864e5 >= HAD_HARI || !b.tujuan || !b.nama || (!lama && !b.tel) || b.mula % 30 !== 0 || b.tamat % 30 !== 0 || !(b.tamat > b.mula)) return { ok: false, ralat: 'input' };
  if (b.emel && !sahEmel_(b.emel)) return { ok: false, ralat: 'emel' };
  if ((f.tutupSementara && !(lama && lama.fid === f.id)) || b.mula < f.buka || b.tamat > f.tutup) return { ok: false, ralat: 'tutup' };
  const kini = Utilities.formatDate(new Date(), ZON, 'yyyy-MM-dd HH:mm');
  if (b.tarikh + ' ' + jam_(b.mula) < kini) return { ok: false, ralat: 'lepas' };
  const k = cariTindih_(senarai, b, lama && lama.id);
  if (k) return { ok: false, ralat: 'bertindih', dengan: { tujuan: k.tujuan, tarikh: k.tarikh, tarikhTamat: k.tarikhTamat, mula: k.mula, tamat: k.tamat, status: k.status } };

  // Pindaan oleh pemohon perlu diluluskan semula. Begitu juga jika PIC memindahkan tempahan ke tempat yang bukan jagaannya.
  const status = urus && urus_(sesi, f.id) && lama.status === 'Diluluskan' ? 'Diluluskan' : 'Menunggu';
  const id = lama ? lama.id : 'T' + Utilities.getUuid().slice(0, 13), kod = lama ? lama.kod : kod_();
  tulis_('Tempahan', lama && lama.baris, [id, f.id, f.nama, b.tarikh, jam_(b.mula), jam_(b.tamat), b.tujuan, b.nama, b.tel, status, lama ? lama.dibuat : kini, kini, kod, b.catatan, b.tarikhTamat, b.emel]);
  const e = [{ jenis: lama ? 'Pindaan tempahan' : 'Tempahan baharu', b: b, f: f, status: status, kod: kod, oleh: oleh, sebab: oleh && teks_(p.sebab, 300), asal: lama && { b: lama, f: fas.filter(function (x) { return x.id === lama.fid; })[0] } }];
  if (lama && lama.fid !== f.id) { const g = fas.filter(function (x) { return x.id === lama.fid; })[0]; if (g) e.push({ jenis: 'Tempahan dipindahkan ke tempat lain', b: lama, f: g, status: 'Batal', oleh: oleh, sebab: e[0].sebab, untuk: 'pic' }); }
  return { ok: true, id: id, kod: oleh ? undefined : kod, status: status, emel_: e };
}

/** Admin meluluskan semua tempat; PIC meluluskan tempat jagaannya sahaja. */
function tukarStatus_(p, sesi) {
  const fas = fasiliti_(), senarai = tempahan_(fas), b = senarai.filter(function (x) { return x.id === p.id; })[0];
  if (!b) return { ok: false, ralat: 'tiada' };
  if (!urus_(sesi, b.fid) || (sesi.jenis !== 'admin' && p.status !== 'Diluluskan')) return { ok: false, ralat: 'kebenaran' };
  if (['Menunggu', 'Diluluskan', 'Ditolak'].indexOf(p.status) < 0) return { ok: false, ralat: 'input' };
  if (p.status !== 'Ditolak') {
    if (rosak_(b)) return { ok: false, ralat: 'input' };
    const k = cariTindih_(senarai, b, b.id); // slot mungkin sudah diambil selepas permohonan ini ditolak
    if (k) return { ok: false, ralat: 'bertindih', dengan: { tujuan: k.tujuan, tarikh: k.tarikh, tarikhTamat: k.tarikhTamat, mula: k.mula, tamat: k.tamat, status: k.status } };
  }
  setStatus_(b.baris, p.status);
  const f = fas.filter(function (x) { return x.id === b.fid; })[0];
  // Keputusan dihantar kepada pemohon sahaja.
  return { ok: true, emel_: f && !rosak_(b) && p.status !== b.status && p.status !== 'Menunggu' ? [{ jenis: 'Tempahan ' + p.status.toLowerCase(), b: b, f: f, status: p.status, sebab: teks_(p.sebab, 300), kod: p.status === 'Diluluskan' ? b.kod : '', untuk: 'pemohon' }] : [] };
}
function setStatus_(baris, status) {
  const h = helaian_('Tempahan');
  h.getRange(baris, 10).setValue(status);
  h.getRange(baris, 12).setValue(Utilities.formatDate(new Date(), ZON, 'yyyy-MM-dd HH:mm'));
}

function batal_(p, sesi) {
  const fas = fasiliti_(), b = tempahan_(fas).filter(function (x) { return x.id === p.id; })[0];
  if (!b) return { ok: true };
  if (!boleh_(b, p, sesi)) return { ok: false, ralat: 'kebenaran' };
  setStatus_(b.baris, 'Batal');
  const f = fas.filter(function (x) { return x.id === b.fid; })[0];
  return { ok: true, emel_: f && !rosak_(b) && b.status !== 'Ditolak' ? [{ jenis: 'Tempahan dibatalkan', b: b, f: f, status: 'Batal', oleh: oleh_(b, p, sesi), sebab: oleh_(b, p, sesi) && teks_(p.sebab, 300) }] : [] };
}
function kodSah_(b, p) { return !!b.kod && String(p.kod || '').trim().toUpperCase() === b.kod; }
function boleh_(b, p, sesi) { return urus_(sesi, b.fid) || kodSah_(b, p); }
/** Siapa yang mengubah tempahan orang lain; kosong jika pemohon sendiri (menggunakan kodnya). */
function oleh_(b, p, sesi) { return !urus_(sesi, b.fid) || kodSah_(b, p) ? '' : sesi.jenis === 'admin' ? 'admin' : 'PIC ' + sesi.nama; }

function simpanFasiliti_(p) {
  const m = p.f || {}, fas = fasiliti_(), lama = m.id && fas.filter(function (x) { return x.id === m.id; })[0];
  if (m.id && !lama) return { ok: false, ralat: 'tiada' };
  const nama = teks_(m.nama, 60), buka = Number(m.buka), tutup = Number(m.tutup);
  if (!nama || !(buka >= 0) || !(tutup <= 1440) || !(tutup > buka) || buka % 30 || tutup % 30) return { ok: false, ralat: 'input' };
  if (fas.some(function (x) { return x.nama.toLowerCase() === nama.toLowerCase() && x !== lama; })) return { ok: false, ralat: 'nama' };
  tulis_('Fasiliti', lama && lama.baris, [lama ? lama.id : 'F' + Utilities.getUuid().slice(0, 8), nama, teks_(m.lokasi, 60), Number(m.kapasiti) > 0 ? String(Math.floor(Number(m.kapasiti))) : '',
    jam_(buka), jam_(tutup), teks_(m.pic, 1000), teks_(m.picTel, 500), m.tutupSementara ? 'Tutup' : 'Aktif']);
  return { ok: true };
}

/** Tempat yang masih ada tempahan akan datang tidak boleh dipadam, supaya tiada pemohon kehilangan slot tanpa disedari. */
function padamFasiliti_(p) {
  const fas = fasiliti_(), f = fas.filter(function (x) { return x.id === p.id; })[0], kini = Utilities.formatDate(new Date(), ZON, 'yyyy-MM-dd');
  if (!f) return { ok: true };
  if (tempahan_(fas).some(function (b) { return b.fid === f.id && b.status !== 'Ditolak' && !rosak_(b) && b.tarikhTamat >= kini; })) return { ok: false, ralat: 'adaTempahan' };
  helaian_('Fasiliti').deleteRow(f.baris);
  return { ok: true };
}

/* ---------- Skrin paparan ---------- */

/** Skrin paparan awam (guard.html). Yang disimpan ialah tempat yang DISOROK, jadi tempat baharu terus keluar di semua skrin. Skrin 'guard' sentiasa ada. */
function skrin_(wujud) {
  const l = !SpreadsheetApp.getActive().getSheetByName('Skrin') ? [] : baris_('Skrin').filter(function (r) { return r.v[0] && r.v[1]; }).map(function (r) {
    return { id: r.v[0], nama: r.v[1], sorok: pecah_(r.v[2]).filter(function (x) { return wujud[x]; }), baris: r.baris };
  });
  if (!l.some(function (s) { return s.id === 'guard'; })) l.unshift({ id: 'guard', nama: 'Skrin guard', sorok: [] });
  return l;
}
function simpanSkrin_(p) {
  const m = p.skrin || {}, wujud = {};
  fasiliti_().forEach(function (f) { wujud[f.id] = true; });
  const semua = skrin_(wujud), lama = m.id && semua.filter(function (s) { return s.id === m.id; })[0];
  if (m.id && !lama) return { ok: false, ralat: 'tiada' };
  const nama = teks_(m.nama, 60);
  if (!nama || !Array.isArray(m.sorok)) return { ok: false, ralat: 'input' };
  if (semua.some(function (s) { return s !== lama && samaNama_(s.nama, nama); })) return { ok: false, ralat: 'nama' };
  if (!SpreadsheetApp.getActive().getSheetByName('Skrin')) siapkan_(SpreadsheetApp.getActive(), 'Skrin');
  const id = lama ? lama.id : 'S' + Utilities.getUuid().slice(0, 8);
  tulis_('Skrin', lama && lama.baris, [id, nama, m.sorok.map(String).filter(function (x, i, a) { return wujud[x] && a.indexOf(x) === i; }).join('; ')]);
  return { ok: true, id: id };
}
function padamSkrin_(p) {
  const s = skrin_({}).filter(function (x) { return x.id === p.id; })[0];
  if (p.id === 'guard') return { ok: false, ralat: 'input' };
  if (s && s.baris) helaian_('Skrin').deleteRow(s.baris);
  return { ok: true };
}

/* ---------- PIC ---------- */

function simpanPic_(p) {
  const m = p.pic || {}, fas = fasiliti_(), semua = semuaPic_(fas), lama = m.id && semua.filter(function (x) { return x.id === m.id; })[0];
  if (m.id && !lama) return { ok: false, ralat: 'tiada' };
  const nama = teks_(m.nama, 80).replace(/;/g, ','), tel = teks_(m.tel, 20).replace(/;/g, ','), emel = teks_(m.emel, 120);
  if (!nama || !Array.isArray(m.fasiliti)) return { ok: false, ralat: 'input' };
  if (emel && !sahEmel_(emel)) return { ok: false, ralat: 'emel' };
  if (semua.some(function (x) { return x !== lama && samaNama_(x.nama, nama); })) return { ok: false, ralat: 'nama' };
  if (!SpreadsheetApp.getActive().getSheetByName('PIC')) siapkan_(SpreadsheetApp.getActive(), 'PIC');
  tulis_('PIC', lama && lama.baris, [lama && lama.baris ? lama.id : 'P' + Utilities.getUuid().slice(0, 8), nama, tel, emel]);
  if (lama && lama.emel !== emel) buangKataPic_(lama.emel);
  tetapkanPic_(fas, lama ? lama.nama : nama, nama, m.fasiliti);
  return { ok: true };
}
function padamPic_(p) {
  const fas = fasiliti_(), d = semuaPic_(fas).filter(function (x) { return x.id === p.id; })[0];
  if (!d) return { ok: true };
  tetapkanPic_(fas, d.nama, d.nama, []);
  if (d.baris) helaian_('PIC').deleteRow(d.baris);
  buangKataPic_(d.emel);
  return { ok: true };
}
/** Letak PIC pada tempat yang dipilih sahaja, dan buang daripada tempat lain. Susunan PIC lain dikekalkan. */
function tetapkanPic_(fas, asal, nama, pilihan) {
  const dir = direktori_();
  fas.forEach(function (f) {
    const tel = pecah_(f.picTel), ada = pecah_(f.pic).map(function (n, i) { return { n: n, t: tel[i] || '' }; }).filter(function (x) { return x.n; });
    const pilih = pilihan.indexOf(f.id) >= 0, dulu = ada.some(function (x) { return samaNama_(x.n, asal); });
    if (!pilih && !dulu) return;
    let l = ada.map(function (x) { return samaNama_(x.n, asal) ? (pilih ? { n: nama } : null) : x; }).filter(Boolean);
    if (pilih && !dulu) l.push({ n: nama });
    l = l.map(function (x) { const d = cariPic_(dir, x.n); return { n: x.n, t: d ? d.tel : x.t || '' }; });
    const telBaru = l.some(function (x) { return x.t; }) ? l.map(function (x) { return x.t; }).join('; ') : '';
    helaian_('Fasiliti').getRange(f.baris, 7, 1, 2).setValues([[selamat_(l.map(function (x) { return x.n; }).join('; ')), selamat_(telBaru)]]);
  });
}

/** Senarai staf untuk carian PIC, daripada helaian Staf (Nama, Jawatan, Emel, Telefon). Hanya untuk admin. */
function staf_() {
  const h = SpreadsheetApp.getActive().getSheetByName('Staf'), n = h ? h.getLastRow() : 0;
  if (n < 2) return { ok: true, staf: [] };
  const v = h.getRange(1, 1, n, h.getLastColumn()).getDisplayValues(), kepala = v[0].map(function (x) { return x.toLowerCase().replace(/[^a-z]/g, ''); });
  const ambil = function (r, nama) { const i = kepala.indexOf(nama); return i < 0 ? '' : r[i].trim(); };
  return { ok: true, staf: v.slice(1).map(function (r) { return { nama: ambil(r, 'nama'), jawatan: ambil(r, 'jawatan'), emel: ambil(r, 'emel'), tel: ambil(r, 'telefon') }; }).filter(function (s) { return s.nama; }) };
}

/* ---------- E-mel kepada PIC dan pemohon ---------- */

function sahEmel_(s) { return /^[^\s@,;<>"()]+@[^\s@,;<>"()]+\.[^\s@,;<>"()]{2,}$/.test(s); }
/** Dihantar selepas kunci dilepaskan. Kegagalan e-mel tidak menjejaskan tempahan yang sudah disimpan. */
function maklum_(r) {
  const senarai = r.emel_ || [];
  delete r.emel_;
  if (!senarai.length) return r;
  try {
    const dir = direktori_();
    senarai.forEach(function (e) {
      const tajuk = e.jenis + ': ' + e.f.nama + ', ' + tarikhCantik_(e.b);
      if (e.untuk !== 'pic' && sahEmel_(e.b.emel || '')) r.emelPemohon = hantarEmel_(e.b.emel, tajuk, kandunganPemohon_(e));
      if (e.untuk !== 'pemohon') pecah_(e.f.pic).forEach(function (n) {
        const d = n && cariPic_(dir, n);
        if (d && sahEmel_(d.emel)) hantarEmel_(d.emel, tajuk, kandungan_(d.nama, e));
      });
    });
  } catch (x) { console.error(x); }
  return r;
}
function hantarEmel_(kepada, tajuk, isi) {
  const s = PropertiesService.getScriptProperties();
  try {
    MailApp.sendEmail({ to: kepada, subject: tajuk, body: isi, name: 'eFasiliti MRSM Arau' });
    if (s.getProperty('emelGagal')) s.deleteProperty('emelGagal');
    return true;
  } catch (x) {
    console.error(x);
    s.setProperty('emelGagal', Utilities.formatDate(new Date(), ZON, 'yyyy-MM-dd HH:mm') + ' ' + String(x && x.message || x).slice(0, 200));
    return false;
  }
}
function tarikhCantik_(b) {
  const c = function (t) { return t.split('-').reverse().join('/'); };
  return c(b.tarikh) + (b.tarikhTamat > b.tarikh ? ' hingga ' + c(b.tarikhTamat) : '');
}
function senaraiTeks_(baris) { return baris.filter(function (x) { return x[1]; }).map(function (x) { return x[0] + ': ' + x[1]; }).join('\n'); }
function butiran_(e) {
  const b = e.b;
  return [['Tempat', e.f.nama], ['Tarikh', tarikhCantik_(b)], ['Masa', jam_(b.mula) + ' hingga ' + jam_(b.tamat)], ['Tujuan', b.tujuan], ['Catatan', b.catatan], ['Status', e.status], ['Sebab', e.sebab],
    ['Tempahan asal', e.oleh && e.asal && e.asal.f ? e.asal.f.nama + ', ' + tarikhCantik_(e.asal.b) + ', ' + jam_(e.asal.b.mula) + ' hingga ' + jam_(e.asal.b.tamat) : '']];
}
function kandunganPemohon_(e) {
  const tel = pecah_(e.f.picTel), ayat = e.oleh ? 'Maaf, tempahan anda telah ' + (e.status === 'Batal' ? 'dibatalkan' : 'diubah') + ' oleh ' + e.oleh + '.' + (e.status === 'Menunggu' ? ' Perubahan ini masih menunggu kelulusan.' : '') : { Menunggu: 'Permohonan anda sudah diterima dan slot ini dipegang sementara menunggu kelulusan.', Diluluskan: 'Tempahan anda diluluskan.', Ditolak: 'Maaf, permohonan anda ditolak. Hubungi PIC untuk maklumat lanjut.', Batal: 'Tempahan anda telah dibatalkan.' }[e.status];
  const pic = pecah_(e.f.pic).map(function (n, i) { return n && n + (tel[i] ? ' ' + tel[i] : ''); }).filter(Boolean).join(', ');
  return 'Salam ' + e.b.nama + ',\n\n' + ayat + '\n\n' + senaraiTeks_(butiran_(e).concat([['PIC', pic], ['Kod tempahan', e.kod]])) +
    (e.kod ? '\n\nGuna kod tempahan untuk mengubah atau membatalkan tempahan ini di ' + HALAMAN + '#jadual' : '') + '\n\nE-mel ini dihantar secara automatik oleh eFasiliti.';
}
function kandungan_(nama, e) {
  const baris = butiran_(e).concat([['Pemohon', e.b.nama], ['Telefon', e.b.tel], ['E-mel', e.b.emel]]);
  return 'Salam ' + nama + ',\n\n' + e.jenis + (e.oleh ? ' oleh ' + e.oleh : '') + ' bagi tempat di bawah jagaan anda.\n\n' +
    senaraiTeks_(baris) +
    (e.status === 'Menunggu' ? '\n\nLuluskan, ubah atau batalkan tempahan ini di ' + HALAMAN + 'admin.html' : '\n\nLihat kalendar: ' + HALAMAN + '#jadual') + '\n\nE-mel ini dihantar secara automatik oleh eFasiliti.';
}
function ujiEmel_(p) {
  const d = direktori_().filter(function (x) { return x.id === p.id; })[0];
  if (!d || !sahEmel_(d.emel)) return { ok: false, ralat: 'emel' };
  return hantarEmel_(d.emel, 'Ujian e-mel eFasiliti', 'Salam ' + d.nama + ',\n\nIni e-mel ujian. Anda akan menerima e-mel seperti ini bagi setiap tempahan di tempat jagaan anda.\n\n' + HALAMAN) ? { ok: true } : { ok: false, ralat: 'emelGagal' };
}

function teks_(s, had) { return String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim().slice(0, had); }
function kod_() {
  const h = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', b = Utilities.getUuid().replace(/-/g, '');
  let k = '';
  for (let i = 0; i < 6; i++) k += h[parseInt(b.substr(i * 2, 2), 16) % h.length];
  return k;
}
function tulis_(nama, baris, nilai) {
  const h = helaian_(nama), n = baris || h.getLastRow() + 1;
  if (n > h.getMaxRows()) h.insertRowsAfter(h.getMaxRows(), 100);
  const r = h.getRange(n, 1, 1, nilai.length);
  r.setNumberFormat('@');
  r.setValues([nilai.map(selamat_)]);
}
/** Tanda ' menghalang teks pengguna daripada menjadi formula. */
function selamat_(x) { return /^[=+\-@']/.test(x) ? "'" + x : x; }
