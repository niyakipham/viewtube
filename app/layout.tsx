import type { Metadata, Viewport } from "next";

import "../src/index.css";

export const metadata: Metadata = {
  title: "ViewTUBE - Xem Video Trực Tuyến",
  description: "Xem video trực tuyến miễn phí - ViewTUBE",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ViewTUBE",
  },
  other: {
    "referrer": "strict-origin-when-cross-origin",
  },
};

export const viewport: Viewport = {
  themeColor: "#A57CC6",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        {/* Preconnect for Google Fonts – reduces font FOUT */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="apple-touch-icon" href="/icons/icon.svg" />
        {/* Anti-FOUC: hide until first paint then fade in */}
        <style dangerouslySetInnerHTML={{ __html: `
          html { visibility: hidden; opacity: 0; }
        `}} />
        <script dangerouslySetInnerHTML={{ __html: `
          (function() {
            var s = document.documentElement.style;
            s.visibility = 'visible';
            s.opacity = '0';
            s.transition = 'opacity 0.15s ease';
            window.addEventListener('DOMContentLoaded', function() {
              requestAnimationFrame(function() {
                s.opacity = '1';
              });
            });
          })();
        `}} />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
