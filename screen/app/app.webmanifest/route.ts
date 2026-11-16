/**
 * The installed app's manifest (docs/superpowers/specs/2026-10-16-hgm-screen-tabs-design.md). A route, not
 * app/manifest.ts, so layout.tsx can link it with crossorigin="use-credentials": behind Cloudflare Access a manifest
 * fetched without the cookie would get the login page. No guard: it holds nothing but names and icon paths.
 */
export function GET() {
  return Response.json(
    {
      name: 'HGM screen',
      short_name: 'HGM screen',
      description: "AnhTuan's talking desk companion",
      start_url: '/tabs',
      scope: '/',
      display: 'standalone',
      display_override: ['window-controls-overlay'],
      // the Sorbet dark surface, the tab row's colour in dark (app/globals.css)
      background_color: '#18181b',
      theme_color: '#18181b',
      icons: [
        { src: '/icon/192', sizes: '192x192', type: 'image/png' },
        { src: '/icon/512', sizes: '512x512', type: 'image/png' },
      ],
    },
    { headers: { 'content-type': 'application/manifest+json' } },
  )
}
