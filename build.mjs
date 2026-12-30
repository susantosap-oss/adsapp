// Membuat isi folder docs/ dari data/ dan src/.  Jalankan: node build.mjs
import fs from 'node:fs'
import path from 'node:path'
const root = import.meta.dirname
const read = p => fs.readFileSync(path.join(root, p), 'utf8')
const json = p => JSON.parse(read(p))
const write = (p, s) => { const f = path.join(root, 'docs', p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s) }
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const situs = json('data/situs.json')

const nav = up => `<nav><b><img src="${up}img/adsapp.webp" alt="" width="52" height="52">${esc(situs.nama)}</b><a href="${up}index.html">Unduh</a><a href="${up}ecs/tutorial/index.html">Tutorial</a><a href="${up}donasi/index.html">Dukung</a><a href="${up}kontak/index.html">Kontak</a></nav>`
const page = (title, desc, up, body) => `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><title>${esc(title)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(desc)}">
<link rel="icon" href="${up}img/adsapp.webp"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap">
<link rel="stylesheet" href="${up}gaya.css"></head><body>
${body}
<footer class="band"><div class="in">${esc(situs.nama)} · Semua aplikasi gratis · <a href="${up}donasi/index.html">Dukung dengan donasi</a></div></footer>
</body></html>
`
const tanggal = d => new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })

const bagian = situs.aplikasi.map((id, i) => {
  const a = json(`data/${id}/info.json`), v = json(`data/${id}/version.json`)
  const rilis = v.status === 'released'
  if (rilis && !(v.url.startsWith('https://') && /^[0-9a-f]{64}$/.test(v.sha256))) throw new Error(`${id}: version.json belum lengkap (url / sha256)`)
  write(`${id}/version.json`, JSON.stringify(v, null, 2) + '\n')
  const h = i ? 'h2' : 'h1'
  return `<section class="band brand"${i ? '' : ' style="padding-top:0"'} id="${id}"><div class="in">${i ? '' : nav('')}
<div class="hero two"><div><div class="app"><img src="${a.ikon}" alt="" width="64" height="64"><span>Gratis<br>${esc(a.platform)}</span></div>
<${h}>${esc(a.nama)}</${h}><p>${esc(a.ringkas)}</p>
<div class="acts">${rilis ? `<a class="btn" href="${esc(v.url)}">Unduh versi ${esc(v.version)}</a>` : `<span class="btn off">Versi ${esc(v.version)} sedang disiapkan</span>`}<a class="btn alt" href="${a.tutorial}index.html">Buka tutorial</a></div>
${rilis ? `<p class="meta">${Math.round(v.size / 1048576)} MB · dirilis ${tanggal(v.released)}</p><details class="meta"><summary>Detail file</summary><p>Sidik jari file (SHA-256), untuk memastikan unduhan asli:<br><span style="overflow-wrap:anywhere">${v.sha256}</span></p></details>` : ''}</div>
<img class="shot" src="${a.gambar}" alt="Layar operator ${esc(a.nama)}" width="1800" height="1014"></div></div></section>
<section class="band"><div class="in"><h2>Satu aplikasi untuk seluruh ibadah</h2><div class="feat">${a.fitur.map(([t, p]) => `<div><h3>${esc(t)}</h3><p>${esc(p)}</p></div>`).join('')}</div></div></section>
<section class="band wash"><div class="in step two"><div><h2>Yang baru di versi ${esc(v.version)}</h2><ul>${v.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>
<div><h2>PC yang dibutuhkan</h2><table><thead><tr><th></th><th>Minimum</th><th>Disarankan</th></tr></thead><tbody>${a.spek.map(r => `<tr>${r.map((c, k) => `<td>${k ? esc(c) : `<b>${esc(c)}</b>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div></section>`
}).join('\n')

write('gaya.css', read('src/gaya.css'))
write('.nojekyll', '')
write('index.html', page(`Unduh aplikasi ${situs.nama}`, 'Unduh aplikasi gratis, versi terbaru dan tutorialnya.', '', bagian))
write('ecs/tutorial/index.html', page('Tutorial EasyChurch Suite', 'Panduan dasar untuk operator EasyChurch Suite.', '../../', read('src/tutorial.html').replace('{{NAV}}', nav('../../'))))
write('donasi/index.html', page('Dukung pengembangan aplikasi', 'Donasi sukarela untuk pengembangan aplikasi gratis.', '../', `<main class="band brand" style="padding-top:0;min-height:70vh"><div class="in">${nav('../')}
<div class="hero"><div><h1>Dukung pengembangan aplikasi</h1><p>Semua aplikasi di sini gratis. Donasi bersifat sukarela, dan semua fitur tetap terbuka tanpa donasi.</p>
<div class="acts"><a class="btn" href="${esc(situs.trakteer)}">Donasi lewat Trakteer</a></div><p class="meta">Pilihan pembayaran yang tersedia tampil di halaman Trakteer.</p></div></div></div></main>`))
const surat = (subjek, isi) => `mailto:${situs.email}?subject=${encodeURIComponent(subjek)}&body=${encodeURIComponent(isi)}`
write('kontak/index.html', page('Kontak adsapp', 'Hubungi adsapp untuk bantuan, database lagu, atau pertanyaan tentang Alkitab TB.', '../', `<header class="band brand" style="padding-top:0"><div class="in">${nav('../')}
<div class="hero"><div><h1>Hubungi adsapp</h1><p>Tulis nama Anda, nama gereja, dan apa yang Anda butuhkan.</p>
<div class="acts"><a class="btn" href="${esc(surat('Pertanyaan EasyChurch Suite', 'Nama:\nGereja:\nPertanyaan:\n'))}">Kirim email</a></div><p class="meta">${esc(situs.email)}</p></div></div></div></header>
<main class="band"><div class="in step two"><section id="lagu"><h2>Database lagu</h2><p>Aplikasi ini tidak menyertakan lagu, karena lirik dilindungi hak cipta penciptanya. Anda bisa mengetik lirik, atau import dari program yang sudah dipakai gereja Anda.</p><p>Untuk pertanyaan tentang database lagu Indonesia atau Mandarin, <a href="${esc(surat('Database lagu EasyChurch Suite', 'Nama:\nGereja:\nKota:\nLagu yang dibutuhkan (Indonesia / Mandarin):\n'))}">kirim permintaan lewat email</a>.</p></section>
<section id="alkitab"><h2>Alkitab Terjemahan Baru (TB)</h2><p>Aplikasi ini hanya menyertakan Alkitab KJV. Hak cipta Terjemahan Baru dimiliki Lembaga Alkitab Indonesia (LAI), jadi izin pemakaiannya diminta kepada LAI.</p><p>Kunjungi <a href="https://www.alkitab.or.id">situs LAI</a>, atau <a href="${esc(surat('Alkitab TB di EasyChurch Suite', 'Nama:\nGereja:\nKota:\nSudah menghubungi LAI (ya / belum):\n'))}">tanyakan kepada kami</a> cara memasukkannya ke aplikasi.</p></section></div></main>`))
console.log('Selesai: buka docs/index.html')
