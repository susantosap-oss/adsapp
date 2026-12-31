// Membuat isi folder docs/ dari data/ dan src/.  Jalankan: node build.mjs   (tambah --hitung untuk memperbarui data/unduhan.json)
import fs from 'node:fs'
import crypto from 'node:crypto'
import path from 'node:path'
const root = import.meta.dirname
const read = p => fs.readFileSync(path.join(root, p), 'utf8')
const json = p => JSON.parse(read(p))
const tulis = (p, s) => { const f = path.join(root, 'docs', p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s) }
// Pengaman tiap halaman (CSP): browser hanya menjalankan skrip yang sidik jarinya tercatat di sini, dan gambar/font/gaya hanya dari situs ini.
// Skrip iklan atau skrip sisipan lain ditolak. BINGKAI: halaman tidak mau tampil di dalam situs orang lain.
// Satu-satunya alamat luar yang boleh dihubungi halaman: penghitung unduhan GitHub, dan hanya di halaman yang menampilkannya.
const API = 'https://api.github.com/repos/susantosap-oss/adsapp/releases'
const BINGKAI = `<script>if(self!==top){document.documentElement.hidden=true;try{top.location=self.location.href}catch(e){}}</script>`
const write = (f, isi) => {
  if (f.endsWith('.html')) {
    isi = isi.replaceAll('\r\n', '\n').replace('<meta charset="utf-8">', m => m + BINGKAI)
    if (/<script[^>]+src=|\son[a-z]+="/i.test(isi)) throw new Error(`${f}: skrip luar atau onclick="" akan ditolak browser, tulis skripnya di dalam halaman`)
    const sidik = [...isi.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(s => `'sha256-${crypto.createHash('sha256').update(s[1]).digest('base64')}'`)
    const csp = `default-src 'none'; script-src ${[...new Set(sidik)].join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'${isi.includes(API) ? `; connect-src ${API}` : ''}`
    isi = isi.replace('<meta charset="utf-8">', m => `${m}<meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="referrer" content="strict-origin-when-cross-origin">`)
  }
  tulis(f, isi)
}
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const situs = json('data/situs.json')

const tanggal = d => new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
const daftar = situs.aplikasi.map(id => {
  const a = json(`data/${id}/info.json`), v = json(`data/${id}/version.json`), rilis = v.status === 'released'
  // PWA dibuka langsung di browser: hanya punya url, tanpa file
  const pwa = v.jenis === 'pwa'
  if (rilis && !(v.url.startsWith('https://') && (pwa || /^[0-9a-f]{64}$/.test(v.sha256)))) throw new Error(`${id}: version.json belum lengkap (url / sha256)`)
  // Alamat halaman, mis. adsapps.my.id/easychurchsuite. Jangan diubah setelah dibagikan.
  if (!/^[a-z0-9]+$/.test(a.alamat) || ['donasi', 'kontak', 'img', 'font', ...situs.aplikasi.filter(x => x !== id)].includes(a.alamat)) throw new Error(`${id}: alamat tidak boleh "${a.alamat}"`)
  return { id, a, v, rilis, pwa, url: a.alamat }
})
// Jumlah unduhan = semua versi dan semua file, dari penghitung GitHub Releases. Angka di data/unduhan.json tampil dulu,
// lalu diganti angka terbaru saat halaman dibuka. Kalau GitHub tidak bisa dihubungi, angka tersimpan tetap tampil.
const hitung = rilis => { const n = {}; for (const r of rilis) { const id = r.tag_name.split('-v')[0]; for (const f of r.assets) if (/\.(apk|exe)$/.test(f.name)) n[id] = (n[id] ?? 0) + f.download_count } return n }
const unduhan = json('data/unduhan.json')
if (process.argv.includes('--hitung') || process.argv.includes('--terbit')) try {
  const r = await fetch(API + '?per_page=100', { signal: AbortSignal.timeout(15000) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  for (const [id, n] of Object.entries(hitung(await r.json()))) unduhan[id] = Math.max(n, unduhan[id] ?? 0)
  fs.writeFileSync(path.join(root, 'data/unduhan.json'), JSON.stringify(unduhan, null, 2) + '\n')
} catch (e) { console.log(`! Jumlah unduhan memakai angka tersimpan (${e.message})`) }
const kali = n => n ? `${n.toLocaleString('id-ID')} kali diunduh` : 'Belum ada unduhan'
// Aplikasi web (PWA) tidak punya file, jadi tidak ada yang dihitung
const terunduh = (d, kelas) => d.rilis && !d.pwa ? `<p class="${kelas} terunduh">${ikon('unduh', 16)}<span data-hitung="${d.id}" data-n="${unduhan[d.id] ?? 0}">${kali(unduhan[d.id] ?? 0)}</span></p>` : ''
const skripHitung = `<script>{
const hitung = ${hitung}, kali = ${kali}
const tampil = n => document.querySelectorAll('[data-hitung]').forEach(e => { e.textContent = kali(Math.max(+e.dataset.n, n[e.dataset.hitung] || 0)) })
// Disimpan 10 menit per tab, supaya tidak bertanya ke GitHub di setiap halaman
let s; try { s = JSON.parse(sessionStorage.getItem('unduhan')) } catch {}
if (s && Date.now() - s.t < 6e5) tampil(s.n)
else fetch('${API}?per_page=100', { credentials: 'omit', referrerPolicy: 'no-referrer' }).then(r => r.ok ? r.json() : Promise.reject()).then(j => { const n = hitung(j); tampil(n); try { sessionStorage.setItem('unduhan', JSON.stringify({ t: Date.now(), n })) } catch {} }).catch(() => {})
}</script>`
const ikon = (d, k = 22) => `<svg width="${k}" height="${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${{
  kiri: '<path d="M19 12H5m6-6-6 6 6 6"/>',
  laptop: '<rect x="4.5" y="5" width="15" height="10.5" rx="1.5"/><path d="M2.5 19.5h19"/>', web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5.5 5 12.500 0 18M12 3c-5 5.500-5 12.500 0 18"/>',
  unduh: '<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/>', pc: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8m-4-4v4"/>', hp: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
  cepat: '<path d="M4.5 18a9 9 0 1 1 15 0M12 14l4-5"/><circle cx="12" cy="14.5" r="1.2"/>', panah: '<path d="M5 12h14m-6-6 6 6-6 6"/>', aman: '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z"/><path d="m9 12 2 2 4-4"/>', asli: '<path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7zM14 3v4h4"/><path d="m9 14 2 2 4-4"/>',
}[d]}</svg>`
// Tombol Kembali: mundur di riwayat kalau memang datang dari halaman induknya (posisi dan saringan tetap), selain itu buka induknya
const kembali = `<a class="kembali" href="../">${ikon('kiri', 20)}Kembali</a>
<script>document.querySelector('.kembali').onclick = e => { if (!location.hash && !e.ctrlKey && !e.metaKey && !e.shiftKey && document.referrer.split(/[?#]/)[0] === e.currentTarget.href) { e.preventDefault(); history.back() } }</script>`
const nav = (up, di) => `<header class="top"><nav aria-label="Navigasi"><a class="logo" href="${up || './'}"><img src="${up}img/adsapp.webp" alt="" width="40" height="40">adsapps.my.id</a><div class="menu">${[['', 'Beranda'], ['donasi/', 'Dukungan'], ['kontak/', 'Kontak']].map(([p, t]) => `<a href="${up + p || './'}"${p === di ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</div><a class="btn biru" href="${up || './'}#daftar">${ikon('unduh', 18)}Daftar Aplikasi</a></nav></header>
`
// Alamat lama tetap hidup. <id>/version.json dibaca aplikasi yang sudah terpasang: jangan dipindah.
const pindah = ke => `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><title>Halaman pindah</title><meta name="robots" content="noindex"><script>location.replace('${ke}' + location.hash)</script><meta http-equiv="refresh" content="0;url=${ke}"></head><body><a href="${ke}">Buka halaman baru</a></body></html>
`
const page = (title, desc, up, body, { alamat = '', gambar = 'img/adsapp.png' } = {}) => `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><title>${esc(title)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(desc)}"><meta name="theme-color" content="#0f2b5b">
<link rel="canonical" href="${situs.alamat}/${alamat}"><meta property="og:type" content="website"><meta property="og:site_name" content="${esc(situs.nama)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${situs.alamat}/${alamat}"><meta property="og:image" content="${situs.alamat}/${gambar}">
<link rel="icon" href="${up}img/adsapp.webp"><link rel="preload" href="${up}font/jakarta.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}gaya.css"></head><body id="atas">
${nav(up, alamat)}<div class="isi">
${body}
<footer class="kaki"><div class="in"><p>© ${new Date().getFullYear()} adsapps.my.id - tempat unduh aplikasi gratis dari ADS dev yang aman dan nyaman.</p><a href="#atas">Naik ke atas</a></div></footer>
</div>
</body></html>
`
const untuk = f => f.endsWith('.apk') ? 'Android' : f.endsWith('.exe') ? 'Windows' : path.extname(f).slice(1).toUpperCase()
// Satu file: "Unduh versi x". Beberapa file (mis. APK + program PC): satu tombol per file.
const tombol = ({ v, rilis, pwa }) => rilis && pwa ? `<a class="btn" href="${esc(v.url)}">Buka aplikasi</a>` : !rilis ? `<span class="btn off">Versi ${esc(v.version)} sedang disiapkan</span>`
  : v.lain?.length ? [v, ...v.lain].map(f => `<a class="btn" href="${esc(f.url)}">Unduh untuk ${untuk(f.file)}</a>`).join('')
  : `<a class="btn" href="${esc(v.url)}">Unduh versi ${esc(v.version)}</a>`
const mb = n => n < 1048576 ? `${Math.ceil(n / 1024)} KB` : `${Math.round(n / 1048576)} MB`
const pasangPwa = `<section class="band"><div class="in"><h2>Cara memasang</h2><ol><li>Klik <b>Buka aplikasi</b>. Aplikasi langsung bisa dipakai di browser.</li><li>Supaya ada ikonnya di layar utama: di HP Android buka menu <b>⋮</b> Chrome, lalu pilih <b>Tambahkan ke layar utama</b>. Di komputer atau Chromebook, klik ikon pasang di ujung kanan kolom alamat Chrome.</li><li>Di iPhone, buka lewat Safari, ketuk <b>Bagikan</b>, lalu <b>Tambah ke Layar Utama</b>.</li></ol><p style="margin-top:14px">Versi terbaru dipakai otomatis saat aplikasi dibuka dengan internet.</p></div></section>`
const pasangApk = `<section class="band"><div class="in"><h2>Cara memasang di HP Android</h2><ol><li>Buka halaman ini di HP, lalu ketuk tombol unduh.</li><li>Buka file yang sudah diunduh. Kalau Android meminta izin, pilih <b>Setelan</b>, lalu aktifkan <b>Izinkan dari sumber ini</b>.</li><li>Ketuk <b>Instal</b>.</li></ol><p style="margin-top:14px">Untuk update, unduh versi baru dan pasang langsung. Jangan hapus aplikasi lama, supaya datanya tetap ada.</p></div></section>`
const meta = v => v.jenis === 'pwa' ? `Versi ${esc(v.version)} · tanpa unduhan · diperbarui ${tanggal(v.released)}` : `${v.lain?.length ? `Versi ${esc(v.version)} · ${[v, ...v.lain].map(f => `${untuk(f.file)} ${mb(f.size)}`).join(' · ')}` : mb(v.size)} · dirilis ${tanggal(v.released)}`

// Beranda: semua aplikasi
const semua = d => d.pwa ? [] : [d.v, ...(d.v.lain ?? [])]
const OS = { windows: 'Windows', android: 'Android', chromeos: 'ChromeOS', pwa: 'PWA' }
// Kategori: isian "os" di info.json, kalau kosong ditebak dari filenya. ChromeOS hanya ditulis kalau sudah dicoba di Chromebook.
const jenis = d => {
  const os = d.a.os ?? (d.pwa ? ['pwa'] : d.rilis ? [...new Set(semua(d).map(f => untuk(f.file).toLowerCase()))] : Object.keys(OS).filter(k => d.a.platform.toLowerCase().includes(k)))
  for (const k of os) if (!OS[k]) throw new Error(`${d.id}: os "${k}" tidak dikenal (${Object.keys(OS).join(', ')})`)
  return os
}
const tanda = d => [...jenis(d), ...(d.rilis && !d.pwa && semua(d).every(f => f.size < 10 * 1048576) ? ['ringan'] : [])]
const jumlah = t => daftar.filter(d => tanda(d).includes(t)).length
const isiKotak = (t, teks) => jumlah(t) ? `${jumlah(t)} aplikasi · ${teks}` : 'Segera hadir'
const siap = daftar.filter(d => d.rilis).length
write('index.html', page('Aplikasi gratis ADS untuk PC, Laptop & Android', 'Aplikasi ringan dari ADS yang mudah dipakai dan langsung bisa diunduh.', '', `<main class="rumah"><div class="bento">
<section class="utama"><div><span class="pil">Gratis Selamanya · Bebas Iklan Mengganggu</span><h1>Aplikasi gratis ADS, aman dan ringan untuk PC, Laptop, Android.</h1><p>Aplikasi-aplikasi ringan yang mudah dipakai dan langsung bisa diunduh.</p></div><div class="acts"><a class="btn" href="#daftar">Daftar Aplikasi</a><span>${siap} aplikasi siap pakai</span></div></section>
<div class="kanan"><section class="kotak">${[['windows', 'pc', 'Aplikasi Windows 10/11', 'untuk PC & Laptop'], ['android', 'hp', 'Aplikasi Android', 'APK untuk HP'], ['chromeos', 'laptop', 'Aplikasi ChromeOS', 'untuk Chromebook'], ['pwa', 'web', 'Aplikasi PWA', 'langsung dari browser']].map(([k, g, n, t]) => `<div class="baris"><i>${ikon(g)}</i><div><h2>${n}</h2><p>${isiKotak(k, t)}</p></div><button class="btn biru kecil" data-ke="${k}" aria-label="Cek aplikasi ${OS[k]}">Cek</button></div>`).join('')}</section>
<section class="kotak redup"><div class="baris"><i>${ikon('cepat')}</i><div><h2>Aplikasi mini &lt; 10 MB</h2><p>${isiKotak('ringan', 'tetap ngebut di perangkatmu')}</p></div><button class="bulat" data-ke="ringan" aria-label="Lihat aplikasi mini">${ikon('panah', 20)}</button></div></section></div></div>
<section id="daftar"><div class="judul"><div><h2>Daftar Aplikasi ADS</h2><p>Tinggal klik tombol unduh, file langsung tersimpan di perangkatmu.</p></div>
<div class="chips" role="group" aria-label="Saring aplikasi">${[['all', 'Semua'], ['windows', 'Windows'], ['android', 'Android'], ['chromeos', 'ChromeOS'], ['pwa', 'PWA'], ['ringan', 'Ringan &lt;10MB']].map(([t, n], i) => `<button data-saring="${t}" aria-pressed="${!i}">${n}</button>`).join('')}</div></div>
<div class="kartu">${daftar.map(d => `<article id="${d.url}" data-tanda="${tanda(d).join(' ')}"><div class="isi-kartu"><div class="kepala"><img src="${d.a.ikon}" alt="" width="48" height="48"><span class="label">${jenis(d).map(k => OS[k]).join(' / ')}</span></div><h3><a href="${d.url}/">${esc(d.a.nama)}</a></h3><p class="versi">${d.rilis ? `v${esc(d.v.version)} · ${d.pwa ? 'tanpa unduhan' : semua(d).map(f => mb(f.size)).join(' / ')}` : 'Sedang disiapkan'}</p>${terunduh(d, 'versi')}<p>${esc(d.a.ringkas)}</p>
<div class="acts">${d.rilis && d.pwa ? `<a class="btn muda" href="${esc(d.v.url)}">${ikon('panah', 18)}Buka Aplikasi</a>` : d.rilis ? semua(d).map(f => `<a class="btn muda" href="${esc(f.url)}" data-unduh="${esc(d.a.nama)}">${ikon('unduh', 18)}${d.v.lain?.length ? `Unduh ${untuk(f.file)}` : 'Unduh Sekarang'}</a>`).join('') : ''}<a class="lihat" href="${d.url}/">Lihat detail</a></div></div></article>`).join('')}</div>
<p class="kosong" id="kosong" role="status" hidden>Belum ada aplikasi di kategori ini. Segera hadir.</p>
<p class="catatan" id="catatan-chromeos" hidden>Catatan: aplikasi untuk ChromeOS berbasis web dan dibuka di browser Chrome, tanpa install apa pun. Untuk DropFile: pasang DropFile di HP Android atau PC Windows, lalu buka alamat yang tampil di sana lewat Chrome.</p></section>
<section class="janji">${[['aman', 'Teruji & Aman', 'Setiap aplikasi diuji dulu sebelum dirilis. Sidik jari filenya bisa Anda cocokkan sendiri.'], ['asli', 'File Asli Pembuatnya', 'Installer langsung dari ADS dev, tanpa tambahan program lain.'], ['unduh', 'Langsung Unduh', 'Bebas dari pop-up, iklan jebakan, atau antrean tunggu yang bikin kesal.']].map(([k, t, p]) => `<div>${ikon(k, 26)}<div><h3>${esc(t)}</h3><p>${p}</p></div></div>`).join('')}</section></main>
<div class="toast" id="toast" role="status" hidden></div>
<script>{
const chips = document.querySelectorAll('[data-saring]'), kartu = document.querySelectorAll('[data-tanda]'), toast = document.getElementById('toast'); let t
const saring = s => { let n = 0; chips.forEach(c => c.setAttribute('aria-pressed', c.dataset.saring === s)); kartu.forEach(k => { k.hidden = s !== 'all' && !k.dataset.tanda.split(' ').includes(s); n += !k.hidden }); document.getElementById('kosong').hidden = n > 0; document.getElementById('catatan-chromeos').hidden = s !== 'chromeos' || !n }
// Saringan ikut riwayat, supaya tombol back HP membatalkan saringan dulu dan kembali ke saringan yang sama dari halaman aplikasi
const pilih = s => { const kini = history.state?.saring ?? 'all'; if (s !== kini) history[kini === 'all' ? 'pushState' : 'replaceState']({ saring: s }, ''); saring(s) }
addEventListener('popstate', () => saring(history.state?.saring ?? 'all'))
saring(history.state?.saring ?? 'all')
chips.forEach(c => c.onclick = () => pilih(c.dataset.saring))
document.querySelectorAll('[data-ke]').forEach(b => b.onclick = () => { pilih(b.dataset.ke); document.getElementById('daftar').scrollIntoView() })
document.querySelectorAll('[data-unduh]').forEach(a => a.addEventListener('click', () => { toast.textContent = 'Memulai unduhan ' + a.dataset.unduh + '…'; toast.hidden = false; clearTimeout(t); t = setTimeout(() => toast.hidden = true, 3500) }))
}</script>${skripHitung}`))

// Satu halaman per aplikasi
for (const d of daftar) {
  const { id, a, v, rilis, url } = d, up = '../'
  write(`${id}/version.json`, JSON.stringify(v, null, 2) + '\n')
  write(`${url}/index.html`, page(a.nama, a.ringkas, up, `<header class="band brand"><div class="in">${kembali}
<div class="hero two"><div><div class="app"><img src="${up}${a.ikon}" alt="" width="64" height="64"><span>Gratis<br>${esc(a.platform)}</span></div>
<h1>${esc(a.nama)}</h1><p>${esc(a.ringkas)}</p>${a.ringkasTambahan ? `<p>${esc(a.ringkasTambahan)}</p>` : ''}
<div class="acts">${tombol(d)}${a.tutorial ? `<a class="btn alt" href="tutorial/">Buka tutorial</a>` : ''}</div>
${rilis ? `<p class="meta">${meta(v)}</p>${terunduh(d, 'meta')}${d.pwa ? '' : `<details class="meta"><summary>Detail file</summary><p>Sidik jari file (SHA-256), untuk memastikan unduhan asli:${[v, ...(v.lain ?? [])].map(f => `<br>${v.lain?.length ? `${untuk(f.file)}: ` : ''}<span style="overflow-wrap:anywhere">${f.sha256}</span>`).join('')}</p></details>`}` : ''}</div>
<img class="shot${a.potret ? ' potret' : ''}" src="${up}${a.gambar}" alt="Tampilan ${esc(a.nama)}"></div></div></header>
<main><section class="band"><div class="in"><h2>${esc(a.judulFitur)}</h2><div class="feat">${a.fitur.map(([t, p]) => `<div><h3>${esc(t)}</h3><p>${esc(p)}</p></div>`).join('')}</div></div></section>
<section class="band wash"><div class="in step two"><div><h2>Yang baru di versi ${esc(v.version)}</h2><ul>${v.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>
<div><h2>${esc(a.judulSpek ?? 'PC yang dibutuhkan')}</h2><table>${a.spek[0].length > 2 ? '<thead><tr><th></th><th>Minimum</th><th>Disarankan</th></tr></thead>' : ''}<tbody>${a.spek.map(r => `<tr>${r.map((c, k) => `<td>${k ? esc(c) : `<b>${esc(c)}</b>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div></section>${d.pwa && rilis ? pasangPwa : rilis && [v, ...(v.lain ?? [])].some(f => f.file.endsWith('.apk')) ? pasangApk : ''}</main>${rilis && !d.pwa ? skripHitung : ''}`, { alamat: `${url}/`, gambar: a.ikon }))
  if (id !== url) write(`${id}/index.html`, pindah(`../${url}/`))
  if (a.tutorial) {
    write(`${url}/tutorial/index.html`, page(`Tutorial ${a.nama}`, `Panduan dasar untuk operator ${a.nama}.`, '../../', read(a.tutorial).replace('<div class="in">', m => m + kembali), { alamat: `${url}/tutorial/`, gambar: a.ikon }))
    if (id !== url) write(`${id}/tutorial/index.html`, pindah(`../../${url}/tutorial/`))
  }
}

write('gaya.css', read('src/gaya.css'))
write('.nojekyll', '')
write('donasi/index.html', page('Dukung pengembangan aplikasi', 'Donasi sukarela untuk aplikasi gratis dari ADS dev.', '../', `<header class="band brand"><div class="in"><div class="hero"><div><h1>Dukung pengembangan aplikasi</h1><p>Semua aplikasi di sini gratis. Donasi bersifat sukarela, dan semua fitur tetap terbuka tanpa donasi.</p></div></div></div></header>
<main><section class="band"><div class="in"><h2>Dukung Pengembangan</h2><p class="ket-info">Untuk semua aplikasi. Pilih salah satu cara.</p>
<div class="cara"><div><h3>Trakteer</h3><p class="ket-info">Pilihan pembayaran yang tersedia tampil di halaman Trakteer.</p></div><a class="btn biru" href="${esc(situs.trakteer)}">Dukung lewat Trakteer</a></div>
<div class="cara qris" id="qris"><div><h3>QRIS</h3><p class="ket-info">Bisa dibayar dari GoPay, aplikasi bank, atau dompet digital lain yang menerima QRIS. Jumlahnya bebas.</p>
<ol><li>Pindai kode QR ini dengan aplikasi pembayaran Anda.</li><li>Kalau halaman ini dibuka di HP yang sama, simpan gambarnya, lalu pilih gambar itu dari galeri di menu pindai QR aplikasi pembayaran.</li><li>Pastikan nama penerimanya <b>ADS DEVELOPER</b>, isi jumlahnya, lalu bayar.</li></ol>
<a class="btn biru" href="../img/qris.png" download="qris-ads-developer.png">${ikon('unduh', 18)}Simpan gambar QRIS</a></div>
<img src="../img/qris.png" alt="Kode QRIS atas nama ADS DEVELOPER, NMID ID1026678840749" width="996" height="1151"></div></div></section>
<section class="band wash"><div class="in"><h2>Dukung Pengembangan per Aplikasi</h2><p class="ket-info">Trakteer membuka halaman khusus aplikasi itu. QRIS memakai kode QR di atas, sama untuk semua aplikasi.</p>
<ul class="donasi">${daftar.filter(d => d.a.trakteer).map(d => {
  if (!d.a.trakteer.startsWith('https://trakteer.id/')) throw new Error(`${d.id}: link trakteer tidak dikenal`)
  return `<li id="${d.url}"><img src="../${d.a.ikon}" alt="" width="48" height="48"><div><b>${esc(d.a.nama)}</b><span>${jenis(d).map(k => OS[k]).join(' / ')}</span></div><div class="pilihan"><a class="btn biru" href="${esc(d.a.trakteer)}" aria-label="Dukung ${esc(d.a.nama)} lewat Trakteer">Trakteer</a><a class="btn muda" href="#qris" aria-label="Dukung ${esc(d.a.nama)} lewat QRIS">QRIS</a></div></li>`
}).join('')}</ul></div></section></main>`, { alamat: 'donasi/' }))
const surat = (subjek, isi) => `mailto:${situs.email}?subject=${encodeURIComponent(subjek)}&body=${encodeURIComponent(isi)}`
write('kontak/index.html', page('Kontak adsapp', 'Hubungi adsapp untuk bantuan, database lagu, atau pertanyaan tentang Alkitab TB.', '../', `<header class="band brand"><div class="in">
<div class="hero"><div><h1>Hubungi adsapp</h1><p>Tulis nama Anda, nama aplikasinya, dan apa yang Anda butuhkan.</p>
<div class="acts"><a class="btn" href="${esc(surat('Pertanyaan aplikasi adsapp', 'Nama:\nAplikasi:\nPertanyaan:\n'))}">Kirim email</a></div><p class="meta">${esc(situs.email)}</p></div></div></div></header>
<main class="band"><div class="in"><h2>Ketentuan per aplikasi</h2><p class="ket-info">Klik nama aplikasi untuk membaca ketentuannya.</p>
<div class="ketentuan">${daftar.filter(d => d.a.ketentuan).map(d => `<details id="ketentuan-${d.url}"><summary><img src="../${d.a.ikon}" alt="" width="40" height="40"><b>${esc(d.a.nama)}</b><span>${esc(d.a.ketentuan)}</span></summary><div class="step two">${read(`data/${d.id}/ketentuan.html`).replace(/\{\{surat:([^|}]+)\|([^}]+)\}\}/g, (_, s, isi) => esc(surat(s, isi.replaceAll('/', '\n'))))}</div></details>`).join('')}</div></div>
<script>{
// Link langsung ke satu ketentuan (mis. kontak/#alkitab) membuka barisnya
const buka = () => { const e = location.hash.length > 1 && document.getElementById(location.hash.slice(1)), d = e && e.closest('details'); if (d) { d.open = true; e.scrollIntoView() } }
addEventListener('hashchange', buka); buka()
}</script></main>`, { alamat: 'kontak/' }))
// Peta situs untuk Google Search Console: hanya halaman asli, tanpa halaman pengalih. Tanggal ditulis hanya kalau pasti (tanggal rilis).
const peta = [[''], ...daftar.flatMap(d => [[`${d.url}/`, d.rilis && d.v.released], ...(d.a.tutorial ? [[`${d.url}/tutorial/`]] : [])]), ['donasi/'], ['kontak/']]
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${peta.map(([p, t]) => `<url><loc>${situs.alamat}/${p}</loc>${t ? `<lastmod>${t}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`)
write('robots.txt', `User-agent: *
Allow: /

Sitemap: ${situs.alamat}/sitemap.xml
`)
console.log('Selesai: buka docs/index.html')
