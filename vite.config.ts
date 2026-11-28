import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serviert das Repo unter /trainingslog/.
const base = '/trainingslog/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      workbox: {
        // Übungsbibliothek (Daten und Bilder) nach dem ersten Laden offline verfügbar halten.
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/raw\.githubusercontent\.com\/yuhonas\/free-exercise-db\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'exercise-library',
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Barcode-Scanner (WebAssembly) nach dem ersten Scan offline verfügbar halten.
            urlPattern: /^https:\/\/(fastly|cdn)\.jsdelivr\.net\/npm\/zxing-wasm@/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'barcode-scanner',
              expiration: { maxEntries: 4, maxAgeSeconds: 60 * 60 * 24 * 180 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // KI-Kamera: MediaPipe-Programm und Posen-Modell nach dem ersten Laden offline.
            urlPattern: /^https:\/\/(cdn\.jsdelivr\.net\/npm\/@mediapipe\/|storage\.googleapis\.com\/mediapipe-models\/)/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pose-model',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 180 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Rezeptfotos (TheMealDB): angesehene Rezepte bleiben offline verfügbar.
            urlPattern: /^https:\/\/www\.themealdb\.com\/images\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'recipe-photos',
              expiration: { maxEntries: 800, maxAgeSeconds: 60 * 60 * 24 * 120 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Rezeptkatalog (JSON neben der App): offline nutzbar, im Hintergrund aktualisiert.
            urlPattern: /rezepte-katalog\.json$/,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'recipe-catalog', cacheableResponse: { statuses: [0, 200] } },
          },
          {
            // Produktbilder von Open Food Facts.
            urlPattern: /^https:\/\/images\.openfoodfacts\.org\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'food-images',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      manifest: {
        name: 'Trainingslog',
        short_name: 'Trainingslog',
        description: 'Persönliches Trainings- und Ernährungslog',
        lang: 'de',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#111111',
        theme_color: '#111111',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
