import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { accountApi } from './server/api';

export default defineConfig({
  plugins: [react(), accountApi()],
});
