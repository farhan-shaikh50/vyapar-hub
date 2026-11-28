import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { spawn } from 'node:child_process'
import http from 'node:http'

function pythonBackendPlugin() {
  let backendProcess = null

  return {
    name: 'auto-python-backend',
    configureServer(server) {
      const checkBackend = () => {
        return new Promise((resolve) => {
          const req = http.get('http://127.0.0.1:5000/api/health', (res) => {
            resolve(res.statusCode === 200)
          })
          req.on('error', () => resolve(false))
          req.setTimeout(800, () => {
            req.destroy()
            resolve(false)
          })
        })
      }

      checkBackend().then((isRunning) => {
        if (!isRunning) {
          console.log('\n============================================================')
          console.log('🚀 [VyaparHub] Starting Python Flask backend on port 5000...')
          console.log('============================================================\n')

          backendProcess = spawn('python', ['backend/app.py'], {
            stdio: 'inherit',
            shell: true,
          })

          backendProcess.on('error', (err) => {
            console.error('❌ Failed to spawn Python backend:', err.message)
          })
        } else {
          console.log('\n✅ [VyaparHub] Python Flask backend is already active on http://127.0.0.1:5000\n')
        }
      })

      const cleanup = () => {
        if (backendProcess) {
          try {
            backendProcess.kill()
          } catch {
            // ignore
          }
          backendProcess = null
        }
      }

      process.on('exit', cleanup)
      process.on('SIGINT', cleanup)
      process.on('SIGTERM', cleanup)
      server.httpServer?.on('close', cleanup)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pythonBackendPlugin()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
    },
  },
})
