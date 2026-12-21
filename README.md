# build-server-mirror

Situs dan skrip untuk membangun server mirror open source: Debian, Debian Security, Ubuntu, Ubuntu Releases (ISO), AlmaLinux, dan Kali Linux.
Semua repo dilayani lewat HTTP, HTTPS, dan rsync. Situsnya punya halaman Beranda (petunjuk pemakaian per distro), Jelajahi, Status sync, Traffic, dan Rsync, plus tampilan daftar folder yang serasi (nginx fancyindex). Tersedia bahasa Indonesia/Inggris dan tema terang/gelap.

## Isi repo

| Path | Isi | Lokasi di server |
|---|---|---|
| `web/` | Halaman situs, template daftar folder, ikon distro | root web, mis. `/var/www/html/mirror/` |
| `web/assets/config.example.js` | Contoh identitas situs (domain, nama, logo, kontak) | salin jadi `assets/config.js` |
| `scripts/mirror-sync.sh` | Sinkron Ubuntu (dua tahap), Ubuntu Releases, AlmaLinux, Kali, Kali ISO; per repo bisa dijalankan sendiri; tiap run dicatat untuk halaman Status | `/usr/local/bin/mirror-sync.sh` |
| `scripts/status.py` | Membuat `status.json` yang dibaca semua halaman | `/opt/mirror-status/status.py` |
| `config/mirror.conf.example` | Pengaturan server untuk kedua skrip | `/etc/mirror/mirror.conf` |
| `config/nginx/` | vhost nginx dan snippet fancyindex | `/etc/nginx/sites-available/`, `/etc/nginx/snippets/` |
| `config/rsyncd.conf` | Modul rsync publik | `/etc/rsyncd.conf` |
| `config/ftpsync/` | Konfigurasi ftpsync resmi Debian (archvsync) | `/etc/ftpsync/` |
| `config/kali/` | Persiapan mirror resmi Kali (push archvsync + ftpsync Kali) | `~archvsync/` |
| `config/crontab` | Jadwal sinkron dan status | crontab root |

## Cara kerja

- **Debian dan Debian Security** disinkron dengan [ftpsync](https://salsa.debian.org/mirror-team/archvsync), cara resmi untuk mirror Debian: Debian 4 kali sehari, Security tiap 2 jam.
- **Ubuntu** disinkron dua tahap sesuai anjuran mirror resmi Ubuntu: paket baru dulu tanpa indeks, lalu indeks dan penghapusan paket yang sudah dibuang upstream (`--delete-after`).
- **AlmaLinux** langsung dari sumber resmi `rsync.repo.almalinux.org` tiap 3 jam, dengan perintah rsync anjuran wiki mirror AlmaLinux.
- **Kali** tiap 6 jam dari mirror Kali lain: sumber di `KALI_SOURCES` dicoba berurutan dan yang dipakai adalah yang tanggal `InRelease`-nya tidak tertinggal lebih dari 12 jam dari Kali resmi, jadi mirror sumber yang macet otomatis dilewati. Paket disinkron dulu, indeks (`dists/`) terakhir. Setelah terdaftar sebagai mirror resmi, arsip Kali di-push oleh Kali sendiri (lihat `config/kali/`). ISO Kali (`kali-images`) sekali sehari.
- **Ubuntu Releases** dengan rsync biasa tiap 6 jam.
- Tiap repo punya kunci `flock` sendiri, jadi repo yang lama (mis. Ubuntu) tidak menahan repo lain. `mirror-sync.sh almalinux kali` hanya menyinkron repo yang disebut.
- **`status.py`** tiap 10 menit: waktu sinkron, riwayat run, umur data dibanding upstream (trace Debian, tanggal InRelease, berkas TIME AlmaLinux), traffic 24 jam dari log nginx, dan ruang disk.
  Dengan `--nightly` juga menghitung ukuran tiap repo dan traffic harian 30 hari.

## Pasang

```sh
apt install nginx libnginx-mod-http-fancyindex rsync certbot python3-certbot-nginx

# pengaturan server
install -D -m 644 config/mirror.conf.example /etc/mirror/mirror.conf   # lalu sunting
install -m 755 scripts/mirror-sync.sh /usr/local/bin/
install -D -m 755 scripts/status.py /opt/mirror-status/status.py

# situs
WEB=/var/www/html/mirror
mkdir -p $WEB && cp -r web/. $WEB/
cp $WEB/assets/config.example.js $WEB/assets/config.js                 # lalu sunting; taruh logo Anda di assets/
chown -R www-data:www-data $WEB

# nginx (ganti mirror.example.com dengan domain Anda)
cp config/nginx/mirror.conf /etc/nginx/sites-available/mirror
cp config/nginx/mirror-fancyindex.conf /etc/nginx/snippets/
ln -s /etc/nginx/sites-available/mirror /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx && certbot --nginx -d mirror.example.com

crontab config/crontab
```

ftpsync dipasang di `/opt/ftpsync` dari paket Debian `ftpsync`, dengan konfigurasi dari `config/ftpsync/`. Samakan `MIRRORNAME` di sana dengan `MIRROR_HOST` di `/etc/mirror/mirror.conf`.

Saat skrip sinkron sedang berjalan, jangan sunting di tempat: tulis berkas baru lalu `mv`, supaya proses yang sedang jalan tidak membaca berkas setengah jadi.

## Batas koneksi rsync per IP

`config/rsync-batas/` membatasi rsync daemon (port 873) dengan nftables. IP yang membuka **lebih dari 5 koneksi sekaligus** langsung diblokir dari port 873 selama **1 jam**, termasuk koneksi yang sudah berjalan. HTTP/FTP/SSH tidak tersentuh, dan tabelnya berdiri sendiri sehingga aturan fail2ban tidak terhapus.

```bash
install -m 644 config/rsync-batas/rsync-batas.nft /etc/mirror/rsync-batas.nft
install -m 644 config/rsync-batas/rsync-batas.service /etc/systemd/system/
install -m 755 config/rsync-batas/rsync-blokir /usr/local/bin/
systemctl daemon-reload && systemctl enable --now rsync-batas

rsync-blokir              # IP yang diblokir, koneksi aktif per IP, blokir terakhir
rsync-blokir lepas <IP>   # lepas blokir
```

IP yang boleh tanpa batas (misalnya mirror hilir): salin `rsync-izin.nft.example` ke `/etc/mirror/rsync-izin.nft`, isi IP-nya, lalu `systemctl reload rsync-batas`. Batas dan lama blokir diubah di `rsync-batas.nft` (`ct count over 5`, `timeout 1h`).

## Lisensi ikon

Ikon distro dari [Simple Icons](https://simpleicons.org) (CC0).
