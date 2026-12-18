import fs from 'fs';
import path from 'path';

function resolveGasApiUrl() {
  if (process.env.GAS_API_URL) {
    return process.env.GAS_API_URL.trim();
  }
  try {
    const configContent = fs.readFileSync(path.join(process.cwd(), 'config.js'), 'utf-8');
    const match = configContent.match(/GAS_API_URL\s*:\s*['"]([^'"]+)['"]/);
    if (match && match[1]) return match[1].trim();
  } catch {
    // Ignore missing config.js
  }
  return '';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const gasUrl = resolveGasApiUrl();
  if (!gasUrl) {
    return res.status(500).json({
      success: false,
      message: 'GAS_API_URL belum dikonfigurasi di config.js atau Vercel Environment Variables.'
    });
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
}
