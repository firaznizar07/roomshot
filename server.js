/* RoomShot - live staging server (no external dependencies, needs Node 18+)
 *
 * What it does:
 *   Serves the RoomShot UI and exposes POST /stage. /stage takes an uploaded
 *   room photo + a chosen style, sends the photo PLUS the real Damro product
 *   photos to Google's Nano Banana image model, and returns the room furnished
 *   with those exact products.
 *
 * Run:
 *   1. Get a free API key from Google AI Studio: https://aistudio.google.com/apikey
 *   2. In this folder run:  GEMINI_API_KEY=your_key node server.js
 *   3. Open http://localhost:3000
 */

const http = require('http');
const fs   = require('fs');
const path = require('path');

/* ----------------------- CONFIG ----------------------- */
const PORT      = process.env.PORT || 3000;
const API_KEY   = process.env.GEMINI_API_KEY || '';
// Nano Banana (image editing). Alternatives: 'gemini-3.1-flash-image-preview' (newer),
// 'gemini-3-pro-image-preview' (higher quality, pricier).
const MODEL     = process.env.GEMINI_MODEL || 'gemini-2.5-flash-image';
const PUBLIC_DIR = path.join(__dirname, 'public');
const PRODUCTS_DIR = path.join(PUBLIC_DIR, 'assets', 'products');
/* ------------------------------------------------------ */

// Which real product photos get composited into the room, per style.
const STYLE_PRODUCTS = {
  warm:    ['warm_sofa.webp', 'warm_coffee.webp', 'warm_tv.webp', 'warm_rug.webp'],
  minimal: ['minimal_sofa.webp', 'minimal_coffee.webp', 'minimal_tv.webp', 'minimal_rug.webp'],
  bold:    ['bold_sofa.webp', 'bold_coffee.webp', 'bold_tv.webp', 'bold_rug.webp'],
};

const PROMPT =
  "You are a virtual home stager. Take the FIRST image as the real room to stage " +
  "(keep its exact walls, windows, flooring, ceiling, lighting and camera perspective). " +
  "Remove any existing furniture, then furnish the room using ONLY the EXACT real products " +
  "shown in the following images, preserving each product's real colour, material, pattern and design faithfully: " +
  "the 2nd image is the sofa (place it centered against the main wall), " +
  "the 3rd image is the coffee table (place it in front of the sofa), " +
  "the 4th image is the TV unit (place it against a wall with a TV on it), " +
  "the 5th image is the rug (lay it under the coffee table). " +
  "Keep realistic proportions, scale and shadows so it looks like a genuine photograph. " +
  "Do not invent other large furniture. No people, no text, no watermark.";

const MIME = {
  '.html':'text/html', '.js':'text/javascript', '.css':'text/css',
  '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg',
  '.webp':'image/webp', '.svg':'image/svg+xml', '.json':'application/json'
};

function send(res, code, body, type){
  res.writeHead(code, { 'Content-Type': type || 'application/json' });
  res.end(body);
}

function serveStatic(req, res){
  let rel = decodeURIComponent(req.url.split('?')[0]);
  if (rel === '/') rel = '/index.html';
  const filePath = path.join(PUBLIC_DIR, path.normalize(rel));
  if (!filePath.startsWith(PUBLIC_DIR)) return send(res, 403, 'Forbidden', 'text/plain');
  fs.readFile(filePath, (err, data) => {
    if (err) return send(res, 404, 'Not found', 'text/plain');
    send(res, 200, data, MIME[path.extname(filePath)] || 'application/octet-stream');
  });
}

async function handleStage(req, res){
  let body = '';
  req.on('data', c => { body += c; if (body.length > 25e6) req.destroy(); });
  req.on('end', async () => {
    try {
      if (!API_KEY) return send(res, 500, JSON.stringify({ error: 'No GEMINI_API_KEY set on the server. See README.' }));
      const { image, mimeType, style } = JSON.parse(body);
      const files = STYLE_PRODUCTS[style];
      if (!image || !files) return send(res, 400, JSON.stringify({ error: 'Missing image or invalid style.' }));

      // room photo (strip data: prefix if present)
      const roomData = String(image).replace(/^data:[^;]+;base64,/, '');
      const parts = [
        { text: PROMPT },
        { inline_data: { mime_type: mimeType || 'image/jpeg', data: roomData } },
      ];
      // real product photos
      for (const f of files) {
        const buf = fs.readFileSync(path.join(PRODUCTS_DIR, f));
        parts.push({ inline_data: { mime_type: 'image/webp', data: buf.toString('base64') } });
      }

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`;
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts }] }),
      });
      const json = await r.json();
      if (!r.ok) {
        const msg = (json && json.error && json.error.message) || ('API error ' + r.status);
        return send(res, 502, JSON.stringify({ error: msg }));
      }
      // find the returned image part
      const outParts = (((json.candidates || [])[0] || {}).content || {}).parts || [];
      const imgPart = outParts.find(p => p.inline_data || p.inlineData);
      if (!imgPart) return send(res, 502, JSON.stringify({ error: 'Model did not return an image. Try again or a clearer room photo.' }));
      const d = imgPart.inline_data || imgPart.inlineData;
      return send(res, 200, JSON.stringify({ image: `data:${d.mime_type || d.mimeType || 'image/png'};base64,${d.data}` }));
    } catch (e) {
      return send(res, 500, JSON.stringify({ error: String(e && e.message || e) }));
    }
  });
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/stage') return handleStage(req, res);
  if (req.method === 'GET') return serveStatic(req, res);
  send(res, 405, 'Method not allowed', 'text/plain');
});

server.listen(PORT, () => {
  console.log(`\n  RoomShot running →  http://localhost:${PORT}`);
  console.log(`  Model: ${MODEL}`);
  console.log(API_KEY ? '  API key: loaded\n' : '  WARNING: no GEMINI_API_KEY set — uploads will not furnish. See README.\n');
});
