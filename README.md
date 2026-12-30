# eFasiliti

Sistem tempahan fasiliti untuk staf MRSM Arau. Halaman dihoskan di GitHub Pages, data disimpan dalam Google Sheet melalui Google Apps Script.

- Tempahan yang bertindih pada fasiliti, tarikh dan masa sama ditolak oleh pelayan, termasuk apabila dua orang menekan "Tempah" serentak.
- Borang satu lajur: tempat, tarikh dan masa, kemudian maklumat pemohon. "Ikut jam" memilih masa mula dan masa tamat; "Ikut hari" memilih hari pertama dan hari terakhir (1 hingga 7 hari berturut-turut, termasuk Sabtu dan Ahad) dengan masa yang sama setiap hari, jadi waktu lain pada hari itu kekal terbuka.
- Halaman Kalendar menunjukkan sebulan, kemudian jadual masa dan senarai tempahan (dengan status) bagi hari yang ditekan. Pemohon mengubah atau membatalkan di situ dengan kod tempahan. Pautan lama `#status-tempahan` dalam e-mel dibuka di Kalendar.
- Siapa cepat dia dapat: permohonan yang menunggu atau diluluskan memegang slot. Slot dibuka semula jika permohonan ditolak atau dibatalkan.
- Admin meluluskan atau membatalkan semua permohonan; PIC melakukannya bagi tempat jagaannya sahaja, dan kelulusan seorang PIC sudah mencukupi. Sebab wajib diisi semasa membatalkan dan dihantar kepada pemohon. Pindaan oleh pemohon perlu diluluskan semula.
- Setiap fasiliti ada waktu buka dan tutup, serta seorang atau beberapa PIC. Maklumat PIC disimpan dalam helaian PIC; helaian Fasiliti merujuk nama PIC, diasingkan dengan `;`.
- Staf terus menempah tanpa log masuk. Sesiapa yang ada pautan boleh melihat jadual, status, nama pemohon dan PIC; telefon dan e-mel pemohon hanya dilihat admin dan PIC yang menerima e-mel.
- Halaman admin (`admin.html`) dilindungi kata laluan: dashboard, kelulusan, tambah atau padam fasiliti, serta tambah, ubah atau buang PIC dan tempat jagaannya.
- Setiap tempahan, pindaan dan pembatalan dihantar melalui e-mel kepada semua PIC tempat itu yang ada alamat e-mel. E-mel dihantar daripada akaun Google pemilik skrip dan tertakluk kepada had harian Google. Alamat e-mel PIC hanya dilihat admin.
- Admin boleh mencari staf semasa menambah PIC. Senarai diambil daripada helaian Staf (Nama, Jawatan, Emel, Telefon) dan hanya dihantar kepada admin yang sudah masuk.
- PIC masuk di `admin.html` dengan e-mel dan kata laluan sendiri. Kali pertama atau apabila terlupa, PIC menetapkannya dengan kod sekali guna yang dihantar ke e-mel berdaftar. PIC meluluskan, mengubah atau membatalkan tempahan di tempat jagaannya sahaja; fasiliti dan PIC kekal di bawah admin. Kebenaran disemak dalam `Code.gs`. Sebab perubahan dihantar kepada pemohon.
- Pemohon mengisi e-mel dan menerima pengesahan bersama kod tempahan, serta e-mel apabila tempahan diluluskan, ditolak, dipinda atau dibatalkan.
- Admin mengurus skrin paparan di halaman Skrin: tambah, namakan, pilih tempat, salin pautan dan padam. Setiap skrin ada pautan sendiri ikut namanya (`paparan.html?skrin=pentadbiran`); pautan ID (`guard.html?skrin=ID`) masih berfungsi; skrin guard ialah `paparan.html?skrin=guard`, dan `guard.html` membuka skrin yang sama dan tidak boleh dipadam.
- Paparan guard (`paparan.html?skrin=guard`) untuk PC di pondok guard: tempat yang perlu dibuka hari ini dan tempahan akan datang, yang sudah diluluskan sahaja. Tiada log masuk, dikemas kini sendiri setiap minit. Admin memilih tempat yang keluar di situ dengan "Papar di skrin guard" pada halaman Fasiliti (helaian Skrin menyimpan tempat yang disorok bagi setiap skrin, jadi tempat baharu terus dipaparkan; perlu `Code.gs` versi 13). Tulisan berjalan di bawah meringkaskan tempahan seterusnya. Nama dan telefon PIC dipaparkan; telefon dan e-mel pemohon tidak.
- Fasiliti yang masih ada tempahan akan datang tidak boleh dipadam.
- Medan "Catatan lain" (contohnya LCD atau pembesar suara) disembunyikan buat sementara. Tukar `CATATAN` kepada `true` dalam `index.html` untuk membukanya semula.
- Setiap tempahan mendapat kod 6 aksara untuk mengubah atau membatalkannya dari peranti lain.

## Pemasangan

1. Buka Google Sheet "Tempahan Fasiliti", kemudian **Extensions > Apps Script**.
2. Gantikan isi `Code.gs` dengan [apps-script/Code.gs](apps-script/Code.gs) dan simpan.
3. Muat semula Google Sheet. Dalam menu **Tempahan**, jalankan **Sediakan helaian**. Tetapkan kata laluan admin melalui pautan *Lupa atau belum ada kata laluan?* di `admin.html` (kod dihantar ke e-mel akaun Google pemilik skrip, sah 10 minit), atau melalui menu yang sama. Google akan meminta kebenaran pada kali pertama.
4. Dalam Apps Script: **Deploy > New deployment > Web app**. Pilih *Execute as: Me* dan *Who has access: Anyone*. Salin URL yang berakhir dengan `/exec`.
5. Tampal URL itu pada `API_URL` dalam `kongsi.js`.
6. Di GitHub: **Settings > Pages > Deploy from a branch > main**. Pada pelan GitHub Free, repositori mesti *public* untuk menggunakan Pages.

Selepas mengubah `Code.gs`, jalankan fungsi `benarkanEmel` sekali dalam Apps Script dan benarkan semua akses (ia juga menyediakan helaian dan menghantar e-mel ujian), kemudian guna **Deploy > Manage deployments > Edit > New version** supaya URL kekal sama.

Jangan simpan kata laluan atau data tempahan dalam repositori ini.

## Ujian

`node --test ujian/api.test.js` (Node 20 atau lebih baharu)
