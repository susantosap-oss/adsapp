// Membuat isi folder docs/ dari data/ dan src/.  Jalankan: node build.mjs
import fs from 'node:fs'
import path from 'node:path'
const root = import.meta.dirname
const read = p => fs.readFileSync(path.join(root, p), 'utf8')
const json = p => JSON.parse(read(p))
const write = (p, s) => { const f = path.join(root, 'docs', p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s) }
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const situs = json('data/situs.json')

const tanggal = d => new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
const daftar = situs.aplikasi.map(id => {
  const a = json(`data/${id}/info.json`), v = json(`data/${id}/version.json`), rilis = v.status === 'released'
  if (rilis && !(v.url.startsWith('https://') && /^[0-9a-f]{64}$/.test(v.sha256))) throw new Error(`${id}: version.json belum lengkap (url / sha256)`)
  // Alamat halaman, mis. adsapps.my.id/easychurchsuite. Jangan diubah setelah dibagikan.
  if (!/^[a-z0-9]+$/.test(a.alamat) || ['donasi', 'kontak', 'img', 'font', ...situs.aplikasi.filter(x => x !== id)].includes(a.alamat)) throw new Error(`${id}: alamat tidak boleh "${a.alamat}"`)
  return { id, a, v, rilis, url: a.alamat }
})
const nav = up => `<div class="top"><nav><a class="logo" href="${up || './'}"><img src="${up}img/adsapp.webp" alt="" width="48" height="48">${esc(situs.nama)}</a><a href="${up || './'}">Beranda</a><a class="ke-rak" href="#daftar">Daftar aplikasi</a><a href="${up}donasi/">Dukung</a><a href="${up}kontak/">Kontak</a></nav></div>`
// Panel kanan: semua aplikasi (di HP tampil di bawah isi halaman)
const rak = (up, kini) => `<aside class="rak" id="daftar" aria-label="Daftar aplikasi"><div><h2>Daftar aplikasi</h2><ul>${daftar.map(({ id, a, v, rilis, url }) => `<li><a href="${up}${url}/"${id === kini ? ' aria-current="true"' : ''}><img src="${up}${a.ikon}" alt="" width="48" height="48"><span><b>${esc(a.nama)}</b><small>${esc(a.platform.split(',')[0])}<br>${rilis ? `Versi ${esc(v.version)}` : 'Sedang disiapkan'}</small></span></a></li>`).join('')}</ul></div></aside>`
// Alamat lama tetap hidup. <id>/version.json dibaca aplikasi yang sudah terpasang: jangan dipindah.
const pindah = ke => `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><title>Halaman pindah</title><meta name="robots" content="noindex"><script>location.replace('${ke}' + location.hash)</script><meta http-equiv="refresh" content="0;url=${ke}"></head><body><a href="${ke}">Buka halaman baru</a></body></html>
`
const page = (title, desc, up, body, { kini, alamat = '', gambar = 'img/adsapp.png' } = {}) => `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><title>${esc(title)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(desc)}"><meta name="theme-color" content="#0b1f3f">
<link rel="canonical" href="${situs.alamat}/${alamat}"><meta property="og:type" content="website"><meta property="og:site_name" content="${esc(situs.nama)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${situs.alamat}/${alamat}"><meta property="og:image" content="${situs.alamat}/${gambar}">
<link rel="icon" href="${up}img/adsapp.webp"><link rel="preload" href="${up}font/jakarta.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}gaya.css"></head><body>
${nav(up)}
<div class="lay"><div class="isi">
${body}
<footer class="band"><div class="in">${esc(situs.nama)} · Semua aplikasi gratis · <a href="${up}donasi/">Dukung dengan donasi</a></div></footer>
</div>
${rak(up, kini)}</div>
</body></html>
`
const untuk = f => f.endsWith('.apk') ? 'Android' : f.endsWith('.exe') ? 'Windows' : path.extname(f).slice(1).toUpperCase()
// Satu file: "Unduh versi x". Beberapa file (mis. APK + program PC): satu tombol per file.
const tombol = ({ v, rilis }) => !rilis ? `<span class="btn off">Versi ${esc(v.version)} sedang disiapkan</span>`
  : v.lain?.length ? [v, ...v.lain].map(f => `<a class="btn" href="${esc(f.url)}">Unduh untuk ${untuk(f.file)}</a>`).join('')
  : `<a class="btn" href="${esc(v.url)}">Unduh versi ${esc(v.version)}</a>`
const mb = n => n < 1048576 ? `${Math.ceil(n / 1024)} KB` : `${Math.round(n / 1048576)} MB`
const pasangApk = `<section class="band"><div class="in"><h2>Cara memasang di HP Android</h2><ol><li>Buka halaman ini di HP, lalu ketuk tombol unduh.</li><li>Buka file yang sudah diunduh. Kalau Android meminta izin, pilih <b>Setelan</b>, lalu aktifkan <b>Izinkan dari sumber ini</b>.</li><li>Ketuk <b>Instal</b>.</li></ol><p style="margin-top:14px">Untuk update, unduh versi baru dan pasang langsung. Jangan hapus aplikasi lama, supaya datanya tetap ada.</p></div></section>`
const meta = v => `${v.lain?.length ? `Versi ${esc(v.version)} · ${[v, ...v.lain].map(f => `${untuk(f.file)} ${mb(f.size)}`).join(' · ')}` : mb(v.size)} · dirilis ${tanggal(v.released)}`

// Beranda: semua aplikasi
write('index.html', page(`Aplikasi gratis dari ${situs.nama}`, 'Unduh aplikasi gratis, versi terbaru dan tutorialnya.', '', `<header class="band brand"><div class="in"><div class="hero"><div><h1>Aplikasi gratis dari ${esc(situs.nama)}</h1><p>Pilih aplikasi, unduh, dan langsung pakai. Tutorial dan versi terbarunya ada di sini.</p></div></div></div></header>
<main class="band"><div class="in">${daftar.map(d => `<section class="kartu" id="${d.url}"><div><div class="app"><img src="${d.a.ikon}" alt="" width="64" height="64"><span>Gratis<br>${esc(d.a.platform)}</span></div><h2>${esc(d.a.nama)}</h2><p>${esc(d.a.ringkas)}</p><div class="acts">${tombol(d)}<a class="btn alt" href="${d.url}/">Lihat detail</a></div>${d.rilis ? `<p class="meta">${meta(d.v)}</p>` : ''}</div>
<a href="${d.url}/"><img class="shot${d.a.potret ? ' potret' : ''}" src="${d.a.gambar}" alt="Tampilan ${esc(d.a.nama)}"></a></section>`).join('\n')}</div></main>`))

// Satu halaman per aplikasi
for (const d of daftar) {
  const { id, a, v, rilis, url } = d, up = '../'
  write(`${id}/version.json`, JSON.stringify(v, null, 2) + '\n')
  write(`${url}/index.html`, page(a.nama, a.ringkas, up, `<header class="band brand"><div class="in">
<div class="hero two"><div><div class="app"><img src="${up}${a.ikon}" alt="" width="64" height="64"><span>Gratis<br>${esc(a.platform)}</span></div>
<h1>${esc(a.nama)}</h1><p>${esc(a.ringkas)}</p>
<div class="acts">${tombol(d)}${a.tutorial ? `<a class="btn alt" href="tutorial/">Buka tutorial</a>` : ''}</div>
${rilis ? `<p class="meta">${meta(v)}</p><details class="meta"><summary>Detail file</summary><p>Sidik jari file (SHA-256), untuk memastikan unduhan asli:${[v, ...(v.lain ?? [])].map(f => `<br>${v.lain?.length ? `${untuk(f.file)}: ` : ''}<span style="overflow-wrap:anywhere">${f.sha256}</span>`).join('')}</p></details>` : ''}</div>
<img class="shot${a.potret ? ' potret' : ''}" src="${up}${a.gambar}" alt="Tampilan ${esc(a.nama)}"></div></div></header>
<main><section class="band"><div class="in"><h2>${esc(a.judulFitur)}</h2><div class="feat">${a.fitur.map(([t, p]) => `<div><h3>${esc(t)}</h3><p>${esc(p)}</p></div>`).join('')}</div></div></section>
<section class="band wash"><div class="in step two"><div><h2>Yang baru di versi ${esc(v.version)}</h2><ul>${v.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>
<div><h2>${esc(a.judulSpek ?? 'PC yang dibutuhkan')}</h2><table>${a.spek[0].length > 2 ? '<thead><tr><th></th><th>Minimum</th><th>Disarankan</th></tr></thead>' : ''}<tbody>${a.spek.map(r => `<tr>${r.map((c, k) => `<td>${k ? esc(c) : `<b>${esc(c)}</b>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div></section>${rilis && [v, ...(v.lain ?? [])].some(f => f.file.endsWith('.apk')) ? pasangApk : ''}</main>`, { kini: id, alamat: `${url}/`, gambar: a.ikon }))
  if (id !== url) write(`${id}/index.html`, pindah(`../${url}/`))
  if (a.tutorial) {
    write(`${url}/tutorial/index.html`, page(`Tutorial ${a.nama}`, `Panduan dasar untuk operator ${a.nama}.`, '../../', read(a.tutorial), { kini: id, alamat: `${url}/tutorial/`, gambar: a.ikon }))
    if (id !== url) write(`${id}/tutorial/index.html`, pindah(`../../${url}/tutorial/`))
  }
}

write('gaya.css', read('src/gaya.css'))
write('.nojekyll', '')
write('donasi/index.html', page('Dukung pengembangan aplikasi', 'Donasi sukarela untuk pengembangan aplikasi gratis.', '../', `<main class="band brand" style="min-height:70vh"><div class="in">
<div class="hero"><div><h1>Dukung pengembangan aplikasi</h1><p>Semua aplikasi di sini gratis. Donasi bersifat sukarela, dan semua fitur tetap terbuka tanpa donasi.</p>
<div class="acts"><a class="btn" href="${esc(situs.trakteer)}">Donasi lewat Trakteer</a></div><p class="meta">Pilihan pembayaran yang tersedia tampil di halaman Trakteer.</p></div></div></div></main>`, { alamat: 'donasi/' }))
const surat = (subjek, isi) => `mailto:${situs.email}?subject=${encodeURIComponent(subjek)}&body=${encodeURIComponent(isi)}`
write('kontak/index.html', page('Kontak adsapp', 'Hubungi adsapp untuk bantuan, database lagu, atau pertanyaan tentang Alkitab TB.', '../', `<header class="band brand"><div class="in">
<div class="hero"><div><h1>Hubungi adsapp</h1><p>Tulis nama Anda, nama aplikasinya, dan apa yang Anda butuhkan.</p>
<div class="acts"><a class="btn" href="${esc(surat('Pertanyaan aplikasi adsapp', 'Nama:\nAplikasi:\nPertanyaan:\n'))}">Kirim email</a></div><p class="meta">${esc(situs.email)}</p></div></div></div></header>
<main class="band"><div class="in step two"><section id="lagu"><h2>Database lagu</h2><p>EasyChurch Suite tidak menyertakan lagu, karena lirik dilindungi hak cipta penciptanya. Anda bisa mengetik lirik, atau import dari program yang sudah dipakai gereja Anda.</p><p>Untuk pertanyaan tentang database lagu Indonesia atau Mandarin, <a href="${esc(surat('Database lagu EasyChurch Suite', 'Nama:\nGereja:\nKota:\nLagu yang dibutuhkan (Indonesia / Mandarin):\n'))}">kirim permintaan lewat email</a>.</p></section>
<section id="alkitab"><h2>Alkitab Terjemahan Baru (TB)</h2><p>EasyChurch Suite hanya menyertakan Alkitab KJV. Hak cipta Terjemahan Baru dimiliki Lembaga Alkitab Indonesia (LAI), jadi izin pemakaiannya diminta kepada LAI.</p><p>Kunjungi <a href="https://www.alkitab.or.id">situs LAI</a>, atau <a href="${esc(surat('Alkitab TB di EasyChurch Suite', 'Nama:\nGereja:\nKota:\nSudah menghubungi LAI (ya / belum):\n'))}">tanyakan kepada kami</a> cara memasukkannya ke aplikasi.</p></section></div></main>`, { alamat: 'kontak/' }))
console.log('Selesai: buka docs/index.html')
