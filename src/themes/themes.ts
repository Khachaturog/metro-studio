import { BadgeStyle, LineType } from '../types/metro';

export interface CustomLineTypeDef {
  id: string;
  name: string;
  baseType: LineType;
  css: string;
}

export interface CustomBadgeDef {
  id: string;
  name: string;
  svg: string;
}

export interface CustomMarkerDef {
  id: string;
  name: string;
  baseStyle: 'moscow-tick' | 'london-tick' | 'tokyo-pill' | 'minimal-dot' | 'spb-glossy';
  css: string;
}

export interface CustomStationStatusDef {
  id: string;
  name: string;
  baseStatus: 'active' | 'construction' | 'closed';
  css?: string;
}

export interface PaletteSwatch {
  code: string;
  name: string;
  nameEn: string;
  color: string;
  textColor: string;
  lineType: LineType;
  badgeStyle: BadgeStyle;
  /** Optional custom CSS for lines created from this swatch */
  lineCss?: string;
  /** Optional custom SVG shape for badges created from this swatch */
  badgeSvg?: string;
  /** Optional links to custom definitions inside this theme's local design system */
  customLineTypeId?: string;
  customBadgeId?: string;
  /** Optional per-line station marker override */
  markerStyle?: 'moscow-tick' | 'london-tick' | 'tokyo-pill' | 'minimal-dot' | 'spb-glossy';
  customMarkerId?: string;
}

export interface MetroTheme {
  id: string;
  name: string;
  cityLabel: string;
  description: string;
  isDark: boolean;
  background: string;
  canvasSurface: string;
  gridColor: string;
  gridMajorColor: string;
  riverColor: string;
  riverWidth: number;
  fontFamily: string;
  labelColor: string;
  labelEnColor: string;
  closedLabelColor: string;
  labelSize: number;
  labelEnSize: number;
  lineWidth: number;
  cornerRadius: number;
  stationMarkerStyle: 'moscow-tick' | 'london-tick' | 'tokyo-pill' | 'minimal-dot' | 'spb-glossy';
  transferStyle: 'moscow-rings' | 'moscow-2026' | 'london-roundel' | 'tokyo-capsule' | 'minimal-capsule' | 'spb-split';
  legendBg: string;
  legendBorder: string;
  palette: PaletteSwatch[];
  /** Reusable custom line types in this theme's local design system */
  customLineTypes?: CustomLineTypeDef[];
  /** Reusable custom badge shapes in this theme's local design system */
  customBadges?: CustomBadgeDef[];
  /** Reusable custom station marker styles in this theme's local design system */
  customMarkers?: CustomMarkerDef[];
  /** Optional active custom marker ID applied theme-wide */
  activeCustomMarkerId?: string;
  /** Reusable custom station statuses (e.g. Planned, Reconstruction) */
  customStationStatuses?: CustomStationStatusDef[];
}

// Official Moscow Metro 2026 palette (from prodapp.mosmetro.ru/api/schema/v1.0/)
export const MOSCOW_PALETTE: PaletteSwatch[] = [
  { code: '1', name: 'Сокольническая', nameEn: 'Sokolnicheskaya', color: '#D41317', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: '2', name: 'Замоскворецкая', nameEn: 'Zamoskvoretskaya', color: '#4AAF50', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: '3', name: 'Арбатско-Покровская', nameEn: 'Arbatsko-Pokrovskaya', color: '#0072BA', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: '4', name: 'Филёвская', nameEn: 'Filyovskaya', color: '#1EBCEF', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: '5', name: 'Кольцевая', nameEn: 'Koltsevaya', color: '#915133', textColor: '#FFFFFF', lineType: 'circle', badgeStyle: 'circle' },
  { code: '6', name: 'Калужско-Рижская', nameEn: 'Kaluzhsko-Rizhskaya', color: '#EF7D00', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: '7', name: 'Таганско-Краснопресненская', nameEn: 'Tagansko-Krasnopresnenskaya', color: '#943E90', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: '8', name: 'Калининская', nameEn: 'Kalininskaya', color: '#FFDD00', textColor: '#111111', lineType: 'metro', badgeStyle: 'circle' },
  { code: '8А', name: 'Солнцевская', nameEn: 'Solntsevskaya', color: '#FFDD00', textColor: '#111111', lineType: 'metro', badgeStyle: 'circle' },
  { code: '9', name: 'Серпуховско-Тимирязевская', nameEn: 'Serpukhovsko-Timiryazevskaya', color: '#ADABAC', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: '10', name: 'Люблинско-Дмитровская', nameEn: 'Lyublinsko-Dmitrovskaya', color: '#B4CC04', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: '11', name: 'Большая кольцевая', nameEn: 'Bolshaya Koltsevaya', color: '#87CCCF', textColor: '#FFFFFF', lineType: 'circle', badgeStyle: 'circle' },
  { code: '12', name: 'Бутовская', nameEn: 'Butovskaya', color: '#BAC8E8', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: '14', name: 'МЦК', nameEn: 'MCC', color: '#D41317', textColor: '#111111', lineType: 'mck', badgeStyle: 'ring' },
  { code: '15', name: 'Некрасовская', nameEn: 'Nekrasovskaya', color: '#EE7BAE', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: '16', name: 'Троицкая', nameEn: 'Troitskaya', color: '#007762', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: '17', name: 'Рублёво-Архангельская', nameEn: 'Rublyovo-Arkhangelskaya', color: '#585F67', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: 'D1', name: 'МЦД-1', nameEn: 'MCD-1', color: '#F7A600', textColor: '#FFFFFF', lineType: 'mcd', badgeStyle: 'parallelogram' },
  { code: 'D2', name: 'МЦД-2', nameEn: 'MCD-2', color: '#E94282', textColor: '#FFFFFF', lineType: 'mcd', badgeStyle: 'parallelogram' },
  { code: 'D3', name: 'МЦД-3', nameEn: 'MCD-3', color: '#EA5B0C', textColor: '#FFFFFF', lineType: 'mcd', badgeStyle: 'parallelogram' },
  { code: 'D4', name: 'МЦД-4', nameEn: 'MCD-4', color: '#45B384', textColor: '#FFFFFF', lineType: 'mcd', badgeStyle: 'parallelogram' },
];

export const LONDON_PALETTE: PaletteSwatch[] = [
  { code: 'C', name: 'Central', nameEn: 'Central', color: '#DC241F', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
  { code: 'B', name: 'Bakerloo', nameEn: 'Bakerloo', color: '#B36305', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
  { code: 'Ci', name: 'Circle', nameEn: 'Circle', color: '#FFD300', textColor: '#111111', lineType: 'circle', badgeStyle: 'rounded' },
  { code: 'D', name: 'District', nameEn: 'District', color: '#00782A', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
  { code: 'J', name: 'Jubilee', nameEn: 'Jubilee', color: '#A0A5A9', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
  { code: 'N', name: 'Northern', nameEn: 'Northern', color: '#000000', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
  { code: 'P', name: 'Piccadilly', nameEn: 'Piccadilly', color: '#003688', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
  { code: 'V', name: 'Victoria', nameEn: 'Victoria', color: '#0098D4', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
  { code: 'E', name: 'Elizabeth', nameEn: 'Elizabeth', color: '#6950A1', textColor: '#FFFFFF', lineType: 'mcd', badgeStyle: 'rounded' },
];

export const TOKYO_PALETTE: PaletteSwatch[] = [
  { code: 'G', name: 'Ginza', nameEn: 'Ginza Line', color: '#FF9500', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: 'M', name: 'Marunouchi', nameEn: 'Marunouchi Line', color: '#F62E36', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: 'H', name: 'Hibiya', nameEn: 'Hibiya Line', color: '#B5B5AC', textColor: '#111111', lineType: 'metro', badgeStyle: 'circle' },
  { code: 'T', name: 'Tozai', nameEn: 'Tozai Line', color: '#009BBF', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: 'C', name: 'Chiyoda', nameEn: 'Chiyoda Line', color: '#00BB85', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: 'Y', name: 'Yurakucho', nameEn: 'Yurakucho Line', color: '#C1A470', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: 'Z', name: 'Hanzomon', nameEn: 'Hanzomon Line', color: '#8F76D6', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: 'JY', name: 'Yamanote', nameEn: 'JR Yamanote', color: '#80C241', textColor: '#FFFFFF', lineType: 'circle', badgeStyle: 'rounded' },
];

export const METRO_THEMES: Record<string, MetroTheme> = {
  'moscow-2026': {
    id: 'moscow-2026',
    name: 'Moscow (2026)',
    cityLabel: 'Московский метрополитен 2026',
    description: 'Стиль 2026 года: одноимённые пересадки в едином градиентном кольце, разноимённые через частый пунктир',
    isDark: false,
    background: '#FFFFFF',
    canvasSurface: '#F6F7F9',
    gridColor: 'rgba(15, 23, 42, 0.045)',
    gridMajorColor: 'rgba(15, 23, 42, 0.09)',
    riverColor: '#D8EFFA',
    riverWidth: 24,
    fontFamily: '"Moscow Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    labelColor: '#141414',
    labelEnColor: '#7A7E85',
    closedLabelColor: '#69839B',
    labelSize: 12,
    labelEnSize: 8.5,
    lineWidth: 7,
    cornerRadius: 24,
    stationMarkerStyle: 'minimal-dot',
    transferStyle: 'moscow-2026',
    legendBg: 'rgba(255, 255, 255, 0.96)',
    legendBorder: '#E5E7EB',
    palette: MOSCOW_PALETTE,
  },
  london: {
    id: 'london',
    name: 'London (TfL)',
    cityLabel: 'London Underground Style',
    description: 'Классический стиль Гарри Бека: плотные засечки, контрастные раунделы пересадок и чёткие углы',
    isDark: false,
    background: '#FFFFFF',
    canvasSurface: '#F5F6F8',
    gridColor: 'rgba(0, 25, 168, 0.05)',
    gridMajorColor: 'rgba(0, 25, 168, 0.10)',
    riverColor: '#BEE3F8',
    riverWidth: 22,
    fontFamily: '"Gill Sans", "Helvetica Neue", Arial, sans-serif',
    labelColor: '#0019A8',
    labelEnColor: '#5B6799',
    closedLabelColor: '#8B95B0',
    labelSize: 11.5,
    labelEnSize: 8,
    lineWidth: 7,
    cornerRadius: 12,
    stationMarkerStyle: 'london-tick',
    transferStyle: 'london-roundel',
    legendBg: 'rgba(255, 255, 255, 0.95)',
    legendBorder: '#CBD5E1',
    palette: LONDON_PALETTE,
  },
  tokyo: {
    id: 'tokyo',
    name: 'Tokyo',
    cityLabel: 'Tokyo Metro Style',
    description: 'Японская схема: аккуратные белые пилюли станций в цветной обводке и мягкие скругления',
    isDark: false,
    background: '#FCFDFD',
    canvasSurface: '#F3F5F7',
    gridColor: 'rgba(15, 23, 42, 0.045)',
    gridMajorColor: 'rgba(15, 23, 42, 0.09)',
    riverColor: '#CFEBF9',
    riverWidth: 24,
    fontFamily: '"Hiragino Sans", "Noto Sans JP", "Helvetica Neue", sans-serif',
    labelColor: '#1E293B',
    labelEnColor: '#64748B',
    closedLabelColor: '#94A3B8',
    labelSize: 11.5,
    labelEnSize: 8,
    lineWidth: 8,
    cornerRadius: 26,
    stationMarkerStyle: 'tokyo-pill',
    transferStyle: 'tokyo-capsule',
    legendBg: 'rgba(255, 255, 255, 0.95)',
    legendBorder: '#E2E8F0',
    palette: TOKYO_PALETTE,
  },
  'minimal-dark': {
    id: 'minimal-dark',
    name: 'Minimal Dark',
    cityLabel: 'Dark Transit Schematic',
    description: 'Контрастная тёмная тема для презентаций, дашбордов и современных веб-схем',
    isDark: true,
    background: '#0F141C',
    canvasSurface: '#0A0E14',
    gridColor: 'rgba(148, 163, 184, 0.07)',
    gridMajorColor: 'rgba(148, 163, 184, 0.14)',
    riverColor: '#172A3F',
    riverWidth: 26,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif',
    labelColor: '#F1F5F9',
    labelEnColor: '#8B9BB0',
    closedLabelColor: '#64748B',
    labelSize: 12,
    labelEnSize: 8.5,
    lineWidth: 7,
    cornerRadius: 20,
    stationMarkerStyle: 'minimal-dot',
    transferStyle: 'minimal-capsule',
    legendBg: 'rgba(15, 20, 28, 0.92)',
    legendBorder: '#243041',
    palette: MOSCOW_PALETTE,
  },
  spb: {
    id: 'spb',
    name: 'Санкт-Петербург (2026)',
    cityLabel: 'Петербургский метрополитен',
    description: 'Фирменный стиль Петербурга: глянцевые круглые точки, секторные круги пересадок, заглавные подписи и палитра Невы',
    isDark: false,
    background: '#FFFFFF',
    canvasSurface: '#F5F7FA',
    gridColor: 'rgba(0, 72, 144, 0.05)',
    gridMajorColor: 'rgba(0, 72, 144, 0.10)',
    riverColor: '#B8DCF2',
    riverWidth: 28,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif',
    labelColor: '#14181F',
    labelEnColor: '#4B5563',
    closedLabelColor: '#94A3B8',
    labelSize: 11,
    labelEnSize: 8,
    lineWidth: 9,
    cornerRadius: 22,
    stationMarkerStyle: 'spb-glossy',
    transferStyle: 'spb-split',
    legendBg: 'rgba(255, 255, 255, 0.95)',
    legendBorder: '#D8E1EC',
    palette: [
      { code: '1', name: 'Кировско-Выборгская', nameEn: 'Line 1', color: '#D6083B', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '2', name: 'Московско-Петроградская', nameEn: 'Line 2', color: '#0078C9', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '3', name: 'Невско-Василеостровская', nameEn: 'Line 3', color: '#009A49', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '4', name: 'Лахтинско-Правобережная', nameEn: 'Line 4', color: '#EA7125', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '5', name: 'Фрунзенско-Приморская', nameEn: 'Line 5', color: '#702785', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '6', name: 'Красносельско-Калининская', nameEn: 'Line 6', color: '#8D5B2D', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
    ],
  },
  paris: {
    id: 'paris',
    name: 'Paris (RATP)',
    cityLabel: 'Métro de Paris',
    description: 'Французский стиль RATP: тёплая светлая подложка, фирменный синий текст Parisine и пастельная палитра 1–14',
    isDark: false,
    background: '#FAF9F5',
    canvasSurface: '#F2F0E8',
    gridColor: 'rgba(0, 60, 166, 0.045)',
    gridMajorColor: 'rgba(0, 60, 166, 0.09)',
    riverColor: '#C9E6F5',
    riverWidth: 24,
    fontFamily: '"Helvetica Neue", Arial, sans-serif',
    labelColor: '#003CA6',
    labelEnColor: '#667EA8',
    closedLabelColor: '#9AA5B8',
    labelSize: 11,
    labelEnSize: 8,
    lineWidth: 6.5,
    cornerRadius: 16,
    stationMarkerStyle: 'minimal-dot',
    transferStyle: 'london-roundel',
    legendBg: 'rgba(250, 249, 245, 0.96)',
    legendBorder: '#DDD9CC',
    palette: [
      { code: '1', name: 'Ligne 1', nameEn: 'Line 1', color: '#FFCE00', textColor: '#111111', lineType: 'metro', badgeStyle: 'circle' },
      { code: '2', name: 'Ligne 2', nameEn: 'Line 2', color: '#0064B0', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '3', name: 'Ligne 3', nameEn: 'Line 3', color: '#9F9825', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '4', name: 'Ligne 4', nameEn: 'Line 4', color: '#C04191', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '5', name: 'Ligne 5', nameEn: 'Line 5', color: '#F28E42', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '6', name: 'Ligne 6', nameEn: 'Line 6', color: '#83C491', textColor: '#111111', lineType: 'metro', badgeStyle: 'circle' },
      { code: '7', name: 'Ligne 7', nameEn: 'Line 7', color: '#F3A4BA', textColor: '#111111', lineType: 'metro', badgeStyle: 'circle' },
      { code: '8', name: 'Ligne 8', nameEn: 'Line 8', color: '#CEADD2', textColor: '#111111', lineType: 'metro', badgeStyle: 'circle' },
      { code: '9', name: 'Ligne 9', nameEn: 'Line 9', color: '#D5C900', textColor: '#111111', lineType: 'metro', badgeStyle: 'circle' },
      { code: '14', name: 'Ligne 14', nameEn: 'Line 14', color: '#662483', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
    ],
  },
  nyc: {
    id: 'nyc',
    name: 'New York (MTA)',
    cityLabel: 'NYC Subway Style',
    description: 'Швейцарский модернизм Виньелли и MTA: строгая Helvetica, контрастные кружки маршрутов и чёткие пересадки',
    isDark: false,
    background: '#FFFFFF',
    canvasSurface: '#F3F4F6',
    gridColor: 'rgba(17, 24, 39, 0.05)',
    gridMajorColor: 'rgba(17, 24, 39, 0.10)',
    riverColor: '#BAE6FD',
    riverWidth: 26,
    fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    labelColor: '#111111',
    labelEnColor: '#6B7280',
    closedLabelColor: '#9CA3AF',
    labelSize: 11,
    labelEnSize: 8,
    lineWidth: 6.5,
    cornerRadius: 10,
    stationMarkerStyle: 'minimal-dot',
    transferStyle: 'minimal-capsule',
    legendBg: 'rgba(255, 255, 255, 0.96)',
    legendBorder: '#D1D5DB',
    palette: [
      { code: '1', name: 'Broadway–7th Ave', nameEn: '1/2/3', color: '#EE352E', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '4', name: 'Lexington Ave', nameEn: '4/5/6', color: '#00933C', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '7', name: 'Flushing', nameEn: '7', color: '#B933AD', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: 'A', name: 'Eighth Ave', nameEn: 'A/C/E', color: '#0039A6', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: 'B', name: 'Sixth Ave', nameEn: 'B/D/F/M', color: '#FF6319', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: 'N', name: 'Broadway', nameEn: 'N/Q/R/W', color: '#FCCC0A', textColor: '#111111', lineType: 'metro', badgeStyle: 'circle' },
      { code: 'L', name: 'Canarsie', nameEn: 'L', color: '#A7A9AC', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: 'G', name: 'Crosstown', nameEn: 'G', color: '#6CBE45', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
    ],
  },
  berlin: {
    id: 'berlin',
    name: 'Berlin (BVG)',
    cityLabel: 'Berliner U-Bahn',
    description: 'Немецкая точность BVG: квадратные плашки U1–U9, строгие засечки и чистая белая схема',
    isDark: false,
    background: '#FFFFFF',
    canvasSurface: '#F6F7F9',
    gridColor: 'rgba(30, 41, 59, 0.05)',
    gridMajorColor: 'rgba(30, 41, 59, 0.10)',
    riverColor: '#C4E4F5',
    riverWidth: 22,
    fontFamily: '"DIN Alternate", "Helvetica Neue", Arial, sans-serif',
    labelColor: '#1A1A1A',
    labelEnColor: '#666666',
    closedLabelColor: '#999999',
    labelSize: 11,
    labelEnSize: 8,
    lineWidth: 6.5,
    cornerRadius: 10,
    stationMarkerStyle: 'london-tick',
    transferStyle: 'minimal-capsule',
    legendBg: 'rgba(255, 255, 255, 0.96)',
    legendBorder: '#D5DAE1',
    palette: [
      { code: 'U1', name: 'U1', nameEn: 'U1', color: '#7DAD4C', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
      { code: 'U2', name: 'U2', nameEn: 'U2', color: '#DA421E', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
      { code: 'U3', name: 'U3', nameEn: 'U3', color: '#007A5B', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
      { code: 'U4', name: 'U4', nameEn: 'U4', color: '#F0D722', textColor: '#111111', lineType: 'metro', badgeStyle: 'rounded' },
      { code: 'U5', name: 'U5', nameEn: 'U5', color: '#7E5330', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
      { code: 'U6', name: 'U6', nameEn: 'U6', color: '#8C6DAB', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
      { code: 'U7', name: 'U7', nameEn: 'U7', color: '#528DBA', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
      { code: 'U8', name: 'U8', nameEn: 'U8', color: '#224F86', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
      { code: 'U9', name: 'U9', nameEn: 'U9', color: '#F3791D', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
    ],
  },
  madrid: {
    id: 'madrid',
    name: 'Madrid',
    cityLabel: 'Metro de Madrid',
    description: 'Испанская схема Metro de Madrid: насыщенная палитра 12 линий, фирменный синий текст и плавные дуги',
    isDark: false,
    background: '#FFFFFF',
    canvasSurface: '#F5F7FB',
    gridColor: 'rgba(0, 51, 141, 0.045)',
    gridMajorColor: 'rgba(0, 51, 141, 0.09)',
    riverColor: '#C5E3F6',
    riverWidth: 20,
    fontFamily: '"Helvetica Neue", Arial, sans-serif',
    labelColor: '#00338D',
    labelEnColor: '#6077A6',
    closedLabelColor: '#94A3B8',
    labelSize: 11,
    labelEnSize: 8,
    lineWidth: 7,
    cornerRadius: 20,
    stationMarkerStyle: 'tokyo-pill',
    transferStyle: 'london-roundel',
    legendBg: 'rgba(255, 255, 255, 0.96)',
    legendBorder: '#D6DFEE',
    palette: [
      { code: '1', name: 'Línea 1', nameEn: 'Line 1', color: '#2DBAE7', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
      { code: '2', name: 'Línea 2', nameEn: 'Line 2', color: '#E4002B', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
      { code: '3', name: 'Línea 3', nameEn: 'Line 3', color: '#FFDF00', textColor: '#111111', lineType: 'metro', badgeStyle: 'rounded' },
      { code: '4', name: 'Línea 4', nameEn: 'Line 4', color: '#944D1B', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
      { code: '5', name: 'Línea 5', nameEn: 'Line 5', color: '#78BE20', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
      { code: '6', name: 'Línea 6', nameEn: 'Circular', color: '#8A8D8F', textColor: '#FFFFFF', lineType: 'circle', badgeStyle: 'rounded' },
      { code: '7', name: 'Línea 7', nameEn: 'Line 7', color: '#F38B00', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
      { code: '8', name: 'Línea 8', nameEn: 'Line 8', color: '#E15F9B', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
      { code: '9', name: 'Línea 9', nameEn: 'Line 9', color: '#962D91', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
      { code: '10', name: 'Línea 10', nameEn: 'Line 10', color: '#003087', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'rounded' },
    ],
  },
  seoul: {
    id: 'seoul',
    name: 'Seoul',
    cityLabel: 'Seoul Metropolitan Subway',
    description: 'Корейский стиль: мягкие скругления, яркие контрастные линии 1–9 и аккуратные круглые маркеры',
    isDark: false,
    background: '#FDFEFE',
    canvasSurface: '#F2F5F8',
    gridColor: 'rgba(15, 23, 42, 0.04)',
    gridMajorColor: 'rgba(15, 23, 42, 0.08)',
    riverColor: '#BCE2F7',
    riverWidth: 30,
    fontFamily: '"Apple SD Gothic Neo", "Noto Sans KR", "Helvetica Neue", sans-serif',
    labelColor: '#1E293B',
    labelEnColor: '#64748B',
    closedLabelColor: '#94A3B8',
    labelSize: 10.5,
    labelEnSize: 7.5,
    lineWidth: 6.5,
    cornerRadius: 24,
    stationMarkerStyle: 'tokyo-pill',
    transferStyle: 'tokyo-capsule',
    legendBg: 'rgba(255, 255, 255, 0.96)',
    legendBorder: '#E2E8F0',
    palette: [
      { code: '1', name: 'Line 1', nameEn: 'Line 1', color: '#0052A4', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '2', name: 'Line 2', nameEn: 'Circle Line 2', color: '#00A84D', textColor: '#FFFFFF', lineType: 'circle', badgeStyle: 'circle' },
      { code: '3', name: 'Line 3', nameEn: 'Line 3', color: '#EF7C1C', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '4', name: 'Line 4', nameEn: 'Line 4', color: '#00A5DE', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '5', name: 'Line 5', nameEn: 'Line 5', color: '#996CAC', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '6', name: 'Line 6', nameEn: 'Line 6', color: '#CD7C2F', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '7', name: 'Line 7', nameEn: 'Line 7', color: '#747F00', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '8', name: 'Line 8', nameEn: 'Line 8', color: '#E6186C', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
      { code: '9', name: 'Line 9', nameEn: 'Line 9', color: '#BDB092', textColor: '#111111', lineType: 'metro', badgeStyle: 'circle' },
    ],
  },
};

export const THEME_LIST: MetroTheme[] = Object.values(METRO_THEMES);
