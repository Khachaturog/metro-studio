import type { LineType } from '../types/metro';

export interface NativeLineTypePreset {
  id: string;
  name: string;
  baseType: LineType;
  makeCss: (color: string, width?: number) => string;
}

export interface NativeBadgePreset {
  id: string;
  name: string;
  makeSvg: (color?: string, label?: string) => string;
}

export interface NativeMarkerPreset {
  id: string;
  name: string;
  baseStyle: 'moscow-tick' | 'london-tick' | 'tokyo-pill' | 'minimal-dot' | 'spb-glossy';
  makeCss: (color?: string) => string;
}

export interface NativeStatusPreset {
  id: string;
  name: string;
  baseStatus: 'active' | 'construction' | 'closed';
  makeCss: () => string;
}

export const NATIVE_STATUS_PRESETS: NativeStatusPreset[] = [
  {
    id: 'status-active',
    name: 'Действует',
    baseStatus: 'active',
    makeCss: () => `opacity: 1;`,
  },
  {
    id: 'status-construction',
    name: 'Строится (пунктир)',
    baseStatus: 'construction',
    makeCss: () => `stroke-dasharray: 8 6;\nopacity: 0.9;`,
  },
  {
    id: 'status-closed',
    name: 'Закрыта (приглушённая)',
    baseStatus: 'closed',
    makeCss: () => `opacity: 0.45;\nfilter: grayscale(0.7);`,
  },
  {
    id: 'status-planned',
    name: 'Проектируется',
    baseStatus: 'construction',
    makeCss: () => `stroke-dasharray: 3 6;\nopacity: 0.7;`,
  },
  {
    id: 'status-repair',
    name: 'Реконструкция',
    baseStatus: 'closed',
    makeCss: () => `stroke-dasharray: 6 4;\nopacity: 0.55;`,
  },
];

export const NATIVE_MARKER_PRESETS: NativeMarkerPreset[] = [
  {
    id: 'marker-dot',
    name: 'Точка (Minimal)',
    baseStyle: 'minimal-dot',
    makeCss: () => `stroke-width: 2.6px;`,
  },
  {
    id: 'marker-spb-glossy',
    name: 'Глянцевая точка (СПб)',
    baseStyle: 'spb-glossy',
    makeCss: () => `stroke-width: 1.8px;`,
  },
  {
    id: 'marker-solid-dot',
    name: 'Залитый круг',
    baseStyle: 'minimal-dot',
    makeCss: () => `fill: currentColor;\nstroke-width: 1.5px;`,
  },
  {
    id: 'marker-pill',
    name: 'Капсула (Tokyo)',
    baseStyle: 'tokyo-pill',
    makeCss: () => `stroke-width: 2.2px;`,
  },
  {
    id: 'marker-moscow-tick',
    name: 'Засечка (Москва)',
    baseStyle: 'moscow-tick',
    makeCss: () => `stroke-width: 3.6px;\nstroke-linecap: butt;`,
  },
  {
    id: 'marker-london-tick',
    name: 'Засечка (Лондон)',
    baseStyle: 'london-tick',
    makeCss: () => `stroke-width: 3px;\nstroke-linecap: round;`,
  },
  {
    id: 'marker-glow',
    name: 'Свечение (Accent)',
    baseStyle: 'minimal-dot',
    makeCss: () => `stroke-width: 2.6px;\nfilter: drop-shadow(0 0 4px currentColor);`,
  },
];

export const NATIVE_LINE_TYPE_PRESETS: NativeLineTypePreset[] = [
  {
    id: 'preset-metro',
    name: 'Метро (сплошная)',
    baseType: 'metro',
    makeCss: () => `stroke-linecap: round;\nstroke-linejoin: round;`,
  },
  {
    id: 'preset-mck',
    name: 'МЦК (двойная с просветом)',
    baseType: 'mck',
    makeCss: () => `--inner-stripe-stroke: #FFFFFF;\n--inner-stripe-width: 2.5px;`,
  },
  {
    id: 'preset-mcd',
    name: 'МЦД (двойная широкая)',
    baseType: 'mcd',
    makeCss: () => `--inner-stripe-stroke: #FFFFFF;\n--inner-stripe-width: 3px;`,
  },
  {
    id: 'preset-dashed',
    name: 'Строится (пунктир)',
    baseType: 'metro',
    makeCss: () => `stroke-dasharray: 10 7;\nstroke-linecap: round;`,
  },
  {
    id: 'preset-tram',
    name: 'Трамвай / LRT',
    baseType: 'tram',
    makeCss: () => `--inner-stripe-stroke: #FFFFFF;\n--inner-stripe-width: 1.5px;`,
  },
  {
    id: 'preset-express',
    name: 'Экспресс (усиленная)',
    baseType: 'metro',
    makeCss: () =>
      `stroke-linecap: round;\nfilter: drop-shadow(0 2px 3px rgba(0,0,0,0.22));`,
  },
];

export const NATIVE_BADGE_PRESETS: NativeBadgePreset[] = [
  {
    id: 'badge-circle',
    name: 'Круг',
    makeSvg: () =>
      `<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg"><circle cx="14" cy="14" r="12" fill="currentColor"/></svg>`,
  },
  {
    id: 'badge-ring',
    name: 'Кольцо (МЦК)',
    makeSvg: () =>
      `<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg"><circle cx="14" cy="14" r="11" fill="#FFFFFF" stroke="currentColor" stroke-width="3.5"/></svg>`,
  },
  {
    id: 'badge-diamond',
    name: 'Ромб (МЦД)',
    makeSvg: () =>
      `<svg viewBox="0 0 32 24" xmlns="http://www.w3.org/2000/svg"><polygon points="6,2 30,2 26,22 2,22" fill="currentColor"/></svg>`,
  },
  {
    id: 'badge-pill',
    name: 'Капсула',
    makeSvg: () =>
      `<svg viewBox="0 0 32 24" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="3" width="28" height="18" rx="9" fill="currentColor"/></svg>`,
  },
  {
    id: 'badge-spb',
    name: 'СПб (М)',
    makeSvg: () =>
      `<svg viewBox="0 0 36 22" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="36" height="22" rx="2.5" fill="currentColor"/><path d="M5.4 16.8 C3.0 12.4 3.8 6.4 8.6 4.6 L12.0 14.8 L15.4 4.6 C20.2 6.4 21.0 12.4 18.6 16.8 L16.2 16.8 C18.2 13.2 17.9 9.0 14.8 7.4 L12.7 16.8 L11.3 16.8 L9.2 7.4 C6.1 9.0 5.8 13.2 7.8 16.8 Z" fill="#FFFFFF"/></svg>`,
  },
  {
    id: 'badge-square',
    name: 'Квадрат',
    makeSvg: () =>
      `<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="22" height="22" rx="5" fill="currentColor"/></svg>`,
  },
  {
    id: 'badge-hex',
    name: 'Шестиугольник',
    makeSvg: () =>
      `<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg"><polygon points="14,2 25,8 25,20 14,26 3,20 3,8" fill="currentColor"/></svg>`,
  },
  {
    id: 'badge-shield',
    name: 'Щит',
    makeSvg: () =>
      `<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg"><path d="M14 2 L24 6 V14 C24 20 19.5 24 14 26 C8.5 24 4 20 4 14 V6 Z" fill="currentColor"/></svg>`,
  },
  {
    id: 'badge-star',
    name: 'Звезда',
    makeSvg: () =>
      `<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg"><polygon points="14,2 17.6,9.5 26,10.6 19.8,16.4 21.4,24.8 14,20.8 6.6,24.8 8.2,16.4 2,10.6 10.4,9.5" fill="currentColor"/></svg>`,
  },
];

export function statusToDropdownValue(
  status: 'active' | 'construction' | 'closed',
  customStatusId: string | undefined,
  customStatuses?: { id: string }[]
): string {
  if (customStatusId?.startsWith('preset:')) return customStatusId;
  if (customStatusId && customStatuses?.some((x) => x.id === customStatusId)) {
    return `custom:${customStatusId}`;
  }
  if (status === 'construction') return 'preset:status-construction';
  if (status === 'closed') return 'preset:status-closed';
  return 'preset:status-active';
}

export function lineTypeToDropdownValue(
  lineType: LineType,
  customLineTypeId: string | undefined,
  customLineTypes?: { id: string }[]
): string {
  if (customLineTypeId?.startsWith('preset:')) return customLineTypeId;
  if (customLineTypeId && customLineTypes?.some((x) => x.id === customLineTypeId)) {
    return `custom:${customLineTypeId}`;
  }
  if (lineType === 'mck') return 'preset:preset-mck';
  if (lineType === 'mcd') return 'preset:preset-mcd';
  if (lineType === 'tram') return 'preset:preset-tram';
  return 'preset:preset-metro';
}

export function badgeToDropdownValue(
  badgeStyle: 'circle' | 'ring' | 'parallelogram' | 'rounded',
  customBadgeId: string | undefined,
  customBadges?: { id: string }[],
  defaultPresetId?: string
): string {
  if (customBadgeId?.startsWith('preset:')) return customBadgeId;
  if (customBadgeId && customBadges?.some((x) => x.id === customBadgeId)) {
    return `custom:${customBadgeId}`;
  }
  if (defaultPresetId) return `preset:${defaultPresetId}`;
  if (badgeStyle === 'ring') return 'preset:badge-ring';
  if (badgeStyle === 'parallelogram') return 'preset:badge-diamond';
  if (badgeStyle === 'rounded') return 'preset:badge-pill';
  return 'preset:badge-circle';
}

export function presetIdToBadgeStyle(
  presetId: string
): 'circle' | 'ring' | 'parallelogram' | 'rounded' {
  if (presetId === 'badge-ring') return 'ring';
  if (presetId === 'badge-diamond') return 'parallelogram';
  if (presetId === 'badge-pill') return 'rounded';
  return 'circle';
}
