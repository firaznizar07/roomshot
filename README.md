# RoomShot — live staging app

Upload a photo of a room and RoomShot furnishes it with **real Damro products**, then links each item to buy. Uses Google's Nano Banana image model to place the actual product photos into your room.

## What you need
- **Node.js 18 or newer** (check with `node -v`). Download: https://nodejs.org
- A **free Google AI Studio API key**: https://aistudio.google.com/apikey

## Run it (3 steps)

1. Open a terminal in this `app` folder.
2. Start the server with your API key:

   **Mac / Linux**
   ```bash
   GEMINI_API_KEY=your_key_here node server.js
   ```

   **Windows (PowerShell)**
   ```powershell
   $env:GEMINI_API_KEY="your_key_here"; node server.js
   ```

3. Open **http://localhost:3000** in your browser.

Upload a room photo, pick a style, and it furnishes your actual room. The sample room works without a key (it uses pre-made renders).

## How it works
- The browser sends your photo + the chosen style to the local server (`/stage`).
- The server sends your photo **plus the real product photos** (in `public/assets/products/`) to the image model with instructions to furnish your room using those exact items.
- It returns your room furnished. Each item in the shop panel links to its real Damro product page.

## Notes & tuning
- **Model:** default is `gemini-2.5-flash-image` (Nano Banana). For higher quality set `GEMINI_MODEL=gemini-3-pro-image-preview`. For the newer fast model use `gemini-3.1-flash-image-preview`.
- **Photo quality matters.** A clear, straight-on, well-lit photo of the whole room gives the most accurate result.
- **Cost:** each furnish call is a few US cents on your Google key. The free tier covers light testing.
- **Swapping products:** edit `STYLE_PRODUCTS` in `server.js` (which photos get placed) and the matching `STYLES` list in `public/index.html` (names, prices, links). Keep the product image files in `public/assets/products/`.
- **Your WhatsApp number:** set `WHATSAPP_NUMBER` near the top of the `<script>` in `public/index.html`.

## Troubleshooting
- *"No GEMINI_API_KEY set"* → you didn't pass the key when starting the server.
- *"Model did not return an image"* → try a clearer photo, or switch `GEMINI_MODEL`.
- Port in use → run with a different port: `PORT=4000 GEMINI_API_KEY=... node server.js`.
