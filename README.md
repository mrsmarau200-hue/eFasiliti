# eFasiliti

Sistem tempahan fasiliti untuk staf MRSM Arau. Halaman dihoskan di GitHub Pages, data disimpan dalam Google Sheet melalui Google Apps Script.

- Tempahan yang bertindih pada fasiliti, tarikh dan masa sama ditolak oleh pelayan, termasuk apabila dua orang menekan "Tempah" serentak.
- Borang satu lajur: tempoh (1 hingga 4 jam, 1 atau 2 hari), tempat, tarikh, masa mula yang masih kosong, kemudian maklumat pemohon.
- Halaman Status ada satu tab bagi setiap tempat. Halaman Kalendar menunjukkan sebulan, dan jadual masa bagi hari yang ditekan.
- Siapa cepat dia dapat: permohonan yang menunggu atau diluluskan memegang slot. Slot dibuka semula jika permohonan ditolak atau dibatalkan.
- Admin meluluskan atau menolak permohonan. Pindaan oleh pemohon perlu diluluskan semula.
- Setiap fasiliti ada waktu buka dan tutup, serta seorang atau beberapa PIC. Dalam Sheet, asingkan nama dan telefon PIC dengan `;` mengikut susunan yang sama.
- Staf terus menempah tanpa log masuk. Sesiapa yang ada pautan boleh melihat jadual, status, nama pemohon dan PIC; telefon pemohon hanya dilihat admin.
- Admin masuk dengan kata laluan untuk mengurus fasiliti, PIC dan semua tempahan.
- Pemohon boleh mengisi catatan lain, contohnya keperluan LCD atau pembesar suara.
- Setiap tempahan mendapat kod 6 aksara untuk mengubah atau membatalkannya dari peranti lain.

## Pemasangan

1. Buka Google Sheet "Tempahan Fasiliti", kemudian **Extensions > Apps Script**.
2. Gantikan isi `Code.gs` dengan [apps-script/Code.gs](apps-script/Code.gs) dan simpan.
3. Muat semula Google Sheet. Dalam menu **Tempahan**, jalankan **Sediakan helaian** dan **Tetapkan kata laluan admin**. Google akan meminta kebenaran pada kali pertama.
4. Dalam Apps Script: **Deploy > New deployment > Web app**. Pilih *Execute as: Me* dan *Who has access: Anyone*. Salin URL yang berakhir dengan `/exec`.
5. Tampal URL itu pada `API_URL` dalam `index.html`.
6. Di GitHub: **Settings > Pages > Deploy from a branch > main**. Pada pelan GitHub Free, repositori mesti *public* untuk menggunakan Pages.

Selepas mengubah `Code.gs`, guna **Deploy > Manage deployments > Edit > New version** supaya URL kekal sama.

Jangan simpan kata laluan atau data tempahan dalam repositori ini.

## Ujian

`node --test ujian/api.test.js` (Node 20 atau lebih baharu)
