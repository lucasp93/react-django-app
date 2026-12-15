import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        configure: (proxy) => {
          // The backend may trust this header from localhost, so never pass on the client's.
          // On 'start', because 'proxyReq' is skipped for requests with an Expect header.
          proxy.on('start', (req) => {
            req.headers['x-forwarded-for'] = req.socket.remoteAddress ?? ''
          })
        }
      }
    }
  }
})
