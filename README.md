<img src="assets/icon.svg" width="64" height="64" alt="">

# Empathy Compiler

Empathy Compiler rewrites dry or blunt messages into warmer, more human ones. It ships as a static web demo and a Windows desktop overlay that captures selected text, rewrites it, and replaces it in place.

## Live website

**https://empathy-compiler.vercel.app**

No login or install needed — open it in any browser, on any device.

## Features

- **Web demo** — compact rewrite card with tone selection, plus playful site extras: snowfall, a snack-powered Premium plan, a "Dark Mode" button that actually makes the site brighter, a glass-shatter "Do Not Press" button, a pullable curtain with physics and a hidden Bhopal joke, and a notification bell that shakes the screen.
- **Desktop overlay** — minimal Whisper Flow-style pill for Windows that captures selected text with `Ctrl+N`, previews tone changes in place, and can copy or replace the result.
- **AI rewrites** — OpenRouter is used when `OPENROUTER_API_KEY` is set, with Gemini as a fallback.

## Local development

```bash
npm install
npm run dev
```

Build the static site:

```bash
npm run build
npm run preview
```

## Desktop overlay

Copy `.env.example` to `.env` and add your provider keys:

- `OPENROUTER_API_KEY` (preferred)
- `OPENROUTER_MODEL` (optional, defaults to `google/gemini-3.5-flash-lite`)
- `GEMINI_API_KEY` (optional fallback)
- `GEMINI_MODEL` (optional)

Then start the Windows overlay:

```bash
npm run overlay
```

Provider keys are only used by the local desktop worker/Tauri app. They are never committed and are not needed by the Vercel-hosted web demo.

## Deployment

The live site is deployed on Vercel at **https://empathy-compiler.vercel.app**. The Vercel project hosts the static Vite frontend from `dist`. No environment variables are required for deployment.
