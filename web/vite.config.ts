import { defineConfig } from 'vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import { devtools } from '@tanstack/devtools-vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const apiProxyPort = Number(process.env.TREKIE_API_PROXY_PORT ?? 3518)

const config = defineConfig({
  plugins: [
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
    }),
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
      '/api': `http://localhost:${apiProxyPort}`,
      '/trpc': `http://localhost:${apiProxyPort}`,
    },
  },
})

export default config
