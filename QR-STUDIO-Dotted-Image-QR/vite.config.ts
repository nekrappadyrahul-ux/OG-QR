import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  base: mode === 'production' && process.env.GITHUB_ACTIONS === 'true'
    ? '/OG-QR/QR-STUDIO-Dotted-Image-QR/public-site/'
    : '/',
  build: {
    outDir: 'public-site',
    emptyOutDir: true,
  },
}));
