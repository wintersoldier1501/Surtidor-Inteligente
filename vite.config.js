import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './', // Relative base path works on ALL hosts (GitHub Pages, Firebase, Vercel, Local)
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'lucide-react'],
          'vendor-firebase': ['firebase/app', 'firebase/database', 'firebase/auth'],
          'vendor-excel': ['xlsx'],
          'vendor-labels': ['jspdf', 'jsbarcode']
        }
      }
    }
  },
  server: {
    host: true,
    port: 3000,
    open: true
  }
})
