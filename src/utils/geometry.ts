import { BezierHandlePair, LabelPosition, MetroLine, MetroStation, Point } from '../types/metro';

/**
 * Snap a coordinate to the nearest grid point.
 */
export function snapToGrid(value: number, gridSize: number): number {
  return Math.round(value / gridSize) * gridSize;
}

/**
 * Given two points A -> B, expand into octolinear (0°, 45°, 90°) polyline waypoints.
 * If A and B are already aligned horizontally, vertically, or at 45°, returns [A, B].
 * Otherwise inserts a clean 45°-then-straight elbow.
 */
export function octolinearSegment(a: Point, b: Point): Point[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);

  if (adx < 1 || ady < 1 || Math.abs(adx - ady) < 1) {
    return [a, b];
  }

  const sx = Math.sign(dx);
  const sy = Math.sign(dy);

  if (adx > ady) {
    // Go diagonal first for `ady`, then horizontal
    const mid: Point = { x: a.x + sx * ady, y: b.y };
    return [a, mid, b];
  } else {
    // Go diagonal first for `adx`, then vertical
    const mid: Point = { x: b.x, y: a.y + sy * adx };
    return [a, mid, b];
  }
}

type Waypoint = Point & { isStation?: boolean };

/**
 * Build a full octolinear point sequence for an ordered list of station positions.
 * Marks original station positions with `isStation: true` so rounded corners NEVER bypass station centers.
 */
export function buildOctolinearPolyline(points: Point[], isLoop: boolean): Waypoint[] {
  if (points.length < 2) return points.map((p) => ({ ...p, isStation: true }));

  const result: Waypoint[] = [];
  const count = isLoop ? points.length : points.length - 1;

  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const seg = octolinearSegment(a, b);
    for (let j = 0; j < seg.length; j++) {
      if (i > 0 && j === 0) continue;
      const isSt = j === 0 || j === seg.length - 1;
      const prev = result[result.length - 1];
      if (!prev || Math.hypot(prev.x - seg[j].x, prev.y - seg[j].y) > 0.5) {
        result.push({ x: seg[j].x, y: seg[j].y, isStation: isSt });
      } else if (isSt) {
        prev.isStation = true;
      }
    }
  }

  // Remove collinear non-station intermediate points only
  if (result.length > 2) {
    const cleaned: Waypoint[] = [result[0]];
    for (let i = 1; i < result.length - 1; i++) {
      const p0 = cleaned[cleaned.length - 1];
      const p1 = result[i];
      const p2 = result[i + 1];
      const cross = (p1.x - p0.x) * (p2.y - p1.y) - (p1.y - p0.y) * (p2.x - p1.x);
      if (p1.isStation || Math.abs(cross) > 0.5) {
        cleaned.push(p1);
      }
    }
    cleaned.push(result[result.length - 1]);
    return cleaned;
  }

  return result;
}

/**
 * Convert a polyline into an SVG path string.
 * Rounds corners ONLY on intermediate bend waypoints (`!isStation`), so the line ALWAYS
 * passes strictly through the center of every station dot/ring!
 */
export function polylineToRoundedSvgPath(points: Waypoint[], radius: number, isLoop: boolean): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  }

  const pts = isLoop
    ? points.slice(
        0,
        points[0].x === points[points.length - 1].x && points[0].y === points[points.length - 1].y
          ? -1
          : points.length
      )
    : points;
  const n = pts.length;
  if (n < 3) {
    return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;
  }

  const commands: string[] = [];

  if (!isLoop) {
    commands.push(`M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`);
    for (let i = 1; i < n - 1; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const next = pts[i + 1];

      // Always pass strictly through station centers!
      if (curr.isStation) {
        commands.push(`L ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`);
        continue;
      }

      const v1x = prev.x - curr.x;
      const v1y = prev.y - curr.y;
      const v2x = next.x - curr.x;
      const v2y = next.y - curr.y;

      const len1 = Math.hypot(v1x, v1y);
      const len2 = Math.hypot(v2x, v2y);

      if (len1 < 0.5 || len2 < 0.5) {
        commands.push(`L ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`);
        continue;
      }

      const r = Math.min(radius, len1 * 0.45, len2 * 0.45);
      const pStartX = curr.x + (v1x / len1) * r;
      const pStartY = curr.y + (v1y / len1) * r;
      const pEndX = curr.x + (v2x / len2) * r;
      const pEndY = curr.y + (v2y / len2) * r;

      commands.push(`L ${pStartX.toFixed(1)} ${pStartY.toFixed(1)}`);
      commands.push(`Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${pEndX.toFixed(1)} ${pEndY.toFixed(1)}`);
    }
    commands.push(`L ${pts[n - 1].x.toFixed(1)} ${pts[n - 1].y.toFixed(1)}`);
    return commands.join(' ');
  }

  // Closed loop path: pass strictly through station vertices, round only bend waypoints
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];

    if (curr.isStation) {
      commands.push(`${i === 0 ? 'M' : 'L'} ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`);
      continue;
    }

    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;

    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);
    const r = Math.min(radius, len1 * 0.45, len2 * 0.45);

    const pStartX = curr.x + (v1x / len1) * r;
    const pStartY = curr.y + (v1y / len1) * r;
    const pEndX = curr.x + (v2x / len2) * r;
    const pEndY = curr.y + (v2y / len2) * r;

    if (i === 0) {
      commands.push(`M ${pStartX.toFixed(1)} ${pStartY.toFixed(1)}`);
    } else {
      commands.push(`L ${pStartX.toFixed(1)} ${pStartY.toFixed(1)}`);
    }
    commands.push(`Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${pEndX.toFixed(1)} ${pEndY.toFixed(1)}`);
  }
  commands.push('Z');
  return commands.join(' ');
}

/**
 * Build a smooth Catmull-Rom closed loop (ideal for Moscow's circular Кольцевая Line 5 and БКЛ Line 11).
 */
export function buildSmoothLoopPath(points: Point[]): string {
  const n = points.length;
  if (n < 3) return polylineToRoundedSvgPath(points, 20, true);

  const tension = 0.22;
  const cmds: string[] = [`M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`];

  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    cmds.push(
      `C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
    );
  }
  cmds.push('Z');
  return cmds.join(' ');
}

/**
 * Build a closed SVG path supporting per-vertex cubic Bezier handles AND Figma-style Corner Radius.
 * Vertices with Bezier handles use exact cubic Bezier segments; vertices without handles
 * apply independent corner rounding (`cornerRadius`) without being affected when other vertices use Bezier!
 */
export function buildBezierPolygonPath(
  points: Point[],
  bezierHandles?: Array<BezierHandlePair | undefined>,
  cornerRadius = 0
): string {
  const n = points.length;
  if (n < 2) return '';
  if (n === 2) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)} Z`;
  }

  const r = Math.max(0, cornerRadius || 0);

  // Precompute entry/exit corner points for every vertex
  const entries: Point[] = [];
  const exits: Point[] = [];
  const isRoundedCorner: boolean[] = [];

  for (let i = 0; i < n; i++) {
    const curr = points[i];
    const h = bezierHandles?.[i];
    const hasBezier = Boolean(h?.in || h?.out);
    if (hasBezier || r <= 0.5) {
      entries.push(curr);
      exits.push(curr);
      isRoundedCorner.push(false);
      continue;
    }
    const prev = points[(i - 1 + n) % n];
    const next = points[(i + 1) % n];
    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);
    if (len1 < 1 || len2 < 1) {
      entries.push(curr);
      exits.push(curr);
      isRoundedCorner.push(false);
      continue;
    }
    const d = Math.min(r, len1 * 0.45, len2 * 0.45);
    entries.push({
      x: curr.x + (v1x / len1) * d,
      y: curr.y + (v1y / len1) * d,
    });
    exits.push({
      x: curr.x + (v2x / len2) * d,
      y: curr.y + (v2y / len2) * d,
    });
    isRoundedCorner.push(true);
  }

  const cmds: string[] = [`M ${exits[0].x.toFixed(1)} ${exits[0].y.toFixed(1)}`];

  for (let i = 0; i < n; i++) {
    const nextIdx = (i + 1) % n;
    const startPt = exits[i];
    const endPt = entries[nextIdx];
    const hOut = bezierHandles?.[i]?.out;
    const hIn = bezierHandles?.[nextIdx]?.in;

    if (!hOut && !hIn) {
      cmds.push(`L ${endPt.x.toFixed(1)} ${endPt.y.toFixed(1)}`);
    } else {
      const cp1 = hOut ?? startPt;
      const cp2 = hIn ?? endPt;
      cmds.push(
        `C ${cp1.x.toFixed(1)} ${cp1.y.toFixed(1)}, ${cp2.x.toFixed(1)} ${cp2.y.toFixed(1)}, ${endPt.x.toFixed(1)} ${endPt.y.toFixed(1)}`
      );
    }

    if (isRoundedCorner[nextIdx]) {
      const corner = points[nextIdx];
      const nextExit = exits[nextIdx];
      cmds.push(
        `Q ${corner.x.toFixed(1)} ${corner.y.toFixed(1)}, ${nextExit.x.toFixed(1)} ${nextExit.y.toFixed(1)}`
      );
    }
  }

  cmds.push('Z');
  return cmds.join(' ');
}

/**
 * Build an open smooth spline (e.g. for rivers).
 */
export function buildSmoothRiverPath(points: Point[]): string {
  if (points.length < 2) return '';
  if (points.length === 2) return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;

  const cmds: string[] = [`M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    cmds.push(
      `C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
    );
  }
  return cmds.join(' ');
}

/**
 * Build a smooth curve passing strictly through every station center,
 * with tension controlled by `cornerRadius` (0 = crisp straight segments, >0 = gentle clamped curves without overshoot/waves).
 */
function buildTensionSplinePath(points: Point[], cornerRadius: number, isLoop: boolean): string {
  const n = points.length;
  if (n < 2) return '';
  if (n === 2 || cornerRadius <= 0.5) {
    const cmds = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
    if (isLoop) cmds.push('Z');
    return cmds.join(' ');
  }

  // Smooth tension proportional to cornerRadius (default 24px -> ~0.16, max 60px -> ~0.34)
  const tension = Math.min(0.35, (cornerRadius / 24) * 0.16);
  const cmds: string[] = [`M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`];
  const segCount = isLoop ? n : n - 1;

  for (let i = 0; i < segCount; i++) {
    const p0 = isLoop ? points[(i - 1 + n) % n] : points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = isLoop ? points[(i + 1) % n] : points[i + 1];
    const p3 = isLoop ? points[(i + 2) % n] : points[Math.min(n - 1, i + 2)];

    const segDx = p2.x - p1.x;
    const segDy = p2.y - p1.y;
    const segLen = Math.hypot(segDx, segDy);
    if (segLen < 0.5) {
      cmds.push(`L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`);
      continue;
    }

    // Clamp handle lengths to 38% of segment length so straight runs never wave or overshoot
    const maxHandle = segLen * 0.38;

    let h1x = (p2.x - p0.x) * tension;
    let h1y = (p2.y - p0.y) * tension;
    const h1Len = Math.hypot(h1x, h1y);
    if (h1Len > maxHandle && h1Len > 1e-4) {
      h1x = (h1x / h1Len) * maxHandle;
      h1y = (h1y / h1Len) * maxHandle;
    }

    let h2x = (p3.x - p1.x) * tension;
    let h2y = (p3.y - p1.y) * tension;
    const h2Len = Math.hypot(h2x, h2y);
    if (h2Len > maxHandle && h2Len > 1e-4) {
      h2x = (h2x / h2Len) * maxHandle;
      h2y = (h2y / h2Len) * maxHandle;
    }

    const cp1x = p1.x + h1x;
    const cp1y = p1.y + h1y;
    const cp2x = p2.x - h2x;
    const cp2y = p2.y - h2y;

    cmds.push(
      `C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
    );
  }
  if (isLoop) cmds.push('Z');
  return cmds.join(' ');
}

/**
 * Compute the SVG path for a MetroLine.
 * - Passes STRICTLY through every station center.
 * - `cornerRadius` smoothly bends turns (0 = crisp straight lines, >0 = graceful clamped curves).
 */
export function buildLinePath(
  line: MetroLine,
  stations: Record<string, MetroStation>,
  cornerRadius: number,
  curveMode: 'octolinear' | 'straight' | 'organic' = 'octolinear'
): string {
  const pts = line.stationIds
    .map((id) => stations[id])
    .filter((s): s is MetroStation => Boolean(s))
    .map((s) => ({ x: s.x, y: s.y }));

  if (pts.length < 2) return '';

  if (line.isLoop && (line.loopShape === 'circle' || curveMode === 'organic') && pts.length >= 4) {
    return buildSmoothLoopPath(pts);
  }

  if (curveMode === 'organic') {
    return buildSmoothRiverPath(pts);
  }

  // Hybrid path when a line has explicit bend waypoints on specific segments:
  // - Untouched station-to-station segments keep the EXACT smooth tension spline curves!
  // - Segments with explicit bend waypoints draw crisp rounded Q-corners at each bend point,
  //   so editing one bend NEVER flattens or resets rounding on the rest of the line.
  if (
    curveMode === 'octolinear' &&
    line.segmentWaypoints &&
    Object.keys(line.segmentWaypoints).length > 0
  ) {
    const validIds = line.stationIds.filter((id) => Boolean(stations[id]));
    const n = validIds.length;
    if (n < 2) return '';
    const isLoop = Boolean(line.isLoop);
    const segCount = isLoop ? n : n - 1;
    const tension = cornerRadius > 0.5 ? Math.min(0.35, (cornerRadius / 24) * 0.16) : 0;
    const bendRadius = cornerRadius > 0 ? Math.max(cornerRadius * 1.5, 28) : 0;

    const first = stations[validIds[0]];
    const cmds: string[] = [`M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`];

    for (let i = 0; i < segCount; i++) {
      const aId = validIds[i];
      const bId = validIds[(i + 1) % n];
      const a = stations[aId];
      const b = stations[bId];
      const bends = line.segmentWaypoints[`${aId}->${bId}`];

      if (bends && bends.length > 0) {
        const subPts: Point[] = [{ x: a.x, y: a.y }, ...bends, { x: b.x, y: b.y }];
        for (let k = 1; k < subPts.length - 1; k++) {
          const prev = subPts[k - 1];
          const curr = subPts[k];
          const next = subPts[k + 1];
          const v1x = prev.x - curr.x;
          const v1y = prev.y - curr.y;
          const v2x = next.x - curr.x;
          const v2y = next.y - curr.y;
          const len1 = Math.hypot(v1x, v1y);
          const len2 = Math.hypot(v2x, v2y);
          if (bendRadius <= 0.5 || len1 < 0.5 || len2 < 0.5) {
            cmds.push(`L ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`);
          } else {
            const r = Math.min(bendRadius, len1 * 0.45, len2 * 0.45);
            const sx = curr.x + (v1x / len1) * r;
            const sy = curr.y + (v1y / len1) * r;
            const ex = curr.x + (v2x / len2) * r;
            const ey = curr.y + (v2y / len2) * r;
            cmds.push(`L ${sx.toFixed(1)} ${sy.toFixed(1)}`);
            cmds.push(`Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`);
          }
        }
        cmds.push(`L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
      } else if (tension <= 0) {
        cmds.push(`L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
      } else {
        // Same clamped tension spline as buildTensionSplinePath
        const p0Id = isLoop ? validIds[(i - 1 + n) % n] : validIds[Math.max(0, i - 1)];
        const p3Id = isLoop ? validIds[(i + 2) % n] : validIds[Math.min(n - 1, i + 2)];
        const prevBends = line.segmentWaypoints[`${p0Id}->${aId}`];
        const nextBends = line.segmentWaypoints[`${bId}->${p3Id}`];
        const p0 = prevBends && prevBends.length > 0 ? prevBends[prevBends.length - 1] : stations[p0Id];
        const p3 = nextBends && nextBends.length > 0 ? nextBends[0] : stations[p3Id];

        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (segLen < 0.5) {
          cmds.push(`L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
          continue;
        }
        const maxHandle = segLen * 0.38;
        let h1x = (b.x - p0.x) * tension;
        let h1y = (b.y - p0.y) * tension;
        const h1Len = Math.hypot(h1x, h1y);
        if (h1Len > maxHandle && h1Len > 1e-4) {
          h1x = (h1x / h1Len) * maxHandle;
          h1y = (h1y / h1Len) * maxHandle;
        }
        let h2x = (p3.x - a.x) * tension;
        let h2y = (p3.y - a.y) * tension;
        const h2Len = Math.hypot(h2x, h2y);
        if (h2Len > maxHandle && h2Len > 1e-4) {
          h2x = (h2x / h2Len) * maxHandle;
          h2y = (h2y / h2Len) * maxHandle;
        }
        cmds.push(
          `C ${(a.x + h1x).toFixed(1)} ${(a.y + h1y).toFixed(1)}, ${(b.x - h2x).toFixed(1)} ${(b.y - h2y).toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
        );
      }
    }
    if (isLoop) cmds.push('Z');
    return cmds.join(' ');
  }

  return buildTensionSplinePath(pts, cornerRadius, Boolean(line.isLoop));
}

/**
 * Compute local tangent unit vector at station `stationId` along `line`.
 */
export function getStationTangent(
  line: MetroLine,
  stationId: string,
  stations: Record<string, MetroStation>
): Point {
  const idx = line.stationIds.indexOf(stationId);
  if (idx === -1) return { x: 1, y: 0 };
  const n = line.stationIds.length;
  if (n < 2) return { x: 1, y: 0 };

  let prev: MetroStation | undefined;
  let next: MetroStation | undefined;

  if (line.isLoop) {
    prev = stations[line.stationIds[(idx - 1 + n) % n]];
    next = stations[line.stationIds[(idx + 1) % n]];
  } else {
    prev = idx > 0 ? stations[line.stationIds[idx - 1]] : stations[line.stationIds[idx]];
    next = idx < n - 1 ? stations[line.stationIds[idx + 1]] : stations[line.stationIds[idx]];
  }

  if (!prev || !next) return { x: 1, y: 0 };
  const dx = next.x - prev.x;
  const dy = next.y - prev.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

/**
 * Convert a legacy 8-way LabelPosition into a 0–360° compass angle
 * (0° = top / 12 o'clock, 90° = right, 180° = bottom, 270° = left, clockwise).
 */
export function labelPositionToAngle(pos: LabelPosition): number {
  switch (pos) {
    case 'top': return 0;
    case 'top-right': return 45;
    case 'right': return 90;
    case 'bottom-right': return 135;
    case 'bottom': return 180;
    case 'bottom-left': return 225;
    case 'left': return 270;
    case 'top-left': return 315;
  }
}

/** Convert compass degrees (0° = top, clockwise) to SVG radians (0 = right). */
function compassToRad(deg: number): number {
  return ((deg - 90) * Math.PI) / 180;
}

/**
 * Get the effective 0–360° compass label angle for a station.
 */
export function getStationLabelAngle(station: Pick<MetroStation, 'labelAngle' | 'labelPosition'>): number {
  if (typeof station.labelAngle === 'number' && !Number.isNaN(station.labelAngle)) {
    if (station.labelAngle === 360) return 360;
    return ((station.labelAngle % 360) + 360) % 360;
  }
  return labelPositionToAngle(station.labelPosition);
}

/**
 * Compute a unit vector pointing from a station toward its compass label angle (0° = top).
 */
export function labelPositionVector(pos: LabelPosition, angleOverride?: number): Point {
  const deg = typeof angleOverride === 'number' ? angleOverride : labelPositionToAngle(pos);
  const rad = compassToRad(deg);
  return { x: Math.cos(rad), y: Math.sin(rad) };
}

/**
 * Compute strictly perpendicular tick vector for a station along a line,
 * oriented toward the side where the station label sits.
 */
export function getStationTickNormal(
  line: MetroLine,
  station: MetroStation,
  stations: Record<string, MetroStation>
): Point {
  const t = getStationTangent(line, station.id, stations);
  const n1 = { x: -t.y, y: t.x };
  const n2 = { x: t.y, y: -t.x };
  const lv = labelPositionVector(station.labelPosition, station.labelAngle);

  const dot1 = n1.x * lv.x + n1.y * lv.y;
  const dot2 = n2.x * lv.x + n2.y * lv.y;
  return dot1 >= dot2 ? n1 : n2;
}

/**
 * Compute terminal line badge position using optional custom compass angle (0° = top) & distance (px).
 */
export function getTerminalBadgePosition(
  endpoint: Point,
  neighbor: Point,
  customAngle?: number,
  customDistance?: number,
  defaultDistance = 26
): Point {
  const dist =
    typeof customDistance === 'number' && !Number.isNaN(customDistance)
      ? customDistance
      : defaultDistance;
  if (typeof customAngle === 'number' && !Number.isNaN(customAngle)) {
    const rad = compassToRad(customAngle);
    return {
      x: endpoint.x + Math.cos(rad) * dist,
      y: endpoint.y + Math.sin(rad) * dist,
    };
  }
  const dx = endpoint.x - neighbor.x;
  const dy = endpoint.y - neighbor.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    x: endpoint.x + (dx / len) * dist,
    y: endpoint.y + (dy / len) * dist,
  };
}

/**
 * Compute smooth, continuous 360° orbital label placement ("satellite around a planet").
 * 0° = top, 90° = right, 180° = bottom, 270° = left.
 * Always uses `textAnchor = 'middle'` so there is ZERO jumping at any degree.
 */
export function getLabelLayout(
  pos: LabelPosition,
  offset: number,
  angleOverride?: number,
  estTextWidth = 68,
  estTextHeight = 14
): { dx: number; dy: number; textAnchor: 'start' | 'middle' | 'end' } {
  const deg =
    (((typeof angleOverride === 'number' ? angleOverride : labelPositionToAngle(pos)) % 360) +
      360) %
    360;
  const rad = compassToRad(deg);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const halfW = estTextWidth / 2;
  const halfH = estTextHeight / 2;

  const dx = cos * (offset + halfW);
  const dy = sin * (offset + halfH) + 3.5;

  return { dx, dy, textAnchor: 'middle' };
}
