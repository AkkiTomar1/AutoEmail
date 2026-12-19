import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ['@autoemail/shared'],
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
