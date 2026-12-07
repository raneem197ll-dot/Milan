// يولّد حزمة الصوت من ElevenLabs (صوت بشري + مؤثرات) إلى public/audio
// الاستخدام:  ELEVENLABS_API_KEY=xxx npm run audio
// اختياريًا:  VOICE_LOST=<id>  VOICE_CLEAR=<id>   (معرّفات أصوات عربية من مكتبتك)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'

const KEY = process.env.ELEVENLABS_API_KEY
if (!KEY) { console.error('ضع ELEVENLABS_API_KEY أولًا.'); process.exit(1) }
const VOICE_LOST = process.env.VOICE_LOST || 'pNInz6obpgDQGcFmaJgB'
const VOICE_CLEAR = process.env.VOICE_CLEAR || 'onwK4e9ZLuTAKqWW03F9'

const src = readFileSync(new URL('../src/data/script.ts', import.meta.url), 'utf8')
const SCRIPT = new Function('return ' + src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1))()
const lost = [...SCRIPT.introVoice, ...SCRIPT.requestVoice]
const clear = [...SCRIPT.twistVoice, ...SCRIPT.doorVoice]
const out = new URL('../public/audio/', import.meta.url)
mkdirSync(out, { recursive: true })

const post = async (url, body) => {
  const r = await fetch(url, { method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`)
  return Buffer.from(await r.arrayBuffer())
}
const name = (s) => createHash('md5').update(s).digest('hex').slice(0, 10) + '.mp3'
const manifest = { voice: {}, sfx: {} }

for (const [lines, id, settings] of [[lost, VOICE_LOST, { stability: 0.25, similarity_boost: 0.7, style: 0.6 }], [clear, VOICE_CLEAR, { stability: 0.6, similarity_boost: 0.8, style: 0.3 }]]) {
  for (const l of lines) {
    const f = 'v-' + name(l)
    console.log('صوت:', l)
    writeFileSync(new URL(f, out), await post(`https://api.elevenlabs.io/v1/text-to-speech/${id}?output_format=mp3_44100_128`, { text: l, model_id: 'eleven_multilingual_v2', language_code: 'ar', voice_settings: settings }))
    manifest.voice[l] = f
  }
}
const SFX = {
  door: ['heavy industrial sliding steel door opening slowly with hydraulic hiss and deep motor hum, cinematic', 6],
  power: ['industrial machine powering on, electric surge rising, lights buzzing', 2.5],
  zap: ['short electric energy pulse traveling through a cable, soft zap', 1.5],
  pickup: ['soft glassy digital chime, subtle discovery', 1.5],
  sting: ['low cinematic tension sting with distant metallic resonance', 3],
  blackout: ['sudden power cut thud, lights shutting off, low sub impact', 2],
  reveal: ['rising cinematic whoosh into deep sub bass hit', 3],
  paper: ['paper sheets rustling and sliding on a desk', 1.5],
  wrong: ['dull low error buzz, denied', 1],
}
for (const [k, [text, d]] of Object.entries(SFX)) {
  const f = `s-${k}.mp3`
  console.log('مؤثر:', k)
  writeFileSync(new URL(f, out), await post('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', { text, duration_seconds: d, prompt_influence: 0.5 }))
  manifest.sfx[k] = f
}
writeFileSync(new URL('manifest.json', out), JSON.stringify(manifest, null, 1))
console.log('تم. أعد البناء ثم انشر.')
