# website-ops

Action GitHub yang dipakai bersama oleh nawwaf_friends, kalih-signature, sdbi, dan arasi. Sebelumnya
logika yang sama disalin ke tiap repo sebagai bash di dalam YAML, jadi setiap perbaikan
harus dibuat tiga kali dan tidak bisa dites.

| Action | Gunanya |
|---|---|
| `actions/kabari` | Kirim pesan ke grup tim lewat `OPS_ALERT_WEBHOOK_URL` |
| `actions/cek-situs` | Pastikan halaman membalas 200 **dan** `<title>`-nya memuat nama situs (menangkap halaman parkir domain dan suspend hosting); kabari grup kalau tidak |
| `actions/cek-domain` | Baca tanggal kedaluwarsa domain `.com` atau `.id` (termasuk `.co.id`) dari RDAP; kabari grup mulai 60 hari sebelum habis |
| `actions/cek-kembaran` | Pastikan berkas yang sengaja disalin sama persis ke beberapa repo situs (ditandai "Berkas ini sama persis di ...") memang masih sama; kabari grup kalau ada yang terbelah. Daftarnya di `KELOMPOK`, `lib/cek-kembaran.mjs` |
| `actions/cek-link` | Buka semua halaman di sitemap, periksa link internal dan gambar (termasuk cdn.sanity.io); kabari grup kalau ada yang 404/5xx. Link ke situs luar tidak diperiksa (media sosial menolak server walau halamannya hidup) |

Logikanya ada di `lib/`, dites di `test/` (`npm test`, Node 20+). Berkas `main.mjs` di tiap
action cuma membaca input dari env lalu memanggil `lib/`.

## Memakai

```yaml
- uses: Marlblue/website-ops/actions/cek-situs@<sha> # vX
  with:
    url: https://kalihcoffee.com/
    penanda: Kalih Signature
    label: kalihcoffee.com
    webhook: ${{ secrets.OPS_ALERT_WEBHOOK_URL }}
```

Dipaku per SHA seperti action lain di ketiga repo. Setelah mengubah repo ini: tes, push,
lalu naikkan SHA-nya di ketiga repo pemakai.

Repo ini publik (sejak 15 Oktober 2026), jadi repo mana pun bisa memakai action-nya tanpa
pengaturan akses. Karena itu juga: jangan menaruh alamat email, nama orang, atau nilai
rahasia di berkas mana pun di sini. Semuanya ikut terbaca dari riwayat git.

## Pemantauan terpusat

Cek situs hidup, link rusak, dan masa berlaku domain dijalankan dari `.github/workflows/`
di repo ini, satu job per situs, bukan dari repo situsnya. Repo publik tidak memakai jatah
menit Actions; di repo situs yang private ketiganya memakan sekitar 110 dari 2.000 menit
gratis sebulan, dan jatah itu sempat habis (November 2026) sampai deploy ikut berhenti.

| Workflow | Jadwal | Situs |
|---|---|---|
| `cek-situs.yml` | tiap 15 menit (menit 4, 19, 34, 49) | kalihcoffee.com, sekolahdigitalbisnis.com, nawwafresto.com, arasinusa.co.id |
| `cek-link.yml` | Senin 08.00 WIB | kalihcoffee.com, sekolahdigitalbisnis.com, nawwafresto.com, arasinusa.co.id |
| `cek-domain.yml` | Senin 08.00 WIB | kalihcoffee.com, sekolahdigitalbisnis.com, nawwafresto.com, arasinusa.co.id |
| `cek-kembaran.yml` | Senin 08.00 WIB | berkas kembar di sdbi, kalih-signature, nawwaf_friends, arasi |

Jadwal GitHub tidak bisa diandalkan untuk mendeteksi situs mati: saat antrean penuh, run
terjadwal dibuang. Hari pertama `cek-situs.yml` dengan `*/15` cuma jalan sekali dalam 23
jam, dan cek tiap 30 menit di repo situs lain juga cuma beberapa kali sehari. Pemantau
utama situs mati adalah **UptimeRobot** (akun gratis, cek tiap 5 menit), satu monitor
HTTP(s) per situs, dipasang manual lewat dashboard 1 Desember 2026 untuk kalihcoffee.com,
sekolahdigitalbisnis.com, nawwafresto.com, dan arasinusa.co.id.

Monitor HTTP(s) cuma tahu situsnya membalas atau tidak. Halaman parkir domain atau suspend
hosting yang tetap membalas HTTP 200 dianggap sehat oleh UptimeRobot; yang menangkapnya
adalah `cek-situs` di sini, lewat `penanda` di judul halaman. Karena itu workflow di atas
jangan dimatikan walau UptimeRobot sudah ada.

Kabar UptimeRobot cuma lewat email akun dan notifikasi aplikasi HP: integrasi Telegram
butuh paket berbayar. Jadi yang mengabari **grup** tetap workflow di atas, yang jalan
sebagai lapisan kedua. Klien baru berarti satu monitor baru di dashboard UptimeRobot juga.

`cek-domain` membaca domain `.com` (Verisign) dan semua turunan `.id`, termasuk `.co.id`
(PANDI). TLD lain perlu ditambahkan dulu di `SERVER_RDAP` di `lib/cek-domain.mjs`; sampai
itu dilakukan, job-nya merah dengan pesan yang menyebut caranya.

sdbi dan nawwaf_friends ikut dipindah ke sini 1 Desember 2026, supaya klien baru cukup
ditambah satu job di tiap workflow, bukan tiga berkas yang disalin ke repo-nya. Yang tetap
tinggal di sdbi cuma pemeriksaan cron cPanel (`cek-cron.yml` di sana), karena butuh secret
`CRON_SECRET` milik sdbi. arasi ikut dipindah ke sini 2 Desember 2026, bersamaan dengan
dihapusnya cek yang sama di repo arasi.
Memindahkan situs ke sini berarti menghapus workflow yang sama di repo asalnya pada waktu
yang sama, supaya grup tidak dikabari dua kali.

Butuh secret `OPS_ALERT_WEBHOOK_URL` di repo ini (Settings > Secrets and variables > Actions),
nilainya sama dengan di repo situs. Tanpa secret itu pesannya cuma dicetak di log dan tidak
terkirim, tanpa peringatan apa pun.
