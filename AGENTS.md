# Metro Studio (`khachatur.ru/metro/`)

## Деплой и маршруты
- Репозиторий публикуется самостоятельно через [.github/workflows/deploy.yml](.github/workflows/deploy.yml) при push в `main` (`VITE_BASE=/metro/ npm run build`).
- Распределение маршрутов на домене `khachatur.ru` и правила подключения `/etc/caddy/metro.caddy` описаны в [DEPLOYMENT.md репозитория home](https://github.com/Khachaturog/home/blob/main/DEPLOYMENT.md) — прочитай его перед изменениями Caddy, путей `VITE_BASE`, Storybook или API.
- После релиза проверь публичные маршруты:
  - `https://khachatur.ru/metro` → `308` на `/metro/`
  - `https://khachatur.ru/metro/` → `200 text/html`
  - `https://khachatur.ru/metro/presets/index.json` → `200 application/json`
  - `https://khachatur.ru/metro/api/health` → `{"ok":true,...}`

## Интерфейс и темы
- Светлая/тёмная/системная тема оболочки (`data-ui-theme="light" | "dark"`, переключатель в меню «Профиль») строится на семантических токенах Radix Slate (`--ui-panel`, `--ui-panel-subtle`, `--ui-border`, `--ui-text`, `--ui-text-muted`, `--ui-hover`) в [src/index.css](src/index.css). Не хардкодь `#FFFFFF` / `#F8FAFC` / `#0F172A` в компонентах UI, модалках и выпадающих списках.
- Пресеты городов в `public/presets/*.json` грузятся с `{ cache: 'no-store' }`; классические раскладки российских городов хранят канонические `basePositions`, `baseCanvasSize` и невидимые точки изгиба `segmentWaypoints` (без фантомных станций).
