import { fileURLToPath } from 'node:url'
import { defineConfig, searchForWorkspaceRoot } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Ikki sahifa: asosiy landing (/) va Telegram Mini App (/tg/ → dist/tg/index.html).
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        tg: fileURLToPath(new URL('./tg/index.html', import.meta.url)),
      },
    },
  },
  server: {
    port: 3100,
    allowedHosts: ['.trycloudflare.com', '.oazisedu.uz'],
    fs: {
      allow: [
        searchForWorkspaceRoot(process.cwd()),
        fileURLToPath(new URL('../shared', import.meta.url)),
      ],
    },
  },
})
