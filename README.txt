RI 2025 — WEBSITE PUBLIK + ADMIN
================================

FILE
- index.html       : website publik
- admin.html       : halaman login dan dashboard admin
- style.css        : desain
- public.js        : membaca konten publik dari Supabase
- admin.js         : login dan CRUD konten
- config.js        : konfigurasi URL dan anon/publishable key Supabase
- supabase-setup.sql : tabel dan aturan keamanan database

LANGKAH SETUP
1. Buat project di https://supabase.com/
2. Buka SQL Editor, jalankan seluruh isi supabase-setup.sql.
3. Buka Project Settings > API, salin Project URL dan anon/publishable key.
4. Tempel keduanya di config.js. JANGAN PERNAH memakai service_role/secret key di frontend.
5. Di Supabase Authentication, buat satu user admin secara manual (Add user). Jangan menyediakan pendaftaran publik.
6. Salin UUID user tersebut dari Authentication > Users.
7. Di SQL Editor jalankan:
   insert into public.admins (user_id) values ('UUID-ADMIN-DARI-AUTH');
   Ganti teks UUID dengan UUID akun admin yang dibuat.
8. Uji login di admin.html. Akun yang tidak tercatat di tabel admins tidak dapat mengelola konten.
9. Upload seluruh file ke repository GitHub.
10. Aktifkan GitHub Pages dari Settings > Pages, pilih branch utama dan folder root.
11. Tambahkan URL website publik dan URL admin.html ke daftar URL redirect yang diizinkan di Supabase Auth bila diminta.

CARA MENGELOLA KONTEN
- Buka admin.html dan login.
- Pilih bagian, isi judul/deskripsi, dan data tambahan JSON bila diperlukan.
- Simpan. Konten berstatus publik akan muncul di index.html.
- Untuk jadwal, contoh JSON:
  {"hari":"Senin","waktu":"08.00-10.00","matkul":"Basis Data","dosen":"Nama Dosen","ruang":"R.201"}
- Untuk anggota, contoh JSON:
  {"peran":"Mahasiswa"}
- Untuk profil/struktur/informasi, judul dan deskripsi dapat diisi langsung.

KEAMANAN
- Jangan membagikan password admin.
- Jangan memasukkan service_role key ke config.js.
- Hanya UUID yang dimasukkan ke tabel admins yang memiliki akses admin.
- RLS aktif untuk membatasi akses database.
- Jangan menampilkan NPM, nomor pribadi, atau foto anggota tanpa persetujuan.
- Starter ini menyimpan teks dan metadata. Upload foto galeri ke Supabase Storage dengan bucket dan policy khusus admin perlu ditambahkan sebelum fitur upload foto digunakan.
- Sebelum dipakai sungguhan, uji semua policy dengan akun publik dan akun admin.
