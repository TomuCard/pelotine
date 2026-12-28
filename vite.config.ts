import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// L'app est servie dans un sous-dossier par GitHub Pages : /pelotine/
export default defineConfig({
  base: '/pelotine/',
  plugins: [
    react(),
    VitePWA({
      // « prompt » : c'est src/miseAJour.ts qui choisit le moment de la mise à jour.
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: '/pelotine/',
        name: 'Pelotine',
        short_name: 'Pelotine',
        description: 'Suivre ses projets de crochet et de tricot.',
        lang: 'fr',
        display: 'standalone',
        background_color: '#eef4f1',
        theme_color: '#174a43',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallbackDenylist: [/confidentialite\.html$/],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: { environment: 'jsdom', setupFiles: 'src/preparationTests.ts' },
})
