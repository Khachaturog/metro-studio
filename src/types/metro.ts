export type Point = {
  x: number;
  y: number;
};

export type StationStatus = 'active' | 'closed' | 'construction';

export type LabelPosition =
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';

export type StationBadge = 'airport' | 'rail' | 'bus' | 'river';

export type LineType = 'metro' | 'circle' | 'mcd' | 'mck' | 'monorail' | 'tram';

export type BadgeStyle = 'circle' | 'ring' | 'parallelogram' | 'rounded';

export interface GeoCoord {
  lat: number;
  lng: number;
}

export type LabelLang = 'ru' | 'en' | 'local';

export interface LabelLanguagePref {
  lang: LabelLang;
  enabled: boolean;
}

export interface MetroStation {
  id: string;
  name: string;
  nameEn: string;
  /** Station name in the native language of the city's metro (hy, ja, ko, fr, de, es, etc.) */
  nameLocal?: string;
  x: number;
  y: number;
  geo?: GeoCoord;
  /** Daily passenger flow (passengers/day) for analytics & future Mini-Metro simulation */
  dailyRidership?: number;
  annualRidership?: number;
  dailyIncoming?: number;
  dailyOutgoing?: number;
  ridershipYear?: number;
  ridershipSource?: string;
  openedYear?: number;
  labelPosition: LabelPosition;
  /** Exact 0–359° angle for label placement (0° = right, 90° = bottom, 180° = left, 270° = top) */
  labelAngle?: number;
  /** Distance from station center to label in px */
  labelDistance?: number;
  /** Optional manual 0–359° angle for the Moscow-style perpendicular tick bar */
  tickAngle?: number;
  status: StationStatus;
  /** Optional custom station status ID from active theme */
  customStatusId?: string;
  isTerminal?: boolean;
  badges?: StationBadge[];
}

export interface MetroLine {
  id: string;
  code: string;
  name: string;
  nameEn: string;
  color: string;
  textColor?: string;
  lineType: LineType;
  badgeStyle: BadgeStyle;
  status: StationStatus;
  /** Optional custom station status ID from active theme */
  customStatusId?: string;
  isLoop?: boolean;
  loopShape?: 'circle' | 'octolinear';
  visible: boolean;
  stationIds: string[];
  /** Visibility toggles for terminal badges at start/end of line (default true) */
  showStartBadge?: boolean;
  showEndBadge?: boolean;
  /** Custom 0–359° angle & distance (px) for start terminal badge */
  startBadgeAngle?: number;
  startBadgeDistance?: number;
  /** Custom 0–359° angle & distance (px) for end terminal badge */
  endBadgeAngle?: number;
  endBadgeDistance?: number;
  /** Optional custom CSS declarations applied directly to this line's SVG path */
  customCss?: string;
  /** Optional custom SVG markup for terminal line badge shape */
  badgeSvg?: string;
  /** Optional reference to a CustomLineTypeDef inside the active custom theme */
  customLineTypeId?: string;
  /** Optional reference to a CustomBadgeDef inside the active custom theme */
  customBadgeId?: string;
  /** Optional reference to a CustomMarkerDef inside the active custom theme */
  customMarkerId?: string;
  /** Optional invisible bend waypoints between consecutive stations (keyed by "fromId->toId")
   *  Used in classic schematic layout to draw exact 90°/45° designer bends without fake stations. */
  segmentWaypoints?: Record<string, Point[]>;
}

export interface TransferHub {
  id: string;
  stationIds: string[];
  /** Explicit station-to-station transfer links inside this hub (supports triangles 1-2, 2-3, 1-3!) */
  links?: Array<[string, string]>;
  type: 'direct' | 'walking';
  walkMinutes?: number;
  /** When true, dragging any station in this hub moves the entire hub together */
  locked?: boolean;
}

export interface RiverPath {
  id: string;
  name: string;
  points: Point[];
}

export interface SvgBucketAsset {
  id: string;
  name: string;
  category: string;
  /** City collection label, e.g. 'Москва' */
  city?: string;
  width: number;
  height: number;
  svg: string;
  source?: string;
  /** Built-in vendor asset — cannot be deleted from library */
  builtin?: boolean;
  /** Published to community library */
  community?: boolean;
  ownerEmail?: string;
  /** Display author name or @nickname shown in Community library */
  authorName?: string;
}

export interface MapSvgOverlay {
  id: string;
  assetId: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  opacity?: number;
  svg: string;
}

export interface ZoneTypeStyle {
  id: string;
  name: string;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  opacity: number;
  /** Optional custom CSS declarations shared across all zones of this type */
  customCss?: string;
}

export interface BezierHandlePair {
  /** Absolute canvas coords for incoming cubic Bezier handle */
  in?: Point;
  /** Absolute canvas coords for outgoing cubic Bezier handle */
  out?: Point;
}

export interface MapPolygonShape {
  id: string;
  name: string;
  /** Optional link to a shared ZoneTypeStyle in map.zoneTypes (unified design system) */
  zoneTypeId?: string;
  points: Point[];
  /** Per-vertex cubic Bezier handles (Figma-style vector editor) */
  bezierHandles?: Array<BezierHandlePair | undefined>;
  fill: string;
  stroke?: string;
  opacity: number;
  smooth: boolean;
  /** Figma-style corner radius (px) applied to sharp vertices without Bezier handles */
  cornerRadius?: number;
  /** Optional custom CSS declarations for this contour */
  customCss?: string;
  /** Optional raw SVG markup overriding the drawn polygon path */
  customSvg?: string;
}

export interface MapSettings {
  showGrid: boolean;
  /** Show Lat/Lng coordinate grid labels in Topographic (geo) layout */
  showGeoCoords?: boolean;
  /** Density of Lat/Lng coordinate grid divisions (3–14, default 6) */
  geoGridDensity?: number;
  /** Font preset for Moscow style: standard Moscow Sans or thin MoscowSans-Light (mosmetro.ru) */
  moscowFontPreset?: 'moscow-sans' | 'moscow-light';
  showRiver: boolean;
  showLegend: boolean;
  /** Scale factor for the embedded SVG line legend (0.45–2.6, default 1) */
  legendScale?: number;
  showBilingual: boolean;
  showStationLabels?: boolean;
  labelLanguages?: LabelLanguagePref[];
  layoutMode?: 'classic' | 'geo' | 'octolinear' | 'concentric' | 'organic';
  showLineBadges: boolean;
  snapToGrid: boolean;
  lineWidthScale: number;
  cornerRadiusScale: number;
  showReferenceOverlay?: boolean;
  referenceOpacity?: number;
  /** Optional override for canvas artboard background color (falls back to theme.background) */
  canvasBg?: string;
}

export interface MetroMapData {
  id: string;
  title: string;
  subtitle: string;
  city: string;
  /** Optional custom emoji icon for user-saved maps */
  emoji?: string;
  themeId: string;
  /** True for canonical built-in real-city presets (deprecated lock, kept for compatibility) */
  isOfficial?: boolean;
  /** Preset key this map originated from (used for Reset to Original & City Sources) */
  sourcePresetId?: string;
  /** Official SVG logo URL for this city's metro */
  cityLogo?: string;
  referenceImage?: string;
  /** Canonical base coordinates saved before applying layout transforms (prevents layout drift) */
  basePositions?: Record<string, Point>;
  /** Canonical base canvas size saved before density-based scaling */
  baseCanvasSize?: { width: number; height: number };
  gridSize: number;
  canvasWidth: number;
  canvasHeight: number;
  lines: MetroLine[];
  stations: Record<string, MetroStation>;
  transfers: TransferHub[];
  rivers: RiverPath[];
  /** Custom / landmark SVG objects placed onto the map */
  svgOverlays?: MapSvgOverlay[];
  /** Custom drawn underlay polygons (parks, lakes, zones) created with Pen tool */
  underlayShapes?: MapPolygonShape[];
  /** Unified design-system styles for zone types (Park, Water, Zone, custom...) */
  zoneTypes?: ZoneTypeStyle[];
  settings: MapSettings;
}

export type EditorTool = 'select' | 'draw' | 'transfer' | 'erase' | 'pen';

export type MultiSelectItem = { type: 'station' | 'svg' | 'shape'; id: string };

export type Selection =
  | { type: 'station'; id: string }
  | { type: 'line'; id: string }
  | { type: 'transfer'; id: string }
  | { type: 'svg'; id: string }
  | { type: 'shape'; id: string }
  | null;
