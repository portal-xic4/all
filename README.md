# Light

Aplikasi belajar dengan dashboard akademik, materi berbantuan AI, jadwal, rapor, kuis, dan pemutar musik.

## Google Docs untuk materi

Tab **Materi** menyimpan catatan per mapel dan bab pada data akun Light. Untuk membuat dan menyinkronkan dokumen, siapkan Google Cloud project, aktifkan Google Docs API dan Google Drive API, buat OAuth Client ID tipe Web, lalu tambahkan origin aplikasi (misalnya `https://portal-xic4.github.io` dan `http://localhost:3000`) ke Authorized JavaScript origins. Isi `VITE_GOOGLE_CLIENT_ID` di `.env.local` dan build ulang.

Light meminta izin dokumen Google saat pengguna memilih **Buat Google Doc**. Access token hanya disimpan sementara di memori tab browser dan tidak dikirim ke server Light atau disimpan ke localStorage. Dokumen yang dibuat aplikasi dapat disinkronkan dari rangkuman materi; hapus materi di Light tidak otomatis menghapus dokumen Google.

## Menyiapkan akun Supabase

1. Buat proyek di Supabase.
2. Dari SQL Editor, jalankan migrasi berurutan di folder [supabase/migrations](./supabase/migrations). Migrasi tersebut membuat profil, penyimpanan data per akun, kebijakan Row Level Security (RLS), serta antrean alarm ujian dan langganan push.
3. Aktifkan autentikasi email/password. Atur panjang minimum password menjadi 12 karakter dan tambahkan `http://localhost:3000`, `http://127.0.0.1:3000`, serta URL produksi pada daftar redirect URL Supabase.
4. Salin `.env.example` menjadi `.env.local`, lalu isi `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, dan konfigurasi FreeLLMAPI. Gunakan publishable/anon key Supabase saja; jangan pernah menaruh service-role key di frontend.

## Menjalankan aplikasi

1. Gunakan Node.js 22 atau lebih baru dan pastikan aplikasi FreeLLMAPI berjalan di `127.0.0.1:31415`.
2. Buat API key di halaman Keys FreeLLMAPI, lalu isi `.env.local`:

   ```env
   FREELLMAPI_API_KEY=isi_api_key_di_sini
   FREELLMAPI_BASE_URL=http://127.0.0.1:31415/v1
   FREELLMAPI_MODEL=auto
   ```

3. Pasang dependensi dengan `npm install --legacy-peer-deps`, lalu jalankan atau mulai ulang server setelah mengubah konfigurasi:

   ```sh
   npm run dev
   ```

4. Buka `http://localhost:3000`. Daftar dengan nama, email, nomor telepon, dan password; bila verifikasi email aktif, konfirmasi email sebelum masuk. Endpoint AI juga memerlukan sesi login yang valid.
5. Buka `http://localhost:3000/api/health`. Respons `{"status":"ok","hasKey":true}` berarti server membaca API key FreeLLMAPI; router FreeLLMAPI juga harus tetap berjalan.

Data jadwal, nilai, preferensi, dan progres kuis disimpan per pengguna di Supabase dan dilindungi RLS. Data lokal lama dipindahkan sekali ke akun pertama yang login pada browser tersebut; salinan lokal lama tetap dipertahankan. Nomor telepon dikumpulkan sebagai data profil wajib, tetapi tidak diverifikasi melalui OTP.

## Kuis

Mode Penyusunan Soal mendukung pembuatan soal manual maupun dari AI. AI menerima jumlah soal yang diminta dan menyusunnya dalam batch paling banyak 10 soal per permintaan; tidak ada batas total tetap pada aplikasi, tetapi kuota provider dan pembatasan API tetap berlaku. Pilih satu atau lebih tipe: pilihan ganda, PG kompleks, menjodohkan, isian singkat, benar/salah, atau benar/salah kompleks. Mode Tes memisahkan pengerjaan dari penyusunan, mendukung catatan alasan per nomor, dan menampilkan penilaian serta pembahasan setelah tes dikumpulkan.

Persamaan LaTeX dapat ditulis dengan delimiter `$...$` untuk inline atau `$$...$$` untuk display.

## Modul belajar dan transkrip AI

Tab **Materi** dapat membuat kerangka belajar dari kisi-kisi, lalu menyusun modul satu bagian demi satu bagian. Target 6–54 halaman adalah perkiraan; panjang dan akurasi bergantung pada model, kuota, serta kelengkapan kisi-kisi. Proses dapat dibatalkan atau dilanjutkan, dan bagian yang telah selesai tetap tersedia. Hasil dapat disimpan ke Materi, diunduh sebagai DOCX, atau dicetak/disimpan sebagai PDF melalui dialog browser. Periksa kembali semua isi AI sebelum digunakan atau dibagikan.

Fitur **Transkrip PDF / gambar soal** menerima PDF, JPG, PNG, atau WEBP maksimal 5 MB. PDF dibatasi 10 halaman per proses; halaman yang sudah memiliki lapisan teks dibaca langsung dan halaman hasil pindai dikirim sebagai gambar untuk OCR multimodal. File yang lebih panjang perlu dibagi menjadi beberapa file. Transkrip dapat disimpan ke Materi atau diekspor sebagai DOCX/PDF; bagian yang tidak terbaca ditandai, dan hasil OCR perlu dikoreksi manual.

Kedua fitur memerlukan sesi login, server Light yang dapat diakses melalui `VITE_API_BASE_URL` jika frontend berada di domain lain, serta FreeLLMAPI dengan model yang mendukung masukan gambar untuk OCR hasil pindai. API key hanya berada di environment server. Transkrip dan kisi-kisi dikirim ke provider AI yang dikonfigurasi; jangan unggah materi sensitif atau data pribadi tanpa memastikan kebijakan provider.

## Nilai dari Excel

Pada tab **Nilai**, impor file `.xlsx` dari sheet pertama. Format lebar (satu baris per mapel dengan kolom `Nilai 1`, `Nilai 2`, dan seterusnya; kolom `index` opsional) maupun format panjang (`Mata Pelajaran`, `Nama Penilaian`, `Nilai`) didukung. Skor harus 0–100 dan maksimal 25 nilai per mapel. Pratinjau menampilkan nilai serta rata-rata mapel dan seluruh komponen sebelum diterapkan. Impor mengganti seluruh daftar mapel rapor dengan isi spreadsheet; karena file contoh tidak mencantumkan SKS/KKM, mapel impor menggunakan SKS 1 dan KKM 75.

## Jadwal pelajaran dari foto

Di tab **Jadwal**, gunakan **Impor Jadwal Foto** untuk mengirim foto atau teks tabel jadwal mingguan. AI membaca baris jam, waktu, mata pelajaran Senin–Jumat, dan istirahat lalu langsung mengganti jadwal pelajaran mingguan yang tersimpan untuk akun tersebut. Agenda ujian dan rencana belajar harian tidak ikut diubah.

## Alarm ujian di HP

Alarm mengirim notifikasi push 10 menit sebelum waktu ujian dalam zona WIB. Setelah bermigrasi dari alarm lama, nonaktifkan lalu aktifkan kembali alarm yang sudah tampak aktif agar langganan push perangkat tersimpan.

1. Pastikan aplikasi dipasang pada domain publik HTTPS dan server Node.js Light berjalan terus-menerus. Alarm tidak dapat dijamin pada `localhost`, server yang tidur, atau fungsi serverless tanpa worker terjadwal.
2. Buat VAPID keys dengan `npx web-push generate-vapid-keys`. Isi `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, dan `VAPID_SUBJECT` pada environment server. Simpan `SUPABASE_SERVICE_ROLE_KEY` hanya di environment server; jangan pernah memakai awalan `VITE_` atau mengirimkannya ke browser.
3. Jalankan migrasi Supabase terbaru, mulai ulang server, lalu buka Light melalui HTTPS.
4. Di Android, buka Light di Chrome dan izinkan notifikasi saat diminta. Di iPhone/iPad, tambahkan Light ke Layar Utama, buka dari ikon tersebut, lalu izinkan notifikasi. Browser dan OS harus mendukung Web Push.
5. Di tab **Jadwal**, aktifkan alarm untuk setiap ujian. Perangkat akan menerima notifikasi sistem; bunyi dan tampilannya mengikuti pengaturan notifikasi perangkat.

Server memeriksa antrean setiap 15 detik dan mengirim ke semua perangkat yang berlangganan pada akun tersebut. Gunakan proses server persisten satu atau beberapa instance (antrean memiliki klaim atomik). Jika seluruh perangkat offline lebih dari 10 menit, push kedaluwarsa dan tidak dikirim sebagai pengingat terlambat.

## Spotify

Tempel tautan lagu atau playlist Spotify pada tab Musik untuk menampilkan Spotify Embed. Untuk mengambil tautan, pilih **Bagikan → Salin tautan** di Spotify. Integrasi ini tidak menggunakan Spotify Web API atau meminta login Spotify di Light; pengalaman pemutaran tetap mengikuti ketersediaan konten dan kebijakan Spotify.

API key FreeLLMAPI hanya dibaca oleh server dari `.env.local`; jangan memasukkannya ke kode frontend, mengirimkannya lewat chat, atau meng-commit file `.env.local`. Untuk server lokal, gunakan base URL loopback yang ditunjukkan di atas. Publishable/anon key Supabase memang digunakan browser dan hanya aman jika RLS aktif. File `.env.local` dikecualikan oleh `.gitignore`.

## Keamanan server

- Server hanya mendengarkan `127.0.0.1` secara default. Jangan mengubah `HOST` ke `0.0.0.0` kecuali server berada di belakang reverse proxy yang dikonfigurasi dengan TLS, firewall, dan autentikasi. Jika menggunakan proxy, isi `TRUST_PROXY` hanya dengan alamat/range proxy tepercaya agar batas permintaan memakai alamat klien yang benar; jangan percaya header proxy dari koneksi langsung.
- Untuk memisahkan frontend GitHub Pages dan server API, isi `VITE_API_BASE_URL` dengan origin HTTPS server, dan `ALLOWED_ORIGINS` di server dengan origin frontend yang tepat (contoh `https://portal-xic4.github.io`). CORS tidak menggunakan wildcard; jangan menaruh secret server di variabel `VITE_`.
- Endpoint AI memverifikasi access token Supabase sebelum memakai API key FreeLLMAPI. Kunci provider hanya dikirim dari server ke base URL yang dikonfigurasi. Data belajar dan profil dipisahkan per `user_id` oleh kebijakan RLS; jangan menonaktifkan kebijakan tersebut atau menaruh service-role key di frontend.
- Pembatasan 20 permintaan API per alamat klien per menit (health check dikecualikan) adalah perlindungan dasar, bukan perlindungan DDoS; penghitungnya disimpan di memori dan akan reset saat server dimulai ulang.
- Permintaan JSON dibatasi 8 MB, teks dan unggahan divalidasi, dan error internal tidak dikirimkan ke browser.
- Untuk server publik, tetap gunakan reverse proxy dengan TLS, firewall, autentikasi/mitigasi bot yang sesuai, dan pemantauan log. Siapkan kebijakan privasi yang sesuai sebelum mengumpulkan data pengguna.
