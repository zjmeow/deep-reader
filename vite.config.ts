import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: {
    format: 'es',
  },
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks: {
          'onnx': ['onnxruntime-web'],
          'transformers': ['@xenova/transformers'],
          'reactflow': ['@xyflow/react'],
          'epub': ['epubjs'],
        },
      },
    },
  },
})
