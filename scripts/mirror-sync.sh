#!/bin/bash
# ============================================================
#  Mirror Sync Script
#    mirror-sync.sh                     semua repo di bawah
#    mirror-sync.sh almalinux kali      hanya repo yang disebut
#  Repo: ubuntu ubuntu-release almalinux kali kali-images
#  Debian & Debian-Security TIDAK di sini: lewat ftpsync resmi
#  (/opt/ftpsync, /etc/ftpsync, log /var/log/ftpsync).
#  Tiap run dicatat ke /var/lib/mirror-status/runs.jsonl untuk halaman Status sync.
# ============================================================

# pengaturan server: /etc/mirror/mirror.conf (contoh: config/mirror.conf.example)
MIRROR_HOST="$(hostname -f)"
WEB_DIR="/var/www/html/mirror"
# AlmaLinux: sumber resmi untuk mirror publik (anjuran: sinkron tiap 3 jam)
ALMA_SOURCE="rsync://rsync.repo.almalinux.org/almalinux/"
# Kali: sumber dicoba berurutan; yang dipakai adalah yang pertama datanya
# tidak tertinggal lebih dari KALI_MAX_LAG_JAM dibanding Kali resmi (KALI_REF)
KALI_SOURCES="rsync://mirror.aktkn.sg rsync://ftp.jaist.ac.jp rsync://mirror.twds.com.tw"
KALI_REF="https://kali.download/kali"
KALI_MAX_LAG_JAM=12
# 1 = arsip Kali sudah di-push resmi oleh archive.kali.org (ftpsync user archvsync),
#     jadi repo "kali" dilewati di sini (kali-images tetap lewat skrip ini)
KALI_PUSH=0
KALI_OWNER=""                         # mis. archvsync:archvsync (pemilik berkas Kali)
[ -r /etc/mirror/mirror.conf ] && . /etc/mirror/mirror.conf

LOG_DIR="/var/log/mirror-sync"
RUNS="/var/lib/mirror-status/runs.jsonl"
SYNC_DIR="/var/lib/mirror-status/syncing"

mkdir -p "$LOG_DIR" "$(dirname "$RUNS")"
logm() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$LOG_DIR/mirror.log"; }

# Opsi umum rsync
RSYNC_OPTS="-4 -az --stats --delete --delay-updates --timeout=600 --contimeout=60"

# catat REPO LOG PERINTAH...: jalankan perintah, lalu simpan waktu, hasil dan byte yang diterima
catat() {
  local repo=$1 log=$2; shift 2
  local s off rc b mark="$SYNC_DIR/$repo"
  s=$(date +%s); off=$(stat -c %s "$log" 2>/dev/null || echo 0)
  # penanda "sedang sync" untuk situs (berisi PID, dihapus setelah selesai)
  mkdir -p "$SYNC_DIR"; echo $$ > "$mark"; nice -n19 /opt/mirror-status/status.py >/dev/null 2>&1 &
  "$@"; rc=$?
  rm -f "$mark"
  b=$(tail -c +$((off + 1)) "$log" 2>/dev/null | grep -oE '(received|Total bytes received:) [0-9,]+' | tr -dc '0-9\n' | awk '{s+=$1} END{print s+0}')
  printf '{"repo":"%s","start":%s,"end":%s,"rc":%s,"bytes":%s}\n' "$repo" "$s" "$(date +%s)" "$rc" "${b:-0}" >> "$RUNS"
  return $rc
}

# satu proses per repo; kalau sinkron repo itu masih jalan, lewati
dengan_kunci() {  # $1=repo, sisanya perintah
  local repo=$1; shift
  (
    flock -n 9 || { logm "$repo dilewati: sinkron sebelumnya masih jalan"; exit 0; }
    logm "$repo mulai"
    "$@"; rc=$?
    logm "$repo selesai (rc=$rc)"
    exit $rc
  ) 9>"/var/lock/mirror-sync-$repo.lock"
}

# Ubuntu: sinkron dua tahap sesuai anjuran mirror resmi Ubuntu
#  1) paket baru dulu tanpa indeks, 2) indeks + hapus paket yang sudah dibuang upstream (--delete-after)
UB_OPTS="-4 -rtlpH --safe-links --timeout=600 --contimeout=60"
sync_ubuntu() {  # $1=sumber $2=tujuan $3=log
  # tahap 1: paket dulu. Kode 23/24 di sini biasanya file sementara sumber yang hilang saat sumber
  # sedang publish; tahap 2 tetap jalan agar indeks tidak tertinggal (tahap 2 sendiri harus 0)
  local rc=0
  rsync $UB_OPTS --stats --exclude "Packages*" --exclude "Sources*" --exclude "Release*" --exclude "InRelease" --exclude "i18n/*" --exclude "dep11/*" --exclude "cnf/*" "$1" "$2" >> "$3" 2>&1 || rc=$?
  case $rc in 0|23|24) ;; *) return $rc ;; esac
  [ $rc = 0 ] || echo "tahap 1 kode $rc (file sumber berubah saat disalin), lanjut tahap 2" >> "$3"
  rsync $UB_OPTS --stats --delete --delete-after --delay-updates "$1" "$2" >> "$3" 2>&1 \
  && mkdir -p "$2/project/trace" && date -u > "$2/project/trace/$MIRROR_HOST"
}

# AlmaLinux: perintah persis dari wiki mirror AlmaLinux
sync_alma() {
  rsync -4 -rlptSH --stats --exclude='.~tmp~' --delete-delay --delay-updates --timeout=600 --contimeout=60 \
    "$ALMA_SOURCE" "$WEB_DIR/almalinux/" >> "$LOG_DIR/almalinux.log" 2>&1
}

# tanggal (epoch) di InRelease: dari URL http(s) atau rsync
tgl_inrelease() {
  local f; f=$(mktemp)
  case "$1" in
    rsync://*) timeout 60 rsync -4 -q --contimeout=20 "$1" "$f" 2>/dev/null ;;
    *) curl -fs -m 30 -o "$f" "$1" ;;
  esac
  date -d "$(grep -m1 '^Date:' "$f" 2>/dev/null | cut -d' ' -f2-)" +%s 2>/dev/null || echo 0
  rm -f "$f"
}

# pilih sumber Kali yang datanya segar; cetak URL dasar sumber
pilih_kali() {
  local ref best="" bestt=0 s t
  ref=$(tgl_inrelease "$KALI_REF/dists/kali-rolling/InRelease")
  for s in $KALI_SOURCES; do
    t=$(tgl_inrelease "$s/kali/dists/kali-rolling/InRelease")
    echo "  sumber $s: $( [ "$t" -gt 0 ] && date -u -d @"$t" '+%F %H:%M UTC' || echo gagal)" >> "$LOG_DIR/kali.log"
    [ "$t" -gt "$bestt" ] && { best=$s; bestt=$t; }
    if [ "$ref" -gt 0 ] && [ "$t" -gt 0 ] && [ $((ref - t)) -le $((KALI_MAX_LAG_JAM * 3600)) ]; then
      echo "$s"; return
    fi
  done
  # tidak ada yang cukup segar (atau referensi tak terbaca): pakai yang paling baru
  echo "  tidak ada sumber yang segar, pakai yang terbaru" >> "$LOG_DIR/kali.log"
  echo "$best"
}

kali_opts() { [ -n "$KALI_OWNER" ] && echo "--chown=$KALI_OWNER"; }

sync_kali() {
  local src
  echo "=== $(date '+%F %T') pilih sumber Kali" >> "$LOG_DIR/kali.log"
  src=$(pilih_kali)
  [ -n "$src" ] || { echo "  semua sumber Kali gagal" >> "$LOG_DIR/kali.log"; return 1; }
  echo "  dipakai: $src" >> "$LOG_DIR/kali.log"
  # paket dulu, indeks (dists) terakhir, supaya klien tidak melihat indeks yang menunjuk paket yang belum ada
  rsync $RSYNC_OPTS $(kali_opts) --exclude "dists/" "$src/kali/" "$WEB_DIR/kali/" >> "$LOG_DIR/kali.log" 2>&1 \
  && rsync $RSYNC_OPTS $(kali_opts) "$src/kali/" "$WEB_DIR/kali/" >> "$LOG_DIR/kali.log" 2>&1
}

sync_kali_images() {
  local src s
  for s in $KALI_SOURCES; do
    timeout 30 rsync -4 -q --contimeout=20 --list-only "$s/kali-images/" >/dev/null 2>&1 && { src=$s; break; }
  done
  [ -n "$src" ] || { echo "$(date '+%F %T') semua sumber kali-images gagal" >> "$LOG_DIR/kali-images.log"; return 1; }
  echo "=== $(date '+%F %T') sumber $src" >> "$LOG_DIR/kali-images.log"
  mkdir -p "$WEB_DIR/kali-images"
  rsync $RSYNC_OPTS $(kali_opts) "$src/kali-images/" "$WEB_DIR/kali-images/" >> "$LOG_DIR/kali-images.log" 2>&1
}

jalankan() {
  case "$1" in
    ubuntu)         catat ubuntu $LOG_DIR/ubuntu.log sync_ubuntu rsync://archive.ubuntu.com/ubuntu/ $WEB_DIR/ubuntu/ $LOG_DIR/ubuntu.log ;;
    ubuntu-release) catat ubuntu-release $LOG_DIR/ubuntu-release.log rsync $RSYNC_OPTS rsync://releases.ubuntu.com/releases/ $WEB_DIR/ubuntu-release/ >> $LOG_DIR/ubuntu-release.log 2>&1 ;;
    almalinux)      catat almalinux $LOG_DIR/almalinux.log sync_alma ;;
    kali)
      if [ "$KALI_PUSH" = 1 ]; then logm "kali dilewati: di-push resmi (ftpsync archvsync)"; return 0; fi
      catat kali $LOG_DIR/kali.log sync_kali ;;
    kali-images)    catat kali-images $LOG_DIR/kali-images.log sync_kali_images ;;
    *) logm "repo tidak dikenal: $1"; return 1 ;;
  esac
}

REPOS="$*"
[ -n "$REPOS" ] || REPOS="ubuntu ubuntu-release almalinux kali kali-images"
logm "=== mulai: $REPOS"
for r in $REPOS; do
  dengan_kunci "$r" jalankan "$r"
done

# perbarui status.json segera setelah sinkron
nice -n19 /opt/mirror-status/status.py >/dev/null 2>&1

logm "=== selesai: $REPOS"
