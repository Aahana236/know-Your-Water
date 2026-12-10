import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { apiApp } from './src/server/apiHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Mount API routes
app.use(apiApp);

// Serve frontend in production
const distPath = path.join(__dirname, 'dist');
app.use(express.static(distPath));
app.use(express.static(path.join(__dirname, 'public')));

app.get('*', (req: Request, res: Response, next) => {
  if (req.url.startsWith('/api/')) {
    return next();
  }
  res.sendFile(path.join(distPath, 'index.html'));
});

// Start server if not running inside another test runner
if (process.env.NODE_ENV !== 'test' && !process.env.VITE) {
  app.listen(PORT, () => {
    console.log(`Know Your Water full-stack server running on port ${PORT}`);
  });
}

export default app;
