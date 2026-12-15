import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/importacoes': 'http://127.0.0.1:8000',
      '/resumo': 'http://127.0.0.1:8000',
      '/comparar': 'http://127.0.0.1:8000',
      '/sugestoes-categoria': 'http://127.0.0.1:8000',
      '/categorias': 'http://127.0.0.1:8000',
      '/gastos/': 'http://127.0.0.1:8000',
    },
  },
})
