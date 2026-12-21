#!/usr/bin/env python3
"""Status mirror -> status.json (dibaca semua halaman situs).

Cron tiap 10 menit. Dengan --nightly juga menghitung ukuran tiap repo (du)
dan trafik harian dari log nginx yang sudah dirotasi; hasilnya di-cache.

Sumber data:
- riwayat run rsync: /var/lib/mirror-status/runs.jsonl (ditulis mirror-sync.sh)
- riwayat run ftpsync (debian, debian-security): log /var/log/ftpsync/ftpsync*.log*
- waktu data upstream: trace Debian, tanggal InRelease, berkas TIME AlmaLinux
"""
import glob, gzip, json, os, re, shutil, subprocess, sys, time
from datetime import datetime, timedelta, timezone



def read_conf(path='/etc/mirror/mirror.conf'):
    """Baca KEY=VALUE dari berkas pengaturan shell yang sama dengan mirror-sync.sh."""
    conf = {}
    try:
        for line in open(path):
            m = re.match(r'\s*([A-Z_]+)=["\']?([^"\'#\n]*)', line)
            if m:
                conf[m.group(1)] = m.group(2).strip()
    except OSError:
        pass
    return conf


CONF = read_conf()
HOST = CONF.get('MIRROR_HOST') or os.uname().nodename
WEB = CONF.get('WEB_DIR', '/var/www/html/mirror')
OUT = WEB + '/status.json'
CACHE = '/var/cache/mirror-status'
SIZES = CACHE + '/sizes.json'
DAILY = CACHE + '/daily.json'
RUNS = '/var/lib/mirror-status/runs.jsonl'
SYNC_DIR = '/var/lib/mirror-status/syncing'
NGINX = '/var/log/nginx/mirror_access.log'
FTPSYNC = {'debian': '/var/log/ftpsync/ftpsync.log', 'debian-security': '/var/log/ftpsync/ftpsync-security.log'}
KEEP_RUNS = 24

# repo -> (penanda sinkron lokal, penanda data upstream)
REPOS = {
    'debian':          ('debian/project/trace/' + HOST, ('trace', 'debian/project/trace/master')),
    'debian-security': ('debian-security/project/trace/' + HOST, ('trace', 'debian-security/project/trace/master')),
    'ubuntu':          ('ubuntu/project/trace/' + HOST, ('inrelease', 'ubuntu/dists/noble-updates/InRelease')),
    'ubuntu-release':  ('ubuntu-release', None),
    'almalinux':       ('almalinux/TIME', ('epoch', 'almalinux/TIME')),
    'kali':            ('kali/dists/kali-rolling/InRelease', ('inrelease', 'kali/dists/kali-rolling/InRelease')),
    'kali-images':     ('kali-images', None),
    'proxmox':         ('proxmox/debian/pve/dists/trixie/InRelease', ('inrelease', 'proxmox/debian/pve/dists/trixie/InRelease')),
}
SYNCING = {
    'debian': 'debian/Archive-Update-in-Progress-' + HOST,
    'debian-security': 'debian-security/Archive-Update-in-Progress-' + HOST,
}


def mtime(rel):
    try:
        return int(os.stat(os.path.join(WEB, rel)).st_mtime)
    except OSError:
        return None


def data_time(spec):
    """Kapan upstream menerbitkan data yang sekarang kita punya."""
    if not spec:
        return None
    kind, rel = spec
    p = os.path.join(WEB, rel)
    try:
        if kind == 'epoch':
            v = int(open(p).read().split()[0])
            return v if 1_000_000_000 < v < 4_000_000_000 else None
        if kind == 'trace':
            first = open(p, errors='replace').readline().strip()
            return int(datetime.strptime(first, '%a %b %d %H:%M:%S %Z %Y').replace(tzinfo=timezone.utc).timestamp())
        if kind == 'inrelease':
            with open(p, errors='replace') as fh:
                for n, line in enumerate(fh):
                    if n > 60:
                        break
                    if line.startswith('Date:'):
                        v = line.split(':', 1)[1].strip()
                        return int(datetime.strptime(v, '%a, %d %b %Y %H:%M:%S %Z').replace(tzinfo=timezone.utc).timestamp())
    except (OSError, ValueError, IndexError):
        pass
    return None


def marker_alive(repo):
    """Penanda dari mirror-sync.sh: berkas berisi PID yang masih hidup."""
    try:
        pid = int(open(os.path.join(SYNC_DIR, repo)).read().split()[0])
        os.kill(pid, 0)
        return True
    except (OSError, ValueError, IndexError):
        return False


def runs_rsync():
    out = {}
    try:
        with open(RUNS) as fh:
            for line in fh:
                try:
                    r = json.loads(line)
                    out.setdefault(r['repo'], []).append({'s': r['start'], 'e': r['end'], 'rc': r['rc'], 'b': r.get('bytes')})
                except (ValueError, KeyError):
                    continue
    except OSError:
        pass
    return out


SYSLOG = re.compile(r'^(\w{3} +\d+ \d\d:\d\d:\d\d) \S+ \S+?\[\d+\]: (.*)$')


def runs_ftpsync(base):
    """Pasangkan 'Mirrorsync start' dengan 'Mirrorsync done' (atau error) dari log ftpsync."""
    now = datetime.now()
    runs = []
    for f in sorted(glob.glob(base + '*'), key=lambda x: os.stat(x).st_mtime):
        start = None
        failed = False
        try:
            fh = open(f, errors='replace')
        except OSError:
            continue
        with fh:
            for line in fh:
                m = SYSLOG.match(line)
                if not m:
                    continue
                try:
                    t = datetime.strptime(f'{now.year} {m.group(1)}', '%Y %b %d %H:%M:%S')
                except ValueError:
                    continue
                if t > now + timedelta(days=1):
                    t = t.replace(year=now.year - 1)
                ts, msg = int(t.timestamp()), m.group(2)
                if msg.startswith('Mirrorsync start'):
                    start, failed = ts, False
                elif re.search(r'ERROR|failed|Failure|Unable', msg) and start:
                    failed = True
                elif msg.startswith('Mirrorsync done') and start:
                    runs.append({'s': start, 'e': ts, 'rc': 1 if failed else 0, 'b': None})
                    start = None
    return runs


LINE = re.compile(r'\[(\d{2}/\w{3}/\d{4}):(\d{2}:\d{2}:\d{2}) ([+-]\d{4})\] "(?:GET|HEAD) /([^/ ?"]*)[^"]*" (\d{3}) (\d+)')


def scan_log(fh, since=None, per_day=False):
    """Hitung request & byte. per_day: dict tanggal -> [req, bytes, {repo: bytes}]."""
    total = [0, 0, {}]
    days = {}
    for line in fh:
        m = LINE.search(line)
        if not m:
            continue
        if since is not None:
            try:
                t = datetime.strptime(f'{m.group(1)}:{m.group(2)} {m.group(3)}', '%d/%b/%Y:%H:%M:%S %z')
            except ValueError:
                continue
            if t < since:
                continue
        b, top = int(m.group(6)), m.group(4)
        bucket = total
        if per_day:
            try:
                d = datetime.strptime(m.group(1), '%d/%b/%Y').strftime('%Y-%m-%d')
            except ValueError:
                continue
            bucket = days.setdefault(d, [0, 0, {}])
        bucket[0] += 1
        bucket[1] += b
        if top in REPOS:
            r = bucket[2].setdefault(top, [0, 0])
            r[0] += 1
            r[1] += b
    return days if per_day else total


def traffic24h():
    since = datetime.now(timezone.utc) - timedelta(hours=24)
    tot = [0, 0, {}]
    for f in (NGINX, NGINX + '.1'):
        try:
            with open(f, errors='replace') as fh:
                r = scan_log(fh, since)
        except OSError:
            continue
        tot[0] += r[0]
        tot[1] += r[1]
        for k, v in r[2].items():
            a = tot[2].setdefault(k, [0, 0])
            a[0] += v[0]
            a[1] += v[1]
    return tot


def load(p, default):
    try:
        return json.load(open(p))
    except (OSError, ValueError):
        return default


def save(p, data):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    tmp = p + '.tmp'
    with open(tmp, 'w') as fh:
        json.dump(data, fh, separators=(',', ':'))
    os.chmod(tmp, 0o644)
    os.replace(tmp, p)


def nightly():
    # ukuran repo
    sizes = load(SIZES, {})
    for repo in REPOS:
        p = os.path.join(WEB, repo)
        if not os.path.isdir(p):
            continue
        try:
            out = subprocess.run(['du', '-s', '--block-size=1', p], capture_output=True, text=True, timeout=6 * 3600).stdout
            sizes[repo] = {'bytes': int(out.split()[0]), 'at': int(time.time())}
        except (subprocess.SubprocessError, ValueError, IndexError):
            pass
    save(SIZES, sizes)
    # trafik harian dari log yang sudah selesai (bukan hari ini)
    daily = load(DAILY, {})
    today = datetime.now().strftime('%Y-%m-%d')
    for f in sorted(glob.glob(NGINX + '.*')):
        op = gzip.open if f.endswith('.gz') else open
        try:
            with op(f, 'rt', errors='replace') as fh:
                for d, v in scan_log(fh, per_day=True).items():
                    if d == today:
                        continue
                    old = daily.get(d)
                    # satu hari bisa tersebar di dua berkas log: gabungkan bila berkas berbeda
                    key = os.path.basename(f)
                    if old and key in old.get('src', []):
                        continue
                    if old:
                        old['req'] += v[0]
                        old['bytes'] += v[1]
                        for k, rv in v[2].items():
                            old['repos'][k] = old['repos'].get(k, 0) + rv[1]
                        old['src'].append(key)
                    else:
                        daily[d] = {'req': v[0], 'bytes': v[1], 'repos': {k: rv[1] for k, rv in v[2].items()}, 'src': [key]}
        except OSError:
            continue
    cutoff = (datetime.now() - timedelta(days=30)).strftime('%Y-%m-%d')
    daily = {d: v for d, v in daily.items() if d >= cutoff}
    save(DAILY, daily)


def main():
    if '--nightly' in sys.argv:
        nightly()
    sizes = load(SIZES, {})
    daily = load(DAILY, {})
    rs = runs_rsync()
    t24 = traffic24h()
    du = shutil.disk_usage(WEB)
    repos = {}
    for repo, (marker, dspec) in REPOS.items():
        if not os.path.isdir(os.path.join(WEB, repo)):
            continue
        runs = runs_ftpsync(FTPSYNC[repo]) if repo in FTPSYNC else rs.get(repo, [])
        runs = sorted(runs, key=lambda r: r['s'])[-KEEP_RUNS:]
        ok = [r for r in runs if r['rc'] == 0]
        s = SYNCING.get(repo)
        repos[repo] = {
            'updated': ok[-1]['e'] if ok else (mtime(marker) or (mtime(dspec[1]) if dspec else None)),
            'data': data_time(dspec),
            'syncing': bool(s and os.path.exists(os.path.join(WEB, s))) or marker_alive(repo),
            'bytes': sizes.get(repo, {}).get('bytes'),
            'req24h': t24[2].get(repo, [0, 0])[0],
            'sent24h': t24[2].get(repo, [0, 0])[1],
            'runs': runs,
        }
    data = {
        'generated': int(time.time()),
        'disk': {'total': du.total, 'used': du.used},
        'traffic24h': {'requests': t24[0], 'bytes': t24[1]},
        'daily': [{'d': d, 'req': v['req'], 'bytes': v['bytes'], 'repos': v['repos']} for d, v in sorted(daily.items())[-14:]],
        'repos': repos,
    }
    save(OUT, data)


if __name__ == '__main__':
    main()
