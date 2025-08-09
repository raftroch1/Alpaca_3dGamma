
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: '3D Gamma Exposure Chart',
  description: 'Real-time 3D visualization of options gamma exposure using Alpaca Markets data',
  keywords: ['options', 'gamma', 'trading', '3D visualization', 'Black-Scholes'],
  authors: [{ name: 'Gamma Surface Team' }],
  viewport: 'width=device-width, initial-scale=1',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
