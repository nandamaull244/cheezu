import type { Metadata } from 'next';
import { Fraunces, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { StudioProvider } from '@/context/StudioContext';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-fraunces',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-jakarta',
});

export const metadata: Metadata = {
  title: 'cheezu — Studio Photo Booth Online',
  description:
    'Say Cheezu, Jepret, dan Hidupkan Momenmu! Photo booth langsung di browser. Tanpa instal aplikasi, tanpa antre.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${fraunces.variable} ${plusJakartaSans.variable}`}>
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-warm-cream text-caramel-brown font-body antialiased selection:bg-primary-container selection:text-caramel-brown">
        <StudioProvider>{children}</StudioProvider>
      </body>
    </html>
  );
}
