import fs from 'node:fs';
import path from 'node:path';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vite';
import { resolveAppVersion } from './src/lib/app-version.ts';

const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf-8'));
const appVersion = resolveAppVersion(process.env.APP_VERSION, process.env.npm_package_version || pkg.version);

const apiTarget = 'http://localhost:8080';

export default defineConfig({
  server: {
    proxy: {
      '/v1/': apiTarget,
      '^/actuator/health$': apiTarget,
    },
  },
  base: '/',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  plugins: [
    tanstackRouter({
      routesDirectory: './src/routes',
      generatedRouteTree: './src/routeTree.gen.ts',
      routeFileIgnorePattern: String.raw`\.test\.tsx?$`,
    }),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: [
        'favicon.ico',
        'favicon-16x16.png',
        'favicon-32x32.png',
        'apple-touch-icon.png',
      ],
      manifest: {
        name: 'Budget Buddy',
        short_name: 'Budget Buddy',
        description: 'Smart finance tracker for everyday budgeting',
        id: '/',
        start_url: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#2563eb',
        orientation: 'portrait',
        icons: [
          {
            src: '/android-chrome-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/android-chrome-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/android-chrome-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/android-chrome-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Pre-cache the app shell (HTML, CSS, JS, fonts)
        globPatterns: ['**/*.{js,css,html,woff2}'],
        // Don't pre-cache runtime config or version check files
        globIgnores: ['config.json', 'version.json'],
        // Navigation fallback for SPA routing
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api/, /^\/auth\/silent-renew/, /^\/config\.json/, /^\/version\.json/],
        runtimeCaching: [
          {
            // Cache images with a CacheFirst strategy
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp|avif|ico)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'images',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
              },
            },
          },
        ],
      },
    }),
    {
      name: 'generate-version-json',
      closeBundle() {
        const distPath = path.resolve(import.meta.dirname, 'dist');
        if (fs.existsSync(distPath)) {
          fs.writeFileSync(
            path.join(distPath, 'version.json'),
            JSON.stringify({ version: appVersion }, null, 2)
          );
        }
      }
    }
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('react-dom') || id.includes('react/') || id.includes('/react.')) {
            return 'vendor-react'
          }
          if (id.includes('@tanstack/react-query') || id.includes('@tanstack/query-')) {
            return 'vendor-query'
          }
          if (id.includes('@tanstack/react-router') || id.includes('@tanstack/router-') || id.includes('@tanstack/history')) {
            return 'vendor-router'
          }
          if (id.includes('@radix-ui/')) {
            return 'vendor-radix'
          }
          if (id.includes('recharts') || id.includes('d3-')) {
            return 'vendor-charts'
          }
          if (id.includes('oidc-client-ts') || id.includes('react-oidc-context')) {
            return 'vendor-oidc'
          }
          if (id.includes('lucide-react')) {
            return 'vendor-icons'
          }
          return 'vendor'
        },
      },
    },
  },
});
