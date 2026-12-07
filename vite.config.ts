import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// SINGLE=1 → ينتج ملف HTML واحدًا (للمعاينة السريعة). بدونها: بناء عادي للنشر على Firebase/Vercel.
const single = process.env.SINGLE === '1'

export default defineConfig({
  base: './',
  plugins: [react(), ...(single ? [viteSingleFile()] : [])],
  build: { target: 'es2020', chunkSizeWarningLimit: 1500, assetsInlineLimit: single ? 100000000 : 4096 },
})
