(() => {
const C = Object.assign({ host:location.host, name:'Mirror' }, window.MIRROR || {});
const ID = (localStorage.getItem('lang') || 'id') !== 'en';
const REPOS = {'debian':['Debian',12],'debian-security':['Debian Security',6],'ubuntu':['Ubuntu',24],
  'ubuntu-release':['Ubuntu Releases',168],'almalinux':['AlmaLinux',24],'kali':['Kali Linux',24],'kali-images':['Kali Linux Images',168],'proxmox':['Proxmox',24]};
const $ = s => document.querySelector(s);
const esc = s => s.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const parts = location.pathname.split('/').filter(Boolean).map(p => { try { return decodeURIComponent(p) } catch(e) { return p } });

// breadcrumb + title
let href = '/', html = '<a href="/jelajahi/">' + esc(C.host) + '</a>';
parts.forEach((p, i) => { href += encodeURIComponent(p) + '/';
  html += '<span class="sep">/</span>' + (i === parts.length - 1 ? `<b>${esc(p)}</b>` : `<a href="${href}">${esc(p)}</a>`); });
$('#crumbs').innerHTML = html;
const repo = REPOS[parts[0]];
$('#title').textContent = parts.length ? (parts.length === 1 && repo ? repo[0] : parts[parts.length - 1]) : C.host;
document.title = (parts.length ? '/' + parts.join('/') + '/ · ' : '') + C.name;

// icons
const I = {
  dir:'<svg class="ic dir" viewBox="0 0 24 24" fill="currentColor"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h3.6c.7 0 1.3.3 1.8.8L12.3 6H18.5A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/></svg>',
  up:'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>',
  file:'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>',
  pkg:'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m21 8-9-5-9 5v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>',
  disc:'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/></svg>',
  key:'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3"/></svg>'
};
const rows = [...document.querySelectorAll('#list tbody tr')];
rows.forEach(tr => {
  const a = tr.querySelector('td.link a'); if (!a) return;
  const h = a.getAttribute('href') || '', n = a.textContent;
  let ic = I.file;
  if (h === '../' || /^parent directory/i.test(n)) { ic = I.up; a.textContent = ID ? 'Folder induk' : 'Parent directory'; tr.classList.add('up'); }
  else if (h.endsWith('/')) { ic = I.dir; a.textContent = n.replace(/\/$/, ''); }
  else if (/\.(deb|udeb|rpm|apk|dsc|tar\.(gz|xz|bz2|zst))$/i.test(n)) ic = I.pkg;
  else if (/\.(iso|img|qcow2|raw)(\.(gz|xz|zst))?$/i.test(n)) ic = I.disc;
  else if (/(\.gpg|\.asc|\.sig|SUMS|InRelease)$/i.test(n)) ic = I.key;
  a.insertAdjacentHTML('afterbegin', ic);
});

// filter
const f = $('#filter');
if (ID) { f.placeholder = 'Saring folder ini'; $('#none').textContent = 'Tidak ada berkas yang cocok.'; }
f.addEventListener('input', () => { const q = f.value.trim().toLowerCase(); let shown = 0;
  rows.forEach(tr => { const a = tr.querySelector('td.link a'); if (!a || tr.classList.contains('up')) return;
    const ok = !q || a.textContent.toLowerCase().includes(q); tr.hidden = !ok; if (ok) shown++; });
  $('#none').hidden = shown > 0 || !q; });

// item count + repo status
const n = rows.filter(tr => !tr.classList.contains('up')).length;
const info = $('#info');
info.innerHTML = ID ? `<span><b>${n.toLocaleString('id')}</b> item</span>` : `<span><b>${n.toLocaleString()}</b> item${n === 1 ? '' : 's'}</span>`;
if (repo) {
  fetch('/status.json', {cache:'no-store'}).then(r => r.ok ? r.json() : null).then(d => {
    const s = d && d.repos[parts[0]]; if (!s) return;
    const now = Date.now() / 1000, age = now - (s.updated || 0);
    const st = s.syncing ? ['sync',ID?'Sedang sync':'Syncing'] : (s.updated && age <= repo[1] * 3600 ? ['ok','Up to date'] : ['warn',ID?'Tertinggal':'Out of date']);
    const ago = !s.updated ? '–' : age < 5400 ? Math.round(age / 60) + (ID ? ' mnt lalu' : ' min ago') : age < 129600 ? Math.round(age / 3600) + (ID ? ' jam lalu' : ' h ago') : Math.round(age / 86400) + (ID ? ' hari lalu' : ' days ago');
    info.insertAdjacentHTML('afterbegin', `<span class="pill ${st[0]}"><i></i>${st[1]}</span><span>${ID ? 'Diperbarui' : 'Updated'} <b>${ago}</b></span>`);
    info.insertAdjacentHTML('beforeend', `<span><a href="/#${parts[0]}">${ID ? 'Cara pakai' : 'Setup instructions'}</a></span>`);
  }).catch(() => {});
}
})();
