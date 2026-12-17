import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import { SiteHeader } from '@/components/bookbridge/site-header'
import { SiteFooter } from '@/components/bookbridge/site-footer'

export const metadata: Metadata = {
  title: {
    default: 'BookBridge — Good books travel farther',
    template: '%s · BookBridge',
  },
  description: 'Discover a neighborhood bookshelf, explore a fictional lending demo, and see how BookBridge keeps sample and member records separate.',
  applicationName: 'BookBridge',
  openGraph: {
    title: 'BookBridge — Good books travel farther',
    description: 'A community-powered way to share books and make reading more accessible.',
    type: 'website',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f8f8f5',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="bg-background">
      <body className="antialiased">
        <div className="site-shell">
          <SiteHeader />
          {children}
          <SiteFooter />
        </div>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
