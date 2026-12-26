import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { Noto_Sans_Devanagari } from 'next/font/google';
import { Providers } from '@/components/Providers';
import './globals.css';

const satoshi = localFont({ src: './fonts/Satoshi-Variable.woff2', variable: '--font-satoshi', weight: '300 900' });
const devanagari = Noto_Sans_Devanagari({ subsets: ['devanagari'], variable: '--font-devanagari', weight: ['400', '500', '600', '700'] });

// Every page is rendered on the server for each request.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Swiftpass — Book flights, buses, rail & events',
  icons: { icon: '/logo.png' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${satoshi.variable} ${devanagari.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
