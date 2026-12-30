const test = require('node:test'), assert = require('node:assert/strict'), tiruan = require('./tiruan');
const T = '2099-05-10';
function mula() {
  const x = tiruan();
  x.g.simpanKata_('admin', 'KataAdmin#1234');
  const staf = undefined, admin = x.hantar({ aksi: 'masuk', jenis: 'admin', kata: 'KataAdmin#1234' }).token;
  const fasiliti = f => x.hantar({ aksi: 'fasiliti', token: admin, f: { buka: 480, tutup: 1320, ...f } });
  assert.ok(fasiliti({ nama: 'Dewan', pic: 'Pegawai A', picTel: '+60 555' }).ok); assert.ok(fasiliti({ nama: 'Bilik', pic: 'Pegawai B' }).ok);
  const data = (token = staf, tarikh = T) => x.hantar({ aksi: 'data', token, tarikh }), [dewan, bilik] = data().fasiliti;
  const tempah = (b, lain = {}) => x.hantar({ aksi: 'tempah', token: staf, b: { fid: dewan.id, tarikh: T, mula: 600, tamat: 720, tujuan: 'Uji', nama: 'Ali', tel: '555-0199', ...b }, ...lain });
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
  // Halaman menyemak kod dengan b kosong: 'input' bererti kod betul, dan tiada apa ditulis.
  const asal = JSON.stringify(s.buku.Tempahan.sel);
  assert.equal(s.hantar({ aksi: 'tempah', id: a.id, kod: a.kod, b: {} }).ralat, 'input');
  assert.equal(s.hantar({ aksi: 'tempah', id: a.id, kod: 'JHGHJG', b: {} }).ralat, 'kebenaran');
  assert.equal(JSON.stringify(s.buku.Tempahan.sel), asal);
  assert.equal(s.tempah({ tamat: 810 }, { id: a.id, kod: a.kod }).ralat, 'bertindih');
  assert.ok(s.tempah({ tamat: 750 }, { id: a.id, kod: a.kod }).ok);
  assert.equal(s.hantar({ aksi: 'batal', token: s.staf, id: a.id }).ralat, 'kebenaran');
  for (const kod of [undefined, '', 'SALAH1']) assert.equal(s.hantar({ aksi: 'batal', id: a.id, kod }).ralat, 'kebenaran');
  assert.ok(s.hantar({ aksi: 'batal', token: s.admin, id: a.id }).ok);
  assert.ok(s.tempah({}).ok, 'slot dibuka semula selepas batal');
});
test('telefon pemohon hanya untuk admin dan kekal selepas pindaan', () => {
  const s = mula(), a = s.tempah({ tel: '555-0100' });
  assert.ok(!('tel' in s.data().tempahan[0]));
  assert.ok(s.tempah({ tamat: 750, tel: '' }, { id: a.id, kod: a.kod }).ok);
  assert.equal(s.data(s.admin).tempahan[0].tel, '555-0100');
});
test('status: menunggu memegang slot, ditolak membuka slot, hanya admin menukar', () => {
  const s = mula(), a = s.tempah({}), tukar = (id, status, token = s.admin) => s.hantar({ aksi: 'status', token, id, status });
  assert.equal(a.status, 'Menunggu'); assert.equal(s.tempah({}).dengan.status, 'Menunggu');
  assert.equal(tukar(a.id, 'Diluluskan', undefined) && s.hantar({ aksi: 'status', id: a.id, status: 'Diluluskan' }).ralat, 'kebenaran');
  assert.ok(tukar(a.id, 'Diluluskan').ok); assert.equal(s.data().tempahan[0].status, 'Diluluskan'); assert.equal(s.tempah({}).ralat, 'bertindih');
  assert.equal(s.tempah({ tamat: 750 }, { id: a.id, kod: a.kod }).status, 'Menunggu', 'pindaan pemohon perlu lulus semula');
  assert.ok(tukar(a.id, 'Ditolak').ok); const b = s.tempah({}); assert.ok(b.ok, 'slot dibuka semula');
  assert.equal(tukar(a.id, 'Diluluskan').ralat, 'bertindih', 'permohonan lama tidak boleh merampas slot');
  assert.equal(tukar(b.id, 'Lain').ralat, 'input'); assert.equal(s.tempah({ mula: 900, tamat: 960, tel: '' }).ralat, 'input');
});
test('tempahan dua hari menghalang kedua-dua hari, pada masa yang bertembung sahaja', () => {
  const s = mula(), dua = { tarikh: '2099-05-31', tarikhTamat: '2099-06-01', mula: 480, tamat: 1320 }; assert.ok(s.tempah(dua).ok);
  assert.equal(s.data().tempahan[0].tarikhTamat, '2099-06-01');
  for (const tarikh of ['2099-05-31', '2099-06-01']) assert.equal(s.tempah({ tarikh }).ralat, 'bertindih');
  assert.equal(s.tempah({ ...dua, tarikh: '2099-06-01', tarikhTamat: '2099-06-02' }).ralat, 'bertindih');
  assert.equal(s.tempah({ ...dua, tarikh: '2099-05-30', tarikhTamat: '2099-06-02' }).ralat, 'bertindih');
  for (const tarikh of ['2099-05-30', '2099-06-02']) assert.ok(s.tempah({ tarikh }).ok);
  assert.ok(s.tempah({ tarikh: '2099-07-01', tarikhTamat: '2099-07-02', mula: 480, tamat: 600 }).ok); assert.ok(s.tempah({ tarikh: '2099-07-02' }).ok);
  assert.equal(s.tempah({ tarikh: '2099-08-02', tarikhTamat: '2099-08-01' }).ralat, 'input'); assert.equal(s.tempah({ tarikh: '2099-08-01', tarikhTamat: '2099-08-15' }).ralat, 'input');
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
test('kalendar menerima seluruh bulan yang dibuka, termasuk hari lepas', () => {
  const s = mula(); for (const t of ['2020-03-02', '2020-02-27']) s.buku.Tempahan.sel.push(['L' + t, s.dewan.id, 'Dewan', t, '10:00', '11:00', 'Lama', 'Abu', '', 'Diluluskan', '', '', '', '']);
  assert.deepEqual(s.data(undefined, '2020-03-20').tempahan.map(b => b.tarikh), ['2020-03-02']); assert.equal(s.data().tempahan.length, 0);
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

const urus = s => { const h = aksi => (o = {}, token = s.admin) => s.hantar({ aksi, token, ...o }); return { pic: (pic, t) => h('pic')({ pic }, t), padamPic: h('padamPic'), padamFas: h('padamFasiliti'), uji: h('ujiEmel') }; };
test('PIC: tambah pada mana-mana tempat, tukar nama, buang', () => {
  const s = mula(), u = urus(s), nama = () => s.data().fasiliti.map(f => f.pic);
  assert.ok(u.pic({ nama: 'Cik C', tel: '+60 1', emel: 'c@contoh.my', fasiliti: [s.dewan.id, s.bilik.id] }).ok);
  assert.deepEqual(nama(), ['Pegawai A; Cik C', 'Pegawai B; Cik C']); assert.deepEqual(s.data().fasiliti.map(f => f.picTel), ['+60 555; +60 1', '; +60 1']);
  const l = s.data(s.admin).pic; assert.deepEqual(l.map(p => p.nama), ['Cik C', 'Pegawai A', 'Pegawai B']);
  assert.ok(u.pic({ ...l[1], tel: '9', emel: 'a@contoh.my', fasiliti: [s.dewan.id] }).ok, 'PIC daripada helaian Fasiliti didaftarkan'); assert.equal(s.dewan.id && s.data().fasiliti[0].picTel, '9; +60 1');
  assert.ok(u.pic({ ...l[0], nama: 'Cik Cc', fasiliti: [s.bilik.id] }).ok); assert.deepEqual(nama(), ['Pegawai A', 'Pegawai B; Cik Cc']);
  assert.ok(u.padamPic({ id: l[0].id }).ok); assert.deepEqual(nama(), ['Pegawai A', 'Pegawai B']); assert.deepEqual(s.data(s.admin).pic.map(p => p.nama), ['Pegawai A', 'Pegawai B']);
  assert.ok(u.padamPic({ id: 'n:Pegawai B' }).ok); assert.deepEqual(nama(), ['Pegawai A', '']);
  assert.equal(u.pic({ nama: 'pegawai a', fasiliti: [] }).ralat, 'nama'); assert.equal(u.pic({ nama: 'X', emel: 'a@b.my, c@d.my', fasiliti: [] }).ralat, 'emel');
  assert.equal(s.kunci.luar, false);
});
test('PIC dan pemadaman hanya untuk admin; e-mel PIC tidak didedahkan', () => {
  const s = mula(), u = urus(s); u.pic({ nama: 'C', emel: 'c@contoh.my', fasiliti: [s.dewan.id] });
  assert.ok(!JSON.stringify(s.data()).includes('contoh.my')); assert.ok(!('pic' in s.data()));
  for (const [aksi, o] of [['pic', { pic: { nama: 'Z', fasiliti: [] } }], ['padamPic', { id: 'n:C' }], ['padamFasiliti', { id: s.dewan.id }], ['ujiEmel', {}]]) assert.equal(s.hantar({ aksi, ...o }).ralat, 'kebenaran');
});
test('padam fasiliti: disekat jika ada tempahan akan datang', () => {
  const s = mula(), u = urus(s), a = s.tempah({}); assert.equal(u.padamFas({ id: s.dewan.id }).ralat, 'adaTempahan');
  s.hantar({ aksi: 'batal', token: s.admin, id: a.id }); s.buku.Tempahan.sel.push(['L', s.dewan.id, 'Dewan', '2020-01-02', '10:00', '11:00', 'Lama', 'Abu', '', 'Diluluskan']);
  assert.ok(u.padamFas({ id: s.dewan.id }).ok); const d = s.data(s.admin, '2020-01-02'); assert.deepEqual(d.fasiliti.map(f => f.nama), ['Bilik']); assert.equal(d.tempahan.length, 0); assert.deepEqual(d.rosak, []);
  assert.equal(s.tempah({}).ralat, 'input'); assert.ok(s.tempah({ fid: s.bilik.id }).ok);
});
test('e-mel kepada semua PIC tempat itu bagi tempahan, pindaan dan pembatalan', () => {
  const s = mula(), u = urus(s); u.pic({ nama: 'C', emel: 'c@contoh.my', fasiliti: [s.dewan.id] }); u.pic({ nama: 'D', emel: 'd@contoh.my', fasiliti: [s.dewan.id, s.bilik.id] }); u.pic({ nama: 'E', emel: 'e@contoh.my', fasiliti: [s.bilik.id] });
  const kepada = () => s.emel.splice(0).map(m => m.to + ' ' + m.subject.split(':')[0]);
  const a = s.tempah({ catatan: 'LCD' }); assert.ok(!('emel_' in a)); assert.match(s.emel[0].body, /LCD[\s\S]*555-0199/); assert.ok(!s.emel[0].body.includes(a.kod));
  assert.deepEqual(kepada(), ['c@contoh.my Tempahan baharu', 'd@contoh.my Tempahan baharu']);
  assert.equal(s.tempah({}).ralat, 'bertindih'); assert.deepEqual(kepada(), []);
  s.tempah({ fid: s.bilik.id }, { id: a.id, kod: a.kod }); assert.deepEqual(kepada(), ['d@contoh.my Pindaan tempahan', 'e@contoh.my Pindaan tempahan', 'c@contoh.my Tempahan dipindahkan ke tempat lain', 'd@contoh.my Tempahan dipindahkan ke tempat lain']);
  s.hantar({ aksi: 'batal', id: a.id, kod: a.kod }); assert.deepEqual(kepada(), ['d@contoh.my Tempahan dibatalkan', 'e@contoh.my Tempahan dibatalkan']);
});
test('kegagalan e-mel tidak menggagalkan tempahan dan dilaporkan kepada admin', () => {
  const s = mula(), u = urus(s); u.pic({ nama: 'C', emel: 'c@contoh.my', fasiliti: [s.dewan.id] }); const id = s.data(s.admin).pic[0].id;
  s.g.emelRosak = true; assert.ok(s.tempah({}).ok); assert.match(s.data(s.admin).emelGagal, /Kebenaran/); assert.equal(u.uji({ id }).ralat, 'emelGagal');
  s.g.emelRosak = false; assert.ok(u.uji({ id }).ok); assert.equal(s.data(s.admin).emelGagal, '');
});

test('lupa kata laluan: kod ke e-mel pemilik, sekali guna, had cubaan, kali pertama', () => {
  const x = tiruan(), h = (aksi, o = {}) => x.hantar({ aksi, ...o }), kodE = () => /Kod anda: (\w{6})/.exec(x.emel.at(-1).body)[1], BARU = 'KataBaharu#2027';
  assert.equal(h('masuk', { kata: 'x' }).ralat, 'belum'); assert.equal(h('tetapKata', { kod: 'AAAAAA', kata: BARU }).ralat, 'kodTamat');
  assert.deepEqual(h('lupa'), { ok: true }, 'kod dan e-mel tidak didedahkan'); assert.equal(x.emel[0].to, 'pemilik@contoh.my');
  assert.deepEqual(h('lupa'), { ok: true, sudah: true }); assert.equal(x.emel.length, 1); assert.ok(!JSON.stringify(x.cache).includes(kodE()));
  assert.equal(h('tetapKata', { kod: kodE(), kata: 'pendek' }).ralat, 'pendek'); assert.equal(h('tetapKata', { kod: 'AAAAAA', kata: BARU }).ralat, 'kodSalah');
  const t = h('tetapKata', { kod: kodE().toLowerCase(), kata: BARU }).token; assert.ok(h('data', { token: t }).admin); assert.ok(h('masuk', { kata: BARU }).ok);
  assert.equal(h('tetapKata', { kod: kodE(), kata: BARU }).ralat, 'kodTamat', 'kod sekali guna');
  for (let i = 0; i < 20; i++) h('masuk', { kata: 'x' }); assert.equal(h('masuk', { kata: BARU }).ralat, 'dikunci');
  h('lupa'); assert.ok(h('tetapKata', { kod: kodE(), kata: BARU + '1' }).ok); assert.equal(h('data', { token: t }).ralat, 'token', 'sesi lama tamat'); assert.ok(h('masuk', { kata: BARU + '1' }).ok);
  h('lupa'); const k = kodE(); for (let i = 0; i < 9; i++) assert.equal(h('tetapKata', { kod: 'AAAAAA', kata: BARU }).ralat, 'kodSalah');
  assert.equal(h('tetapKata', { kod: 'AAAAAA', kata: BARU }).ralat, 'kodTamat'); assert.equal(h('tetapKata', { kod: k, kata: BARU }).ralat, 'kodTamat');
  x.g.emelRosak = true; assert.equal(h('lupa').ralat, 'emelGagal'); x.g.emelRosak = false; assert.ok(h('lupa').ok); delete x.cache.lupa; assert.equal(h('lupa').ralat, 'had');
});

test('e-mel pemohon: pengesahan, keputusan, tidak didedahkan, tidak wajib di pelayan', () => {
  const s = mula(), e = 'ali@contoh.my', ambil = () => s.emel.splice(0).map(m => [m.to, m.subject.split(':')[0], m.body]);
  assert.equal(s.tempah({ emel: 'a@b.my,c@d.my' }).ralat, 'emel'); assert.equal(s.emel.length, 0);
  const a = s.tempah({ emel: e }); assert.equal(a.emelPemohon, true); let [m] = ambil(); assert.equal(m[0], e); assert.ok(m[2].includes(a.kod)); assert.match(m[2], /PIC: Pegawai A \+60 555/);
  assert.ok(!JSON.stringify(s.data()).includes(e)); assert.equal(s.data(s.admin).tempahan[0].emel, e);
  s.tempah({ tamat: 750 }, { id: a.id, kod: a.kod }); assert.equal(ambil()[0][0], e, 'e-mel kekal selepas pindaan');
  const st = status => s.hantar({ aksi: 'status', token: s.admin, id: a.id, status });
  st('Diluluskan'); st('Diluluskan'); assert.deepEqual(ambil().map(x => x[1]), ['Tempahan diluluskan'], 'tidak dihantar dua kali');
  st('Ditolak'); [m] = ambil(); assert.equal(m[1], 'Tempahan ditolak'); assert.ok(!m[2].includes(a.kod));
  st('Diluluskan'); ambil(); s.hantar({ aksi: 'batal', token: s.admin, id: a.id }); assert.deepEqual(ambil().map(x => x[1]), ['Tempahan dibatalkan']);
  assert.ok(!('emelPemohon' in s.tempah({}))); assert.equal(s.emel.length, 0);
  s.g.emelRosak = true; const c = s.tempah({ mula: 780, tamat: 840, emel: e }); assert.ok(c.ok); assert.equal(c.emelPemohon, false);
});

test('PIC: masuk dengan kod e-mel, urus tempat jagaan sahaja, pemohon dimaklumkan', () => {
  const s = mula(), u = urus(s), h = (aksi, token, o = {}) => s.hantar({ aksi, token, ...o }), e = 'ali@contoh.my', KP = 'KataPic#2027x';
  u.pic({ nama: 'Amir', emel: 'amir@contoh.my', fasiliti: [s.dewan.id] }); u.pic({ nama: 'Siti', emel: 'siti@contoh.my', fasiliti: [s.bilik.id] });
  const masuk = emel => { s.emel.length = 0; assert.deepEqual(h('kodPic', undefined, { emel }), { ok: true }); const r = h('tetapKataPic', undefined, { emel, kod: /Kod anda: (\w{6})/.exec(s.emel[0].body)[1], kata: KP }); assert.ok(r.ok); return h('masukPic', undefined, { emel, kata: KP }).token; };
  assert.deepEqual(h('kodPic', undefined, { emel: 'lain@contoh.my' }), { ok: true }, 'tidak mendedahkan siapa PIC'); assert.equal(s.emel.length, 0);
  assert.equal(h('tetapKataPic', undefined, { emel: 'lain@contoh.my', kod: 'AAAAAA', kata: KP }).ralat, 'kodSalah');
  const t = masuk('AMIR@contoh.my'), t2 = masuk('siti@contoh.my'); assert.ok(t && t2); assert.equal(h('tetapKataPic', undefined, { emel: 'amir@contoh.my', kod: '', kata: KP }).ralat, 'kodSalah', 'kod sekali guna');
  const a = s.tempah({ emel: e }), b = s.tempah({ fid: s.bilik.id, emel: e }), asal = { fid: s.dewan.id, tarikh: T, mula: 600, tamat: 720, tujuan: 'Uji', nama: 'Ali' };
  const d = h('data', t, { tarikh: T }); assert.equal(d.admin, false); assert.deepEqual(d.sesi, { jenis: 'pic', nama: 'Amir', tempat: [s.dewan.id] }); assert.deepEqual(d.tempahan.map(x => 'tel' in x), [true, false]); assert.ok(!('pic' in d));
  const j = h('data', t, { tarikh: T, jagaan: true }); assert.deepEqual([j.fasiliti.map(f => f.id), j.tempahan.map(x => x.id)], [[s.dewan.id], [a.id]]); assert.equal(h('data', s.admin, { tarikh: T, jagaan: true }).tempahan.length, 2); assert.equal(h('data', undefined, { tarikh: T, jagaan: true }).tempahan.length, 0);
  for (const [aksi, o] of [['status', { id: b.id, status: 'Diluluskan' }], ['status', { id: a.id, status: 'Ditolak' }], ['fasiliti', { f: {} }], ['pic', { pic: {} }], ['padamPic', {}], ['padamFasiliti', { id: s.dewan.id }], ['ujiEmel', {}]]) assert.equal(h(aksi, t, o).ralat, 'kebenaran');
  assert.equal(h('batal', t, { id: b.id }).ralat, 'kebenaran'); assert.equal(h('tempah', t2, { id: a.id, b: { ...asal, mula: 900, tamat: 960 } }).ralat, 'kebenaran');
  s.emel.length = 0; assert.ok(h('status', t, { id: a.id, status: 'Diluluskan' }).ok, 'PIC meluluskan tempat jagaannya'); assert.equal(s.data().tempahan.find(x => x.id === a.id).status, 'Diluluskan');
  assert.deepEqual(s.emel.map(m => m.to), [e]); assert.match(s.emel[0].body, /diluluskan/); s.emel.length = 0;
  const p = h('tempah', t, { id: a.id, sebab: 'Lawatan segera', b: { ...asal, mula: 900, tamat: 960 } }); assert.equal(p.status, 'Diluluskan', 'kekal diluluskan'); assert.ok(!p.kod); assert.equal(p.emelPemohon, true);
  assert.equal(s.emel[0].to, e); assert.match(s.emel[0].body, /diubah oleh PIC Amir[\s\S]*15:00[\s\S]*Lawatan segera[\s\S]*Dewan, 10\/05\/2099, 10:00/); assert.equal(s.data(s.admin).tempahan[0].tel, '555-0199');
  assert.equal(h('tempah', t, { id: a.id, b: { ...asal, fid: s.bilik.id } }).ralat, 'bertindih');
  assert.equal(h('tempah', t, { id: a.id, b: { ...asal, fid: s.bilik.id, mula: 1200, tamat: 1260 } }).status, 'Menunggu', 'tempat PIC lain perlu kelulusan'); assert.equal(h('batal', t, { id: a.id }).ralat, 'kebenaran');
  s.emel.length = 0; assert.ok(h('batal', t2, { id: b.id, sebab: 'Rosak' }).ok); assert.match(s.emel[0].body, /dibatalkan oleh PIC Siti[\s\S]*Sebab: Rosak/);
  assert.equal(h('data', t.replace(/^pic:\w+/, 'admin')).ralat, 'token'); assert.equal(h('data', t.replace(/^(pic:)\w+/, '$1' + s.data(s.admin).pic[1].id)).ralat, 'token');
  const l = s.data(s.admin).pic; u.pic({ ...l[0], fasiliti: [] }); assert.deepEqual(h('data', t).sesi.tempat, []); u.pic({ ...l[0], emel: 'baru@contoh.my', fasiliti: [s.dewan.id] }); assert.equal(h('data', t).ralat, 'token');
  u.padamPic({ id: l[1].id }); assert.equal(h('data', t2).ralat, 'token');
});

test('senarai staf hanya untuk admin, tanpa lajur lain', () => {
  const s = mula(), h = token => s.hantar({ aksi: 'staf', token }); assert.deepEqual(h(s.admin).staf, []);
  s.g.SpreadsheetApp.getActive().insertSheet('Staf').sel.splice(0, 1, ['Nama', 'No gaji', 'Jawatan', 'Emel', 'Telefon'], ['ALI BIN ABU', '123', 'GURU', 'ali@contoh.my', '555-0101'], ['', '', '', '', '']);
  assert.deepEqual(h(s.admin).staf, [{ nama: 'ALI BIN ABU', jawatan: 'GURU', emel: 'ali@contoh.my', tel: '555-0101' }]);
  assert.equal(h().ralat, 'kebenaran'); assert.ok(!JSON.stringify(s.data(s.admin)).includes('ALI BIN ABU'));
});

test('kata laluan PIC: sendiri-sendiri, dikunci, tamat bila ditukar atau PIC dibuang', () => {
  const s = mula(), u = urus(s), h = (aksi, o = {}, token) => s.hantar({ aksi, token, ...o }), A = 'a@contoh.my', B = 'b@contoh.my';
  u.pic({ nama: 'A', emel: A, fasiliti: [s.dewan.id] }); u.pic({ nama: 'B', emel: B, fasiliti: [s.bilik.id] });
  const kod = emel => { s.emel.length = 0; h('kodPic', { emel }); return /Kod anda: (\w{6})/.exec(s.emel[0].body)[1]; }, masuk = (emel, kata) => h('masukPic', { emel, kata });
  for (const [e, k] of [[A, ''], [A, '-'], ['x@contoh.my', 'x']]) assert.equal(masuk(e, k).ralat, 'kataPic');
  const k = kod(A); assert.equal(h('tetapKataPic', { emel: A, kod: k, kata: 'pendek' }).ralat, 'pendek'); assert.equal(h('tetapKataPic', { emel: B, kod: k, kata: 'KataLaluan#1' }).ralat, 'kodSalah');
  const t = h('tetapKataPic', { emel: A, kod: k, kata: 'KataLaluan#1' }).token; assert.equal(h('data', {}, t).sesi.nama, 'A'); assert.ok(masuk('A@Contoh.my', 'KataLaluan#1').ok);
  assert.equal(masuk(B, 'KataLaluan#1').ralat, 'kataPic'); assert.equal(h('masuk', { kata: 'KataLaluan#1' }).ralat, 'kata', 'kata laluan PIC bukan kata laluan admin');
  for (let i = 0; i < 20; i++) masuk(A, 'x'); assert.equal(masuk(A, 'KataLaluan#1').ralat, 'dikunci');
  assert.ok(h('tetapKataPic', { emel: A, kod: kod(A), kata: 'KataLaluan#2' }).ok); assert.equal(h('data', {}, t).ralat, 'token'); const t2 = masuk(A, 'KataLaluan#2').token; assert.ok(t2);
  u.padamPic({ id: s.data(s.admin).pic[0].id }); assert.equal(h('data', {}, t2).ralat, 'token'); u.pic({ nama: 'A', emel: A, fasiliti: [] }); assert.equal(masuk(A, 'KataLaluan#2').ralat, 'kataPic', 'mesti ditetapkan semula');
});

test('benarkanEmel meminta kebenaran, menguji e-mel dan membuang amaran', () => {
  const s = mula(); s.g.emelRosak = true; assert.throws(() => s.g.benarkanEmel()); s.tempah({ emel: 'ali@contoh.my' }); assert.ok(s.data(s.admin).emelGagal);
  s.g.emelRosak = false; s.g.benarkanEmel(); assert.equal(s.emel[0].to, 'pemilik@contoh.my'); assert.equal(s.data(s.admin).emelGagal, ''); assert.equal(s.data().tempahan.length, 1);
});
test('admin memilih tempat yang disorok daripada setiap skrin', () => {
  const s = mula(), skrin = o => s.hantar({ aksi: 'skrin', token: s.admin, skrin: o }), lihat = () => s.data().skrin;
  s.kunci.luar = false; delete s.buku.Skrin; // helaian belum disediakan selepas Code.gs dikemas kini
  const asal = [{ id: 'guard', nama: 'Skrin guard', sorok: [] }]; assert.deepEqual(lihat(), asal);
  assert.equal(s.hantar({ aksi: 'skrin', skrin: { ...asal[0], sorok: [s.bilik.id] } }).ralat, 'kebenaran');
  assert.ok(skrin({ ...asal[0], sorok: [s.bilik.id, s.bilik.id, 'tiada'] }).ok); assert.deepEqual(lihat()[0].sorok, [s.bilik.id]);
  assert.ok(s.fasiliti({ nama: 'Surau' }).ok); assert.deepEqual(lihat()[0].sorok, [s.bilik.id], 'tempat baharu tidak disorok');
  // Skrin kedua tidak mengganggu skrin guard.
  const b = skrin({ nama: 'Lobi', sorok: [s.dewan.id] }); assert.ok(b.ok); assert.equal(skrin({ nama: 'lobi', sorok: [] }).ralat, 'nama');
  assert.deepEqual(lihat().map(x => [x.nama, x.sorok]), [['Skrin guard', [s.bilik.id]], ['Lobi', [s.dewan.id]]]);
  assert.ok(skrin({ ...asal[0], sorok: [] }).ok); assert.deepEqual(lihat().map(x => x.sorok), [[], [s.dewan.id]]);
  assert.equal(skrin({ id: 'X', nama: 'Y', sorok: [] }).ralat, 'tiada'); assert.equal(skrin({ nama: 'Z' }).ralat, 'input');
  const padam = (id, token = s.admin) => s.hantar({ aksi: 'padamSkrin', token, id });
  assert.equal(padam(b.id, '').ralat, 'kebenaran'); assert.equal(padam('guard').ralat, 'input');
  assert.ok(padam(b.id).ok); assert.deepEqual(lihat(), asal); assert.equal(s.kunci.luar, false);
});
