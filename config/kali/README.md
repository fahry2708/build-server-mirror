# Mirror resmi Kali (push dari archive.kali.org)

Kali memperbarui mirror resminya dengan **push**: archive.kali.org masuk lewat SSH
sebagai user `archvsync` dan menjalankan `~/bin/ftpsync`, 4 kali sehari. ISO
(`kali-images`) tidak di-push; tetap disinkron harian oleh `mirror-sync.sh kali-images`.

Selama belum disetujui Kali, `mirror-sync.sh kali` mengambil dari mirror lain yang
datanya paling segar, jadi repo tetap terbarui.

## Siapkan server

```sh
adduser --disabled-password --gecos "" --shell /bin/bash archvsync
W=/var/www/html/mirror
mkdir -p $W/kali $W/kali-images
chown -R archvsync:archvsync $W/kali $W/kali-images

# ftpsync versi Kali di home archvsync (kunci push memanggil ~/bin/ftpsync)
su - archvsync -c 'wget -q https://archive.kali.org/ftpsync.tar.gz && tar zxf ftpsync.tar.gz && rm ftpsync.tar.gz'
install -o archvsync -g archvsync -m 644 config/kali/ftpsync-kali.conf ~archvsync/etc/ftpsync-kali.conf   # sunting TO=

# kunci push resmi Kali
su - archvsync -c 'mkdir -p ~/.ssh && chmod 700 ~/.ssh && wget -qO- https://archive.kali.org/pushmirror.pub >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys'
```

Lalu di `/etc/mirror/mirror.conf` isi `KALI_OWNER="archvsync:archvsync"` supaya berkas
hasil `mirror-sync.sh` tetap milik archvsync.

Firewall: izinkan SSH 22/TCP dan rsync 873/TCP dari archive.kali.org, serta rsync
873/TCP dari http.kali.org (IP terbaru ada di dokumentasi Kali "Setting up a Kali
Linux mirror"). Jika memakai pembatas rsync, masukkan IP itu ke daftar izin.

Syarat Kali: HTTP **tidak boleh** dialihkan ke HTTPS untuk `/kali` dan `/kali-images`,
rsync modul `kali` dan `kali-images` terbuka, IP statis, ruang disk minimal 1,5 TB.

## Daftar

Kirim email ke tim Kali (alamat ada di dokumentasi mirror Kali) berisi: nama host
publik, URL HTTP/HTTPS/rsync untuk `kali` dan `kali-images`, user dan port SSH untuk
push (`archvsync`, port 22), lokasi dan bandwidth, serta kontak teknis.

Setelah Kali mengonfirmasi push sudah aktif dan berhasil (cek
`~archvsync/log/ftpsync-kali.log`), isi `KALI_PUSH=1` di `/etc/mirror/mirror.conf`
agar `mirror-sync.sh` tidak lagi menyinkron arsip Kali sendiri.
