import type { Metadata } from 'next';
import './globals.css';
import './reference-theme.css';
import './studio.css';
import './ui.css';
import './codedfit-theme.css';
import {SessionRestore} from '@/components/auth/SessionRestore';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import { CartDrawer } from '@/components/ecommerce/CartDrawer';
import { LoginModal } from '@/components/auth/LoginModal';
import { AIChat } from '@/components/ai/AIChat';
import { Motion } from '@/components/Motion';
import { ProgressiveBlur } from '@/components/ProgressiveBlur';

export const metadata: Metadata = {
  title: 'Coded Fit — Streetwear, made yours',
  description: "Discover clothing, personalize your wardrobe, and explore 3D and photo try-on with CODED FIT.",
  icons: {
    icon: [
      { url: '/favicon.png', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    shortcut: '/favicon.png',
  },
  openGraph: {
    title: 'CODED FIT — Wear Your Own Code',
    description: 'Precision Engineered For The Connected Self.',
    images: [{ url: '/favicon.png' }],
    siteName: 'CODED FIT',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'CODED FIT',
    description: 'Precision Engineered For The Connected Self.',
    images: ['/favicon.png'],
  },
};


export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen flex flex-col bg-[#fefefe] text-obsidian antialiased">
        <SessionRestore />
        <Header />
        <main id="main-content" className="flex-1">{children}</main>
        <Footer />
        <CartDrawer />
        <LoginModal />
        <AIChat />
        <Motion />
        <ProgressiveBlur edge="bottom" />
      </body>
    </html>
  );
}

