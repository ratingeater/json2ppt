# JSON2PPT — JSON → PPTX/PDF

A local, browser-based tool to preview a slide deck described in JSON and export it as **.pptx** or **.pdf** (supports charts + flowcharts/infographics + LaTeX).

## Quickstart

```bash
npm install
npm run dev
```

Then open the app, click **Edit / Import JSON**, and either paste your JSON or click **Load Example**.

## JSON format (recommended)

```json
{
  "meta": {
    "title": "My Deck",
    "subtitle": "JSON → PPTX/PDF",
    "footer": "Generated with JSON2PPT",
    "author": "You"
  },
  "slides": [
    {
      "title": "Intro",
      "category": "general",
      "description": "One-line description.",
      "bullets": ["Point A", "Point B"],
      "images": [{ "src": "data:image/png;base64,..." , "caption": "Optional caption" }],
      "charts": [{
        "type": "bar",
        "title": "Example chart",
        "labels": ["Q1","Q2","Q3"],
        "series": [{ "name": "Sales", "values": [12, 18, 15], "color": "4a9d9c" }]
      }],
      "diagrams": [{
        "type": "flowchart",
        "nodes": [{ "id": "start", "label": "Start", "description": "", "x": 0, "y": 0 }],
        "edges": []
      }]
    }
  ]
}
```

Supported slide fields:
- `title` (required)
- `category` (optional, default: `"general"`)
- `description` (optional)
- `bullets` (optional, array of strings)
- `images` (optional, array of `{ src, caption?, alt? }`)
- `charts` (optional, array of bar/line charts)
- `diagrams` (optional, flowchart diagrams)
- Advanced (optional): `equations`, `codeBlocks`, `annotations`

Notes:
- The importer accepts JSON pasted inside a fenced block like ```json ... ```.
- For images, **data URLs** work best. Remote URLs may fail if the host doesn’t allow CORS.

## Export

Use the **Download** button in the top bar to export as:
- **PPTX** (PowerPoint)
- **PDF**

## Cloudflare Worker proxy (optional)

This repo includes a small Worker (`worker/index.js`) providing CORS-friendly endpoints for image/LaTeX fetching:
- `GET /api/proxy?url=...`
- `GET /api/latex?latex=...`

Local smoke test:
```bash
npm run test:worker
```

To use it from the web app during export, set `VITE_ASSET_PROXY_BASE_URL`:
- `VITE_ASSET_PROXY_BASE_URL=https://<your-worker>.workers.dev`
- or `VITE_ASSET_PROXY_BASE_URL=self` if the UI is served from the same origin as the Worker.
