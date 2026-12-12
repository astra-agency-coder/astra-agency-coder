import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { fileURLToPath, URL } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'

/**
 * أثناء التطوير فقط: نخدم التطبيق الثابت المجاور (ayzar-design-system) تحت
 * المسار /ayzar-design-system حتى تعمل روابط "عرض التفاصيل" وصفحات النسخة الثابتة
 * من داخل npm run dev. في نسخة الـ ZIP يعمل الرابط نسبياً بدون هذه الوسيط.
 */
function legacyStatic() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../ayzar-design-system')
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return {
    name: 'serve-legacy-static',
    configureServer(server: any) {
      server.middlewares.use((req: any, res: any, next: () => void) => {
        if (!req.url || !req.url.startsWith('/ayzar-design-system/')) return next()
        const rel = decodeURIComponent(req.url.slice('/ayzar-design-system/'.length).split('?')[0])
        const file = path.join(root, rel)
        if (!file.startsWith(root) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
          res.statusCode = 404
          return res.end('Not found')
        }
        res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream')
        fs.createReadStream(file).pipe(res)
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), viteSingleFile(), legacyStatic()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'jsdom' },
})
