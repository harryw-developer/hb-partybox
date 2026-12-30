import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { OUT } from './scripts/out.mjs'
export default defineConfig({ base: '/hb-partybox/', plugins: [react()], build: { target: 'es2022', outDir: OUT, emptyOutDir: true } })
