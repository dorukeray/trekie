import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const config = defineConfig({
  plugins: [
    devtools({
      eventBusConfig: {
        port: Number(process.env.TREKIE_DEVTOOLS_PORT ?? 42069),
      },
    }),
    tailwindcss(),
    viteReact(),
  ],
  server: {
    port: 3517,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:3518',
      '/trpc': 'http://localhost:3518',
    },
  },
})

export default config
