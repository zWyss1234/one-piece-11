import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' : chemins relatifs, pour que le site marche sous zwyss1234.github.io/one-piece-11/
export default defineConfig({
  base: './',
  plugins: [react()],
})
