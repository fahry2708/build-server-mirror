#!/bin/bash
# ============================================================
#  Mirror Proxmox (repo no-subscription + ISO + template LXC)
#  Proxmox tidak membuka rsync publik: diambil lewat HTTPS dengan debmirror,
#  yang memeriksa tanda tangan GPG, mengambil paket dulu baru indeks,
#  lalu membuang paket yang sudah tidak dirujuk.
#  Repo enterprise tidak bisa dimirror (butuh langganan).
# ============================================================
WEB_DIR="/var/www/html/mirror"
[ -r /etc/mirror/mirror.conf ] && . /etc/mirror/mirror.conf
KEYRING="/etc/mirror/keys/proxmox-archive-keyring.gpg"   # dari paket proxmox-archive-keyring
SRC="download.proxmox.com"
DST="$WEB_DIR/proxmox"
LOG="/var/log/mirror-sync/proxmox.log"
RUNS="/var/lib/mirror-status/runs.jsonl"
SYNC_DIR="/var/lib/mirror-status/syncing"

# repo  dist  komponen
REPOS=(
  "pve        bookworm,trixie  pve-no-subscription"
  "pbs        bookworm,trixie  pbs-no-subscription"
  "pbs-client bookworm,trixie  main"
  "pmg        bookworm,trixie  pmg-no-subscription"
  "ceph-squid bookworm,trixie  no-subscription"
  "ceph-reef  bookworm         no-subscription"
  "ceph-quincy bookworm        no-subscription"
)
# folder berkas biasa yang disalin apa adanya
FOLDERS=(iso images images/system)

mkdir -p "$DST" "$(dirname "$LOG")" "$SYNC_DIR"
exec 9>/var/lock/mirror-proxmox.lock
flock -n 9 || { echo "$(date '+%F %T') dilewati: sinkron Proxmox sebelumnya masih jalan" >> "$LOG"; exit 0; }

sync_repos() {
  local rc=0 line repo dists comp
  for line in "${REPOS[@]}"; do
    read -r repo dists comp <<< "$line"
    echo "== $(date '+%F %T') $repo ($dists / $comp)"
    debmirror --method=https --host="$SRC" --root="debian/$repo" --dist="$dists" --section="$comp" \
      --arch=amd64 --nosource --keyring="$KEYRING" --rsync-extra=none --diff=none --getcontents --omit-suite-symlinks \
      --timeout=600 "$DST/debian/$repo" || rc=1
  done
  return $rc
}

# salin folder berkas (ISO, template) dan hapus berkas yang sudah dibuang upstream
sync_folders() {
  local rc=0 d
  for d in "${FOLDERS[@]}"; do
    echo "== $(date '+%F %T') $d/"
    mkdir -p "$DST/$d"
    python3 - "$SRC" "$d" "$DST/$d" <<'PY' || rc=1
import os, re, sys, urllib.request, subprocess
host, rel, dst = sys.argv[1:4]
url = f'https://{host}/{rel}/'
req = lambda u, m='GET': urllib.request.Request(u, method=m, headers={'User-Agent': 'mirror-sync'})
page = urllib.request.urlopen(req(url), timeout=60).read().decode('utf-8', 'replace')
names = {n for n in re.findall(r'href="(?:\./)?([^"/?#]+)"', page) if not n.startswith('.')}
if not names:
    sys.exit('daftar kosong, tidak ada yang diubah')
for n in sorted(names):
    p = os.path.join(dst, n)
    h = urllib.request.urlopen(req(url + n, 'HEAD'), timeout=60)
    size = int(h.headers.get('Content-Length', -1))
    if os.path.exists(p) and os.path.getsize(p) == size:
        continue
    tmp = os.path.join(dst, '.' + n + '.part')
    subprocess.run(['curl', '-4', '-fsS', '--retry', '3', '-o', tmp, url + n], check=True)
    os.replace(tmp, p)
    print('ambil', n)
for n in os.listdir(dst):
    if n not in names and not n.startswith('.') and os.path.isfile(os.path.join(dst, n)):
        os.remove(os.path.join(dst, n)); print('hapus', n)
PY
  done
  return $rc
}

semua() { sync_repos && sync_folders; }

# catat run untuk halaman Status sync (+ penanda "sedang sync")
s=$(date +%s); echo $$ > "$SYNC_DIR/proxmox"
nice -n19 /opt/mirror-status/status.py >/dev/null 2>&1 &
semua >> "$LOG" 2>&1; rc=$?
rm -f "$SYNC_DIR/proxmox"
b=$(du -sb "$DST" 2>/dev/null | cut -f1)
printf '{"repo":"proxmox","start":%s,"end":%s,"rc":%s,"bytes":null}\n' "$s" "$(date +%s)" "$rc" >> "$RUNS"
nice -n19 /opt/mirror-status/status.py >/dev/null 2>&1
exit $rc
