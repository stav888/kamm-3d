import './globals.css';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const HERO = `${BASE}/assets/world-groomed.webp`;

export const metadata = {
  title: 'KAMM · four skis for every kind of snow',
  description: 'Set the snow and the mountain changes with it. Four skis, seven layers, one length that fits you.',
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='7' fill='%230B1118'/><path d='M7 24 16 8l9 16' fill='none' stroke='%23FF5A1F' stroke-width='3'/></svg>"
  }
};

export const viewport = { themeColor: '#0B1118', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="en" style={{ '--fallback-img': `url(${HERO})` }}>
      <head>
        <link rel="preload" as="image" href={HERO} fetchPriority="high" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
