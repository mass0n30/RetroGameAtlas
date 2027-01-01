import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from "vite-plugin-pwa";
import tailwindcss from "@tailwindcss/vite";

// PWA Vite Config for Mobile and other device responsive design views
// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      devOptions: { enabled: false }, // disable PWA in dev mode
      manifest: {   
        name: "RetroGameAtlas - Discover Retro Video Games",
        short_name: "RetroGameAtlas",
        description: "Discover over 25k retro video games, with rich details, speedrun and ebay data, with tracking features and related content.",
        start_url: "/",
        scope: "/",
        display: "standalone", // removes browser UI for more app like UI
        background_color: "#111827",
        theme_color: "#111827",
        icons: [
          { src: "/logo/favicon/favicon.png", sizes: "192x192", type: "image/png" },
          { src: "/logo/favicon/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "/logo/favicon/android-chrome-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
        ],
      },
      includeAssets: [
        "logo/favicon/apple-touch-icon.png"
      ]
    })
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/tests/setup.js',
  },
  server: {
    host: '127.0.0.1',
    port: 5175,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  }, 
})
