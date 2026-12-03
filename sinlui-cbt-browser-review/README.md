# Kajian awal: Sinlui CBT Browser

Tanggal pemeriksaan: 3 Desember 2026

## Ringkasan

Installer yang diberikan adalah `Sinlui.CBT.Browser.Setup.1.3.0.exe`. Folder proyek yang tersedia berisi aplikasi **FocusStudy**, bukan source code Sinlui CBT Browser. Pencarian nama Sinlui/CBT Browser di source proyek tidak menemukan kecocokan.

Saya tidak menjalankan, mengekstrak, atau mendekompilasi installer. Source code dan perilaku aplikasi Sinlui tidak dapat dipastikan dari file installer saja. Karena itu, hasil kajian keamanan kode di bawah hanya berlaku untuk source FocusStudy yang ada di workspace; hasil ini bukan sertifikasi keamanan installer Sinlui.

## Pemeriksaan file installer

- Lokasi: `C:\Users\louis\Downloads\Sinlui.CBT.Browser.Setup.1.3.0.exe`
- Ukuran: 362.225.718 byte
- SHA-256: `0329ED5F00EFE6BC6E2CC951B020ADDE0B46DB77AB62B907940941CD7DF47CDD`
- Status tanda tangan Authenticode: **NotSigned**

Tidak adanya tanda tangan digital berarti penerbit file tidak terverifikasi melalui tanda tangan tersebut. Itu **tidak dengan sendirinya membuktikan bahwa file berbahaya ataupun aman**. Hash di atas hanya mengidentifikasi file yang diperiksa; hash tidak memberikan verdict keamanan tanpa pembanding tepercaya.

## Source yang tersedia dan peran server

Source yang diperiksa adalah aplikasi FocusStudy:

- [`../src/`](../src/) — antarmuka web dan fitur aplikasi.
- [`../server.ts`](../server.ts) — server Express dan API. Server memeriksa bearer token Supabase pada endpoint AI, OCR, dan push yang dilindungi. Secara default server bind ke `127.0.0.1`.
- [`../supabase/migrations/20261202170000_auth_and_user_state.sql`](../supabase/migrations/20261202170000_auth_and_user_state.sql) — tabel profil/data pengguna dan kebijakan akses per pengguna.
- [`../supabase/migrations/20261203105000_exam_alarm_push.sql`](../supabase/migrations/20261203105000_exam_alarm_push.sql) — tabel langganan dan antrean alarm push; akses dibatasi untuk operasi server `service_role`.
- [`../README.md`](../README.md) — panduan konfigurasi dan deployment.

Alur sederhananya: browser mengirim permintaan API beserta token Supabase; server memverifikasi token, kemudian menggunakan layanan yang dikonfigurasi. Teks belajar, gambar, dan teks PDF yang dikirim untuk fitur AI/OCR diteruskan ke endpoint FreeLLMAPI yang dikonfigurasi. Alarm push memakai antrean Supabase dan kredensial server untuk mengirim notifikasi.

## Apakah siswa bisa mengambil soal sebelum ujian?

**Belum dapat dipastikan untuk Sinlui CBT Browser.** Source client/server Sinlui, dokumentasi API, dan akses ke server uji tidak tersedia untuk diperiksa. Karena itu tidak ada dasar untuk menyatakan soal bisa atau tidak bisa diambil sebelum waktu ujian. Tidak ada endpoint Sinlui yang diuji.

Secara umum, pembatasan harus dilakukan oleh server setiap kali soal diminta—bukan hanya dengan menyembunyikan tombol atau halaman di browser. Server perlu memeriksa identitas peserta, hak akses ke ujian, token yang sesuai, dan jendela waktu menggunakan waktu server. Data soal sebaiknya tidak dikirim atau dicache ke perangkat sebelum peserta berhak memulai.

Untuk memverifikasinya secara aman, penerbit/sekolah perlu menyediakan source resmi atau dokumentasi API dan lingkungan staging. Pengujian harus memastikan akun peserta yang sah tidak menerima isi soal sebelum jadwal, dengan token salah/kedaluwarsa, atau untuk ujian/peserta lain; setelah jadwal dibuka, peserta yang berhak dapat memulai. Ini adalah daftar persyaratan pengujian, bukan hasil yang sudah dijalankan pada Sinlui.

## Hasil kajian source FocusStudy

Dalam source yang ditinjau tidak ditemukan kerentanan keamanan yang terkonfirmasi. Pemeriksaan menemukan beberapa perlindungan yang terlihat di kode:

- Endpoint yang dilindungi memvalidasi bearer token Supabase.
- Migrasi menetapkan kebijakan RLS per pengguna untuk data aplikasi.
- Tabel push dan fungsi klaim antrean dibatasi untuk `service_role`.
- Server menggunakan loopback sebagai alamat bind default.

Hal-hal yang masih perlu diperhatikan:

- Data teks, gambar, dan hasil ekstraksi PDF untuk AI/OCR dikirim ke penyedia FreeLLMAPI. Retensi dan penggunaan data oleh penyedia tidak dapat dipastikan dari source ini.
- Sebagian state aplikasi berada di `localStorage`; JavaScript yang berjalan pada origin yang sama dapat membacanya, dan data dapat tertinggal pada browser/perangkat bersama.
- README menyebut nomor telepon dikumpulkan tetapi tidak diverifikasi.
- Source saja tidak memastikan konfigurasi produksi: status migrasi dan RLS di Supabase, aturan verifikasi akun, TLS/reverse proxy, firewall, pembatasan akses, atau apakah secrets server benar-benar tidak terekspos.

## Kesimpulan dan langkah aman

Source FocusStudy yang tersedia menunjukkan sejumlah kontrol keamanan dan tidak menghasilkan temuan kerentanan terkonfirmasi dalam kajian ini. Namun, saya **tidak bisa menyimpulkan bahwa installer Sinlui CBT Browser aman**: source Sinlui tidak tersedia, installer tidak bertanda tangan, dan file tidak dijalankan atau dianalisis secara dinamis.

Installer adalah program terkompilasi; source asli yang lengkap tidak dapat dipulihkan secara andal dari installer. Folder ini berisi laporan, bukan salinan source Sinlui. Untuk mendapatkan source lengkap, minta repositori atau source resmi dari penerbit yang berwenang.

Sebelum memasang installer:

1. Dapatkan installer dari kanal resmi penerbit dan minta checksum SHA-256 resmi serta source/kebijakan privasinya.
2. Cocokkan checksum dan tanda tangan digital (jika penerbit menyediakannya); pindai dengan Windows Security atau solusi tepercaya.
3. Jika tetap perlu menguji, gunakan mesin virtual terisolasi tanpa akun/data penting dan tanpa hak administrator.
4. Untuk menilai keamanan server Sinlui, minta arsitektur/API, konfigurasi deployment, kebijakan penyimpanan data, dan bukti pengujian keamanan dari penerbit. Jangan mengirim kredensial atau data siswa saat melakukan pengujian.
