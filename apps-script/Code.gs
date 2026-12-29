/**
 * Tempahan Fasiliti: API Google Apps Script. Data disimpan dalam Google Sheet yang mengandungi skrip ini.
 * Semua penulisan melalui LockService, jadi dua tempahan serentak tidak boleh mengambil slot yang sama.
 */
const ZON = 'Asia/Kuala_Lumpur';
const HELAIAN = {
  Fasiliti: ['ID', 'Nama', 'Lokasi', 'Kapasiti', 'Buka', 'Tutup', 'Nama PIC', 'Telefon PIC', 'Status'],
  Tempahan: ['ID', 'ID Fasiliti', 'Fasiliti', 'Tarikh', 'Mula', 'Tamat', 'Tujuan', 'Nama Pemohon', 'Telefon', 'Status', 'Dibuat', 'Dikemas kini', 'Kod', 'Catatan', 'Tarikh Tamat']
};
const VERSI = 3;
const HAD_HARI = 14; // tempoh paling panjang bagi satu permohonan
const TEMPOH_ADMIN = 12 * 36e5;

/* ---------- Menu dan persediaan ---------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Tempahan')
    .addItem('Sediakan helaian', 'sediakan')
    .addItem('Tetapkan kata laluan admin', 'tetapkanKataAdmin')
    .addToUi();
}

function sediakan() {
  const buku = SpreadsheetApp.getActive();
  Object.keys(HELAIAN).forEach(function (nama) {
    const h = buku.getSheetByName(nama) || buku.insertSheet(nama), kepala = HELAIAN[nama];
    h.getRange(1, 1, h.getMaxRows(), kepala.length).setNumberFormat('@');
    h.getRange(1, 1, 1, kepala.length).setValues([kepala]).setFontWeight('bold');
    h.setFrozenRows(1);
  });
}

function tetapkanKataAdmin() { tetapkan_('admin', 'Kata laluan admin baharu (sekurang-kurangnya 12 aksara)', 12); }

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
    // Tempahan terbuka tanpa log masuk. Token hanya untuk admin.
    const admin = !!p.token;
    if (admin && !semakToken_(p.token)) return balas_({ ok: false, ralat: 'token' });
    switch (p.aksi) {
      case 'data': return balas_(data_(p, admin));
      case 'tempah': return balas_(kunci_(function () { return tempah_(p, admin); }));
      case 'batal': return balas_(kunci_(function () { return batal_(p, admin); }));
      case 'status': return balas_(admin ? kunci_(function () { return tukarStatus_(p); }) : { ok: false, ralat: 'kebenaran' });
      case 'fasiliti': return balas_(admin ? kunci_(function () { return simpanFasiliti_(p); }) : { ok: false, ralat: 'kebenaran' });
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
  const tamat = Date.now() + TEMPOH_ADMIN;
  return { ok: true, token: jenis + '.' + tamat + '.' + tanda_(jenis, tamat) };
}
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
function fasiliti_() {
  return baris_('Fasiliti').filter(function (r) { return r.v[1]; }).map(function (r) {
    const v = r.v, buka = minit_(v[4]), tutup = minit_(v[5]);
    return {
      id: v[0] || 'baris' + r.baris, nama: v[1], lokasi: v[2], kapasiti: Number(v[3]) || null,
      buka: buka === null ? 480 : buka, tutup: tutup === null ? 1320 : tutup, pic: v[6], picTel: v[7],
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
      mula: minit_(v[4]), tamat: minit_(v[5]), tujuan: v[6], nama: v[7], tel: v[8], status: status_(v[9]), dibuat: v[10], kod: v[12], catatan: v[13], baris: r.baris
    };
  });
}
/** Hanya "Diluluskan" dan "Ditolak" dikenali; selain itu permohonan masih menunggu. */
function status_(s) { return /^(di)?(lulus|sah)/i.test(s) ? 'Diluluskan' : /^(di)?tolak/i.test(s) ? 'Ditolak' : 'Menunggu'; }
function rosak_(b) { return !b.fid || !b.tarikh || !b.tarikhTamat || b.tarikhTamat < b.tarikh || b.mula === null || b.tamat === null || b.tamat <= b.mula; }

/* ---------- Tindakan ---------- */

function data_(p, admin) {
  const kini = Utilities.formatDate(new Date(), ZON, 'yyyy-MM-dd'), t = tarikh_(String(p.tarikh || '')), fas = fasiliti_(), semua = tempahan_(fas);
  const awal = t ? t.slice(0, 8) + '01' : kini, dari = awal < kini ? awal : kini; // kalendar perlukan seluruh bulan yang dibuka
  return {
    ok: true, admin: admin, hari: kini, versi: VERSI,
    fasiliti: fas.map(function (f) { const c = Object.assign({}, f); delete c.baris; return c; }),
    tempahan: semua.filter(function (b) { return !rosak_(b) && b.tarikhTamat >= dari; })
      .map(function (b) { const c = Object.assign({}, b); delete c.baris; delete c.kod; delete c.dibuat; if (!admin) delete c.tel; return c; }),
    rosak: admin ? semua.filter(function (b) { return b.status !== 'Ditolak' && rosak_(b); }).map(function (b) { return b.baris; }) : []
  };
}

/** Permohonan yang menunggu atau diluluskan memegang slot; yang ditolak tidak. Tempahan beberapa hari menggunakan masa yang sama pada setiap hari, jadi pertindihan berlaku jika julat tarikh DAN julat masa bertembung. */
function cariTindih_(senarai, b, kecuali) {
  return senarai.filter(function (x) {
    return x.id !== kecuali && x.status !== 'Ditolak' && !rosak_(x) && x.fid === b.fid && x.tarikh <= b.tarikhTamat && b.tarikh <= x.tarikhTamat && b.mula < x.tamat && x.mula < b.tamat;
  })[0];
}

function tempah_(p, admin) {
  const fas = fasiliti_(), senarai = tempahan_(fas), m = p.b || {};
  const b = {
    fid: String(m.fid || ''), tarikh: tarikh_(String(m.tarikh || '')), tarikhTamat: tarikh_(String(m.tarikhTamat || m.tarikh || '')), mula: Number(m.mula), tamat: Number(m.tamat),
    tujuan: teks_(m.tujuan, 100), nama: teks_(m.nama, 80), tel: teks_(m.tel, 20), catatan: teks_(m.catatan, 300)
  };
  let lama = null;
  if (p.id) {
    lama = senarai.filter(function (x) { return x.id === p.id; })[0];
    if (!lama) return { ok: false, ralat: 'tiada' };
    if (!boleh_(lama, p, admin)) return { ok: false, ralat: 'kebenaran' };
    if (!admin && !b.tel) b.tel = lama.tel; // telefon tidak dihantar ke halaman awam, jadi kekalkan yang lama
  }
  const f = fas.filter(function (x) { return x.id === b.fid; })[0];
  if (!f || !b.tarikh || !b.tarikhTamat || b.tarikhTamat < b.tarikh || (Date.parse(b.tarikhTamat) - Date.parse(b.tarikh)) / 864e5 >= HAD_HARI || !b.tujuan || !b.nama || (!lama && !b.tel) || b.mula % 30 !== 0 || b.tamat % 30 !== 0 || !(b.tamat > b.mula)) return { ok: false, ralat: 'input' };
  if ((f.tutupSementara && !(lama && lama.fid === f.id)) || b.mula < f.buka || b.tamat > f.tutup) return { ok: false, ralat: 'tutup' };
  const kini = Utilities.formatDate(new Date(), ZON, 'yyyy-MM-dd HH:mm');
  if (b.tarikh + ' ' + jam_(b.mula) < kini) return { ok: false, ralat: 'lepas' };
  const k = cariTindih_(senarai, b, lama && lama.id);
  if (k) return { ok: false, ralat: 'bertindih', dengan: { tujuan: k.tujuan, tarikh: k.tarikh, tarikhTamat: k.tarikhTamat, mula: k.mula, tamat: k.tamat, status: k.status } };

  // Pindaan oleh pemohon perlu diluluskan semula.
  const status = admin && lama && lama.status === 'Diluluskan' ? 'Diluluskan' : 'Menunggu';
  const id = lama ? lama.id : 'T' + Utilities.getUuid().slice(0, 13), kod = lama ? lama.kod : kod_();
  tulis_('Tempahan', lama && lama.baris, [id, f.id, f.nama, b.tarikh, jam_(b.mula), jam_(b.tamat), b.tujuan, b.nama, b.tel, status, lama ? lama.dibuat : kini, kini, kod, b.catatan, b.tarikhTamat]);
  return { ok: true, id: id, kod: kod, status: status };
}

function tukarStatus_(p) {
  const senarai = tempahan_(fasiliti_()), b = senarai.filter(function (x) { return x.id === p.id; })[0];
  if (!b) return { ok: false, ralat: 'tiada' };
  if (['Menunggu', 'Diluluskan', 'Ditolak'].indexOf(p.status) < 0) return { ok: false, ralat: 'input' };
  if (p.status !== 'Ditolak') {
    if (rosak_(b)) return { ok: false, ralat: 'input' };
    const k = cariTindih_(senarai, b, b.id); // slot mungkin sudah diambil selepas permohonan ini ditolak
    if (k) return { ok: false, ralat: 'bertindih', dengan: { tujuan: k.tujuan, tarikh: k.tarikh, tarikhTamat: k.tarikhTamat, mula: k.mula, tamat: k.tamat, status: k.status } };
  }
  setStatus_(b.baris, p.status);
  return { ok: true };
}
function setStatus_(baris, status) {
  const h = helaian_('Tempahan');
  h.getRange(baris, 10).setValue(status);
  h.getRange(baris, 12).setValue(Utilities.formatDate(new Date(), ZON, 'yyyy-MM-dd HH:mm'));
}

function batal_(p, admin) {
  const b = tempahan_(fasiliti_()).filter(function (x) { return x.id === p.id; })[0];
  if (!b) return { ok: true };
  if (!boleh_(b, p, admin)) return { ok: false, ralat: 'kebenaran' };
  setStatus_(b.baris, 'Batal');
  return { ok: true };
}
function boleh_(b, p, admin) { return admin || (!!b.kod && String(p.kod || '').trim().toUpperCase() === b.kod); }

function simpanFasiliti_(p) {
  const m = p.f || {}, fas = fasiliti_(), lama = m.id && fas.filter(function (x) { return x.id === m.id; })[0];
  if (m.id && !lama) return { ok: false, ralat: 'tiada' };
  const nama = teks_(m.nama, 60), buka = Number(m.buka), tutup = Number(m.tutup);
  if (!nama || !(buka >= 0) || !(tutup <= 1440) || !(tutup > buka) || buka % 30 || tutup % 30) return { ok: false, ralat: 'input' };
  if (fas.some(function (x) { return x.nama.toLowerCase() === nama.toLowerCase() && x !== lama; })) return { ok: false, ralat: 'nama' };
  tulis_('Fasiliti', lama && lama.baris, [lama ? lama.id : 'F' + Utilities.getUuid().slice(0, 8), nama, teks_(m.lokasi, 60), Number(m.kapasiti) > 0 ? String(Math.floor(Number(m.kapasiti))) : '',
    jam_(buka), jam_(tutup), teks_(m.pic, 250), teks_(m.picTel, 80), m.tutupSementara ? 'Tutup' : 'Aktif']);
  return { ok: true };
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
  // Tanda ' menghalang teks pengguna daripada menjadi formula.
  r.setValues([nilai.map(function (x) { return /^[=+\-@']/.test(x) ? "'" + x : x; })]);
}
