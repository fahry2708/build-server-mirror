#!/bin/bash
# ============================================================
#  Mirror Sync Script
#  Debian & Debian-Security TIDAK di sini: lewat ftpsync resmi
#  (/opt/ftpsync, /etc/ftpsync, log /var/log/ftpsync).
#  Tiap run dicatat ke /var/lib/mirror-status/runs.jsonl untuk halaman Status sync.
# ============================================================

# pengaturan server: /etc/mirror/mirror.conf (contoh: config/mirror.conf.example)
MIRROR_HOST="$(hostname -f)"
WEB_DIR="/var/www/html/mirror"
[ -r /etc/mirror/mirror.conf ] && . /etc/mirror/mirror.conf

LOG_DIR="/var/log/mirror-sync"
RUNS="/var/lib/mirror-status/runs.jsonl"
SYNC_DIR="/var/lib/mirror-status/syncing"
DATE=$(date '+%Y-%m-%d %H:%M:%S')

mkdir -p "$LOG_DIR" "$(dirname "$RUNS")"

# satu proses saja; kalau sinkron sebelumnya masih jalan, lewati
exec 9>/var/lock/mirror-sync.lock
flock -n 9 || { echo "=== $DATE dilewati: sinkron sebelumnya masih jalan ===" >> $LOG_DIR/mirror.log; exit 0; }

echo "=== Mirror sync started at $DATE ===" >> $LOG_DIR/mirror.log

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

# Ubuntu: sinkron dua tahap sesuai anjuran mirror resmi Ubuntu
#  1) paket baru dulu tanpa indeks, 2) indeks + hapus paket yang sudah dibuang upstream (--delete-after)
UB_OPTS="-4 -rtlpH --safe-links --timeout=600 --contimeout=60"
sync_ubuntu() {  # $1=sumber $2=tujuan $3=log
  rsync $UB_OPTS --stats --exclude "Packages*" --exclude "Sources*" --exclude "Release*" --exclude "InRelease" --exclude "i18n/*" --exclude "dep11/*" --exclude "cnf/*" "$1" "$2" >> "$3" 2>&1 \
  && rsync $UB_OPTS --stats --delete --delete-after --delay-updates "$1" "$2" >> "$3" 2>&1 \
  && mkdir -p "$2/project/trace" && date -u > "$2/project/trace/$MIRROR_HOST"
}

# Ubuntu
echo "[*] Syncing Ubuntu..."
catat ubuntu $LOG_DIR/ubuntu.log sync_ubuntu rsync://archive.ubuntu.com/ubuntu/ $WEB_DIR/ubuntu/ $LOG_DIR/ubuntu.log

# Ubuntu Ports dihapus 2026-12-19 (upstream 6,9 TB, peminat sedikit)

# Ubuntu Releases (ISO rilis yang masih didukung, releases.ubuntu.com)
echo "[*] Syncing Ubuntu-Release..."
catat ubuntu-release $LOG_DIR/ubuntu-release.log rsync $RSYNC_OPTS rsync://releases.ubuntu.com/releases/ $WEB_DIR/ubuntu-release/ >> $LOG_DIR/ubuntu-release.log 2>&1

# AlmaLinux
echo "[*] Syncing AlmaLinux..."
catat almalinux $LOG_DIR/almalinux.log rsync $RSYNC_OPTS rsync://mirror.sg.gs/almalinux/ $WEB_DIR/almalinux/ >> $LOG_DIR/almalinux.log 2>&1

# Kali Linux
echo "[*] Syncing Kali Linux..."
catat kali $LOG_DIR/kali.log rsync $RSYNC_OPTS rsync://mirror.sg.gs/kali/ $WEB_DIR/kali/ >> $LOG_DIR/kali.log 2>&1

# perbarui status.json segera setelah sinkron
nice -n19 /opt/mirror-status/status.py >/dev/null 2>&1

echo "=== Mirror sync finished at $(date '+%Y-%m-%d %H:%M:%S') ===" >> $LOG_DIR/mirror.log
