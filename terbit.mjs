// Satu pola rilis untuk semua aplikasi (APK dan EXE).
//   node terbit.mjs <id> <x.y.z> <file utama> [file lain...]            → hanya memeriksa, tidak mengubah apa pun
//   node terbit.mjs <id> <x.y.z> <file utama> [file lain...] --terbit   → upload ke GitHub Releases lalu tayangkan di situs
//   node terbit.mjs <id> <x.y.z> https://alamat-pwa [--terbit]             → aplikasi web (PWA), tanpa file
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
const REPO = 'susantosap-oss/adsapp', root = import.meta.dirname
const args = process.argv.slice(2), jadi = args.includes('--terbit'), [id, versi, ...berkas] = args.filter(a => a !== '--terbit')
if (!/^[a-z0-9]+$/.test(id ?? '') || !/^\d+\.\d+\.\d+$/.test(versi ?? '') || !berkas.length) { console.error('Pakai: node terbit.mjs <id> <x.y.z> <file utama> [file lain...] [--terbit]'); process.exit(1) }

const pwa = berkas.length === 1 && berkas[0].startsWith('https://') ? new URL(berkas[0]).href : null
const salah = [], ingat = []
const cek = (ok, pesan) => { if (!ok) salah.push(pesan); return ok }
const json = p => { try { return JSON.parse(fs.readFileSync(path.join(root, p), 'utf8')) } catch (e) { salah.push(`${p}: ${e.message}`); return null } }
const run = (cmd, a, opt = {}) => execFileSync(cmd, a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64e6, ...opt }).trim()
const GH = ['C:/Program Files/GitHub CLI/gh.exe'].find(f => fs.existsSync(f)) ?? 'gh'
const lebihBaru = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false }

// ── Data halaman ──
const info = json(`data/${id}/info.json`), v = json(`data/${id}/version.json`), situs = json('data/situs.json')
if (!info || !v || !situs) { console.error('✖ ' + salah.join('\n✖ ') + '\nSalin contoh/ ke data/' + id + '/ lalu isi.'); process.exit(1) }
for (const k of ['nama', 'alamat', 'platform', 'ringkas', 'ikon', 'gambar', 'judulFitur', 'fitur', 'spek']) cek(info[k]?.length, `info.json: "${k}" belum diisi`)
for (const k of ['ikon', 'gambar']) if (info[k]) cek(fs.existsSync(path.join(root, 'docs', info[k])), `Gambar tidak ada: docs/${info[k]}`)
if (info.tutorial) cek(fs.existsSync(path.join(root, info.tutorial)), `Tutorial tidak ada: ${info.tutorial}`)
cek(info.trakteer?.startsWith('https://trakteer.id/'), 'info.json: "trakteer" belum diisi (link reward aplikasi ini)')
cek(v.app === id, `version.json: "app" harus "${id}"`)
cek(situs.aplikasi.includes(id), `Tambahkan "${id}" ke "aplikasi" di data/situs.json`)
cek(!/Nama Aplikasi|Nama fitur|com\.contoh/.test(JSON.stringify(info)), 'info.json masih berisi teks contoh')
if (v.status === 'released') {
  cek(lebihBaru(versi, v.version), `Versi harus lebih tinggi dari ${v.version} yang sudah terbit`)
  let lama; try { lama = JSON.parse(run('git', ['show', `HEAD:data/${id}/version.json`])) } catch { /* belum pernah di-commit */ }
  cek(JSON.stringify(lama?.notes) !== JSON.stringify(v.notes), 'version.json: "notes" masih catatan versi lama')
}
cek(Array.isArray(v.notes) && v.notes.length && v.notes.length <= 12, 'version.json: isi "notes" (1-12 baris)')

// ── File ──
const sdk = process.env.ANDROID_HOME ?? path.join(os.homedir(), 'AppData/Local/Android/Sdk')
const alat = n => { const d = path.join(sdk, 'build-tools'); const t = fs.existsSync(d) ? fs.readdirSync(d).sort((a, b) => parseInt(a) - parseInt(b)).at(-1) : null; return t ? path.join(d, t, n) : null }
const RILIS = `https://github.com/${REPO}/releases/download/${id}-v${versi}/`
let versionCode, sertifikat
if (pwa) try {
  const res = await fetch(pwa, { signal: AbortSignal.timeout(15000) }), html = await res.text()
  cek(res.ok, `${pwa} menjawab HTTP ${res.status}`)
  const m = html.match(/<link[^>]+rel=["']?manifest["']?[^>]*>/i)?.[0].match(/href=["']?([^"'\s>]+)/i)?.[1]
  if (cek(m, `${pwa} tidak punya web manifest, jadi tidak bisa dipasang sebagai PWA`)) cek((await fetch(new URL(m, res.url), { signal: AbortSignal.timeout(15000) })).ok, 'File manifest PWA tidak bisa dibuka')
} catch (e) { salah.push(`${pwa} tidak bisa dibuka (${e.message})`) }
const files = pwa ? [] : berkas.map(f => {
  const file = path.basename(f)
  if (!cek(fs.existsSync(f), `File tidak ada: ${f}`)) return null
  cek(/^[\w][\w.-]*\.(apk|exe)$/.test(file), `Nama file "${file}": hanya huruf, angka, titik, - dan _, berakhiran .apk atau .exe`)
  cek(file.includes(versi), `Nama file harus memuat versinya, mis. NamaAplikasi-${versi}${path.extname(file)}`)
  cek(!/debug|unlocked|beta|qa|allfree/i.test(file), `"${file}" tampaknya file uji, bukan file rilis`)
  const isi = fs.readFileSync(f)
  cek(isi.length < 2 ** 31, `${file} melebihi 2 GB`)
  if (file.endsWith('.apk')) try {
    const b = run(alat('aapt2.exe'), ['dump', 'badging', f])
    const [, paket, code, nama] = b.match(/^package: name='([^']+)' versionCode='(\d+)' versionName='([^']*)'/m)
    cek(info.paket, 'info.json: "paket" (applicationId) belum diisi')
    cek(paket === info.paket, `Paket APK "${paket}" tidak sama dengan info.json "${info.paket}"`)
    cek(nama === versi, `versionName APK "${nama}" tidak sama dengan ${versi}`)
    cek(!/^application-debuggable/m.test(b), `${file} adalah build debug`)
    versionCode = Number(code)
    if (v.versionCode) cek(versionCode > v.versionCode, `versionCode ${code} harus lebih besar dari ${v.versionCode}`)
    const s = run('java', ['-jar', path.join(path.dirname(alat('aapt2.exe')), 'lib/apksigner.jar'), 'verify', '--print-certs', f])
    cek(!/CN=Android Debug/i.test(s), `${file} ditandatangani kunci debug`)
    sertifikat = s.match(/certificate SHA-256 digest: ([0-9a-f]{64})/)?.[1]
    cek(sertifikat, `${file} belum ditandatangani`)
    if (v.sertifikat) cek(sertifikat === v.sertifikat, 'Kunci tanda tangan berbeda dari versi sebelumnya: HP pengguna akan menolak update ini')
    else ingat.push(`Kunci rilis pertama kali dicatat (${sertifikat?.slice(0, 12)}…). Cadangkan file keystore dan passwordnya: tanpa itu aplikasi tidak bisa di-update selamanya.`)
    ingat.push('Google: mulai 2027 aplikasi di luar Play Store juga harus terdaftar di Android developer verification.')
  } catch (e) { salah.push(`${file}: APK tidak bisa diperiksa (${String(e.message).split('\n')[0]})`) }
  else ingat.push(`${file}: installer tanpa tanda tangan digital memunculkan peringatan SmartScreen.`)
  return { file, size: isi.length, sha256: createHash('sha256').update(isi).digest('hex'), url: RILIS + file, dari: path.resolve(f) }
})

// ── GitHub ──
try { cek(run(GH, ['api', 'user', '-q', '.login']) === 'susantosap-oss', 'gh masuk dengan akun lain') } catch { salah.push('gh belum login: gh auth login') }
try { run('git', ['fetch', '-q']); cek(run('git', ['rev-list', '--count', 'HEAD..origin/main']) === '0', 'Folder situs tertinggal dari GitHub: git pull dulu') } catch { salah.push('Tidak bisa menghubungi GitHub') }
let adaRilis = false; if (!pwa) try { run(GH, ['release', 'view', `${id}-v${versi}`, '-R', REPO]); adaRilis = true } catch { /* belum ada: benar */ }
cek(!adaRilis, `Release ${id}-v${versi} sudah ada. Naikkan versinya, jangan menimpa.`)

for (const i of new Set(ingat)) console.log('! ' + i)
if (salah.length) { console.error('\n✖ ' + salah.join('\n✖ ') + '\n\nBELUM bisa terbit.'); process.exit(1) }
if (pwa) console.log(`✔ PWA ${pwa}`)
for (const f of files) console.log(`✔ ${f.file}  ${(f.size / 1048576).toFixed(1)} MB  ${f.sha256}`)
console.log(`✔ Halaman: ${situs.alamat}/${info.alamat}`)
if (!jadi) { console.log('\nSemua pemeriksaan lolos. Belum ada yang diunggah. Terbitkan dengan --terbit setelah pemilik setuju.'); process.exit(0) }

// ── Terbit: file dulu, baru halaman, supaya tombol unduh tidak pernah menunjuk file yang belum ada ──
if (!pwa) {
run(GH, ['release', 'create', `${id}-v${versi}`, ...files.map(f => f.dari), '-R', REPO, '--title', `${info.nama} ${versi}`, '--notes', v.notes.map(n => `- ${n}`).join('\n') + `\n\n${situs.alamat}/${info.alamat}`])
const aset = JSON.parse(run(GH, ['release', 'view', `${id}-v${versi}`, '-R', REPO, '--json', 'assets'])).assets
for (const f of files) if (aset.find(a => a.name === f.file)?.digest !== `sha256:${f.sha256}`) { console.error(`✖ ${f.file} di GitHub tidak sama dengan file di laptop. Halaman TIDAK diubah.`); process.exit(1) }
}
const d = new Date(), z = n => String(n).padStart(2, '0'), [utama, ...lain] = files.map(({ dari, ...f }) => f)
const baru = { app: id, status: 'released', version: versi, released: `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`, ...(pwa ? { jenis: 'pwa', url: pwa } : utama), ...(versionCode && { versionCode, sertifikat }), ...(lain.length && { lain }), notes: v.notes }
fs.writeFileSync(path.join(root, 'data', id, 'version.json'), JSON.stringify(baru, null, 2) + '\n')
await import('./build.mjs')
run('git', ['add', `data/${id}`, 'data/situs.json', 'data/unduhan.json', 'docs', ...(info.tutorial ? [info.tutorial] : [])])
run('git', ['commit', '-m', `${info.nama} ${versi} dirilis`]); run('git', ['push', '-q'])
process.stdout.write('Menunggu situs')
for (let i = 0; i < 30; i++) {
  try { const r = await (await fetch(`${situs.alamat}/${id}/version.json?${Date.now()}`)).json(); if (r.version === versi && r.sha256 === utama?.sha256) { console.log(`\n✔ Tayang: ${situs.alamat}/${info.alamat}`); process.exit(0) } } catch { /* belum */ }
  process.stdout.write('.'); await new Promise(r => setTimeout(r, 6000))
}
console.log('\n! File sudah terbit, tetapi halaman belum berubah. Periksa lagi beberapa menit lagi.')
