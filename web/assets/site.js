/* Situs mirror: header, menu, bahasa (ID/EN), tema, dan isi tiap halaman.
   Halaman memilih tampilan lewat <body data-page="home|browse|status|traffic|rsync|dir">. */
(() => {
'use strict';
/* identitas situs dari /assets/config.js (lihat config.example.js) */
const C = Object.assign({ host:location.host, name:'Mirror', tag:'Mirror', operator:'', operatorUrl:'', contact:'', country:'', logo:'', logoDark:'' }, window.MIRROR || {});
const H = 3600, D = 86400;
const store = { get: k => { try { return localStorage.getItem(k) } catch (e) { return null } },
                set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} } };

/* ---------- tema ---------- */
const root = document.documentElement;
const sysDark = window.matchMedia('(prefers-color-scheme: dark)');
function applyTheme() { const t = store.get('theme') || 'auto'; root.dataset.theme = t === 'auto' ? (sysDark.matches ? 'dark' : 'light') : t; }
applyTheme(); sysDark.addEventListener && sysDark.addEventListener('change', applyTheme);

/* ---------- bahasa ---------- */
let LANG = store.get('lang') === 'en' ? 'en' : 'id';
const T = {
  id: { home:'Beranda', browse:'Jelajahi', status:'Status sync', traffic:'Traffic', rsync:'Rsync',
    os:'Sistem operasi', distros:'Distribusi', searchDistro:'Cari distro…', clickHint:'Klik distro untuk petunjuk pemakaian.',
    allSync:n => `Semua ${n} repo tersinkron`, someBad:(ok,n) => `${ok} dari ${n} repo tersinkron`, syncingNow:n => `${n} sedang sync`,
    synced:'tersinkron', syncing:'sedang sync', stale:'tertinggal', unknown:'tidak diketahui',
    ago:{now:'baru saja', m:n => `${n} mnt lalu`, h:n => `${n} jam lalu`, d:n => `${n} hari lalu`},
    howto:'Cara pakai', browseBtn:'Jelajahi', noMatch:'Tidak ada distro yang cocok.',
    statusTitle:'Status sync', statusLead:'Kapan tiap repositori terakhir tersinkron dari sumbernya, dan seberapa jauh tertinggal dari upstream resmi.',
    lastUpd:'Diperbarui', cRepos:'Repositori', cReposS:'dimirror di server ini', cOk:'Up to date', cOkS:'tersinkron dan terkini',
    cSync:'Sedang sync', cSyncS:n => n ? 'sedang berjalan' : 'tidak ada saat ini', cBad:'Perlu perhatian', cBadS:n => n ? 'cek di tabel' : 'semua baik',
    tRepo:'Repositori', tStatus:'Status', tLast:'Sync sukses terakhir', tLag:'Selisih dari upstream', tRuns:'Run terakhir', tSched:'Jadwal',
    reposNote:'Waktu dalam zona waktu Anda. Halaman memuat ulang data tiap menit.', from:'dari',
    took:'durasi', transferred:'diunduh', lagNormal:'normal, terkejar di sync berikutnya', inSync:'Sinkron', dataFrom:'data dari', notMeasured:'tidak diukur',
    stOk:'Up to date', stSync:'Sedang sync', stWarn:'Tertinggal', stBad:'Gagal', every:h => `Tiap ${h} jam`,
    trafficTitle:'Traffic', trafficLead:'Seberapa banyak data yang dilayani mirror ini.', sent24:'Terkirim 24 jam', req24:'Request 24 jam',
    avg:'Rata-rata harian', avgS:n => `${n} hari terakhir`, top:'Paling ramai', topS:'24 jam terakhir', daily:'Data terkirim per hari',
    dailyNote:'Dihitung dari log server tiap malam.', perRepo:'Per repositori, 24 jam terakhir', requests:'Request', data:'Data', share:'Porsi',
    noDaily:'Data harian muncul setelah perhitungan malam pertama.',
    rsyncTitle:'Rsync', rsyncLead:'Mirror lain dan server Anda bisa menyinkron langsung dari kami lewat rsync.',
    rsyncList:'Lihat semua modul', rsyncMod:'Modul', rsyncCmd:'Contoh perintah', rsyncPolicy:'Aturan pakai',
    rsyncRules:['Sinkron paling sering 4 kali sehari, di luar menit ke-0 tiap jam.', 'Untuk Debian dan Ubuntu, pakai sinkron dua tahap (ftpsync untuk Debian).'].concat(C.contact ? [`Butuh akses push atau kuota khusus? Hubungi ${C.contact}.`] : []),
    browseTitle:'Jelajahi', browseLead:'Semua folder di mirror ini.', name:'Nama', size:'Ukuran', updated:'Diperbarui',
    footRun:'Dibuat dengan sepenuh', allFolders:'Semua folder', contact:'Kontak',
    copy:'Salin', copied:'Tersalin', items:n => `${n.toLocaleString('id')} item`, setupLink:'Cara pakai',
    filter:'Saring folder ini', parent:'Folder induk', noFiles:'Tidak ada berkas yang cocok.', theme:'Ganti tema', lang:'Bahasa' },
  en: { home:'Home', browse:'Browse', status:'Sync status', traffic:'Traffic', rsync:'Rsync',
    os:'Operating systems', distros:'Distributions', searchDistro:'Search distros…', clickHint:'Click a distro for setup instructions.',
    allSync:n => `All ${n} repos in sync`, someBad:(ok,n) => `${ok} of ${n} repos in sync`, syncingNow:n => `${n} syncing`,
    synced:'synced', syncing:'syncing', stale:'behind', unknown:'unknown',
    ago:{now:'just now', m:n => `${n}m ago`, h:n => `${n}h ago`, d:n => `${n}d ago`},
    howto:'How to use', browseBtn:'Browse', noMatch:'No distro matches.',
    statusTitle:'Sync status', statusLead:'When each repository last synced from its source, and how far it trails the official upstream.',
    lastUpd:'Last updated', cRepos:'Repositories', cReposS:'mirrored on this server', cOk:'Up to date', cOkS:'synced and current',
    cSync:'Syncing now', cSyncS:n => n ? 'in progress' : 'none right now', cBad:'Need attention', cBadS:n => n ? 'see the table' : 'all good',
    tRepo:'Repository', tStatus:'Status', tLast:'Last successful sync', tLag:'Lag vs upstream', tRuns:'Recent runs', tSched:'Schedule',
    reposNote:'Times shown in your local time. Refreshes every minute.', from:'from',
    took:'took', transferred:'transferred', lagNormal:'normal, caught up by the next sync', inSync:'In sync', dataFrom:'data from', notMeasured:'not measured',
    stOk:'Up to date', stSync:'Syncing', stWarn:'Behind', stBad:'Failed', every:h => `Every ${h} h`,
    trafficTitle:'Traffic', trafficLead:'How much data this mirror serves.', sent24:'Served, 24 hours', req24:'Requests, 24 hours',
    avg:'Daily average', avgS:n => `last ${n} days`, top:'Busiest', topS:'last 24 hours', daily:'Data served per day',
    dailyNote:'Computed from server logs every night.', perRepo:'Per repository, last 24 hours', requests:'Requests', data:'Data', share:'Share',
    noDaily:'Daily figures appear after the first nightly run.',
    rsyncTitle:'Rsync', rsyncLead:'Other mirrors and your own servers can sync directly from us over rsync.',
    rsyncList:'List all modules', rsyncMod:'Module', rsyncCmd:'Example command', rsyncPolicy:'Usage policy',
    rsyncRules:['Sync at most 4 times a day, avoiding minute 0 of the hour.', 'For Debian and Ubuntu, use a two-stage sync (ftpsync for Debian).'].concat(C.contact ? [`Need push access or a higher quota? Contact ${C.contact}.`] : []),
    browseTitle:'Browse', browseLead:'Every folder on this mirror.', name:'Name', size:'Size', updated:'Updated',
    footRun:'Made wholeheartedly with', allFolders:'All folders', contact:'Contact',
    copy:'Copy', copied:'Copied', items:n => `${n.toLocaleString('en')} item${n === 1 ? '' : 's'}`, setupLink:'Setup',
    filter:'Filter this folder', parent:'Parent directory', noFiles:'No files match the filter.', theme:'Change theme', lang:'Language' },
};
const t = k => T[LANG][k];

/* ---------- data repo ---------- */
// maxAge: batas jam sebelum dianggap tertinggal; every: jadwal (jam)
const REPOS = {
  'debian':          { name:'Debian', every:6, maxAge:12, src:'ftp.hk.debian.org (ftpsync)' },
  'debian-security': { name:'Debian Security', every:2, maxAge:6, src:'ftp.hk.debian.org (ftpsync)' },
  'ubuntu':          { name:'Ubuntu', every:6, maxAge:24, src:'archive.ubuntu.com' },
  'ubuntu-release':  { name:'Ubuntu Releases (ISO)', every:6, maxAge:7 * 24, src:'releases.ubuntu.com' },
  'almalinux':       { name:'AlmaLinux', every:3, maxAge:12, src:'rsync.repo.almalinux.org' },
  'kali':            { name:'Kali Linux', every:6, maxAge:24, src:'mirror Kali terdekat yang paling segar' },
  'kali-images':     { name:'Kali Linux Images (ISO)', every:24, maxAge:7 * 24, src:'mirror Kali terdekat' },
  'proxmox':         { name:'Proxmox', every:6, maxAge:24, src:'download.proxmox.com (debmirror)' },
};
const ICON = { debian:['debian','#A81D33'], ubuntu:['ubuntu','#E95420'], almalinux:['almalinux','#0F4266'], kali:['kalilinux','#367BF0'], 'kali-images':['kalilinux','#367BF0'], proxmox:['proxmox','#E57000'] };
const DISTROS = [
  { id:'almalinux', name:'AlmaLinux', ver:'8 · 9 · 10', repos:['almalinux'], icon:'almalinux', path:'/almalinux/',
    links:[['iso','ISO 10','/almalinux/10/isos/x86_64/'],['iso','ISO 9','/almalinux/9/isos/x86_64/']],
    guide: b => [[{id:'AlmaLinux 8, 9 dan 10: arahkan berkas repo ke mirror ini (salinan .bak disimpan).', en:'AlmaLinux 8, 9 and 10: point the repo files at this mirror (a .bak copy is kept).'},
`sed -e 's|^mirrorlist=|#mirrorlist=|g' \\
    -e 's|^# baseurl=https://repo.almalinux.org|baseurl=${b}|g' \\
    -i.bak /etc/yum.repos.d/almalinux*.repo
dnf clean all && dnf makecache`]] },
  { id:'debian', name:'Debian', ver:'12 · 13 + security', repos:['debian','debian-security'], icon:'debian', path:'/debian/',
    links:[['dir','debian-security','/debian-security/']],
    guide: b => [[{id:'Debian 13 (trixie), format deb822. Simpan sebagai /etc/apt/sources.list.d/debian.sources:', en:'Debian 13 (trixie), deb822 format. Save as /etc/apt/sources.list.d/debian.sources:'},
`Types: deb
URIs: ${b}/debian
Suites: trixie trixie-updates
Components: main contrib non-free non-free-firmware
Signed-By: /usr/share/keyrings/debian-archive-keyring.gpg

Types: deb
URIs: ${b}/debian-security
Suites: trixie-security
Components: main contrib non-free non-free-firmware
Signed-By: /usr/share/keyrings/debian-archive-keyring.gpg`],
      [{id:'Debian 12 (bookworm), /etc/apt/sources.list:', en:'Debian 12 (bookworm), /etc/apt/sources.list:'},
`deb ${b}/debian bookworm main contrib non-free non-free-firmware
deb ${b}/debian bookworm-updates main contrib non-free non-free-firmware
deb ${b}/debian-security bookworm-security main contrib non-free non-free-firmware`]] },
  { id:'kali', name:'Kali Linux', ver:'rolling', repos:['kali','kali-images'], icon:'kali', path:'/kali/', links:[['iso','ISO','/kali-images/']],
    guide: b => [[{id:'Ganti baris di /etc/apt/sources.list:', en:'Replace the line in /etc/apt/sources.list:'},
`deb ${b}/kali kali-rolling main contrib non-free non-free-firmware`]] },
  { id:'proxmox', name:'Proxmox', ver:'VE 8 · VE 9 · PBS · PMG · Ceph', repos:['proxmox'], icon:'proxmox', path:'/proxmox/',
    links:[['iso','ISO','/proxmox/iso/'],['dir','Template LXC','/proxmox/images/system/']],
    guide: b => [[{id:'Proxmox VE 9 (trixie), repo no-subscription. Simpan sebagai /etc/apt/sources.list.d/proxmox.sources (matikan repo enterprise):', en:'Proxmox VE 9 (trixie), no-subscription repo. Save as /etc/apt/sources.list.d/proxmox.sources (disable the enterprise repo):'},
`Types: deb
URIs: ${b}/proxmox/debian/pve
Suites: trixie
Components: pve-no-subscription
Signed-By: /usr/share/keyrings/proxmox-archive-keyring.gpg`],
      [{id:'Ceph Squid untuk PVE 9, /etc/apt/sources.list.d/ceph.sources:', en:'Ceph Squid for PVE 9, /etc/apt/sources.list.d/ceph.sources:'},
`Types: deb
URIs: ${b}/proxmox/debian/ceph-squid
Suites: trixie
Components: no-subscription
Signed-By: /usr/share/keyrings/proxmox-archive-keyring.gpg`],
      [{id:'Proxmox VE 8 (bookworm), /etc/apt/sources.list.d/pve-no-subscription.list:', en:'Proxmox VE 8 (bookworm), /etc/apt/sources.list.d/pve-no-subscription.list:'},
`deb ${b}/proxmox/debian/pve bookworm pve-no-subscription`],
      [{id:'PBS dan PMG: sama, ganti pve dengan pbs atau pmg (komponen pbs-no-subscription / pmg-no-subscription). Template LXC: ganti alamat di /usr/share/perl5/PVE/APLInfo.pm ke', en:'PBS and PMG: the same, replace pve with pbs or pmg (component pbs-no-subscription / pmg-no-subscription). LXC templates: point /usr/share/perl5/PVE/APLInfo.pm at'},
`${b}/proxmox/images`]] },
  { id:'ubuntu', name:'Ubuntu', ver:'22.04 · 24.04 · 26.04 LTS', repos:['ubuntu','ubuntu-release'], icon:'ubuntu', path:'/ubuntu/',
    links:[['iso','ISO 26.04','/ubuntu-release/26.04/'],['iso','ISO 24.04','/ubuntu-release/24.04/']],
    guide: b => [[{id:'Ubuntu 24.04 ke atas, format deb822. Simpan sebagai /etc/apt/sources.list.d/ubuntu.sources:', en:'Ubuntu 24.04 and later, deb822 format. Save as /etc/apt/sources.list.d/ubuntu.sources:'},
`Types: deb
URIs: ${b}/ubuntu
Suites: noble noble-updates noble-backports noble-security
Components: main restricted universe multiverse
Signed-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg`],
      [{id:'Ubuntu 22.04, ganti alamat di /etc/apt/sources.list:', en:'Ubuntu 22.04, replace the address in /etc/apt/sources.list:'},
`sudo sed -i 's|http://[a-z.]*archive.ubuntu.com|${b}|g; s|http://security.ubuntu.com|${b}|g' /etc/apt/sources.list
sudo apt update`]] },
];
const RSYNC_MODS = [['debian','Debian'],['debian-security','Debian Security'],['ubuntu','Ubuntu'],['almalinux','AlmaLinux']];

/* ---------- utilitas ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const now = () => Date.now() / 1000;
function bytes(n) { if (n == null) return '–'; const u = ['B','KB','MB','GB','TB','PB']; let i = 0; while (n >= 1000 && i < u.length - 1) { n /= 1000; i++ } return (n >= 100 || i === 0 ? n.toFixed(0) : n.toFixed(1)) + ' ' + u[i]; }
function ago(ts) { if (!ts) return t('unknown'); const d = Math.max(0, now() - ts), a = t('ago');
  return d < 90 ? a.now : d < 5400 ? a.m(Math.round(d / 60)) : d < 36 * H ? a.h(Math.round(d / H)) : a.d(Math.round(d / D)); }
function dur(s) { if (s == null) return '–'; s = Math.max(0, Math.round(s)); if (s < 60) return s + ' s';
  const m = Math.round(s / 60); if (m < 60) return m + (LANG === 'id' ? ' mnt' : ' min'); const h = Math.floor(m / 60); return h + (LANG === 'id' ? ' j ' : ' h ') + (m % 60) + (LANG === 'id' ? ' mnt' : ' min'); }
function when(ts) { return ts ? new Date(ts * 1000).toLocaleString(LANG === 'id' ? 'id-ID' : 'en-GB', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '–'; }
function state(id, s) {
  if (!s) return 'unknown'; if (s.syncing) return 'sync';
  const last = s.runs && s.runs.length ? s.runs[s.runs.length - 1] : null;
  if (last && last.rc !== 0 && (!s.updated || last.e > s.updated)) return s.updated && now() - s.updated <= REPOS[id].maxAge * H ? 'ok' : 'bad';
  return s.updated && now() - s.updated <= REPOS[id].maxAge * H ? 'ok' : 'warn';
}
const RANK = { bad:4, warn:3, unknown:2, sync:1, ok:0 };
const icon = (k, c) => `<span class="tile"><i style="--c:${c};--m:url(/assets/distro/${k}.svg)"></i></span>`;
const SVG = {
  folder:'<svg class="f" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h3.6c.7 0 1.3.3 1.8.8L12.3 6h6.2A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/></svg>',
  disc:'<svg class="d" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/></svg>',
  chev:'<svg class="chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>',
  search:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  sun:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  menu:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  check:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m5 12 5 5 9-10"/></svg>',
};

/* ---------- kerangka: header + footer ---------- */
const PAGE = document.body.dataset.page;
const NAV = [['home','/'],['browse','/jelajahi/'],['status','/status/'],['traffic','/traffic/'],['rsync','/rsync/']];
function frame() {
  const cur = PAGE === 'dir' ? 'browse' : PAGE;
  const top = $('#top');
  if (top) top.innerHTML = `<div class="wrap">
    <a class="brand" href="/">${C.logo ? `<img class="logo-light" src="${esc(C.logo)}" alt="${esc(C.operator || C.name)}" height="27"><img class="logo-dark" src="${esc(C.logoDark || C.logo)}" alt="${esc(C.operator || C.name)}" height="27"><span class="tag">${esc(C.tag)}</span>` : `<span>${esc(C.name)}</span>`}</a>
    <nav class="menu" id="menu">${NAV.map(([k, h]) => `<a href="${h}"${k === cur ? ' aria-current="page"' : ''}>${t(k)}</a>`).join('')}${(Array.isArray(C.menu) ? C.menu : []).filter(m => m && m.label && /^https?:\/\//.test(m.url || '')).map(m => `<a href="${esc(m.url)}" target="_blank" rel="noopener">${esc(m.label)}</a>`).join('')}</nav>
    <button class="iconbtn burger" type="button" id="burger" aria-label="Menu">${SVG.menu}</button>
    <button class="iconbtn" type="button" id="langbtn" title="${t('lang')}">${LANG === 'id' ? 'EN' : 'ID'}</button>
    <button class="iconbtn" type="button" id="themebtn" title="${t('theme')}">${root.dataset.theme === 'dark' ? SVG.sun : SVG.moon}</button>
  </div>`;
  const foot = $('#foot');
  if (foot) foot.innerHTML = `<div class="wrap"><span>${C.operator ? `${t('footRun')} <span class="heart" role="img" aria-label="hati">❤️</span> ${C.operatorUrl ? `<a href="${esc(C.operatorUrl)}">${esc(C.operator)}</a>` : esc(C.operator)}` : esc(C.host)}</span>
    <nav><a href="/status/">${t('status')}</a><a href="/traffic/">${t('traffic')}</a><a href="/jelajahi/">${t('allFolders')}</a><a href="/rsync/">${t('rsync')}</a>${C.contact ? `<a href="mailto:${esc(C.contact)}">${t('contact')}</a>` : ''}</nav></div>`;
}
document.addEventListener('click', e => {
  if (e.target.closest('#themebtn')) { store.set('theme', root.dataset.theme === 'dark' ? 'light' : 'dark'); applyTheme(); frame(); return; }
  if (e.target.closest('#langbtn')) { LANG = LANG === 'id' ? 'en' : 'id'; store.set('lang', LANG); if (PAGE === 'dir') { location.reload(); return; } root.lang = LANG; frame(); render(); return; }
  if (e.target.closest('#burger')) { $('#menu').classList.toggle('open'); return; }
  const c = e.target.closest('.copy');
  if (c) { const txt = c.parentElement.textContent.slice(c.textContent.length);
    navigator.clipboard && navigator.clipboard.writeText(txt).then(() => { c.textContent = t('copied'); setTimeout(() => c.textContent = t('copy'), 1500); }); }
});

/* ---------- data ---------- */
let S = null;
function load() {
  return fetch('/status.json', { cache:'no-store' }).then(r => r.ok ? r.json() : null).then(d => { S = d; render(); }).catch(() => render());
}

/* ---------- Beranda ---------- */
let BASE = (store.get('proto') === 'http' ? 'http://' : 'https://') + C.host, Q = '';
function home() {
  const m = $('#main'); if (!m.dataset.ready) {
    m.innerHTML = `<div class="pagehead"><div><h1 id="h1"></h1><div class="lead-status" id="lead"></div></div>
      <div class="tools"><label class="search"><span class="sr">${t('searchDistro')}</span>${SVG.search}<input id="q" type="search" autocomplete="off"></label>
      <div class="seg" role="group"><button type="button" data-proto="https">HTTPS</button><button type="button" data-proto="http">HTTP</button></div></div></div>
      <div class="group" id="g-os"></div><div class="list" id="list"></div>`;
    m.dataset.ready = 1;
    $('#q').addEventListener('input', e => { Q = e.target.value.trim().toLowerCase(); homeList(); });
    m.addEventListener('click', e => {
      const p = e.target.closest('[data-proto]'); if (p) { BASE = (p.dataset.proto === 'http' ? 'http' : 'https') + '://' + C.host; store.set('proto', p.dataset.proto); homeList(); return; }
      const h = e.target.closest('.how'); if (h) { const it = h.closest('.item'); it.classList.toggle('open'); h.setAttribute('aria-expanded', it.classList.contains('open')); }
    });
  }
  $('#h1').textContent = t('distros'); $('#q').placeholder = t('searchDistro'); $('#g-os').textContent = t('os');
  document.querySelectorAll('[data-proto]').forEach(b => b.setAttribute('aria-pressed', BASE.startsWith(b.dataset.proto + ':')));
  const shown = DISTROS.filter(x => !S || x.repos.some(r => S.repos[r]));
  const st = shown.map(x => worst(x)).filter(Boolean), n = st.length, ok = st.filter(s => s === 'ok').length, sy = st.filter(s => s === 'sync').length;
  $('#lead').innerHTML = S ? `<span class="dot ${ok + sy === n ? (sy ? 'sync' : 'ok') : 'warn'}"></span><span>${ok + sy === n ? t('allSync')(n) : t('someBad')(ok + sy, n)}${sy ? ' · ' + t('syncingNow')(sy) : ''} · ${t('clickHint')}</span>` : `<span>${t('clickHint')}</span>`;
  homeList();
}
function worst(x) { if (!S) return null; return x.repos.filter(r => S.repos[r]).map(r => state(r, S.repos[r])).sort((a, b) => RANK[b] - RANK[a])[0]; }
function homeList() {
  const open = new Set([...document.querySelectorAll('.item.open')].map(e => e.dataset.id));
  const list = DISTROS.filter(x => (!S || x.repos.some(r => S.repos[r])) && (!Q || (x.name + ' ' + x.ver + ' ' + x.id).toLowerCase().includes(Q)));
  $('#list').innerHTML = list.length ? list.map(x => {
    const s = S && S.repos[x.repos[0]], w = worst(x) || 'unknown', ic = ICON[x.icon];
    const lbl = w === 'sync' ? t('syncing') : w === 'ok' ? t('synced') : w === 'unknown' ? t('unknown') : t('stale');
    const g = x.guide(BASE);
    return `<div class="item${open.has(x.id) ? ' open' : ''}" data-id="${x.id}"><div class="row">
      <div class="who">${icon(ic[0], ic[1])}<div><b>${esc(x.name)}</b><small>${esc(x.ver)}</small></div></div>
      <div class="state"><span class="dot ${w === 'unknown' ? '' : w}"></span>${lbl}${s && s.updated ? ' · ' + ago(s.updated) : ''}</div>
      <div class="links"><a class="chip" href="${x.path}">${SVG.folder}${t('browseBtn')}</a>${x.links.map(([k, l, h]) => `<a class="chip" href="${h}">${k === 'iso' ? SVG.disc : SVG.folder}${esc(l)}</a>`).join('')}</div>
      <button class="how" type="button" aria-expanded="${open.has(x.id)}" style="--c:${ic[1]}"><span class="t">&gt;_</span>${t('howto')}${SVG.chev}</button></div>
      <div class="guide">${g.map(([p, code]) => `<p>${esc(p[LANG])}</p><pre class="code"><button class="copy" type="button">${t('copy')}</button>${esc(code)}</pre>`).join('')}</div></div>`;
  }).join('') : `<div class="empty">${t('noMatch')}</div>`;
}

/* ---------- Status sync ---------- */
function status() {
  const m = $('#main'), ids = Object.keys(REPOS).filter(id => !S || S.repos[id]);
  const sts = ids.map(id => S ? state(id, S.repos[id]) : 'unknown');
  const cnt = k => sts.filter(s => s === k).length, bad = cnt('bad') + cnt('warn');
  m.innerHTML = `<div class="pagehead"><div><h1>${t('statusTitle')}</h1><p>${t('statusLead')} ${S ? `<span style="color:var(--faint)">${t('lastUpd')} ${when(S.generated)}.</span>` : ''}</p></div></div>
    <div class="cards">
      <div class="card"><div class="k">${t('cRepos')}</div><div class="v">${ids.length}</div><div class="s">${t('cReposS')}</div></div>
      <div class="card"><div class="k">${t('cOk')}</div><div class="v">${cnt('ok')}</div><div class="s">${t('cOkS')}</div></div>
      <div class="card"><div class="k">${t('cSync')}</div><div class="v">${cnt('sync')}</div><div class="s">${t('cSyncS')(cnt('sync'))}</div></div>
      <div class="card"><div class="k">${t('cBad')}</div><div class="v">${bad}</div><div class="s">${t('cBadS')(bad)}</div></div></div>
    <div class="panel"><h2>${t('cRepos')}</h2><p class="note">${t('reposNote')}</p><div class="scroll"><table class="t"><thead><tr>
      <th>${t('tRepo')}</th><th>${t('tStatus')}</th><th>${t('tLast')}</th><th>${t('tLag')}</th><th>${t('tRuns')}</th><th>${t('tSched')}</th></tr></thead><tbody>
      ${ids.map((id, i) => statusRow(id, sts[i])).join('')}</tbody></table></div></div>`;
}
function statusRow(id, st) {
  const r = REPOS[id], s = S && S.repos[id] || {}, runs = s.runs || [];
  const lastOk = [...runs].reverse().find(x => x.rc === 0);
  const lab = { ok:['ok', SVG.check + t('stOk')], sync:['sync', '<span class="dot sync"></span>' + t('stSync')], warn:['warn', '<span class="dot warn"></span>' + t('stWarn')],
                bad:['bad', '<span class="dot bad"></span>' + t('stBad')], unknown:['', t('unknown')] }[st];
  let lag = `<span class="sub">${t('notMeasured')}</span>`;
  if (s.data) { const l = now() - s.data;
    lag = l <= (r.every + 1) * H ? `${t('inSync')}<span class="sub">${t('dataFrom')} ${when(s.data)}</span>` : `${dur(l)}<span class="sub">${l <= r.maxAge * H ? t('lagNormal') : t('dataFrom') + ' ' + when(s.data)}</span>`; }
  const bars = Array.from({ length:20 }, (_, k) => { const x = runs[runs.length - 20 + k]; return `<i class="${x ? (x.rc === 0 ? 'ok' : 'bad') : ''}"${x ? ` title="${esc(when(x.s))} · ${dur(x.e - x.s)}"` : ''}></i>`; }).join('');
  return `<tr><td><b>${esc(r.name)}</b><span class="path">/${id}/</span><span class="path">${t('from')} ${esc(r.src)}</span></td>
    <td><span class="st ${lab[0]}">${lab[1]}</span></td>
    <td>${s.updated ? ago(s.updated) : '–'}${lastOk ? `<span class="sub">${t('took')} ${dur(lastOk.e - lastOk.s)}${lastOk.b ? ' · ' + bytes(lastOk.b) + ' ' + t('transferred') : ''}</span>` : ''}</td>
    <td>${lag}</td><td><div class="bars">${bars}</div></td><td>${t('every')(r.every)}</td></tr>`;
}

/* ---------- Traffic ---------- */
function traffic() {
  const m = $('#main'), d = S ? S.daily || [] : [], ids = Object.keys(REPOS).filter(id => S && S.repos[id]);
  const avg = d.length ? d.reduce((a, x) => a + x.bytes, 0) / d.length : null;
  const per = ids.map(id => [id, S.repos[id].req24h || 0, S.repos[id].sent24h || 0]).sort((a, b) => b[2] - a[2]);
  const tot = per.reduce((a, x) => a + x[2], 0) || 1, max = Math.max(1, ...d.map(x => x.bytes));
  m.innerHTML = `<div class="pagehead"><div><h1>${t('trafficTitle')}</h1><p>${t('trafficLead')}</p></div></div>
    <div class="cards">
      <div class="card"><div class="k">${t('sent24')}</div><div class="v">${S ? bytes(S.traffic24h.bytes) : '–'}</div><div class="s">&nbsp;</div></div>
      <div class="card"><div class="k">${t('req24')}</div><div class="v">${S ? S.traffic24h.requests.toLocaleString(LANG) : '–'}</div><div class="s">&nbsp;</div></div>
      <div class="card"><div class="k">${t('avg')}</div><div class="v">${bytes(avg)}</div><div class="s">${d.length ? t('avgS')(d.length) : '&nbsp;'}</div></div>
      <div class="card"><div class="k">${t('top')}</div><div class="v" style="font-size:20px">${per.length ? esc(REPOS[per[0][0]].name) : '–'}</div><div class="s">${t('topS')}</div></div></div>
    <div class="panel"><h2>${t('daily')}</h2><p class="note">${t('dailyNote')}</p>
      ${d.length ? `<div class="chart">${d.map(x => `<div class="b" title="${esc(x.d)} · ${bytes(x.bytes)} · ${x.req.toLocaleString(LANG)} req"><i style="height:${Math.max(1, x.bytes / max * 100)}%"></i><small>${esc(x.d.slice(8))}/${esc(x.d.slice(5, 7))}</small></div>`).join('')}</div>` : `<div class="empty">${t('noDaily')}</div>`}</div>
    <div class="panel"><h2>${t('perRepo')}</h2><div class="scroll"><table class="t"><thead><tr><th>${t('tRepo')}</th><th class="num">${t('requests')}</th><th class="num">${t('data')}</th><th>${t('share')}</th></tr></thead><tbody>
      ${per.map(([id, rq, b]) => `<tr><td><b>${esc(REPOS[id].name)}</b><span class="path">/${id}/</span></td><td class="num">${rq.toLocaleString(LANG)}</td><td class="num">${bytes(b)}</td><td><div class="share"><i style="width:${(b / tot * 100).toFixed(1)}%"></i></div></td></tr>`).join('')}
    </tbody></table></div></div>`;
}

/* ---------- Rsync ---------- */
function rsync() {
  const m = $('#main');
  m.innerHTML = `<div class="pagehead"><div><h1>${t('rsyncTitle')}</h1><p>${t('rsyncLead')}</p></div></div>
    <div class="panel"><h2>${t('rsyncList')}</h2><pre class="code" style="margin-top:10px"><button class="copy" type="button">${t('copy')}</button>rsync rsync://${esc(C.host)}/</pre></div>
    <div class="mods">${RSYNC_MODS.map(([id, n]) => `<div class="panel"><h2>${esc(n)}</h2><p class="note">${t('rsyncMod')} <code>${id}</code>${S && S.repos[id] && S.repos[id].bytes ? ' · ' + bytes(S.repos[id].bytes) : ''}</p>
      <pre class="code"><button class="copy" type="button">${t('copy')}</button>rsync -avH --delete rsync://${esc(C.host)}/${id}/ /srv/mirror/${id}/</pre></div>`).join('')}</div>
    <div class="panel" style="margin-top:22px"><h2>${t('rsyncPolicy')}</h2><ul style="margin:8px 0 0;padding-left:20px;color:var(--muted)">${t('rsyncRules').map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
}

/* ---------- Jelajahi ---------- */
function browse() {
  const m = $('#main'), ids = Object.keys(REPOS).filter(id => !S || S.repos[id]);
  m.innerHTML = `<div class="pagehead"><div><h1>${t('browseTitle')}</h1><p>${t('browseLead')}</p></div></div>
    <div class="panel" style="padding:6px 8px"><div class="scroll"><table class="t"><thead><tr><th>${t('name')}</th><th>${t('tStatus')}</th><th class="num">${t('size')}</th><th class="num">${t('updated')}</th></tr></thead><tbody>
    ${ids.map(id => { const s = S && S.repos[id] || {}, st = S ? state(id, s) : 'unknown', d = DISTROS.find(x => x.repos.includes(id)), ic = ICON[d ? d.icon : ''];
      return `<tr><td><a href="/${id}/" style="display:flex;align-items:center;gap:12px;color:var(--ink)">${ic ? icon(ic[0], ic[1]) : ''}<span><b>${id}/</b><span class="sub">${esc(REPOS[id].name)}</span></span></a></td>
      <td><span class="st ${st === 'unknown' ? '' : st}"><span class="dot ${st === 'unknown' ? '' : st}"></span>${{ok:t('stOk'),sync:t('stSync'),warn:t('stWarn'),bad:t('stBad'),unknown:t('unknown')}[st]}</span></td>
      <td class="num">${bytes(s.bytes)}</td><td class="num">${s.updated ? ago(s.updated) : '–'}</td></tr>`; }).join('')}
    </tbody></table></div></div>`;
}

/* daftar folder (fancyindex): isi tabel diurus /assets/fi.js, di sini hanya header & footer */

/* ---------- jalankan ---------- */
const TITLES = { home:'', browse:'browse', status:'status', traffic:'traffic', rsync:'rsync' };
if (PAGE in TITLES) document.title = (TITLES[PAGE] ? t(TITLES[PAGE]) + ' · ' : '') + C.name;
function render() {
  if (PAGE === 'home') home(); else if (PAGE === 'status') status(); else if (PAGE === 'traffic') traffic();
  else if (PAGE === 'rsync') rsync(); else if (PAGE === 'browse') browse();
}
root.lang = LANG; frame(); render(); load();
if (PAGE === 'status' || PAGE === 'home') setInterval(load, 60000);
if (PAGE === 'home' && location.hash) setTimeout(() => { const it = document.querySelector(`.item[data-id="${location.hash.slice(1)}"]`) ||
  [...document.querySelectorAll('.item')].find(e => DISTROS.find(x => x.id === e.dataset.id).repos.includes(location.hash.slice(1)));
  if (it) { it.classList.add('open'); it.scrollIntoView({ block:'center' }); } }, 400);
})();
