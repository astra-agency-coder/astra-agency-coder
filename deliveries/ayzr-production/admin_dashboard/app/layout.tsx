import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AYZR — لوحة تحكم الإدارة والمحلل',
  description: 'AYZR Gold Signals Platform — Admin & Analyst Control Panel',
};

const cairoCss = `@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap');`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <style>{cairoCss}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
