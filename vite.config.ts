import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // relative base so the build works on GitHub Pages under /<repo>/ or from any folder
  base: './',
  plugins: [react()],
})
