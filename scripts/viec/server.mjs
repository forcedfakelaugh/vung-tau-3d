// Dev server for screenshots on its own port with its own cache folder, so it never touches a dev server that is already open for this project: node server.mjs <port> <cache folder>
import { realpathSync } from 'node:fs';
import { createServer } from 'vite';
const s = await createServer({ root: process.cwd(), cacheDir: process.argv[3], server: { port: +process.argv[2], strictPort: true, hmr: false, fs: { allow: [process.cwd(), realpathSync('node_modules')] } }, optimizeDeps: { include: ['three'] }, logLevel: 'error' }); await s.listen(); console.log('up');
