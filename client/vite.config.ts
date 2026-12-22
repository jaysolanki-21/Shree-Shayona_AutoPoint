import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const devBackendTarget = process.env.VITE_PROXY_TARGET || 'http://localhost:5200';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-query': ['@tanstack/react-query', '@reduxjs/toolkit', 'react-redux', 'axios'],
          'vendor-radix': [
            '@radix-ui/react-dialog',
            '@radix-ui/react-dropdown-menu',
            '@radix-ui/react-select',
            '@radix-ui/react-tabs',
            '@radix-ui/react-tooltip',
          ],
          'vendor-motion': ['framer-motion'],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: devBackendTarget,
        changeOrigin: true,
      },
      '/socket.io': {
        target: devBackendTarget,
        ws: true,
      },
    },
  },
});
