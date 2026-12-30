import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { BASE, OUT } from './scripts/out.mjs'
export default defineConfig({ base: BASE, plugins: [react()], build: { target: 'es2022', outDir: OUT, emptyOutDir: true } })
