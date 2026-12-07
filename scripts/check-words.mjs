// يتحقق أن كل رسالة أثناء اللعب لا تتجاوز 8 كلمات.
import { build } from 'esbuild'
import { pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const out = join(tmpdir(), 'script.check.mjs')
await build({ entryPoints: ['src/data/script.ts'], outfile: out, format: 'esm', bundle: true, logLevel: 'silent' })
const { SCRIPT } = await import(pathToFileURL(out).href)

const msgs = []
const walk = (v, k = '') => {
  if (typeof v === 'string') msgs.push([k, v])
  else if (Array.isArray(v)) v.forEach((x) => walk(x, k))
  else if (v && typeof v === 'object') Object.entries(v).forEach(([kk, x]) => walk(x, kk))
}
walk(SCRIPT)
let bad = 0
for (const [k, m] of msgs) {
  const n = m.replace(/\{p\}%?/g, '0').trim().split(/\s+/).length
  if (n > 8) { bad++; console.log(`✗ ${k}: ${n} كلمات → ${m}`) }
}
console.log(bad ? `${bad} رسالة تتجاوز الحد` : `✓ ${msgs.length} رسالة، كلها ≤ 8 كلمات`)
process.exit(bad ? 1 : 0)
