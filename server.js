import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.text({ limit: '10mb' }));

function resolveGasApiUrl() {
  if (process.env.GAS_API_URL) {
    return process.env.GAS_API_URL.trim();
  }
  try {
    const configContent = fs.readFileSync(path.join(__dirname, 'config.js'), 'utf-8');
    const match = configContent.match(/GAS_API_URL\s*:\s*['"]([^'"]+)['"]/);
    if (match && match[1]) return match[1].trim();
  } catch {
    // Ignore missing config.js
  }
  return '';
}

app.post('/api/gas', async (req, res) => {
  const gasUrl = resolveGasApiUrl();
  if (!gasUrl) {
    return res.status(500).json({ success: false, message: 'GAS_API_URL belum dikonfigurasi di config.js atau environment.' });
  }

  try {
    const bodyText = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    const upstream = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: bodyText,
      redirect: 'follow'
    });

    const text = await upstream.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      return res.status(502).json({
        success: false,
        message: `Respons GAS tidak valid (${upstream.status}). Pastikan Web App Apps Script di-deploy dengan akses "Anyone / Siapa saja".`
      });
    }

    return res.status(upstream.ok ? 200 : upstream.status).json(json);
  } catch (err) {
    return res.status(502).json({
      success: false,
      message: `Gagal terhubung ke Google Apps Script: ${err instanceof Error ? err.message : String(err)}`
    });
  }
});

app.use(express.static(__dirname, { index: 'Index.html' }));

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'Index.html'));
});

app.use((_req, res) => {
  res.sendFile(path.join(__dirname, 'Index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});
