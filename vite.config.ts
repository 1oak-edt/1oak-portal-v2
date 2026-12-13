import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// 1Oak Portal v2, demo build. Separate from the live portal in ../client: it has its own dependencies and
// in-memory example data, and never talks to the live server or Firebase.
// BASE_PATH sets where the app is served from. It is '/' by default (a domain root such as
// portal.1oaklending.com) and '/1oak-portal-v2/' for the GitHub Pages demo link; see README.md.
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
