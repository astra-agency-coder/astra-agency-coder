/* أيقونات SVG — منقولة من مكتبة AYZR الرسمية (ui.js) بنفس المسارات */
import type { ReactNode } from 'react'

const P = (d: string, key?: string): ReactNode => <path key={key} d={d} />

const ICONS: Record<string, ReactNode> = {
  home: <>{P('M3 10.5 12 3l9 7.5')}{P('M5 9.5V21h5v-6h4v6h5V9.5')}</>,
  trend: <>{P('M3 17l6-6 4 4 8-8')}{P('M15 7h6v6')}</>,
  users: <>{P('M3.2 19.8c.6-3.2 2.7-5 5.8-5s5.2 1.8 5.8 5')}{P('M16.8 5.8a3 3 0 0 1 0 5.4M18.6 15.1c1.6.9 2.4 2.5 2.7 4.3')}<circle key="c1" cx="9" cy="8.5" r="3.2" /></>,
  heart: P('M12 20.3C7 16.6 3.5 13.4 3.5 9.9 3.5 7.2 5.6 5.2 8.1 5.2c1.6 0 3.1.8 3.9 2.1.8-1.3 2.3-2.1 3.9-2.1 2.5 0 4.6 2 4.6 4.7 0 3.5-3.5 6.7-8.5 10.4Z'),
  bookmark: P('M6.5 4.5h11A1.5 1.5 0 0 1 19 6v15l-7-4.2L5 21V6a1.5 1.5 0 0 1 1.5-1.5Z'),
  msg: P('M21 12a8.5 8.5 0 0 1-8.5 8.5c-1.3 0-2.6-.3-3.7-.8L3 21l1.4-4.6A8.5 8.5 0 1 1 21 12Z'),
  share: <>{P('M9 5H5.5A1.5 1.5 0 0 0 4 6.5v12A1.5 1.5 0 0 0 5.5 20h12a1.5 1.5 0 0 0 1.5-1.5V15')}{P('M13.5 4H20v6.5')}{P('M20 4 11 13')}</>,
  eye: <>{P('M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z')}<circle key="c" cx="12" cy="12" r="2.8" /></>,
  eyeOff: <>{P('M4 4l16 16M9.9 5.9A9 9 0 0 1 12 5.8c6 0 9.5 6.2 9.5 6.2a17 17 0 0 1-3 3.9M6.3 8.1A16.6 16.6 0 0 0 2.5 12S6 18.2 12 18.2c1.2 0 2.3-.2 3.3-.6')}{P('M9.9 9.9a2.9 2.9 0 0 0 4.1 4.1')}</>,
  search: <>{P('m20.5 20.5-4-4')}<circle key="c" cx="11" cy="11" r="7" /></>,
  volume: <>{P('M4 9.5v5h3.5L13 19V5L7.5 9.5H4Z')}{P('M16.5 8.5a5 5 0 0 1 0 7')}{P('M19 6a8.5 8.5 0 0 1 0 12')}</>,
  volumeOff: <>{P('M4 9.5v5h3.5L13 19V5L7.5 9.5H4Z')}{P('m17 9 5 6M22 9l-5 6')}</>,
  send: <>{P('M21 3 3.8 10.2c-.8.3-.8 1.4 0 1.7L10 14l2.1 6.2c.3.8 1.4.8 1.7 0L21 3Z')}{P('M10 14 21 3')}</>,
  image: <>{P('M5 4.5h14A1.5 1.5 0 0 1 20.5 6v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18V6A1.5 1.5 0 0 1 5 4.5Z')}<circle key="c" cx="9" cy="9.5" r="1.6" />{P('m4 17 5-5 3.5 3.5L16 12l4.5 4.5')}</>,
  edit: <>{P('M4.5 19.5h4L20 8a2.1 2.1 0 0 0-3-3L5.5 16.5v3Z')}{P('m14.5 6.5 3 3')}</>,
  trash: <>{P('M4.5 6.5h15M9.5 6V4.5A1.5 1.5 0 0 1 11 3h2a1.5 1.5 0 0 1 1.5 1.5V6M6.5 6.5 7.5 20a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-13.5')}{P('M10 10.5v6M14 10.5v6')}</>,
  pin: <>{P('M12 14.5V21')}{P('M8 3.5h8l-1.2 6.2 2.7 3.3H6.5l2.7-3.3L8 3.5Z')}</>,
  check: P('m4.5 12.5 5 5L19.5 7'),
  x: <>{P('M6 6l12 12M18 6 6 18')}</>,
  crown: <>{P('m4 18-1.5-9 5 3.5L12 6l4.5 6.5 5-3.5L20 18H4Z')}{P('M4.5 21h15')}</>,
  shield: <>{P('M12 3 5 6v5c0 4.6 3 8.4 7 10 4-1.6 7-5.4 7-10V6l-7-3Z')}{P('m9.2 12 2 2 3.6-3.8')}</>,
  trendUp: <>{P('M3 16.5 9.5 10l4 4L21 6.5')}{P('M15 6.5h6v6')}</>,
  trendDown: <>{P('M3 7.5 9.5 14l4-4 7.5 7.5')}{P('M15 17.5h6v-6')}</>,
  arrowUp: <>{P('M12 19V5')}{P('m6 11 6-6 6 6')}</>,
  target: <><circle key="c1" cx="12" cy="12" r="8.5" /><circle key="c2" cx="12" cy="12" r="4.5" /><circle key="c3" cx="12" cy="12" r="1" fill="currentColor" /></>,
  bell: <>{P('M6 9.5a6 6 0 0 1 12 0c0 4 1.6 5.4 2.3 6.2.4.5.1 1.3-.6 1.3H4.3c-.7 0-1-.8-.6-1.3C4.4 14.9 6 13.5 6 9.5Z')}{P('M9.8 20a2.4 2.4 0 0 0 4.4 0')}</>,
  plus: <>{P('M12 5v14M5 12h14')}</>,
  chevDown: P('m6 9.5 6 6 6-6'),
  chevStart: P('m9.5 6 6 6-6 6'),
  chevEnd: P('m14.5 6-6 6 6 6'),
  lock: <>{P('M5.5 10.5h13A1.5 1.5 0 0 1 20 12v7a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-7a1.5 1.5 0 0 1 1.5-1.5Z')}{P('M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5')}</>,
  spark: <>{P('M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z')}{P('M18.5 16.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1Z')}</>,
  user: <>{P('M5 20c.7-3.6 3.2-5.6 7-5.6s6.3 2 7 5.6')}<circle key="c" cx="12" cy="8" r="3.6" /></>,
  clock: <><circle key="c" cx="12" cy="12" r="8.5" />{P('M12 7v5.2l3.2 2')}</>,
  alert: <>{P('M12 4 2.8 20h18.4L12 4Z')}{P('M12 10.5v4M12 17.4h.01')}</>,
  info: <><circle key="c" cx="12" cy="12" r="8.5" />{P('M12 11v5M12 8h.01')}</>,
  filter: <>{P('M4 6h16M7 12h10M10 18h4')}</>,
  star: P('m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1.1 5.8-5.3-2.9-5.3 2.9 1.1-5.8L3.5 9.7l5.9-.8L12 3.5Z'),
  layers: <>{P('m12 3.5 9 4.5-9 4.5-9-4.5 9-4.5Z')}{P('m3 12.5 9 4.5 9-4.5M3 16.5l9 4.5 9-4.5')}</>,
  settings: <><circle key="c" cx="12" cy="12" r="3.2" />{P('M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5')}</>,
  sun: <><circle key="c" cx="12" cy="12" r="4.2" />{P('M12 3v2M12 19v2M21 12h-2M5 12H3M18.4 5.6 17 7M7 17l-1.4 1.4M18.4 18.4 17 17M7 7 5.6 5.6')}</>,
  moon: P('M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z'),
  trophy: <>{P('M8 4h8v5a4 4 0 0 1-8 0V4Z')}{P('M8 5H4.5c0 3 1.4 4.8 3.5 5.2M16 5h3.5c0 3-1.4 4.8-3.5 5.2')}{P('M12 13v3.5M8.5 20h7M10 20c.3-1.7 1-2.6 2-3.5 1 .9 1.7 1.8 2 3.5')}</>,
  wallet: <>{P('M3.5 7.5A2.5 2.5 0 0 1 6 5h12.5A2.5 2.5 0 0 1 21 7.5v9A2.5 2.5 0 0 1 18.5 19H6a2.5 2.5 0 0 1-2.5-2.5v-9Z')}{P('M15.5 12h5.5M3.5 8h17')}</>,
  activity: P('M3 12h4l2.5-6 4 12 2.5-6h5'),
  more: <><circle key="c1" cx="12" cy="5.5" r="1" fill="currentColor" /><circle key="c2" cx="12" cy="12" r="1" fill="currentColor" /><circle key="c3" cx="12" cy="18.5" r="1" fill="currentColor" /></>,
}

export type IconName = keyof typeof ICONS

export function Icon({ name, size = 18, className = '' }: { name: IconName | string; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`ico-svg ${className}`}
      style={{ display: 'inline-flex', flexShrink: 0, verticalAlign: 'middle', lineHeight: 0 }}
    >
      {ICONS[name] ?? null}
    </svg>
  )
}

/** شارة التوثيق — نفس SVG الرسمي */
export function VerifiedBadge({ size = 16 }: { size?: number }) {
  return (
    <svg className="verified-badge" viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-label="موثّق" style={{ flexShrink: 0 }}>
      <path d="M12 1.5 14.5 4h3.4l.7 3.4L21 9.9 19.8 13l1.2 3.1-2.4 2.5-.7 3.4h-3.4L12 24.5 9.5 22H6.1l-.7-3.4L3 16.1 4.2 13 3 9.9l2.4-2.5.7-3.4h3.4L12 1.5Z" transform="translate(0 -1.2) scale(1 .98)" />
      <path d="m8.3 12.3 2.5 2.5 4.9-5" fill="none" stroke="#0A0F1C" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** شعار AYZR — نفس التدرج الذهبي الرسمي */
export function BrandLogo({ size = 40 }: { size?: number }) {
  return (
    <svg className="brand-logo" viewBox="0 0 48 48" width={size} height={size} fill="none" aria-hidden="true" style={{ filter: 'drop-shadow(0 4px 12px rgba(217,169,63,.35))' }}>
      <defs>
        <linearGradient id="ayz-g-r" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F1D488" />
          <stop offset=".55" stopColor="#D9A93F" />
          <stop offset="1" stopColor="#B9852B" />
        </linearGradient>
      </defs>
      <path d="M24 4 44 42H33.5L24 23.5 14.5 42H4L24 4Z" fill="url(#ayz-g-r)" />
      <path d="M24 4 44 42h-6.8L24 12.8 10.8 42H4L24 4Z" fill="#fff" opacity=".14" />
      <path d="M24 30.5 30.5 42h-13L24 30.5Z" fill="url(#ayz-g-r)" opacity=".85" />
    </svg>
  )
}
