const test = require('node:test'), assert = require('node:assert/strict'), tiruan = require('./tiruan');
const T = '2099-05-10';
function mula() {
  const x = tiruan();
  x.g.simpanKata_('admin', 'KataAdmin#1234');
  const staf = undefined, admin = x.hantar({ aksi: 'masuk', jenis: 'admin', kata: 'KataAdmin#1234' }).token;
  const fasiliti = f => x.hantar({ aksi: 'fasiliti', token: admin, f: { buka: 480, tutup: 1320, ...f } });
  assert.ok(fasiliti({ nama: 'Dewan', pic: 'Pegawai A', picTel: '+60 555' }).ok); assert.ok(fasiliti({ nama: 'Bilik', pic: 'Pegawai B' }).ok);
  const data = (token = staf, tarikh = T) => x.hantar({ aksi: 'data', token, tarikh }), [dewan, bilik] = data().fasiliti;
  const tempah = (b, lain = {}) => x.hantar({ aksi: 'tempah', token: staf, b: { fid: dewan.id, tarikh: T, mula: 600, tamat: 720, tujuan: 'Uji', nama: 'Ali', ...b }, ...lain });
  return { ...x, staf, admin, data, dewan, bilik, tempah, fasiliti };
}
test('semua bentuk pertindihan ditolak', () => {
  const s = mula(); assert.ok(s.tempah({}).ok);
  for (const [mula, tamat] of [[600, 720], [630, 690], [540, 630], [690, 780], [540, 780]]) assert.equal(s.tempah({ mula, tamat }).ralat, 'bertindih');
  assert.equal(s.data().tempahan.length, 1);
});
test('bersambung, tarikh lain dan tempat lain dibenarkan', () => {
  const s = mula(); assert.ok(s.tempah({}).ok);
  for (const b of [{ mula: 720, tamat: 780 }, { mula: 540, tamat: 600 }, { tarikh: '2099-05-11' }, { fid: s.bilik.id }]) assert.ok(s.tempah(b).ok);
});
test('ubah dan batal memerlukan kod atau admin', () => {
  const s = mula(), a = s.tempah({}); s.tempah({ mula: 780, tamat: 840 });
  assert.equal(s.tempah({ tamat: 750 }, { id: a.id, kod: 'SALAH1' }).ralat, 'kebenaran');
  assert.equal(s.tempah({ tamat: 810 }, { id: a.id, kod: a.kod }).ralat, 'bertindih');
  assert.ok(s.tempah({ tamat: 750 }, { id: a.id, kod: a.kod }).ok);
  assert.equal(s.hantar({ aksi: 'batal', token: s.staf, id: a.id }).ralat, 'kebenaran');
  assert.ok(s.hantar({ aksi: 'batal', token: s.admin, id: a.id }).ok);
  assert.ok(s.tempah({}).ok, 'slot dibuka semula selepas batal');
});
test('telefon penempah hanya untuk admin dan kekal selepas pindaan', () => {
  const s = mula(), a = s.tempah({ tel: '555-0100' });
  assert.ok(!('tel' in s.data().tempahan[0]));
  assert.ok(s.tempah({ tamat: 750, tel: '' }, { id: a.id, kod: a.kod }).ok);
  assert.equal(s.data(s.admin).tempahan[0].tel, '555-0100');
});
test('catatan disimpan, dipinda dan dihadkan', () => {
  const s = mula(), a = s.tempah({ catatan: 'LCD,\n2 pembesar suara' });
  assert.equal(s.data().tempahan[0].catatan, 'LCD, 2 pembesar suara');
  assert.ok(s.tempah({ catatan: 'x'.repeat(500) }, { id: a.id, kod: a.kod }).ok); assert.equal(s.data().tempahan[0].catatan.length, 300);
  assert.ok(s.tempah({ mula: 780, tamat: 840 }).ok); assert.equal(s.data().tempahan[1].catatan, '');
});
test('setiap fasiliti ada PIC sendiri; hanya admin boleh ubah', () => {
  const s = mula();
  assert.deepEqual(s.data().fasiliti.map(f => f.pic), ['Pegawai A', 'Pegawai B']); assert.equal(s.dewan.picTel, '+60 555');
  assert.equal(s.hantar({ aksi: 'fasiliti', token: s.staf, f: { ...s.dewan, pic: 'X' } }).ralat, 'kebenaran');
  assert.ok(s.fasiliti({ ...s.dewan, pic: 'Baru' }).ok); assert.equal(s.data().fasiliti[0].pic, 'Baru');
  assert.equal(s.fasiliti({ nama: 'dewan' }).ralat, 'nama');
});
test('log masuk: token palsu, kata salah, kunci, tukar kod', () => {
  const s = mula();
  assert.ok(s.data().ok, 'staf tidak perlu log masuk');
  for (const t of ['x', 'staf.9999999999999.abc', 'admin.9999999999999.abc']) assert.equal(s.data(t).ralat, 'token');
  for (let i = 0; i < 20; i++) assert.equal(s.hantar({ aksi: 'masuk', jenis: 'admin', kata: 'x' }).ralat, 'kata');
  assert.equal(s.hantar({ aksi: 'masuk', jenis: 'admin', kata: 'KataAdmin#1234' }).ralat, 'dikunci');
  s.g.simpanKata_('admin', 'KataBaharu#99'); assert.equal(s.data(s.admin).ralat, 'token');
});
test('kod tempahan tidak didedahkan, formula dinyahaktif, penulisan sentiasa berkunci', () => {
  const s = mula(); s.kunci.luar = false; assert.ok(s.tempah({ tujuan: '=IMPORTXML("x")' }).ok);
  const b = s.data().tempahan[0]; assert.equal(b.tujuan, '=IMPORTXML("x")'); assert.ok(!('kod' in b)); assert.equal(s.kunci.luar, false);
  s.g.sibuk = true; assert.equal(s.tempah({ mula: 900, tamat: 960 }).ralat, 'sibuk');
});
test('input tidak sah, masa lepas, luar waktu dan fasiliti ditutup ditolak', () => {
  const s = mula();
  assert.equal(s.tempah({ tarikh: '2020-01-01' }).ralat, 'lepas'); assert.equal(s.tempah({ tarikh: '2099-02-30' }).ralat, 'input');
  assert.equal(s.tempah({ mula: 420 }).ralat, 'tutup'); assert.equal(s.tempah({ mula: 605 }).ralat, 'input'); assert.equal(s.tempah({ nama: ' ' }).ralat, 'input');
  s.fasiliti({ ...s.dewan, tutupSementara: true }); assert.equal(s.tempah({}).ralat, 'tutup');
  assert.equal(s.hantar('bukan json').ralat, 'pelayan');
});
test('baris yang diisi terus dalam Sheet turut menghalang pertindihan', () => {
  const s = mula(), h = s.buku.Tempahan.sel;
  h.push(['', '', 'Dewan', '10/5/2099', '10:00 AM', '2.00 petang', 'Manual', 'Abu', '', 'Sah', '', '', '']);
  assert.equal(s.tempah({}).ralat, 'bertindih');
  h.push(['', '', 'Tiada', 'esok', '', '', 'Rosak', '', '', 'Sah', '', '', '']); assert.deepEqual(s.data(s.admin).rosak, [3]);
});
