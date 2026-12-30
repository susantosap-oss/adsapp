// Menyiapkan data rilis baru (tidak meng-upload apa pun).
//   node rilis.mjs ecs 1.0.0 "C:/.../EasyChurch-Suite-Setup-1.0.0.exe"
// Setelah itu: upload file ke GitHub Releases dengan tag <app>-v<versi>, baru push docs/.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { pipeline } from 'node:stream/promises'
const [id, version, file] = process.argv.slice(2)
if (!id || !/^\d+\.\d+\.\d+$/.test(version ?? '') || !file || !fs.existsSync(file)) {
  console.error('Pakai: node rilis.mjs <app> <x.y.z> <file installer>'); process.exit(1)
}
const p = path.join(import.meta.dirname, 'data', id, 'version.json')
const v = JSON.parse(fs.readFileSync(p, 'utf8'))
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false }
if (v.status === 'released' && !newer(version, v.version)) { console.error(`Versi harus lebih tinggi dari ${v.version}`); process.exit(1) }
const name = path.basename(file)
if (!/^[\w.-]+$/.test(name)) { console.error('Nama file hanya boleh huruf, angka, titik, - dan _'); process.exit(1) }
const hash = createHash('sha256'); await pipeline(fs.createReadStream(file), hash)
const d = new Date(), z = n => String(n).padStart(2, '0')
Object.assign(v, { status: 'released', version, released: `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`, file: name, size: fs.statSync(file).size, sha256: hash.digest('hex'),
  url: `https://github.com/susantosap-oss/adsapp/releases/download/${id}-v${version}/${name}` })
fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n')
await import('./build.mjs')
console.log(`Periksa "notes" di ${p}. Upload ${name} ke Release dengan tag ${id}-v${version} sebelum push docs/.`)
