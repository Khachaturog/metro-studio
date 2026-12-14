import {
  MapPolygonShape,
  MetroMapData,
  MultiSelectItem,
  ZoneTypeStyle,
} from '../types/metro';

export const DEFAULT_ZONE_TYPES: ZoneTypeStyle[] = [
  { id: 'zone-park', name: 'Парк', fill: '#DCECC8', stroke: '#B6D497', strokeWidth: 1, opacity: 0.75 },
  { id: 'zone-water', name: 'Вода', fill: '#CFEBF9', stroke: '#9FD3EE', strokeWidth: 1, opacity: 0.8 },
  { id: 'zone-district', name: 'Зона', fill: '#EEF2F6', stroke: '#CBD5E1', strokeWidth: 1, opacity: 0.7 },
];

export function getZoneTypes(map: MetroMapData): ZoneTypeStyle[] {
  return map.zoneTypes && map.zoneTypes.length > 0 ? map.zoneTypes : DEFAULT_ZONE_TYPES;
}

export function resolveShapeStyle(
  shape: MapPolygonShape,
  zoneTypes: ZoneTypeStyle[]
): { fill: string; stroke?: string; strokeWidth: number; opacity: number; customCss?: string } {
  if (shape.zoneTypeId) {
    const zt = zoneTypes.find((z) => z.id === shape.zoneTypeId);
    if (zt) {
      const mergedCss = [zt.customCss, shape.customCss].filter(Boolean).join('; ');
      return {
        fill: zt.fill,
        stroke: zt.stroke,
        strokeWidth: zt.strokeWidth ?? (zt.stroke ? 1.5 : 0),
        opacity: zt.opacity,
        customCss: mergedCss || undefined,
      };
    }
  }
  return {
    fill: shape.fill,
    stroke: shape.stroke,
    strokeWidth: shape.stroke ? 1.5 : 0,
    opacity: shape.opacity,
    customCss: shape.customCss,
  };
}

export type AlignMode =
  | 'left'
  | 'center-x'
  | 'right'
  | 'top'
  | 'center-y'
  | 'bottom'
  | 'distribute-h'
  | 'distribute-v';

interface ItemBox {
  item: MultiSelectItem;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  cx: number;
  cy: number;
}

function getItemBox(map: MetroMapData, item: MultiSelectItem): ItemBox | null {
  if (item.type === 'station') {
    const st = map.stations[item.id];
    if (!st) return null;
    return { item, minX: st.x, maxX: st.x, minY: st.y, maxY: st.y, cx: st.x, cy: st.y };
  }
  if (item.type === 'svg') {
    const ov = map.svgOverlays?.find((o) => o.id === item.id);
    if (!ov) return null;
    return {
      item,
      minX: ov.x,
      maxX: ov.x + ov.width,
      minY: ov.y,
      maxY: ov.y + ov.height,
      cx: ov.x + ov.width / 2,
      cy: ov.y + ov.height / 2,
    };
  }
  if (item.type === 'shape') {
    const sh = map.underlayShapes?.find((s) => s.id === item.id);
    if (!sh || sh.points.length === 0) return null;
    const xs = sh.points.map((p) => p.x);
    const ys = sh.points.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    return { item, minX, maxX, minY, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  }
  return null;
}

/**
 * Figma-style align & distribute for any combination of stations, SVG objects, and Pen shapes.
 */
export function alignSelectedObjects(
  map: MetroMapData,
  items: MultiSelectItem[],
  mode: AlignMode
): MetroMapData {
  const boxes = items
    .map((it) => getItemBox(map, it))
    .filter((b): b is ItemBox => Boolean(b));
  if (boxes.length < 2) return map;

  const groupMinX = Math.min(...boxes.map((b) => b.minX));
  const groupMaxX = Math.max(...boxes.map((b) => b.maxX));
  const groupMinY = Math.min(...boxes.map((b) => b.minY));
  const groupMaxY = Math.max(...boxes.map((b) => b.maxY));
  const groupCx = (groupMinX + groupMaxX) / 2;
  const groupCy = (groupMinY + groupMaxY) / 2;

  const deltas = new Map<string, { dx: number; dy: number }>();
  const keyOf = (it: MultiSelectItem) => `${it.type}:${it.id}`;

  if (mode === 'distribute-h' && boxes.length >= 3) {
    const sorted = [...boxes].sort((a, b) => a.cx - b.cx);
    const firstCx = sorted[0].cx;
    const lastCx = sorted[sorted.length - 1].cx;
    const step = (lastCx - firstCx) / (sorted.length - 1);
    sorted.forEach((b, i) => {
      deltas.set(keyOf(b.item), { dx: Math.round(firstCx + step * i - b.cx), dy: 0 });
    });
  } else if (mode === 'distribute-v' && boxes.length >= 3) {
    const sorted = [...boxes].sort((a, b) => a.cy - b.cy);
    const firstCy = sorted[0].cy;
    const lastCy = sorted[sorted.length - 1].cy;
    const step = (lastCy - firstCy) / (sorted.length - 1);
    sorted.forEach((b, i) => {
      deltas.set(keyOf(b.item), { dx: 0, dy: Math.round(firstCy + step * i - b.cy) });
    });
  } else {
    for (const b of boxes) {
      let dx = 0;
      let dy = 0;
      if (mode === 'left') dx = Math.round(groupMinX - b.minX);
      else if (mode === 'right') dx = Math.round(groupMaxX - b.maxX);
      else if (mode === 'center-x') dx = Math.round(groupCx - b.cx);
      else if (mode === 'top') dy = Math.round(groupMinY - b.minY);
      else if (mode === 'bottom') dy = Math.round(groupMaxY - b.maxY);
      else if (mode === 'center-y') dy = Math.round(groupCy - b.cy);
      deltas.set(keyOf(b.item), { dx, dy });
    }
  }

  const nextStations = { ...map.stations };
  const nextSvgs = map.svgOverlays ? [...map.svgOverlays] : undefined;
  const nextShapes = map.underlayShapes ? [...map.underlayShapes] : undefined;

  for (const b of boxes) {
    const d = deltas.get(keyOf(b.item));
    if (!d || (d.dx === 0 && d.dy === 0)) continue;
    if (b.item.type === 'station' && nextStations[b.item.id]) {
      const st = nextStations[b.item.id];
      nextStations[b.item.id] = { ...st, x: st.x + d.dx, y: st.y + d.dy };
    } else if (b.item.type === 'svg' && nextSvgs) {
      const idx = nextSvgs.findIndex((o) => o.id === b.item.id);
      if (idx >= 0) {
        nextSvgs[idx] = { ...nextSvgs[idx], x: nextSvgs[idx].x + d.dx, y: nextSvgs[idx].y + d.dy };
      }
    } else if (b.item.type === 'shape' && nextShapes) {
      const idx = nextShapes.findIndex((s) => s.id === b.item.id);
      if (idx >= 0) {
        nextShapes[idx] = {
          ...nextShapes[idx],
          points: nextShapes[idx].points.map((p) => ({ x: p.x + d.dx, y: p.y + d.dy })),
        };
      }
    }
  }

  return {
    ...map,
    stations: nextStations,
    svgOverlays: nextSvgs,
    underlayShapes: nextShapes,
  };
}
