import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function isAllowedGoogleSheetsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname !== 'docs.google.com') return false;
    return parsed.pathname.startsWith('/spreadsheets/');
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();

  app.get('/api/sheets-csv', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';

    if (!rawUrl || !isAllowedGoogleSheetsUrl(rawUrl)) {
      res.status(400).json({
        error: 'URL tidak valid. Harap masukkan tautan resmi Google Sheets (https://docs.google.com/spreadsheets/...).',
      });
      return;
    }

    try {
      const targetUrl = new URL(rawUrl);
      targetUrl.searchParams.set('_cb', Date.now().toString());

      const response = await fetch(targetUrl.toString(), {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'User-Agent': 'MeetingRoomMonitor/1.0',
          Accept: 'text/csv,text/plain;q=0.9,*/*;q=0.8',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
        },
      });

      if (!response.ok) {
        res.status(response.status).json({
          error: `Gagal mengambil data dari Google Sheets (HTTP ${response.status}). Pastikan spreadsheet dapat diakses oleh siapa saja yang memiliki tautan.`,
        });
        return;
      }

      const contentType = response.headers.get('content-type') || '';
      const text = await response.text();

      const looksLikeHtml =
        contentType.includes('text/html') ||
        /^\s*<!doctype html/i.test(text) ||
        /^\s*<html/i.test(text);

      if (looksLikeHtml) {
        res.status(422).json({
          error:
            'Google Sheets mengembalikan halaman HTML, bukan data CSV. Pastikan akses spreadsheet disetel ke "Siapa saja yang memiliki link (Pelihat)" atau gunakan menu File > Bagikan > Publikasikan ke web dengan format CSV.',
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.json({
        csv: text,
        fetchedAt: new Date().toISOString(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Kesalahan jaringan saat menghubungi Google Sheets.';
      res.status(502).json({
        error: `Tidak dapat terhubung ke Google Sheets: ${message}`,
      });
    }
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Berkas build aplikasi tidak ditemukan.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server berjalan pada http://0.0.0.0:${PORT}`);
  });
}

startServer();
