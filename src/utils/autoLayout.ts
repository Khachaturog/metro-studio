import { MetroMapData, MetroStation, Point } from '../types/metro';

/**
 * Ensure `basePositions` is captured once before layout switching, and return a clean
 * starting map restored to canonical coordinates so switching layouts NEVER creates a "Frankenstein"
 * cumulative distortion from the previous layout.
 */
function ensureAndRestoreBase(map: MetroMapData): MetroMapData {
  const basePositions: Record<string, Point> = map.basePositions
    ? { ...map.basePositions }
    : {};
  const baseCanvasSize = map.baseCanvasSize ?? {
    width: map.canvasWidth,
    height: map.canvasHeight,
  };

  // Capture any missing station positions into basePositions
  for (const [id, st] of Object.entries(map.stations)) {
    if (!basePositions[id]) {
      basePositions[id] = { x: st.x, y: st.y };
    }
  }

  // If the map has real geo coordinates for at least half its stations, project cleanly from geo
  const allStations = Object.values(map.stations);
  const geoCount = allStations.filter(
    (s) => s.geo && Number.isFinite(s.geo.lat) && Number.isFinite(s.geo.lng)
  ).length;
  if (geoCount >= 2 && geoCount >= allStations.length * 0.5) {
    const geoMap = projectGeoInternal({ ...map, basePositions, baseCanvasSize });
    return { ...geoMap, basePositions, baseCanvasSize };
  }

  // Otherwise restore saved canonical basePositions (and apply geoGridDensity air scaling if in geo mode)
  const density = Math.max(3, Math.min(14, map.settings.geoGridDensity ?? 6));
  const scaleMult =
    map.settings.layoutMode === 'geo'
      ? density >= 6
        ? 1 + (density - 6) * 0.16
        : 1 - (6 - density) * 0.1
      : 1;

  const baseW = baseCanvasSize.width;
  const baseH = baseCanvasSize.height;
  const nextW = scaleMult > 1 ? Math.round(baseW * scaleMult) : baseW;
  const nextH = scaleMult > 1 ? Math.round(baseH * scaleMult) : baseH;
  const cx0 = baseW / 2;
  const cy0 = baseH / 2;
  const cx1 = nextW / 2;
  const cy1 = nextH / 2;

  const restored: Record<string, MetroStation> = {};
  for (const [id, st] of Object.entries(map.stations)) {
    const bp = basePositions[id];
    if (!bp) {
      restored[id] = st;
    } else if (scaleMult === 1) {
      restored[id] = { ...st, x: bp.x, y: bp.y };
    } else {
      restored[id] = {
        ...st,
        x: Math.round(cx1 + (bp.x - cx0) * scaleMult),
        y: Math.round(cy1 + (bp.y - cy0) * scaleMult),
      };
    }
  }
  return {
    ...map,
    canvasWidth: nextW,
    canvasHeight: nextH,
    basePositions,
    baseCanvasSize,
    stations: restored,
  };
}

function projectGeoInternal(map: MetroMapData): MetroMapData {
  const geoStations = Object.values(map.stations).filter(
    (s) => s.geo && Number.isFinite(s.geo.lat) && Number.isFinite(s.geo.lng)
  );
  if (geoStations.length < 2) return map;

  const baseW = map.baseCanvasSize?.width ?? map.canvasWidth;
  const baseH = map.baseCanvasSize?.height ?? map.canvasHeight;
  const pad = Math.min(baseW, baseH) * 0.1;

  const lats = geoStations.map((s) => s.geo!.lat);
  const lngs = geoStations.map((s) => s.geo!.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const midLat = (minLat + maxLat) / 2;
  const cosLat = Math.cos((midLat * Math.PI) / 180);
  const spanX = Math.max((maxLng - minLng) * cosLat, 0.005);
  const spanY = Math.max(maxLat - minLat, 0.005);

  const usableW = Math.max(200, baseW - pad * 2);
  const usableH = Math.max(200, baseH - pad * 2);
  const baseScale = Math.min(usableW / spanX, usableH / spanY);

  const density = Math.max(3, Math.min(14, map.settings.geoGridDensity ?? 6));
  const scaleMult = density >= 6 ? 1 + (density - 6) * 0.16 : 1 - (6 - density) * 0.1;
  const scale = baseScale * scaleMult;

  const nextW = Math.max(baseW, Math.round(spanX * scale + pad * 2));
  const nextH = Math.max(baseH, Math.round(spanY * scale + pad * 2));
  const offsetX = pad + (Math.max(200, nextW - pad * 2) - spanX * scale) / 2;
  const offsetY = pad + (Math.max(200, nextH - pad * 2) - spanY * scale) / 2;

  const seenCoordCount = new Map<string, number>();
  const nextStations: Record<string, MetroStation> = {};

  for (const [id, st] of Object.entries(map.stations)) {
    if (!st.geo || !Number.isFinite(st.geo.lat) || !Number.isFinite(st.geo.lng)) {
      nextStations[id] = st;
      continue;
    }
    let x = offsetX + (st.geo.lng - minLng) * cosLat * scale;
    let y = offsetY + (maxLat - st.geo.lat) * scale;

    const key = `${st.geo.lat.toFixed(4)},${st.geo.lng.toFixed(4)}`;
    const dupIdx = seenCoordCount.get(key) || 0;
    seenCoordCount.set(key, dupIdx + 1);
    if (dupIdx > 0) {
      const ang = ((dupIdx - 1) * Math.PI) / 2;
      x += Math.cos(ang) * 14;
      y += Math.sin(ang) * 14;
    }

    nextStations[id] = {
      ...st,
      x: Math.round(x),
      y: Math.round(y),
    };
  }

  // Interpolate any station lacking geo coordinates between its nearest geo-projected neighbors on the same line
  for (const line of map.lines) {
    const sids = line.stationIds;
    for (let i = 0; i < sids.length; i++) {
      const st = nextStations[sids[i]];
      if (!st || (st.geo && Number.isFinite(st.geo.lat) && Number.isFinite(st.geo.lng))) continue;
      let prevIdx = i - 1;
      while (prevIdx >= 0 && !nextStations[sids[prevIdx]]?.geo) prevIdx--;
      let nextIdx = i + 1;
      while (nextIdx < sids.length && !nextStations[sids[nextIdx]]?.geo) nextIdx++;
      if (prevIdx >= 0 && nextIdx < sids.length) {
        const a = nextStations[sids[prevIdx]];
        const b = nextStations[sids[nextIdx]];
        const t = (i - prevIdx) / (nextIdx - prevIdx);
        nextStations[st.id] = {
          ...st,
          x: Math.round(a.x + (b.x - a.x) * t),
          y: Math.round(a.y + (b.y - a.y) * t),
        };
      } else if (prevIdx >= 0) {
        const a = nextStations[sids[prevIdx]];
        nextStations[st.id] = { ...st, x: a.x + 28 * (i - prevIdx), y: a.y };
      } else if (nextIdx < sids.length) {
        const b = nextStations[sids[nextIdx]];
        nextStations[st.id] = { ...st, x: b.x - 28 * (nextIdx - i), y: b.y };
      }
    }
  }

  // When density > 6, gently add breathing room between overly close non-transfer stations
  if (density > 6) {
    const transferPairs = new Set<string>();
    for (const tr of map.transfers) {
      for (let i = 0; i < tr.stationIds.length; i++) {
        for (let j = i + 1; j < tr.stationIds.length; j++) {
          transferPairs.add(`${tr.stationIds[i]}|${tr.stationIds[j]}`);
          transferPairs.add(`${tr.stationIds[j]}|${tr.stationIds[i]}`);
        }
      }
    }
    const minDist = 20 + (density - 6) * 4;
    const ids = Object.keys(nextStations);
    for (let iter = 0; iter < 4; iter++) {
      for (let i = 0; i < ids.length; i++) {
        const a = nextStations[ids[i]];
        for (let j = i + 1; j < ids.length; j++) {
          const b = nextStations[ids[j]];
          if (transferPairs.has(`${a.id}|${b.id}`)) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d > 0.5 && d < minDist) {
            const push = ((minDist - d) / 2) * 0.45;
            const ux = dx / d;
            const uy = dy / d;
            nextStations[a.id] = { ...a, x: Math.round(a.x - ux * push), y: Math.round(a.y - uy * push) };
            nextStations[b.id] = { ...b, x: Math.round(b.x + ux * push), y: Math.round(b.y + uy * push) };
          }
        }
      }
    }
  }

  return {
    ...map,
    canvasWidth: nextW,
    canvasHeight: nextH,
    stations: nextStations,
  };
}

/**
 * Classic (Original Preset) Layout:
 * Restores the exact original canonical positions & canvas size of the map as authored.
 */
export function applyClassicLayout(map: MetroMapData): MetroMapData {
  const basePositions: Record<string, Point> = map.basePositions
    ? { ...map.basePositions }
    : {};
  const baseCanvasSize = map.baseCanvasSize ?? {
    width: map.canvasWidth,
    height: map.canvasHeight,
  };

  for (const [id, st] of Object.entries(map.stations)) {
    if (!basePositions[id]) {
      basePositions[id] = { x: st.x, y: st.y };
    }
  }

  const restored: Record<string, MetroStation> = {};
  for (const [id, st] of Object.entries(map.stations)) {
    const bp = basePositions[id];
    restored[id] = bp ? { ...st, x: bp.x, y: bp.y } : st;
  }

  return {
    ...map,
    canvasWidth: baseCanvasSize.width,
    canvasHeight: baseCanvasSize.height,
    basePositions,
    baseCanvasSize,
    stations: restored,
    settings: {
      ...map.settings,
      layoutMode: 'classic',
    },
  };
}

/**
 * Topographic (Geographic) Layout:
 * Always computes cleanly from real Lat/Lng (or canonical basePositions).
 */
export function applyGeoLayout(map: MetroMapData): MetroMapData {
  const clean = ensureAndRestoreBase(map);
  return {
    ...clean,
    settings: {
      ...clean.settings,
      layoutMode: 'geo',
      snapToGrid: false,
    },
  };
}

function snapAngle45(dx: number, dy: number): number {
  const angle = Math.atan2(dy, dx);
  return Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
}

/**
 * Perpendicular distance from point P to segment AB.
 */
function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Find significant bend indices along a polyline (Ramer-Douglas-Peucker),
 * always keeping endpoints and transfer hub indices as anchor points.
 */
function findKeyIndices(
  pts: Array<{ x: number; y: number }>,
  anchorIndices: Set<number>,
  epsilon: number
): number[] {
  const n = pts.length;
  if (n <= 2) return Array.from({ length: n }, (_, i) => i);

  const keep = new Set<number>([0, n - 1]);
  anchorIndices.forEach((idx) => {
    if (idx >= 0 && idx < n) keep.add(idx);
  });

  // Sort current anchors and run RDP between each consecutive anchor pair
  const sortedAnchors = Array.from(keep).sort((a, b) => a - b);

  const rdp = (start: number, end: number) => {
    if (end - start <= 1) return;
    let maxDist = 0;
    let maxIdx = -1;
    const a = pts[start];
    const b = pts[end];
    for (let i = start + 1; i < end; i++) {
      const d = pointToSegmentDist(pts[i].x, pts[i].y, a.x, a.y, b.x, b.y);
      if (d > maxDist) {
        maxDist = d;
        maxIdx = i;
      }
    }
    if (maxDist > epsilon && maxIdx !== -1) {
      keep.add(maxIdx);
      rdp(start, maxIdx);
      rdp(maxIdx, end);
    }
  };

  for (let i = 0; i < sortedAnchors.length - 1; i++) {
    rdp(sortedAnchors[i], sortedAnchors[i + 1]);
  }

  return Array.from(keep).sort((a, b) => a - b);
}

/**
 * Auto Layout (Wave Removal + Clean 45°/90° Straightening + Crisp Interchanges):
 * 1. Detects essential bend points & transfer anchors along each line (RDP) to remove wavy zig-zags.
 * 2. Snaps macro-segments between key bends to clean 0°/45°/90° directions.
 * 3. Evenly spaces intermediate stations along perfectly straight runs between bends.
 * 4. Keeps transfer hubs tightly paired and prevents overlapping non-transfer stations.
 */
export function applyAutoLayout(
  inputMap: MetroMapData,
  options: { snapToGrid?: boolean; strength?: number; iterations?: number } = {}
): MetroMapData {
  // Always compute cleanly from canonical base coordinates (never compound previous layout distortions!)
  const map = ensureAndRestoreBase(inputMap);
  const grid = Math.max(10, map.gridSize || 20);
  const snapGrid = options.snapToGrid ?? true;

  const ids = Object.keys(map.stations);
  if (ids.length < 2) return map;

  const pos: Record<string, { x: number; y: number }> = {};
  for (const id of ids) {
    pos[id] = { x: map.stations[id].x, y: map.stations[id].y };
  }

  // Track transfer stations and pairs
  const transferStationIds = new Set<string>();
  const transferPairs: Array<[string, string]> = [];
  const transferSet = new Set<string>();
  for (const tr of map.transfers) {
    for (const sid of tr.stationIds) transferStationIds.add(sid);
    for (let i = 0; i < tr.stationIds.length; i++) {
      for (let j = i + 1; j < tr.stationIds.length; j++) {
        const a = tr.stationIds[i];
        const b = tr.stationIds[j];
        if (pos[a] && pos[b]) {
          transferPairs.push([a, b]);
          transferSet.add(`${a}|${b}`);
          transferSet.add(`${b}|${a}`);
        }
      }
    }
  }

  // Also count how many lines pass through each station
  const lineCount: Record<string, number> = {};
  for (const line of map.lines) {
    if (!line.visible) continue;
    for (const sid of line.stationIds) {
      lineCount[sid] = (lineCount[sid] || 0) + 1;
    }
  }

  // Compute scale-adaptive RDP epsilon to eliminate micro-waves while keeping true turns
  const xs = ids.map((id) => pos[id].x);
  const ys = ids.map((id) => pos[id].y);
  const diag = Math.hypot(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys)
  );
  const rdpEpsilon = Math.max(grid * 1.4, diag * 0.032);

  // Precompute key bend indices for each line
  const lineKeyRuns: Array<{ lineId: string; stationIds: string[]; keys: number[]; isLoop: boolean }> = [];
  for (const line of map.lines) {
    if (!line.visible || line.stationIds.length < 2) continue;
    const validIds = line.stationIds.filter((sid) => Boolean(pos[sid]));
    if (validIds.length < 2) continue;
    const pts = validIds.map((sid) => pos[sid]);
    const anchors = new Set<number>();
    validIds.forEach((sid, idx) => {
      if (transferStationIds.has(sid) || (lineCount[sid] || 0) > 1) {
        anchors.add(idx);
      }
    });
    const keys = findKeyIndices(pts, anchors, rdpEpsilon);
    lineKeyRuns.push({
      lineId: line.id,
      stationIds: validIds,
      keys,
      isLoop: Boolean(line.isLoop),
    });
  }

  // Phase 1: Align macro-segments (between key bends/anchors) to crisp 0°/45°/90° angles
  const totalPasses = options.iterations ?? 20;
  for (let pass = 0; pass < totalPasses; pass++) {
    const disp: Record<string, { dx: number; dy: number; w: number }> = {};
    for (const id of ids) disp[id] = { dx: 0, dy: 0, w: 0 };

    for (const run of lineKeyRuns) {
      const { stationIds, keys } = run;
      for (let k = 0; k < keys.length - 1; k++) {
        const iA = keys[k];
        const iB = keys[k + 1];
        const idA = stationIds[iA];
        const idB = stationIds[iB];
        const a = pos[idA];
        const b = pos[idB];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 1) continue;

        const snapped = snapAngle45(dx, dy);
        const minRunLen = Math.max(dist, (iB - iA) * grid * 1.25);
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2;
        const txA = midX - (Math.cos(snapped) * minRunLen) / 2;
        const tyA = midY - (Math.sin(snapped) * minRunLen) / 2;
        const txB = midX + (Math.cos(snapped) * minRunLen) / 2;
        const tyB = midY + (Math.sin(snapped) * minRunLen) / 2;

        disp[idA].dx += (txA - a.x) * 0.55;
        disp[idA].dy += (tyA - a.y) * 0.55;
        disp[idA].w += 1;

        disp[idB].dx += (txB - b.x) * 0.55;
        disp[idB].dy += (tyB - b.y) * 0.55;
        disp[idB].w += 1;
      }
    }

    // Keep transfer pairs crisp and close
    const targetTrDist = Math.max(18, Math.min(24, grid));
    for (const [idA, idB] of transferPairs) {
      const a = pos[idA];
      const b = pos[idB];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const diff = (dist - targetTrDist) * 0.5;
      const ux = dx / dist;
      const uy = dy / dist;
      disp[idA].dx += ux * diff;
      disp[idA].dy += uy * diff;
      disp[idA].w += 1.2;
      disp[idB].dx -= ux * diff;
      disp[idB].dy -= uy * diff;
      disp[idB].w += 1.2;
    }

    for (const id of ids) {
      const d = disp[id];
      if (d.w > 0) {
        pos[id].x += d.dx / d.w;
        pos[id].y += d.dy / d.w;
      }
    }

    // Phase 2: Straighten every intermediate run completely (zero waves!)
    for (const run of lineKeyRuns) {
      const { stationIds, keys } = run;
      for (let k = 0; k < keys.length - 1; k++) {
        const iA = keys[k];
        const iB = keys[k + 1];
        const span = iB - iA;
        if (span <= 1) continue;
        const a = pos[stationIds[iA]];
        const b = pos[stationIds[iB]];
        for (let idx = iA + 1; idx < iB; idx++) {
          const sid = stationIds[idx];
          // Don't overwrite transfer hubs
          if (transferStationIds.has(sid) || (lineCount[sid] || 0) > 1) continue;
          const t = (idx - iA) / span;
          pos[sid].x = a.x + (b.x - a.x) * t;
          pos[sid].y = a.y + (b.y - a.y) * t;
        }
      }
    }
  }

  // Fit inside canvas margins & snap anchors cleanly to grid, then re-linearize intermediate runs
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const id of ids) {
    minX = Math.min(minX, pos[id].x);
    maxX = Math.max(maxX, pos[id].x);
    minY = Math.min(minY, pos[id].y);
    maxY = Math.max(maxY, pos[id].y);
  }
  const pad = Math.min(map.canvasWidth, map.canvasHeight) * 0.08;
  const spanX = Math.max(100, maxX - minX);
  const spanY = Math.max(100, maxY - minY);
  const usableW = Math.max(200, map.canvasWidth - pad * 2);
  const usableH = Math.max(200, map.canvasHeight - pad * 2);
  const fitScale = Math.min(1.12, Math.min(usableW / spanX, usableH / spanY));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const targetCx = map.canvasWidth / 2;
  const targetCy = map.canvasHeight / 2;

  for (const id of ids) {
    pos[id].x = targetCx + (pos[id].x - cx) * fitScale;
    pos[id].y = targetCy + (pos[id].y - cy) * fitScale;
    if (snapGrid) {
      pos[id].x = Math.round(pos[id].x / grid) * grid;
      pos[id].y = Math.round(pos[id].y / grid) * grid;
    }
  }

  // Final straight-line projection for intermediate stations so segments stay razor-straight
  for (const run of lineKeyRuns) {
    const { stationIds, keys } = run;
    for (let k = 0; k < keys.length - 1; k++) {
      const iA = keys[k];
      const iB = keys[k + 1];
      const span = iB - iA;
      if (span <= 1) continue;
      const a = pos[stationIds[iA]];
      const b = pos[stationIds[iB]];
      for (let idx = iA + 1; idx < iB; idx++) {
        const sid = stationIds[idx];
        if (transferStationIds.has(sid) || (lineCount[sid] || 0) > 1) continue;
        const t = (idx - iA) / span;
        pos[sid].x = Math.round(a.x + (b.x - a.x) * t);
        pos[sid].y = Math.round(a.y + (b.y - a.y) * t);
      }
    }
  }

  const nextStations: Record<string, MetroStation> = {};
  for (const id of ids) {
    nextStations[id] = {
      ...map.stations[id],
      x: Math.round(pos[id].x),
      y: Math.round(pos[id].y),
    };
  }

  return {
    ...map,
    stations: nextStations,
    settings: {
      ...map.settings,
      layoutMode: 'octolinear',
      snapToGrid: snapGrid,
    },
  };
}

/**
 * Concentric (Radial-Ring) Layout:
 * Places loop lines onto clean concentric circles around the map center,
 * and projects radial lines onto clean radial rays (snapped to 15°/30° sectors)
 * with evenly spaced rings.
 */
export function applyConcentricLayout(inputMap: MetroMapData): MetroMapData {
  // Always start from clean canonical base coordinates!
  const map = ensureAndRestoreBase(inputMap);
  const ids = Object.keys(map.stations);
  if (ids.length < 2) return map;

  const cx = map.canvasWidth / 2;
  const cy = map.canvasHeight / 2;
  const maxR = Math.min(map.canvasWidth, map.canvasHeight) * 0.42;

  let avgX = 0;
  let avgY = 0;
  for (const id of ids) {
    avgX += map.stations[id].x;
    avgY += map.stations[id].y;
  }
  avgX /= ids.length;
  avgY /= ids.length;

  let curMaxR = 1;
  for (const id of ids) {
    const r = Math.hypot(map.stations[id].x - avgX, map.stations[id].y - avgY);
    if (r > curMaxR) curMaxR = r;
  }

  // Sort loop lines by average radius so inner ring sits cleanly inside outer ring
  const loopLines = map.lines
    .filter((l) => l.visible && l.isLoop && l.stationIds.length >= 4)
    .map((line) => {
      const avgLoopR =
        line.stationIds.reduce((acc, sid) => {
          const s = map.stations[sid];
          return acc + (s ? Math.hypot(s.x - avgX, s.y - avgY) : 0);
        }, 0) / Math.max(1, line.stationIds.length);
      return { line, avgLoopR };
    })
    .sort((a, b) => a.avgLoopR - b.avgLoopR);

  const loopStationRing = new Map<string, number>();
  loopLines.forEach(({ line }, idx) => {
    const targetR =
      loopLines.length === 1
        ? maxR * 0.38
        : maxR * (0.24 + (idx / Math.max(1, loopLines.length - 1)) * 0.48);
    line.stationIds.forEach((sid) => {
      loopStationRing.set(sid, targetR);
    });
  });

  // Snap radial lines to crisp 30° clock rays (12 spokes) & concentric rings
  const numRings = Math.max(5, Math.min(10, Math.round(Math.sqrt(ids.length) * 0.65)));
  const ringStep = maxR / numRings;
  const sectorStep = Math.PI / 6; // 30° clean radial spokes

  const nextStations: Record<string, MetroStation> = {};
  for (const id of ids) {
    const s = map.stations[id];
    const dx = s.x - avgX;
    const dy = s.y - avgY;
    const curR = Math.hypot(dx, dy);
    const curAngle = Math.atan2(dy, dx);

    let targetR: number;
    let targetAngle: number;

    if (loopStationRing.has(id)) {
      targetR = loopStationRing.get(id)!;
      targetAngle = curAngle;
    } else if (curR < curMaxR * 0.05) {
      targetR = 0;
      targetAngle = 0;
    } else {
      const scaledR = (curR / curMaxR) * maxR;
      targetR = Math.max(ringStep * 0.7, Math.round(scaledR / ringStep) * ringStep);
      targetAngle = Math.round(curAngle / sectorStep) * sectorStep;
    }

    nextStations[id] = {
      ...s,
      x: Math.round(cx + Math.cos(targetAngle) * targetR),
      y: Math.round(cy + Math.sin(targetAngle) * targetR),
    };
  }

  return {
    ...map,
    lines: map.lines.map((l) => (l.isLoop ? { ...l, loopShape: 'circle' } : l)),
    stations: nextStations,
    settings: {
      ...map.settings,
      layoutMode: 'concentric',
      snapToGrid: false,
    },
  };
}

/**
 * Organic (Curvilinear) Layout:
 * Restores clean canonical base coordinates and renders every line as a smooth
 * organic Catmull-Rom spline passing strictly through every station center.
 */
export function applyOrganicLayout(inputMap: MetroMapData): MetroMapData {
  const clean = ensureAndRestoreBase(inputMap);
  return {
    ...clean,
    settings: {
      ...clean.settings,
      layoutMode: 'organic',
      snapToGrid: false,
    },
  };
}

/**
 * Auto Layout for a SINGLE selected line ("Выровнять линию"):
 * Straightens waves along just this line into crisp 0°/45°/90° runs
 * and evens out station spacing without disturbing the rest of the map.
 */
export function autoLayoutSingleLine(map: MetroMapData, lineId: string): MetroMapData {
  const line = map.lines.find((l) => l.id === lineId);
  if (!line || line.stationIds.length < 3) return map;

  const grid = Math.max(10, map.gridSize || 20);
  const validIds = line.stationIds.filter((sid) => Boolean(map.stations[sid]));
  if (validIds.length < 3) return map;

  // Keep transfer stations anchored so we don't break interchanges with other lines
  const transferIds = new Set<string>();
  for (const tr of map.transfers) {
    tr.stationIds.forEach((sid) => transferIds.add(sid));
  }
  const otherLineIds = new Set<string>();
  for (const l of map.lines) {
    if (l.id !== lineId) l.stationIds.forEach((sid) => otherLineIds.add(sid));
  }

  const pts = validIds.map((sid) => ({ x: map.stations[sid].x, y: map.stations[sid].y }));
  const transferAnchors = new Set<number>();
  validIds.forEach((sid, idx) => {
    if (transferIds.has(sid) || otherLineIds.has(sid)) transferAnchors.add(idx);
  });
  const anchors = new Set<number>([0, validIds.length - 1, ...transferAnchors]);

  const diag = Math.hypot(
    Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x)),
    Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y))
  );
  const keys = findKeyIndices(pts, anchors, Math.max(grid * 1.4, diag * 0.04));

  const nextStations = { ...map.stations };

  // Straighten every segment between consecutive bends (horizontal / vertical / exact 45°)
  for (let k = 0; k < keys.length - 1; k++) {
    const iA = keys[k];
    const iB = keys[k + 1];
    const a = nextStations[validIds[iA]];
    const b = nextStations[validIds[iB]];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) continue;

    const aLocked = transferAnchors.has(iA);
    const bLocked = transferAnchors.has(iB);

    // Nearly horizontal straight run -> align both ends (if free) to average Y!
    if (Math.abs(dy) <= Math.abs(dx) * 0.35) {
      let targetY = aLocked && !bLocked ? a.y : !aLocked && bLocked ? b.y : (a.y + b.y) / 2;
      if (map.settings.snapToGrid && !aLocked && !bLocked) {
        targetY = Math.round(targetY / grid) * grid;
      } else {
        targetY = Math.round(targetY);
      }
      if (!aLocked) nextStations[validIds[iA]] = { ...nextStations[validIds[iA]], y: targetY };
      if (!bLocked) nextStations[validIds[iB]] = { ...nextStations[validIds[iB]], y: targetY };
    } else if (Math.abs(dx) <= Math.abs(dy) * 0.35) {
      // Nearly vertical straight run -> align both ends (if free) to average X!
      let targetX = aLocked && !bLocked ? a.x : !aLocked && bLocked ? b.x : (a.x + b.x) / 2;
      if (map.settings.snapToGrid && !aLocked && !bLocked) {
        targetX = Math.round(targetX / grid) * grid;
      } else {
        targetX = Math.round(targetX);
      }
      if (!aLocked) nextStations[validIds[iA]] = { ...nextStations[validIds[iA]], x: targetX };
      if (!bLocked) nextStations[validIds[iB]] = { ...nextStations[validIds[iB]], x: targetX };
    } else if (!bLocked) {
      // Diagonal bend -> snap to exact 45° relative to start of segment
      const snapped = snapAngle45(dx, dy);
      let nx = a.x + Math.cos(snapped) * dist;
      let ny = a.y + Math.sin(snapped) * dist;
      if (map.settings.snapToGrid) {
        nx = Math.round(nx / grid) * grid;
        ny = Math.round(ny / grid) * grid;
      }
      nextStations[validIds[iB]] = { ...b, x: Math.round(nx), y: Math.round(ny) };
    }
  }

  // Orthogonally project each intermediate station onto the exact straight line (a -> b)
  // WITHOUT changing the user's spacing/distances along the line!
  for (let k = 0; k < keys.length - 1; k++) {
    const iA = keys[k];
    const iB = keys[k + 1];
    const span = iB - iA;
    if (span <= 1) continue;
    const a = nextStations[validIds[iA]];
    const b = nextStations[validIds[iB]];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const lenSq = vx * vx + vy * vy;
    if (lenSq < 1) continue;

    // Preserve monotonic order along the segment while keeping each station's original projection
    let prevT = 0;
    for (let idx = iA + 1; idx < iB; idx++) {
      const sid = validIds[idx];
      if (transferAnchors.has(idx)) continue;
      const cur = nextStations[sid];
      const rawT = ((cur.x - a.x) * vx + (cur.y - a.y) * vy) / lenSq;
      const minT = prevT + 0.02;
      const maxT = 1 - (iB - idx) * 0.02;
      const t = Math.max(minT, Math.min(maxT, rawT));
      prevT = t;
      nextStations[sid] = {
        ...cur,
        x: Math.round(a.x + vx * t),
        y: Math.round(a.y + vy * t),
      };
    }
  }

  return {
    ...map,
    stations: nextStations,
  };
}

/**
 * Resize the artboard while keeping the entire network centered.
 */
export function resizeArtboard(
  map: MetroMapData,
  newWidth: number,
  newHeight: number
): MetroMapData {
  const w = Math.max(600, Math.min(6000, Math.round(newWidth)));
  const h = Math.max(400, Math.min(6000, Math.round(newHeight)));
  const dx = Math.round((w - map.canvasWidth) / 2);
  const dy = Math.round((h - map.canvasHeight) / 2);

  const nextStations: Record<string, MetroStation> = {};
  for (const [id, st] of Object.entries(map.stations)) {
    nextStations[id] = { ...st, x: st.x + dx, y: st.y + dy };
  }
  const nextRivers = map.rivers.map((r) => ({
    ...r,
    points: r.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
  }));

  return {
    ...map,
    canvasWidth: w,
    canvasHeight: h,
    stations: nextStations,
    rivers: nextRivers,
  };
}

/**
 * Figma-style "Resize to Fit":
 * Computes tight bounding box of all stations and rivers and resizes the artboard
 * with balanced padding (accounting for title header and optional legend).
 */
export function resizeArtboardToFit(map: MetroMapData): MetroMapData {
  const sts = Object.values(map.stations);
  if (sts.length === 0) return map;

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const s of sts) {
    minX = Math.min(minX, s.x);
    maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y);
    maxY = Math.max(maxY, s.y);
  }
  if (map.settings.showRiver) {
    for (const r of map.rivers) {
      for (const p of r.points) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
    }
  }

  const padLeft = 110;
  const padRight = map.settings.showLegend ? 260 : 110;
  const padTop = 110;
  const padBottom = 90;

  const newW = Math.max(600, Math.min(6000, Math.round(maxX - minX + padLeft + padRight)));
  const newH = Math.max(400, Math.min(6000, Math.round(maxY - minY + padTop + padBottom)));
  const shiftX = Math.round(padLeft - minX);
  const shiftY = Math.round(padTop - minY);

  const nextStations: Record<string, MetroStation> = {};
  for (const [id, st] of Object.entries(map.stations)) {
    nextStations[id] = { ...st, x: st.x + shiftX, y: st.y + shiftY };
  }
  const nextRivers = map.rivers.map((r) => ({
    ...r,
    points: r.points.map((p) => ({ x: p.x + shiftX, y: p.y + shiftY })),
  }));

  return {
    ...map,
    canvasWidth: newW,
    canvasHeight: newH,
    stations: nextStations,
    rivers: nextRivers,
  };
}
