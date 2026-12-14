import { MetroLine, MetroMapData, MetroStation, TransferHub } from '../types/metro';
import rawOfficialData from './moscowOfficialPresetData.json';

interface RawOfficialMoscow {
  canvasWidth: number;
  canvasHeight: number;
  lines: MetroLine[];
  stations: Record<string, MetroStation>;
  transfers: TransferHub[];
}

export function createMoscowFullPreset(): MetroMapData {
  const data = rawOfficialData as unknown as RawOfficialMoscow;

  // Deep-clone so edits never mutate the imported preset object
  const stations: Record<string, MetroStation> = {};
  for (const [id, st] of Object.entries(data.stations)) {
    stations[id] = {
      ...st,
      geo: st.geo ? { ...st.geo } : undefined,
      badges: st.badges ? [...st.badges] : undefined,
    };
  }

  const lines: MetroLine[] = data.lines.map((l) => ({
    ...l,
    stationIds: [...l.stationIds],
  }));

  const transfers: TransferHub[] = data.transfers.map((tr) => ({
    ...tr,
    stationIds: [...tr.stationIds],
    links: tr.links ? tr.links.map(([a, b]) => [a, b] as [string, string]) : undefined,
  }));

  return {
    id: 'moscow-full',
    title: 'Московский метрополитен',
    subtitle: 'Полная официальная схема 2026 — 21 линия (1–16, МЦК, БКЛ, D1–D4)',
    city: 'Москва',
    themeId: 'moscow-2026',
    cityLogo: '/logos/moscow.svg',
    referenceImage: '/references/moscow-ref.png',
    gridSize: 20,
    canvasWidth: data.canvasWidth,
    canvasHeight: data.canvasHeight,
    stations,
    lines,
    transfers,
    rivers: [
      {
        id: 'moskva-river-full',
        name: 'Москва-река',
        points: [
          { x: 520, y: 740 },
          { x: 840, y: 980 },
          { x: 1080, y: 1180 },
          { x: 1240, y: 1420 },
          { x: 1440, y: 1520 },
          { x: 1620, y: 1400 },
          { x: 1820, y: 1500 },
          { x: 2020, y: 1780 },
          { x: 2280, y: 2080 },
          { x: 2660, y: 2320 },
        ],
      },
    ],
    settings: {
      showGrid: true,
      showRiver: true,
      showLegend: true,
      showBilingual: true,
      showLineBadges: true,
      snapToGrid: false,
      layoutMode: 'classic',
      lineWidthScale: 1,
      cornerRadiusScale: 1,
    },
  };
}
