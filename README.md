# ملف لم يُغلق — لعبة إعلانية لـ«المجلس المهني»

تجربة قصصية 60–90 ثانية داخل غرفة واحدة (React + Vite + TypeScript + React Three Fiber + Framer Motion + GSAP).
التفاصيل التصميمية والتدفق والألوان: `PLAN.md`.

## التشغيل
```bash
npm install
npm run dev          # http://localhost:5173
npm run check:words  # يتأكد أن كل رسالة ≤ 8 كلمات
npm run build        # tsc + بناء إنتاجي إلى dist/
npm run preview
```
ملف واحد للمعاينة السريعة: `SINGLE=1 npm run build` (ينتج `dist/index.html` فقط + الصور بجانبه).

## تعديل المحتوى
- بيانات الفعالية (التواريخ، المكان، المتحدث): `src/data/event.ts`
- نصوص اللعب: `src/data/script.ts` ثم `npm run check:words`
- صورة المتحدث والشعارات: `public/speaker.jpg` و`public/logos.png`

## النشر
**Firebase Hosting**
```bash
npm i -g firebase-tools && firebase login
firebase init hosting     # public directory: dist · single-page app: No
npm run build && firebase deploy
```
**Vercel**: استورد المستودع (Framework: Vite، Build: `npm run build`، Output: `dist`) أو `npx vercel --prod`.

## ملاحظات
- لا تسجيل دخول ولا بيانات شخصية. التقدم في LocalStorage (`mehni-case-v1`) فقط.
- الصوت إجرائي بالكامل (WebAudio) فلا ملفات صوت؛ الصوت البشري عبر SpeechSynthesis (صوت عربي إن توفر، وإلا تبقى الترجمة).
- Haptic عبر `navigator.vibrate` (يعمل على Android؛ iOS Safari لا يدعمه).
- يحترم `prefers-reduced-motion` (يُلغي الاهتزاز والتشويش والحركة المستمرة ويختصر الحركات).
- إن تعذّر WebGL (أو فُقد السياق) تتحول التجربة تلقائيًا إلى نسخة 2D بنفس الاكتشافات.
- زر «انسخ/شارك»: `navigator.share` عند توفره وإلا نسخ إلى الحافظة. «أضف إلى التقويم»: رابط Google Calendar + ملف ICS.

## الصوت (ElevenLabs اختياري)
الصوت الافتراضي إجرائي بالكامل (ريفيرب، محيط، باد يتطوّر مع التقدم، مؤثرات). لصوت بشري ومؤثرات سينمائية:
`ELEVENLABS_API_KEY=مفتاحك npm run audio` ثم أعد البناء (`npm run build`). يُنشئ `public/audio/` وتلتقطه اللعبة تلقائيًا.
اختياريًا: `VOICE_LOST` و`VOICE_CLEAR` لتحديد معرّفي الصوتين.

## التحكم
عصا المشي + زر «امشِ»، أو WASD/الأسهم؛ اسحب الشاشة للنظر حولك.
