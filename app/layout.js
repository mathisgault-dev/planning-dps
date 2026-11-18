import './globals.css';

export const metadata = {
  title: 'Planning FFSS 41',
  description: 'Planning des DPS et formations de la FFSS 41',
  applicationName: 'Planning FFSS 41',
  appleWebApp: {
    capable: true,
    title: 'Planning 41',
    statusBarStyle: 'default',
  },
  icons: {
    icon: '/icone/192',
    apple: '/icone/180',
  },
};

export const viewport = {
  themeColor: '#0b3d91',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
