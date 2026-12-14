import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.env.PORT || 8790);
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = process.env.METRO_DATA_DIR || '/var/lib/metro-studio';
const SHARES_DIR = path.join(DATA_DIR, 'shares');
const MAX_BODY_BYTES = 5 * 1024 * 1024; // 5 MB

fs.mkdirSync(SHARES_DIR, { recursive: true });

function setCors(req, res) {
  const origin = req.headers.origin || '';
  if (
    origin === 'https://khachatur.ru' ||
    origin.startsWith('http://127.0.0.1:') ||
    origin.startsWith('http://localhost:')
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function safeId(raw) {
  return /^[a-zA-Z0-9_-]{4,24}$/.test(raw) ? raw : null;
}

const server = http.createServer(async (req, res) => {
  setCors(req, res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  const pathname = url.pathname.replace(/^\/metro\/api/, '/api');

  if (req.method === 'GET' && pathname === '/api/health') {
    const count = fs.readdirSync(SHARES_DIR).filter((f) => f.endsWith('.json')).length;
    sendJson(res, 200, { ok: true, shares: count });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/share') {
    try {
      const payload = await readJsonBody(req);
      if (!payload || !payload.map || typeof payload.map !== 'object') {
        sendJson(res, 400, { error: 'Missing map payload' });
        return;
      }
      const id = crypto.randomBytes(6).toString('base64url');
      const record = {
        id,
        createdAt: new Date().toISOString(),
        title: String(payload.map.title || payload.map.city || 'Metro Map').slice(0, 120),
        map: payload.map,
        theme: payload.theme || null,
      };
      const filePath = path.join(SHARES_DIR, `${id}.json`);
      const tmpPath = `${filePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(record), 'utf8');
      fs.renameSync(tmpPath, filePath);
      sendJson(res, 201, {
        id,
        url: `https://khachatur.ru/metro/?share=${id}`,
      });
    } catch (err) {
      const code = err?.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
      sendJson(res, code, { error: err?.message || 'Bad request' });
    }
    return;
  }

  const matchShare = pathname.match(/^\/api\/share\/([^/]+)$/);
  if (req.method === 'GET' && matchShare) {
    const id = safeId(matchShare[1]);
    if (!id) {
      sendJson(res, 400, { error: 'Invalid share id' });
      return;
    }
    const filePath = path.join(SHARES_DIR, `${id}.json`);
    if (!fs.existsSync(filePath)) {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    });
    res.end(raw);
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, HOST, () => {
  console.log(`metro-api listening on http://${HOST}:${PORT} (data: ${DATA_DIR})`);
});
