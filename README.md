# Metro Studio — Interactive World Transit Map Constructor

[![Live Demo](https://img.shields.io/badge/Live%20Demo-khachatur.ru%2Fmetro-E42313?style=for-the-badge)](https://khachatur.ru/metro/)
[![Storybook](https://img.shields.io/badge/Storybook-UI%20Kit-FF4785?style=for-the-badge&logo=storybook&logoColor=white)](https://khachatur.ru/metro/storybook/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)

**Metro Studio** is an interactive vector constructor and design-system editor for subway and rapid transit maps built on real official data from 20+ cities around the world.

🔗 **Live app:** [https://khachatur.ru/metro/](https://khachatur.ru/metro/)  
📖 **Component Storybook:** [https://khachatur.ru/metro/storybook/](https://khachatur.ru/metro/storybook/)

---

## ✨ Key Features

- **20+ Real World Metro Systems** — Moscow (Metro + MCC + MCD1–D4, 21 lines, 441 stations), Saint Petersburg, Yerevan, Minsk, Almaty, Tashkent, Tbilisi, Baku, London, Tokyo, Paris, New York, Berlin, Madrid, Seoul, and Russian regional metros — with real geographic coordinates, opening years, ridership, and official reference sources.
- **5 Automatic Layouts** — Classic (authentic diagram), Topographic (real lat/lng coordinates with adjustable grid density), Organic (curved), Octolinear (45°), and Concentric (radial-ring).
- **Full Bezier Vector Editor** — Draw parks, rivers, and custom zones with cubic Bezier handles (`Alt` breaks handle symmetry), Figma-style corner radius (`0–99px`), multi-selection alignment, arrow-key nudging (`Shift` for 10px), and live two-way CSS editing.
- **Local & Cross-Style Design Systems** — Create and share custom **Line Types**, **Line Badges (SVG)**, **Station Markers**, and **Station Statuses** across your own styles with pure color-agnostic presets and live previews.
- **SVG Landmark Library** — Browse community & custom SVG assets with up to `2000%` cursor-centered zoom, drag-pan, rotation, and resize directly on the canvas.
- **13 Interface Languages** — Russian, English, Armenian, Belarusian, Kazakh, Uzbek, Georgian, Azerbaijani, French, German, Spanish, Japanese, and Korean — plus multi-language station labels (RU + EN + Local).
- **Export & Version History** — Export to **SVG**, **PNG 2×**, and **JSON**, import JSON maps, autosave to your account, and manage up to 5 snapshots per project.

---

## 🚀 Local Development

```bash
# Install dependencies
npm install

# Run Vite dev server (http://localhost:5173)
npm run dev

# Run Storybook (http://localhost:6006)
npm run storybook

# Production build
npm run build

# Subpath production build (e.g. /metro/)
VITE_BASE=/metro/ npm run build
```

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `V` / `L` / `T` / `P` / `E` | Select / Line / Transfer / Pen / Eraser (layout-independent) |
| `⌘Z` / `⇧⌘Z` | Undo / Redo |
| `↑ ↓ ← →` (`+ Shift`) | Nudge selected objects by `1px` (`10px`) |
| `Delete` / `Backspace` | Delete selected stations, SVGs, contours, or Bezier vertices |
| `Enter` / `Esc` | Exit Bezier edit mode / clear selection |
| Middle mouse drag | Pan canvas |

---

## 📄 License

MIT © [Khachatur](https://khachatur.ru)
