// أطوال المقاطع الصوتية (تُملأ عند تحميل الحزمة) لمزامنة النص مع الصوت.
const DUR = new Map<string, number>()
export const setVoiceDur = (line: string, secs: number) => { DUR.set(line, secs) }
const est = (l: string) => Math.min(3.4, 0.9 + l.length * 0.07)
export const lineDur = (l: string) => DUR.get(l) ?? est(l)
/** تأخير ظهور كل سطر (ثوانٍ) — يطابق جدولة الصوت في audio.ts */
export const lineDelays = (lines: string[]) => {
  let at = 0.15
  return lines.map((l) => { const d = at; at += lineDur(l) + 0.55; return d })
}
export const totalMs = (lines: string[]) => {
  const d = lineDelays(lines)
  return Math.round((d[d.length - 1] + lineDur(lines[lines.length - 1]) + 1.4) * 1000)
}
