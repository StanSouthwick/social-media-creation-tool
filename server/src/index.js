import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync } from 'node:fs';
import api from './routes/api.js';
import { MEDIA_DIR } from './db.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true, ts: Date.now() }));
app.use('/api', api);

// Generated media (covers).
app.use('/media', express.static(MEDIA_DIR));

// Serve the built client in production (single-origin deploy).
const clientDist = join(__dirname, '..', '..', 'client', 'dist');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => res.sendFile(join(clientDist, 'index.html')));
}

app.listen(PORT, () => {
  console.log(`\n  ▸ Dual-Channel AI Video Pipeline API on http://localhost:${PORT}`);
  console.log(`  ▸ Health:  http://localhost:${PORT}/api/health\n`);
});
