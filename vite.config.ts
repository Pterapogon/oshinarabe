import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { accountApi } from './server/api';
import { pageFallback } from './server/pageFallback';

export default defineConfig(({ mode, command }) => {
  const certificateDir = process.env.OSHINARABE_HTTPS_DIR;

  return {
    plugins: [react(), accountApi(loadEnv(mode, process.cwd(), ['MYSQL_', 'RESET_'])), pageFallback()],
    server: command === 'serve' && certificateDir ? {
      allowedHosts: ['oshinarabe.jp'],
      https: {
        cert: readFileSync(join(certificateDir, 'cert.pem')),
        key: readFileSync(join(certificateDir, 'key.pem')),
      },
    } : undefined,
  };
});
