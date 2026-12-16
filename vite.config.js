import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      workbox: {
        maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
        globPatterns: ['index.html', 'assets/index-*.{js,css}', 'assets/react-vendor-*.js', 'icon-*.png'],
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        navigateFallbackDenylist: [
          /^\/explore\//,
          /^\/api\//,
          /^\/\.well-known\//,
          /^\/(?!index\.html$).*\.[a-z0-9]+$/i,
        ],
        runtimeCaching: [
          {
            urlPattern: /\/images\/where-in-world\/.*\.(webp|jpg|jpeg|png)(\?.*)?$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'geonauts-witw-v2',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 7 }
            }
          },
          {
            urlPattern: /\/images\/(footsteps|borders|home|connections|through-time|landmarks)\/.*\.(webp|jpg|jpeg|png)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'geonauts-images-v2',
              expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 }
            }
          },
          {
            urlPattern: /\/textures\/.*\.(jpg|png)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'geonauts-textures-v1',
              expiration: { maxEntries: 6, maxAgeSeconds: 60 * 60 * 24 * 90 }
            }
          }
        ]
      },
      registerType: 'autoUpdate',
      includeAssets: ['icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Geonauts Guide — World Atlas & 3D Explorer',
        short_name: 'Geonauts Guide',
        description: 'Explore 365 Footsteps of History, 40 weird borders, 3D Earth trails, audio stories, and 700+ geography mysteries.',
        theme_color: '#0b1612',
        background_color: '#0b1612',
        display: 'standalone',
        orientation: 'any',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ],
  server: { proxy: { '/api': 'http://127.0.0.1:3001' } },
  publicDir: 'public',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    copyPublicDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom']
        }
      }
    }
  }
})
