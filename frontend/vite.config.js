import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      registerType: "autoUpdate",
      includeAssets: [
        "android-chrome-192x192.png",
        "android-chrome-512x512.png",
        "icon.svg",
        "apple-touch-icon.png",
        "favicon.ico",
        "favicon-16x16.png",
        "favicon-32x32.png",
        "notification-badge.png",
      ],
      manifest: {
        name: "ZR Bus - Gradski prevoz Zrenjanin",
        short_name: "ZR Bus",
        description: "Linije, stanice i polasci gradskog prevoza u Zrenjaninu",
        theme_color: "#0f172a",
        background_color: "#0f172a",
        display: "standalone",
        start_url: "/",
        scope: "/",
        lang: "sr",
        icons: [
          {
            src: "android-chrome-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "android-chrome-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any maskable",
          },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg,woff,woff2}'],
        // Map tiles are read with HTTP range requests; precaching would download the whole file on install.
        globIgnores: ['**/node_modules/**/*', 'tiles/**', 'map-assets/**'],
      },
      devOptions: {
        enabled: true,
        type: 'module',
      },
    }),
  ],
  build: {
    ssrManifest: true,
    rollupOptions: {
      output: {
        // MapLibre starts its worker as a module worker, which browsers reject unless it is served
        // with a JavaScript MIME type; many servers send .mjs as application/octet-stream.
        assetFileNames: ({ names }) =>
          names?.[0]?.endsWith('.mjs') ? 'assets/[name]-[hash].js' : 'assets/[name]-[hash][extname]',
      },
    },
  },
  ssr: {
    noExternal: ['react-helmet-async'],
  },
});
