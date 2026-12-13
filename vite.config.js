import {defineConfig, loadEnv} from 'vite'

export default defineConfig(({mode}) => {
  const {PREVIEW_HOST} = loadEnv(mode, process.cwd(), 'PREVIEW_')
  const allowedHosts = PREVIEW_HOST ? [PREVIEW_HOST] : []
  return {
    server: {allowedHosts, port: 3000},
    preview: {allowedHosts, port: 3000},
    build: {chunkSizeWarningLimit: 700}
  }
})
