import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { accountApi } from './server/api';

export default defineConfig(({ mode }) => ({
  plugins: [react(), accountApi(loadEnv(mode, process.cwd(), 'MYSQL_'))],
}));
