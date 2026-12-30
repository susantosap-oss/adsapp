// Pemeriksaan keamanan situs, hanya membaca: node periksa.mjs
// Membandingkan situs yang tayang dengan salinan di folder ini, file unduhan dengan sidik jarinya, serta DNS dan sertifikat.
import fs from 'node:fs'
import tls from 'node:tls'
import path from 'node:path'
const situs = JSON.parse(fs.readFileSync('data/situs.json')), host = new URL(situs.alamat).hostname
let salah = 0
const lapor = (ok, t) => { if (!ok) salah++; console.log(`${ok ? '✔' : '✖'} ${t}`) }
const ambil = u => fetch(u, { signal: AbortSignal.timeout(20000), cache: 'no-store' })
const coba = (nama, f) => f().catch(e => lapor(false, `${nama}: tidak bisa diperiksa (${e.message})`))
const teks = b => /\0/.test(b.toString('latin1')) ? b : Buffer.from(b.toString('utf8').replaceAll('\r\n', '\n'))

const berkas = fs.readdirSync('docs', { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => fs.statSync(path.join('docs', f)).isFile() && !/(^|\/)(CNAME|\.nojekyll)$/.test(f))
const rilis = situs.aplikasi.map(id => JSON.parse(fs.readFileSync(`data/${id}/version.json`))).filter(v => v.status === 'released' && v.file)
await Promise.all([
  coba('Isi situs', async () => {
    const beda = (await Promise.all(berkas.map(async f => { const r = await ambil(`${situs.alamat}/${f}?periksa=${Date.now()}`); return r.ok && teks(Buffer.from(await r.arrayBuffer())).equals(teks(fs.readFileSync(path.join('docs', f)))) ? null : f }))).filter(Boolean)
    lapor(!beda.length, beda.length ? `Isi situs BERBEDA dari salinan di folder ini: ${beda.join(', ')} (tunggu 10 menit kalau baru saja menerbitkan)` : `Isi situs sama persis dengan salinan asli (${berkas.length} file)`)
  }),
  ...rilis.map(v => coba(v.app, async () => {
    const m = v.url.match(/github\.com\/([^/]+\/[^/]+)\/releases\/download\/([^/]+)\//), r = await ambil(`https://api.github.com/repos/${m[1]}/releases/tags/${m[2]}`)
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const aset = (await r.json()).assets
    for (const f of [v, ...(v.lain ?? [])]) { const a = aset.find(a => a.name === f.file); lapor(a?.digest === `sha256:${f.sha256}`, `Unduhan ${f.file} ${a?.digest === `sha256:${f.sha256}` ? 'asli' : 'BERUBAH atau hilang'}`) }
  })),
  coba('DNS', async () => {
    const j = await (await ambil(`https://dns.google/resolve?name=${host}&type=A`)).json(), ip = (j.Answer ?? []).filter(a => a.type === 1).map(a => a.data)
    lapor(ip.length && ip.every(i => /^185\.199\.(108|109|110|111)\.153$/.test(i)), `Domain mengarah ke ${ip.join(', ') || '(kosong)'}`)
  }),
  coba('HTTPS', async () => { const r = await fetch(`http://${host}/`, { redirect: 'manual', signal: AbortSignal.timeout(20000) }); lapor(r.headers.get('location')?.startsWith('https://'), 'Alamat http dialihkan ke https') }),
  coba('Sertifikat', () => new Promise((ya, no) => { const s = tls.connect({ host, port: 443, servername: host, timeout: 20000 }, () => { const c = s.getPeerCertificate(), h = Math.floor((new Date(c.valid_to) - Date.now()) / 864e5); lapor(h > 14, `Sertifikat berlaku ${h} hari lagi (${c.issuer.O})`); s.end(); ya() }); s.on('error', no); s.on('timeout', () => { s.destroy(); no(new Error('waktu habis')) }) }))
])
console.log(salah ? `\n${salah} hal perlu dilihat.` : '\nSemua aman.')
process.exitCode = salah ? 1 : 0
