export default function manifest() {
  return {
    name: 'Planning FFSS 41',
    short_name: 'Planning 41',
    description: 'Planning des DPS et formations de la FFSS 41',
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f2f4f8',
    theme_color: '#0b3d91',
    lang: 'fr',
    icons: [
      { src: '/icone/192', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icone/512', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icone/512', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
