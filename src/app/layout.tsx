import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Toaster } from 'react-hot-toast'

const inter = Inter({
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'MediQueue — Smart Hospital Token System',
  description:
    'AI-powered hospital queue management. Book tokens, track your position in real-time, and never wait unnecessarily again.',
  keywords:
    'hospital token, queue management, blood donation, OPD booking, India',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link
          rel="stylesheet"
          href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
        />
      </head>

      <body className={inter.className}>
        {children}

        <Toaster
          position="top-right"
          toastOptions={{
            className: 'toast-custom',
            duration: 4000,
          }}
        />
      </body>
    </html>
  )
}