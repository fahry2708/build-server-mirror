/* Identitas situs. Salin ke config.js lalu isi sesuai mirror Anda.
   config.js tidak ikut ke repo (lihat .gitignore). */
window.MIRROR = {
  host: 'mirror.example.com',          // domain mirror, dipakai di contoh perintah apt/rsync
  name: 'Example Mirror',              // judul tab browser
  tag: 'Mirror',                       // teks di samping logo
  operator: 'Example',                 // nama pengelola di footer
  operatorUrl: 'https://example.com',
  contact: 'noc@example.com',          // kosongkan bila tidak ingin tampil
  country: 'Indonesia',
  // menu tambahan di bagian atas (link keluar), boleh dikosongkan
  menu: [ { label: 'Looking Glass', url: 'https://lg.example.com' } ],
  logo: '/assets/logo.svg',            // kosongkan untuk logo teks
  logoDark: '/assets/logo-white.svg',
};
