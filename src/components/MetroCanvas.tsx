import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BezierHandlePair,
  EditorTool,
  LabelLanguagePref,
  MetroLine,
  MetroMapData,
  MetroStation,
  MultiSelectItem,
  Point,
  Selection,
} from '../types/metro';
import { MetroTheme } from '../themes/themes';
import {
  buildBezierPolygonPath,
  buildLinePath,
  buildSmoothRiverPath,
  getLabelLayout,
  getStationTangent,
  getStationTickNormal,
  getTerminalBadgePosition,
  octolinearSegment,
  polylineToRoundedSvgPath,
  snapToGrid,
} from '../utils/geometry';
import { Maximize2, Minus, Plus } from 'lucide-react';
import { UI_TEXT, UiLang } from '../utils/i18n';
import { STATION_PICTOGRAMS } from '../data/stationPictograms';
import {
  NATIVE_BADGE_PRESETS,
  NATIVE_LINE_TYPE_PRESETS,
  NATIVE_MARKER_PRESETS,
  NATIVE_STATUS_PRESETS,
} from '../data/stylePresets';
import { assetUrl } from '../utils/assetUrl';
import { getZoneTypes, resolveShapeStyle } from '../utils/zoneTypes';
import { parseCssDeclarations, parseLineCss } from '../utils/cssStyle';

interface MetroCanvasProps {
  map: MetroMapData;
  theme: MetroTheme;
  readOnly?: boolean;
  tool: EditorTool;
  activeLineId: string | null;
  selection: Selection;
  multiSelection?: MultiSelectItem[];
  focusPoint?: { x: number; y: number; seq: number } | null;
  transferSourceId: string | null;
  svgRef: React.RefObject<SVGSVGElement>;
  onSelect: (sel: Selection) => void;
  onMultiSelect?: (items: MultiSelectItem[]) => void;
  onMoveMulti?: (dx: number, dy: number, commit?: boolean) => void;
  onMoveStation: (stationId: string, x: number, y: number, commit?: boolean) => void;
  onCanvasDrawClick: (x: number, y: number) => void;
  onStationClick: (stationId: string) => void;
  onLineClick: (lineId: string) => void;
  onUpdateLineWaypoints?: (
    lineId: string,
    segmentWaypoints: Record<string, Point[]>,
    commit?: boolean
  ) => void;
  onToggleTransferLock?: (transferId: string) => void;
  onResizeLegend?: (scale: number) => void;
  onMoveSvgOverlay?: (overlayId: string, x: number, y: number, commit?: boolean) => void;
  onResizeSvgOverlay?: (overlayId: string, width: number, height: number, commit?: boolean) => void;
  onRotateSvgOverlay?: (overlayId: string, rotation: number, commit?: boolean) => void;
  onDeleteSvgOverlay?: (overlayId: string) => void;
  onCreateShape?: (points: Point[]) => void;
  onDeleteShape?: (shapeId: string) => void;
  onUpdateShapePoints?: (shapeId: string, points: Point[], commit?: boolean) => void;
  onUpdateShapeGeometry?: (
    shapeId: string,
    points: Point[],
    bezierHandles?: Array<BezierHandlePair | undefined>,
    commit?: boolean
  ) => void;
  selectedVertices?: { shapeId: string; indices: number[] } | null;
  onSelectedVerticesChange?: (v: { shapeId: string; indices: number[] } | null) => void;
  onFinishDraw?: () => void;
  doneLabel?: string;
  uiLang?: UiLang;
}

export const MetroCanvas: React.FC<MetroCanvasProps> = ({
  map,
  theme,
  readOnly = false,
  tool,
  activeLineId,
  selection,
  multiSelection = [],
  focusPoint = null,
  transferSourceId,
  svgRef,
  onSelect,
  onMultiSelect,
  onMoveMulti,
  onMoveStation,
  onCanvasDrawClick,
  onStationClick,
  onLineClick,
  onUpdateLineWaypoints,
  onToggleTransferLock,
  onResizeLegend,
  onMoveSvgOverlay,
  onResizeSvgOverlay,
  onRotateSvgOverlay,
  onDeleteSvgOverlay,
  onCreateShape,
  onDeleteShape,
  onUpdateShapePoints,
  onUpdateShapeGeometry,
  selectedVertices = null,
  onSelectedVerticesChange,
  onFinishDraw,
  doneLabel = 'Готово',
  uiLang = 'ru',
}) => {
  const t = UI_TEXT[uiLang] ?? UI_TEXT.ru;
  const zoneTypes = useMemo(() => getZoneTypes(map), [map]);
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.88);
  const [pan, setPan] = useState<Point>({ x: 30, y: 16 });
  const [isPanning, setIsPanning] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [panStart, setPanStart] = useState<Point>({ x: 0, y: 0 });
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(
    null
  );
  const [draggingMulti, setDraggingMulti] = useState<{ lastX: number; lastY: number } | null>(null);
  const [draggingStationId, setDraggingStationId] = useState<string | null>(null);
  const [draggingBend, setDraggingBend] = useState<{
    lineId: string;
    segKey: string;
    idx: number;
    anchorA: Point;
    anchorB: Point;
  } | null>(null);
  const [hoveredStationId, setHoveredStationId] = useState<string | null>(null);
  const [hoverPoint, setHoverPoint] = useState<Point | null>(null);
  const [hoveredLegend, setHoveredLegend] = useState(false);
  const [hoveredOverlayId, setHoveredOverlayId] = useState<string | null>(null);
  const [draggingOverlay, setDraggingOverlay] = useState<{
    id: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const [resizingOverlay, setResizingOverlay] = useState<{
    id: string;
    startX: number;
    startY: number;
    startW: number;
    startH: number;
  } | null>(null);
  const [rotatingOverlay, setRotatingOverlay] = useState<{
    id: string;
    cx: number;
    cy: number;
  } | null>(null);
  const [draggingShape, setDraggingShape] = useState<{
    id: string;
    startCanvasX: number;
    startCanvasY: number;
    origPoints: Point[];
    origHandles?: Array<BezierHandlePair | undefined>;
  } | null>(null);
  const [draggingShapeVertex, setDraggingShapeVertex] = useState<{
    id: string;
    vertexIdx: number;
  } | null>(null);
  const [draggingBezierHandle, setDraggingBezierHandle] = useState<{
    id: string;
    vertexIdx: number;
    handle: 'in' | 'out';
  } | null>(null);
  const [resizingShape, setResizingShape] = useState<{
    id: string;
    minX: number;
    minY: number;
    origW: number;
    origH: number;
    origPoints: Point[];
    origHandles?: Array<BezierHandlePair | undefined>;
  } | null>(null);
  const [rotatingShape, setRotatingShape] = useState<{
    id: string;
    cx: number;
    cy: number;
    startAngle: number;
    origPoints: Point[];
    origHandles?: Array<BezierHandlePair | undefined>;
  } | null>(null);
  const [penPoints, setPenPoints] = useState<Point[]>([]);
  const [editingShapeId, setEditingShapeId] = useState<string | null>(null);
  const [showVectorGuide, setShowVectorGuide] = useState(true);
  const selectedVertexIndices =
    selectedVertices && selectedVertices.shapeId === editingShapeId
      ? selectedVertices.indices
      : [];
  const setSelectedVertexIndices = useCallback(
    (updater: number[] | ((prev: number[]) => number[])) => {
      if (!editingShapeId) {
        onSelectedVerticesChange?.(null);
        return;
      }
      const prev =
        selectedVertices && selectedVertices.shapeId === editingShapeId
          ? selectedVertices.indices
          : [];
      const next = typeof updater === 'function' ? updater(prev) : updater;
      onSelectedVerticesChange?.(
        next.length > 0 ? { shapeId: editingShapeId, indices: next } : null
      );
    },
    [editingShapeId, selectedVertices, onSelectedVerticesChange]
  );
  const [draggingVertexGroup, setDraggingVertexGroup] = useState<{
    id: string;
    indices: number[];
    startX: number;
    startY: number;
    origPoints: Point[];
    origHandles?: Array<BezierHandlePair | undefined>;
  } | null>(null);
  const lockStationsForPen = tool === 'pen' || Boolean(editingShapeId);

  const commitShapeGeo = useCallback(
    (
      shapeId: string,
      pts: Point[],
      handles?: Array<BezierHandlePair | undefined>,
      commit = false
    ) => {
      if (onUpdateShapeGeometry) {
        onUpdateShapeGeometry(shapeId, pts, handles, commit);
      } else {
        onUpdateShapePoints?.(shapeId, pts, commit);
      }
    },
    [onUpdateShapeGeometry, onUpdateShapePoints]
  );

  // Exit vertex editing mode on Escape, Enter, or Done button (and double-click empty canvas);
  // Delete/Backspace removes selected vertices in edit mode, OR deletes the whole selected contour outside edit mode
  useEffect(() => {
    if (!editingShapeId) {
      onSelectedVerticesChange?.(null);
    }
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (editingShapeId) {
        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault();
          setEditingShapeId(null);
          onSelectedVerticesChange?.(null);
          return;
        }
        if ((e.key === 'Delete' || e.key === 'Backspace') && selectedVertexIndices.length > 0) {
          const sh = map.underlayShapes?.find((s) => s.id === editingShapeId);
          if (!sh) return;
          const delSet = new Set(selectedVertexIndices);
          if (sh.points.length - delSet.size < 3) return;
          e.preventDefault();
          const nextPts = sh.points.filter((_, idx) => !delSet.has(idx));
          const nextHandles = sh.bezierHandles
            ? sh.bezierHandles.filter((_, idx) => !delSet.has(idx))
            : undefined;
          commitShapeGeo(sh.id, nextPts, nextHandles, true);
          onSelectedVerticesChange?.(null);
        }
        return;
      }

      if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        selection?.type === 'shape' &&
        !readOnly
      ) {
        e.preventDefault();
        onDeleteShape?.(selection.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    editingShapeId,
    selectedVertexIndices,
    map.underlayShapes,
    commitShapeGeo,
    onSelectedVerticesChange,
    selection,
    readOnly,
    onDeleteShape,
  ]);

  // Track Spacebar for optional Figma-style Space+drag panning (in addition to middle-mouse wheel drag)
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') setSpacePressed(true);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  // Auto-focus camera on newly inserted SVG object (or requested point)
  useEffect(() => {
    if (!focusPoint) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nextZoom = Math.max(zoom, 1.15);
    setZoom(nextZoom);
    setPan({
      x: rect.width / 2 - focusPoint.x * nextZoom,
      y: rect.height / 2 - focusPoint.y * nextZoom,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusPoint?.seq]);

  // Clear in-progress pen polygon if user switches away from pen tool
  useEffect(() => {
    if (tool !== 'pen' && penPoints.length > 0) {
      setPenPoints([]);
    }
  }, [tool, penPoints.length]);
  const [resizingLegend, setResizingLegend] = useState<{
    startX: number;
    startY: number;
    startScale: number;
    baseW: number;
    baseH: number;
  } | null>(null);

  const lineWidth = theme.lineWidth * map.settings.lineWidthScale;
  const canvasBg = map.settings.canvasBg || theme.background;
  const cornerRadius = theme.cornerRadius * map.settings.cornerRadiusScale;

  // Map stationId -> visible lines passing through it
  const stationLinesMap = useMemo(() => {
    const result: Record<string, MetroLine[]> = {};
    for (const line of map.lines) {
      if (!line.visible) continue;
      for (const sid of line.stationIds) {
        if (!result[sid]) result[sid] = [];
        if (!result[sid].some((l) => l.id === line.id)) {
          result[sid].push(line);
        }
      }
    }
    return result;
  }, [map.lines]);

  // Set of stationIds belonging to any transfer hub
  const transferStationSet = useMemo(() => {
    const set = new Set<string>();
    for (const tr of map.transfers) {
      for (const sid of tr.stationIds) set.add(sid);
    }
    return set;
  }, [map.transfers]);

  // Suppress duplicate labels when multiple stations in the same transfer hub share the exact same name
  const hiddenDuplicateLabelSet = useMemo(() => {
    const hidden = new Set<string>();
    for (const tr of map.transfers) {
      const seenNames = new Set<string>();
      for (const sid of tr.stationIds) {
        const st = map.stations[sid];
        if (!st) continue;
        const key = st.name.trim().toLowerCase();
        if (seenNames.has(key)) {
          hidden.add(sid);
        } else {
          seenNames.add(key);
        }
      }
    }
    return hidden;
  }, [map.transfers, map.stations]);

  // Unified Moscow 2026 same-name transfer rings (only when stations are actually clustered <= 26px apart)
  // Also builds `renderStations` snapping merged hubs to their shared ring center so every line hits exact center!
  const moscow2026Data = useMemo(() => {
    const mergedStationIds = new Set<string>();
    const mergedRings: Array<{
      id: string;
      x: number;
      y: number;
      colors: string[];
      stationIds: string[];
    }> = [];
    const renderStations: Record<string, MetroStation> = { ...map.stations };

    if (theme.transferStyle === 'spb-split') {
      // Snap every transfer hub's stations to their shared centroid so both lines intersect DEAD CENTER inside the split circle!
      for (const tr of map.transfers) {
        if (tr.type === 'walking') continue;
        const pts = tr.stationIds
          .map((id) => map.stations[id])
          .filter((s): s is MetroStation => Boolean(s));
        if (pts.length < 2) continue;
        const cx = Math.round(pts.reduce((acc, s) => acc + s.x, 0) / pts.length);
        const cy = Math.round(pts.reduce((acc, s) => acc + s.y, 0) / pts.length);
        for (const st of pts) {
          renderStations[st.id] = { ...st, x: cx, y: cy };
        }
      }
      return { mergedStationIds, mergedRings, renderStations };
    }

    if (theme.transferStyle !== 'moscow-2026') {
      return { mergedStationIds, mergedRings, renderStations };
    }

    for (const tr of map.transfers) {
      if (tr.type === 'walking') continue;
      const pts = tr.stationIds
        .map((id) => map.stations[id])
        .filter((s): s is MetroStation => Boolean(s));
      if (pts.length < 2) continue;

      const byName = new Map<string, MetroStation[]>();
      for (const st of pts) {
        const key = st.name.trim().toLowerCase();
        const arr = byName.get(key) || [];
        arr.push(st);
        byName.set(key, arr);
      }

      let gIdx = 0;
      for (const grp of byName.values()) {
        if (grp.length < 2) continue;

        // Universal proximity clustering (<= 26px):
        // Any 2+ same-name stations positioned close together (<= 26px) merge into a single gradient ring
        // (works uniformly for Metro+Metro, MCD+MCD as at Belorusskaya, or Metro+MCD as at Vykhino/Nizhegorodskaya!).
        // Separate clusters of the same hub (> 26px apart) remain distinct and connect via gradient or dotted bridge.
        const visited = new Set<number>();
        for (let i = 0; i < grp.length; i++) {
          if (visited.has(i)) continue;
          const cluster: MetroStation[] = [grp[i]];
          visited.add(i);
          let expanded = true;
          while (expanded) {
            expanded = false;
            for (let j = 0; j < grp.length; j++) {
              if (visited.has(j)) continue;
              const closeToCluster = cluster.some(
                (c) => Math.hypot(c.x - grp[j].x, c.y - grp[j].y) <= 26
              );
              if (closeToCluster) {
                cluster.push(grp[j]);
                visited.add(j);
                expanded = true;
              }
            }
          }
          if (cluster.length < 2) continue;

          const gx = cluster.reduce((acc, s) => acc + s.x, 0) / cluster.length;
          const gy = cluster.reduce((acc, s) => acc + s.y, 0) / cluster.length;
          const colors = Array.from(
            new Set(cluster.map((s) => stationLinesMap[s.id]?.[0]?.color || '#64748B'))
          );

          mergedRings.push({
            id: `${tr.id}-g${gIdx++}`,
            x: gx,
            y: gy,
            colors,
            stationIds: cluster.map((s) => s.id),
          });

          for (const s of cluster) {
            mergedStationIds.add(s.id);
            renderStations[s.id] = { ...s, x: gx, y: gy };
          }
        }
      }
    }

    return { mergedStationIds, mergedRings, renderStations };
  }, [theme.transferStyle, map.transfers, map.stations, stationLinesMap]);

  const clientToCanvas = (clientX: number, clientY: number): Point => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextZoom = Math.min(50.0, Math.max(0.15, zoom * factor));
    const ratio = nextZoom / zoom;

    setPan({
      x: mouseX - (mouseX - pan.x) * ratio,
      y: mouseY - (mouseY - pan.y) * ratio,
    });
    setZoom(nextZoom);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    // Figma-style navigation: Pan ONLY with middle mouse button (wheel click) or Space + Left click
    if (e.button === 1 || (e.button === 0 && spacePressed)) {
      e.preventDefault();
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
      return;
    }

    // Left click on empty canvas in Select mode: start Figma-style marquee multi-selection box
    if (e.button === 0 && tool === 'select' && (e.target as Element).getAttribute('data-bg') === 'true') {
      const pt = clientToCanvas(e.clientX, e.clientY);
      setMarquee({ x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
      return;
    }

    if (!readOnly && e.button === 0 && tool === 'draw' && (e.target as Element).getAttribute('data-bg') === 'true') {
      const pt = clientToCanvas(e.clientX, e.clientY);
      const x = map.settings.snapToGrid ? snapToGrid(pt.x, map.gridSize) : Math.round(pt.x);
      const y = map.settings.snapToGrid ? snapToGrid(pt.y, map.gridSize) : Math.round(pt.y);
      onCanvasDrawClick(x, y);
      return;
    }

    if (!readOnly && e.button === 0 && tool === 'pen') {
      const pt = clientToCanvas(e.clientX, e.clientY);
      const x = map.settings.snapToGrid ? snapToGrid(pt.x, map.gridSize) : Math.round(pt.x);
      const y = map.settings.snapToGrid ? snapToGrid(pt.y, map.gridSize) : Math.round(pt.y);
      if (penPoints.length >= 3 && Math.hypot(x - penPoints[0].x, y - penPoints[0].y) <= 16) {
        onCreateShape?.(penPoints);
        setPenPoints([]);
        return;
      }
      setPenPoints((prev) => [...prev, { x, y }]);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
      return;
    }

    if (marquee) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      setMarquee((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null));
      return;
    }

    if (draggingMulti) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      const dx = Math.round(pt.x - draggingMulti.lastX);
      const dy = Math.round(pt.y - draggingMulti.lastY);
      if (dx !== 0 || dy !== 0) {
        onMoveMulti?.(dx, dy, false);
        setDraggingMulti({ lastX: draggingMulti.lastX + dx, lastY: draggingMulti.lastY + dy });
      }
      return;
    }

    if (resizingLegend) {
      const dxLeft = (resizingLegend.startX - e.clientX) / zoom;
      const dyDown = (e.clientY - resizingLegend.startY) / zoom;
      const scaleByW =
        (resizingLegend.baseW * resizingLegend.startScale + dxLeft) / resizingLegend.baseW;
      const scaleByH =
        (resizingLegend.baseH * resizingLegend.startScale + dyDown) / resizingLegend.baseH;
      const nextScale = Math.max(0.45, Math.min(2.6, +((scaleByW + scaleByH) / 2).toFixed(3)));
      onResizeLegend?.(nextScale);
      return;
    }

    if (rotatingOverlay) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      let deg = Math.round((Math.atan2(pt.y - rotatingOverlay.cy, pt.x - rotatingOverlay.cx) * 180) / Math.PI + 90);
      deg = ((deg % 360) + 360) % 360;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      onRotateSvgOverlay?.(rotatingOverlay.id, deg, false);
      return;
    }

    if (resizingOverlay) {
      const dx = (e.clientX - resizingOverlay.startX) / zoom;
      const dy = (e.clientY - resizingOverlay.startY) / zoom;
      const ratio = resizingOverlay.startW / Math.max(1, resizingOverlay.startH);
      const scaleW = (resizingOverlay.startW + dx) / Math.max(1, resizingOverlay.startW);
      const scaleH = (resizingOverlay.startH + dy) / Math.max(1, resizingOverlay.startH);
      const scale = Math.max(0.2, Math.min(8, (scaleW + scaleH) / 2));
      const nextW = Math.max(18, Math.round(resizingOverlay.startW * scale));
      const nextH = Math.max(14, Math.round(nextW / ratio));
      onResizeSvgOverlay?.(resizingOverlay.id, nextW, nextH, false);
      return;
    }

    if (draggingOverlay) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      onMoveSvgOverlay?.(
        draggingOverlay.id,
        Math.round(pt.x - draggingOverlay.offsetX),
        Math.round(pt.y - draggingOverlay.offsetY),
        false
      );
      return;
    }

    if (draggingBezierHandle) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      const sh = map.underlayShapes?.find((s) => s.id === draggingBezierHandle.id);
      if (sh && sh.points[draggingBezierHandle.vertexIdx]) {
        const anchor = sh.points[draggingBezierHandle.vertexIdx];
        const nextHandles: Array<BezierHandlePair | undefined> = sh.points.map((_, i) =>
          sh.bezierHandles?.[i] ? { ...sh.bezierHandles[i] } : undefined
        );
        const cur: BezierHandlePair = { ...(nextHandles[draggingBezierHandle.vertexIdx] || {}) };
        const hp = { x: Math.round(pt.x), y: Math.round(pt.y) };
        if (draggingBezierHandle.handle === 'out') {
          cur.out = hp;
          if (!e.altKey) {
            cur.in = { x: Math.round(2 * anchor.x - hp.x), y: Math.round(2 * anchor.y - hp.y) };
          }
        } else {
          cur.in = hp;
          if (!e.altKey) {
            cur.out = { x: Math.round(2 * anchor.x - hp.x), y: Math.round(2 * anchor.y - hp.y) };
          }
        }
        nextHandles[draggingBezierHandle.vertexIdx] = cur;
        commitShapeGeo(sh.id, sh.points, nextHandles, false);
      }
      return;
    }

    if (draggingVertexGroup) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      const dx = Math.round(pt.x - draggingVertexGroup.startX);
      const dy = Math.round(pt.y - draggingVertexGroup.startY);
      const idxSet = new Set(draggingVertexGroup.indices);
      const nextPts = draggingVertexGroup.origPoints.map((p, i) =>
        idxSet.has(i) ? { x: p.x + dx, y: p.y + dy } : p
      );
      const nextHandles = draggingVertexGroup.origHandles
        ? draggingVertexGroup.origHandles.map((h, i) => {
            if (!h || !idxSet.has(i)) return h;
            return {
              in: h.in ? { x: h.in.x + dx, y: h.in.y + dy } : undefined,
              out: h.out ? { x: h.out.x + dx, y: h.out.y + dy } : undefined,
            };
          })
        : undefined;
      commitShapeGeo(draggingVertexGroup.id, nextPts, nextHandles, false);
      return;
    }

    if (draggingShapeVertex) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      const sh = map.underlayShapes?.find((s) => s.id === draggingShapeVertex.id);
      if (sh) {
        const nextPts = sh.points.map((p, i) =>
          i === draggingShapeVertex.vertexIdx
            ? { x: Math.round(pt.x), y: Math.round(pt.y) }
            : p
        );
        commitShapeGeo(sh.id, nextPts, sh.bezierHandles, false);
      }
      return;
    }

    if (draggingShape) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      const dx = Math.round(pt.x - draggingShape.startCanvasX);
      const dy = Math.round(pt.y - draggingShape.startCanvasY);
      const nextPts = draggingShape.origPoints.map((p) => ({ x: p.x + dx, y: p.y + dy }));
      const nextHandles = draggingShape.origHandles
        ? draggingShape.origHandles.map((h) =>
            h
              ? {
                  in: h.in ? { x: h.in.x + dx, y: h.in.y + dy } : undefined,
                  out: h.out ? { x: h.out.x + dx, y: h.out.y + dy } : undefined,
                }
              : undefined
          )
        : undefined;
      commitShapeGeo(draggingShape.id, nextPts, nextHandles, false);
      return;
    }

    if (resizingShape) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      const scaleX = Math.max(0.15, (pt.x - resizingShape.minX) / Math.max(10, resizingShape.origW));
      const scaleY = Math.max(0.15, (pt.y - resizingShape.minY) / Math.max(10, resizingShape.origH));
      const mapPt = (p: Point) => ({
        x: Math.round(resizingShape.minX + (p.x - resizingShape.minX) * scaleX),
        y: Math.round(resizingShape.minY + (p.y - resizingShape.minY) * scaleY),
      });
      const nextPts = resizingShape.origPoints.map(mapPt);
      const nextHandles = resizingShape.origHandles
        ? resizingShape.origHandles.map((h) =>
            h
              ? {
                  in: h.in ? mapPt(h.in) : undefined,
                  out: h.out ? mapPt(h.out) : undefined,
                }
              : undefined
          )
        : undefined;
      commitShapeGeo(resizingShape.id, nextPts, nextHandles, false);
      return;
    }

    if (rotatingShape) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      let delta =
        Math.atan2(pt.y - rotatingShape.cy, pt.x - rotatingShape.cx) - rotatingShape.startAngle;
      if (e.shiftKey) {
        const step = (15 * Math.PI) / 180;
        delta = Math.round(delta / step) * step;
      }
      const cos = Math.cos(delta);
      const sin = Math.sin(delta);
      const rotPt = (p: Point) => {
        const rx = p.x - rotatingShape.cx;
        const ry = p.y - rotatingShape.cy;
        return {
          x: Math.round(rotatingShape.cx + rx * cos - ry * sin),
          y: Math.round(rotatingShape.cy + rx * sin + ry * cos),
        };
      };
      const nextPts = rotatingShape.origPoints.map(rotPt);
      const nextHandles = rotatingShape.origHandles
        ? rotatingShape.origHandles.map((h) =>
            h
              ? {
                  in: h.in ? rotPt(h.in) : undefined,
                  out: h.out ? rotPt(h.out) : undefined,
                }
              : undefined
          )
        : undefined;
      commitShapeGeo(rotatingShape.id, nextPts, nextHandles, false);
      return;
    }

    const pt = clientToCanvas(e.clientX, e.clientY);
    const sx = map.settings.snapToGrid ? snapToGrid(pt.x, map.gridSize) : Math.round(pt.x);
    const sy = map.settings.snapToGrid ? snapToGrid(pt.y, map.gridSize) : Math.round(pt.y);

    if (draggingBend && onUpdateLineWaypoints) {
      const ln = map.lines.find((l) => l.id === draggingBend.lineId);
      if (ln) {
        let bx = sx;
        let by = sy;
        // Snap cleanly to either endpoint's X or Y for effortless exact 90° elbows when close or holding Shift
        const snapTol = e.shiftKey ? 28 : 10;
        if (Math.abs(bx - draggingBend.anchorA.x) <= snapTol) bx = draggingBend.anchorA.x;
        else if (Math.abs(bx - draggingBend.anchorB.x) <= snapTol) bx = draggingBend.anchorB.x;
        if (Math.abs(by - draggingBend.anchorA.y) <= snapTol) by = draggingBend.anchorA.y;
        else if (Math.abs(by - draggingBend.anchorB.y) <= snapTol) by = draggingBend.anchorB.y;

        const curMap = { ...(ln.segmentWaypoints || {}) };
        const arr = [...(curMap[draggingBend.segKey] || [])];
        arr[draggingBend.idx] = { x: bx, y: by };
        curMap[draggingBend.segKey] = arr;
        onUpdateLineWaypoints(ln.id, curMap, false);
      }
      return;
    }

    if (draggingStationId) {
      onMoveStation(draggingStationId, sx, sy, false);
      return;
    }

    if (tool === 'draw' || tool === 'pen') {
      setHoverPoint({ x: sx, y: sy });
    } else if (hoverPoint) {
      setHoverPoint(null);
    }
  };

  const handleMouseUp = () => {
    if (marquee) {
      const minX = Math.min(marquee.x1, marquee.x2);
      const maxX = Math.max(marquee.x1, marquee.x2);
      const minY = Math.min(marquee.y1, marquee.y2);
      const maxY = Math.max(marquee.y1, marquee.y2);

      // In vertex editing mode: marquee selects contour vertices, empty click NEVER exits edit mode!
      if (editingShapeId) {
        if (maxX - minX > 4 || maxY - minY > 4) {
          const sh = map.underlayShapes?.find((s) => s.id === editingShapeId);
          if (sh) {
            const hits: number[] = [];
            sh.points.forEach((p, idx) => {
              if (p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY) hits.push(idx);
            });
            setSelectedVertexIndices(hits);
          }
        } else {
          setSelectedVertexIndices([]);
        }
        setMarquee(null);
        return;
      }

      if (maxX - minX > 6 || maxY - minY > 6) {
        const picked: MultiSelectItem[] = [];
        for (const st of Object.values(map.stations)) {
          if (st.x >= minX && st.x <= maxX && st.y >= minY && st.y <= maxY) {
            picked.push({ type: 'station', id: st.id });
          }
        }
        for (const ov of map.svgOverlays || []) {
          const cx = ov.x + ov.width / 2;
          const cy = ov.y + ov.height / 2;
          if (cx >= minX && cx <= maxX && cy >= minY && cy <= maxY) {
            picked.push({ type: 'svg', id: ov.id });
          }
        }
        for (const sh of map.underlayShapes || []) {
          if (sh.points.length === 0) continue;
          const cx = sh.points.reduce((a, p) => a + p.x, 0) / sh.points.length;
          const cy = sh.points.reduce((a, p) => a + p.y, 0) / sh.points.length;
          if (cx >= minX && cx <= maxX && cy >= minY && cy <= maxY) {
            picked.push({ type: 'shape', id: sh.id });
          }
        }
        if (picked.length === 1) {
          onMultiSelect?.([]);
          onSelect(picked[0]);
        } else if (picked.length > 1) {
          onSelect(null);
          onMultiSelect?.(picked);
        } else {
          onSelect(null);
          onMultiSelect?.([]);
        }
      } else {
        onSelect(null);
        onMultiSelect?.([]);
      }
      setMarquee(null);
      return;
    }

    if (draggingMulti) {
      onMoveMulti?.(0, 0, true);
      setDraggingMulti(null);
      return;
    }

    if (rotatingOverlay) {
      const ov = map.svgOverlays?.find((o) => o.id === rotatingOverlay.id);
      if (ov) onRotateSvgOverlay?.(ov.id, ov.rotation ?? 0, true);
      setRotatingOverlay(null);
      return;
    }

    if (resizingOverlay) {
      const ov = map.svgOverlays?.find((o) => o.id === resizingOverlay.id);
      if (ov) onResizeSvgOverlay?.(ov.id, ov.width, ov.height, true);
      setResizingOverlay(null);
      return;
    }

    if (draggingOverlay) {
      const ov = map.svgOverlays?.find((o) => o.id === draggingOverlay.id);
      if (ov) onMoveSvgOverlay?.(ov.id, ov.x, ov.y, true);
      setDraggingOverlay(null);
      return;
    }

    if (draggingBezierHandle) {
      const sh = map.underlayShapes?.find((s) => s.id === draggingBezierHandle.id);
      if (sh) commitShapeGeo(sh.id, sh.points, sh.bezierHandles, true);
      setDraggingBezierHandle(null);
      return;
    }

    if (draggingVertexGroup) {
      const sh = map.underlayShapes?.find((s) => s.id === draggingVertexGroup.id);
      if (sh) commitShapeGeo(sh.id, sh.points, sh.bezierHandles, true);
      setDraggingVertexGroup(null);
      return;
    }

    if (draggingShapeVertex) {
      const sh = map.underlayShapes?.find((s) => s.id === draggingShapeVertex.id);
      if (sh) commitShapeGeo(sh.id, sh.points, sh.bezierHandles, true);
      setDraggingShapeVertex(null);
      return;
    }
    if (draggingShape) {
      const sh = map.underlayShapes?.find((s) => s.id === draggingShape.id);
      if (sh) commitShapeGeo(sh.id, sh.points, sh.bezierHandles, true);
      setDraggingShape(null);
      return;
    }
    if (resizingShape) {
      const sh = map.underlayShapes?.find((s) => s.id === resizingShape.id);
      if (sh) commitShapeGeo(sh.id, sh.points, sh.bezierHandles, true);
      setResizingShape(null);
      return;
    }
    if (rotatingShape) {
      const sh = map.underlayShapes?.find((s) => s.id === rotatingShape.id);
      if (sh) commitShapeGeo(sh.id, sh.points, sh.bezierHandles, true);
      setRotatingShape(null);
      return;
    }

    if (resizingLegend) {
      setResizingLegend(null);
      return;
    }
    if (isPanning) setIsPanning(false);
    if (draggingBend && onUpdateLineWaypoints) {
      const ln = map.lines.find((l) => l.id === draggingBend.lineId);
      if (ln && ln.segmentWaypoints) {
        onUpdateLineWaypoints(ln.id, ln.segmentWaypoints, true);
      }
      setDraggingBend(null);
      return;
    }
    if (draggingStationId) {
      const st = map.stations[draggingStationId];
      if (st) onMoveStation(draggingStationId, st.x, st.y, true);
      setDraggingStationId(null);
    }
  };

  const fitToView = useCallback(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const scaleX = (rect.width - 36) / map.canvasWidth;
    const scaleY = (rect.height - 36) / map.canvasHeight;
    const nextZoom = Math.min(1.15, Math.max(0.2, Math.min(scaleX, scaleY)));
    setZoom(nextZoom);
    setPan({
      x: (rect.width - map.canvasWidth * nextZoom) / 2,
      y: (rect.height - map.canvasHeight * nextZoom) / 2,
    });
  }, [map.canvasWidth, map.canvasHeight]);

  // Auto-fit map into viewport on initial load and when switching presets
  useEffect(() => {
    fitToView();
  }, [map.id, fitToView]);

  // Preview path when in Draw mode
  const drawPreviewPath = useMemo(() => {
    if (tool !== 'draw' || !activeLineId || !hoverPoint) return null;
    const line = map.lines.find((l) => l.id === activeLineId);
    if (!line || line.stationIds.length === 0) return null;
    const lastId = line.stationIds[line.stationIds.length - 1];
    const lastSt = map.stations[lastId];
    if (!lastSt) return null;
    const seg = octolinearSegment({ x: lastSt.x, y: lastSt.y }, hoverPoint);
    return {
      d: polylineToRoundedSvgPath(seg, cornerRadius, false),
      color: line.color,
    };
  }, [tool, activeLineId, hoverPoint, map.lines, map.stations, cornerRadius]);

  // Render SVG line badge at endpoint
  const renderSvgLineBadge = (line: MetroLine, x: number, y: number, key: string) => {
    const r = 11;
    const fontSize = line.code.length > 2 ? 9 : line.code.length === 2 ? 10 : 12;
    const presetBadgeDef = line.customBadgeId?.startsWith('preset:')
      ? NATIVE_BADGE_PRESETS.find((b) => b.id === line.customBadgeId?.slice(7))
      : undefined;
    const customBadgeDef =
      line.customBadgeId && !line.customBadgeId.startsWith('preset:')
        ? theme.customBadges?.find((b) => b.id === line.customBadgeId)
        : undefined;
    const resolvedBadgeSvg =
      customBadgeDef?.svg || (presetBadgeDef ? presetBadgeDef.makeSvg() : undefined) || line.badgeSvg;

    const isSpbBadge =
      line.customBadgeId === 'preset:badge-spb' ||
      (!line.customBadgeId && !line.badgeSvg && theme.transferStyle === 'spb-split');

    if (isSpbBadge) {
      const codeStr = line.code;
      const bw = codeStr.length > 1 ? 42 : 36;
      const bh = 22;
      return (
        <g key={key} transform={`translate(${x}, ${y})`}>
          <rect x={-bw / 2} y={-bh / 2} width={bw} height={bh} rx={2.5} fill={line.color} />
          <path
            d="M -12.6 5.8 C -15.0 1.4 -14.2 -4.6 -9.4 -6.4 L -6.0 3.8 L -2.6 -6.4 C 2.2 -4.6 3.0 1.4 0.6 5.8 L -1.8 5.8 C 0.2 2.2 -0.1 -2.0 -3.2 -3.6 L -5.3 5.8 L -6.7 5.8 L -8.8 -3.6 C -11.9 -2.0 -12.2 2.2 -10.2 5.8 Z"
            transform={`translate(${codeStr.length > 1 ? -3 : -1}, 0.2)`}
            fill={line.textColor || '#FFFFFF'}
          />
          <text
            x={codeStr.length > 1 ? 10 : 9.5}
            y={5.3}
            textAnchor="middle"
            fontFamily={theme.fontFamily}
            fontSize={codeStr.length > 1 ? 12 : 14.5}
            fontWeight={800}
            fill={line.textColor || '#FFFFFF'}
          >
            {codeStr}
          </text>
        </g>
      );
    }

    if (line.customBadgeId === 'preset:badge-pill') {
      const bw = Math.max(28, line.code.length * 8 + 14);
      const bh = 20;
      return (
        <g key={key} transform={`translate(${x}, ${y})`}>
          <rect x={-bw / 2} y={-bh / 2} width={bw} height={bh} rx={bh / 2} fill={line.color} />
          <text
            y={fontSize * 0.35}
            textAnchor="middle"
            fontFamily={theme.fontFamily}
            fontSize={fontSize}
            fontWeight={700}
            fill={line.textColor || '#FFFFFF'}
          >
            {line.code}
          </text>
        </g>
      );
    }

    if (resolvedBadgeSvg && resolvedBadgeSvg.trim().includes('<svg')) {
      const tintedBadgeSvg = resolvedBadgeSvg.replace(/currentColor/gi, line.color);
      return (
        <g key={key} transform={`translate(${x}, ${y})`}>
          <image
            href={`data:image/svg+xml;utf8,${encodeURIComponent(tintedBadgeSvg)}`}
            x={-12}
            y={-12}
            width={24}
            height={24}
            preserveAspectRatio="xMidYMid meet"
          />
          <text
            y={fontSize * 0.35}
            textAnchor="middle"
            fontFamily={theme.fontFamily}
            fontSize={fontSize}
            fontWeight={700}
            fill={line.textColor || '#FFFFFF'}
          >
            {line.code}
          </text>
        </g>
      );
    }

    if (line.badgeStyle === 'ring') {
      return (
        <g key={key} transform={`translate(${x}, ${y})`}>
          <circle r={r} fill="#FFFFFF" stroke={line.color} strokeWidth={2.5} />
          <text
            y={fontSize * 0.35}
            textAnchor="middle"
            fill="#141414"
            fontSize={fontSize}
            fontWeight={700}
            fontFamily={theme.fontFamily}
          >
            {line.code}
          </text>
        </g>
      );
    }

    if (line.badgeStyle === 'parallelogram') {
      return (
        <g key={key} transform={`translate(${x}, ${y})`}>
          <polygon
            points="-12,-9 15,-9 12,9 -15,9"
            fill={line.color}
          />
          <text
            y={fontSize * 0.35}
            textAnchor="middle"
            fill={line.textColor || '#FFFFFF'}
            fontSize={fontSize}
            fontWeight={700}
            fontFamily={theme.fontFamily}
          >
            {line.code}
          </text>
        </g>
      );
    }

    if (line.badgeStyle === 'rounded') {
      return (
        <g key={key} transform={`translate(${x}, ${y})`}>
          <rect x={-12} y={-9.5} width={24} height={19} rx={4.5} fill={line.color} />
          <text
            y={fontSize * 0.35}
            textAnchor="middle"
            fill={line.textColor || '#FFFFFF'}
            fontSize={fontSize}
            fontWeight={700}
            fontFamily={theme.fontFamily}
          >
            {line.code}
          </text>
        </g>
      );
    }

    return (
      <g key={key} transform={`translate(${x}, ${y})`}>
        <circle r={r} fill={line.color} />
        <text
          y={fontSize * 0.36}
          textAnchor="middle"
          fill={line.textColor || '#FFFFFF'}
          fontSize={fontSize}
          fontWeight={700}
          fontFamily={theme.fontFamily}
        >
          {line.code}
        </text>
      </g>
    );
  };

  const hintText = useMemo(() => {
    if (editingShapeId) {
      return uiLang === 'ru' ? 'Редактирование контура' : 'Editing contour';
    }
    if (tool === 'draw') {
      const line = map.lines.find((l) => l.id === activeLineId);
      return line ? `${line.code} ${line.name} — ${t.hintDraw}` : t.hintDrawSelectLine;
    }
    if (tool === 'transfer') {
      return transferSourceId ? t.hintTransferSecond : t.hintTransferFirst;
    }
    if (tool === 'erase') {
      return t.hintErase;
    }
    if (tool === 'pen') {
      return uiLang === 'ru'
        ? penPoints.length >= 3
          ? 'Перо: кликните по первой точке или нажмите «Готово», чтобы замкнуть контур (парк / зона)'
          : 'Перо: кликайте по холсту, чтобы поставить вершины контура (минимум 3 точки)'
        : penPoints.length >= 3
        ? 'Pen: click the first point or Done to close the polygon (park / zone)'
        : 'Pen: click canvas to place contour vertices (min 3 points)';
    }
    return null;
  }, [tool, activeLineId, map.lines, transferSourceId, t, uiLang, penPoints.length, editingShapeId]);

  const cursorStyle =
    isPanning
      ? 'grabbing'
      : tool === 'draw' || tool === 'pen'
      ? 'crosshair'
      : tool === 'erase'
      ? 'not-allowed'
      : 'default';

  return (
    <div
      ref={containerRef}
      className="canvas-viewport"
      style={{
        background: theme.isDark ? theme.canvasSurface : 'var(--ui-bg)',
        cursor: cursorStyle,
      }}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {hintText && (
        <div
          className="canvas-hint"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding:
              Boolean(editingShapeId) ||
              (tool === 'draw' && onFinishDraw) ||
              (tool === 'pen' && penPoints.length >= 3)
                ? '4px 4px 4px 14px'
                : undefined,
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <span>{hintText}</span>
          {(Boolean(editingShapeId) ||
            (tool === 'draw' && onFinishDraw) ||
            (tool === 'pen' && penPoints.length >= 3)) && (
            <button
              type="button"
              className="btn"
              style={{
                height: 26,
                padding: '0 12px',
                borderRadius: 999,
                fontSize: 11.5,
                fontWeight: 600,
                background: '#FFFFFF',
                color: '#14181F',
                borderColor: '#FFFFFF',
                cursor: 'pointer',
              }}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                if (editingShapeId) {
                  setEditingShapeId(null);
                } else if (tool === 'pen' && penPoints.length >= 3) {
                  onCreateShape?.(penPoints);
                  setPenPoints([]);
                } else {
                  onFinishDraw?.();
                }
              }}
            >
              {doneLabel}
            </button>
          )}
        </div>
      )}

      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
          width: map.canvasWidth,
          height: map.canvasHeight,
          boxShadow: theme.isDark
            ? '0 12px 48px rgba(0,0,0,0.55)'
            : '0 8px 36px rgba(15,23,42,0.09)',
          borderRadius: 6,
          overflow: 'hidden',
        }}
      >
        <svg
          ref={svgRef}
          width={map.canvasWidth}
          height={map.canvasHeight}
          viewBox={`0 0 ${map.canvasWidth} ${map.canvasHeight}`}
          style={{ display: 'block', background: canvasBg }}
        >
          <defs>
            <pattern
              id="metro-grid-pattern"
              width={map.gridSize}
              height={map.gridSize}
              patternUnits="userSpaceOnUse"
            >
              <path
                d={`M ${map.gridSize} 0 L 0 0 0 ${map.gridSize}`}
                fill="none"
                stroke={theme.gridColor}
                strokeWidth="1"
              />
            </pattern>
            <pattern
              id="metro-grid-major"
              width={map.gridSize * 5}
              height={map.gridSize * 5}
              patternUnits="userSpaceOnUse"
            >
              <rect width={map.gridSize * 5} height={map.gridSize * 5} fill="url(#metro-grid-pattern)" />
              <path
                d={`M ${map.gridSize * 5} 0 L 0 0 0 ${map.gridSize * 5}`}
                fill="none"
                stroke={theme.gridMajorColor}
                strokeWidth="1"
              />
            </pattern>
            {/* Saint Petersburg glossy radial gradients per line + closed state */}
            {map.lines.map((ln) => (
              <radialGradient
                key={`spb-grad-${ln.id}`}
                id={`spb-dot-${ln.id}`}
                cx="42%"
                cy="38%"
                r="60%"
                fx="40%"
                fy="36%"
              >
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
                <stop offset="34%" stopColor="#FFFFFF" stopOpacity="0.62" />
                <stop offset="76%" stopColor={ln.color} stopOpacity="0.98" />
                <stop offset="100%" stopColor={ln.color} stopOpacity="1" />
              </radialGradient>
            ))}
            <radialGradient id="spb-dot-closed" cx="42%" cy="38%" r="60%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#94A3B8" />
            </radialGradient>
          </defs>

          {/* Background rect (double-click exits vertex edit mode) */}
          <rect
            data-bg="true"
            x={0}
            y={0}
            width={map.canvasWidth}
            height={map.canvasHeight}
            fill={canvasBg}
            onDoubleClick={() => {
              if (editingShapeId) {
                setEditingShapeId(null);
                onSelectedVerticesChange?.(null);
              }
            }}
          />

          {/* Optional Reference Map Underlay (for visual comparison / tracing) */}
          {map.settings.showReferenceOverlay && map.referenceImage && (
            <image
              data-export-ignore="true"
              href={assetUrl(map.referenceImage)}
              x={0}
              y={0}
              width={map.canvasWidth}
              height={map.canvasHeight}
              preserveAspectRatio="xMidYMid meet"
              opacity={map.settings.referenceOpacity ?? 0.35}
              pointerEvents="none"
            />
          )}

          {/* Grid (ignored on export if hidden, or kept subtle if shown) */}
          {map.settings.showGrid && (
            <rect
              data-bg="true"
              data-export-ignore="true"
              x={0}
              y={0}
              width={map.canvasWidth}
              height={map.canvasHeight}
              fill="url(#metro-grid-major)"
              onDoubleClick={() => {
                if (editingShapeId) {
                  setEditingShapeId(null);
                  onSelectedVerticesChange?.(null);
                }
              }}
            />
          )}

          {/* Topographic Geographic Graticule (Lat / Lng grid lines + degree labels) */}
          {map.settings.layoutMode === 'geo' &&
            map.settings.showGeoCoords !== false &&
            (() => {
              const geoPts = Object.values(map.stations).filter(
                (s) => s.geo && Number.isFinite(s.geo.lat) && Number.isFinite(s.geo.lng)
              );
              if (geoPts.length < 2) return null;

              // Linear least-squares fit: x = ax * lng + bx, y = ay * lat + by
              const n = geoPts.length;
              const meanLng = geoPts.reduce((a, s) => a + s.geo!.lng, 0) / n;
              const meanLat = geoPts.reduce((a, s) => a + s.geo!.lat, 0) / n;
              const meanX = geoPts.reduce((a, s) => a + s.x, 0) / n;
              const meanY = geoPts.reduce((a, s) => a + s.y, 0) / n;

              let numX = 0, denX = 0, numY = 0, denY = 0;
              for (const s of geoPts) {
                const dlng = s.geo!.lng - meanLng;
                const dlat = s.geo!.lat - meanLat;
                numX += dlng * (s.x - meanX);
                denX += dlng * dlng;
                numY += dlat * (s.y - meanY);
                denY += dlat * dlat;
              }
              if (denX < 1e-8 || denY < 1e-8) return null;
              const ax = numX / denX;
              const bx = meanX - ax * meanLng;
              const ay = numY / denY;
              const by = meanY - ay * meanLat;

              const lngMin = (0 - bx) / ax;
              const lngMax = (map.canvasWidth - bx) / ax;
              const latTop = (0 - by) / ay;
              const latBot = (map.canvasHeight - by) / ay;

              const density = Math.max(3, Math.min(14, map.settings.geoGridDensity ?? 6));
              const pickStep = (span: number) => {
                const raw = Math.abs(span) / density;
                const steps = [0.002, 0.005, 0.01, 0.02, 0.025, 0.05, 0.1, 0.2, 0.5, 1];
                return steps.find((st) => st >= raw) || 1;
              };

              const lngStep = pickStep(lngMax - lngMin);
              const latStep = pickStep(latTop - latBot);

              const lngLines: Array<{ val: number; x: number }> = [];
              const startLng = Math.ceil(Math.min(lngMin, lngMax) / lngStep) * lngStep;
              const endLng = Math.max(lngMin, lngMax);
              for (let v = startLng; v <= endLng; v += lngStep) {
                const x = ax * v + bx;
                if (x > 40 && x < map.canvasWidth - 30) lngLines.push({ val: v, x });
              }

              const latLines: Array<{ val: number; y: number }> = [];
              const startLat = Math.ceil(Math.min(latTop, latBot) / latStep) * latStep;
              const endLat = Math.max(latTop, latBot);
              for (let v = startLat; v <= endLat; v += latStep) {
                const y = ay * v + by;
                if (y > 40 && y < map.canvasHeight - 25) latLines.push({ val: v, y });
              }

              const fmtDeg = (v: number, pos: string, neg: string, step: number) => {
                const dec = step < 0.01 ? 3 : step < 0.1 ? 2 : 1;
                return `${Math.abs(v).toFixed(dec)}°${v >= 0 ? pos : neg}`;
              };

              const strokeCol = theme.isDark
                ? 'rgba(148, 163, 184, 0.16)'
                : 'rgba(15, 23, 42, 0.09)';
              const textCol = theme.isDark ? '#94A3B8' : '#64748B';

              return (
                <g pointerEvents="none" data-geo-graticule="true">
                  {lngLines.map((l, idx) => (
                    <g key={`lng-${idx}`}>
                      <line
                        x1={l.x}
                        y1={0}
                        x2={l.x}
                        y2={map.canvasHeight}
                        stroke={strokeCol}
                        strokeWidth={1}
                        strokeDasharray="4 4"
                      />
                      <text
                        x={l.x + 4}
                        y={14}
                        fontSize={9.5}
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        fill={textCol}
                      >
                        {fmtDeg(l.val, 'E', 'W', lngStep)}
                      </text>
                    </g>
                  ))}
                  {latLines.map((l, idx) => (
                    <g key={`lat-${idx}`}>
                      <line
                        x1={0}
                        y1={l.y}
                        x2={map.canvasWidth}
                        y2={l.y}
                        stroke={strokeCol}
                        strokeWidth={1}
                        strokeDasharray="4 4"
                      />
                      <text
                        x={6}
                        y={l.y - 4}
                        fontSize={9.5}
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        fill={textCol}
                      >
                        {fmtDeg(l.val, 'N', 'S', latStep)}
                      </text>
                    </g>
                  ))}
                </g>
              );
            })()}

          {/* River Layer */}
          {/* Underlay Custom Shapes (Parks, Lakes, Zones drawn with Pen tool) */}
          {map.underlayShapes && map.underlayShapes.length > 0 && (
            <g pointerEvents={tool === 'pen' ? 'none' : undefined}>
              {map.underlayShapes.map((shape) => {
                if (shape.points.length < 3) return null;
                const st = resolveShapeStyle(shape, zoneTypes);
                const shapeCornerRadius = shape.cornerRadius ?? (shape.smooth ? 16 : 0);
                const d = buildBezierPolygonPath(shape.points, shape.bezierHandles, shapeCornerRadius);
                const cloneHandles = () =>
                  shape.bezierHandles
                    ? shape.bezierHandles.map((h) =>
                        h
                          ? {
                              in: h.in ? { ...h.in } : undefined,
                              out: h.out ? { ...h.out } : undefined,
                            }
                          : undefined
                      )
                    : undefined;
                const isMulti = multiSelection.some((m) => m.type === 'shape' && m.id === shape.id);
                const isSel = (selection?.type === 'shape' && selection.id === shape.id) || isMulti;

                const xs = shape.points.map((p) => p.x);
                const ys = shape.points.map((p) => p.y);
                const minX = Math.min(...xs);
                const maxX = Math.max(...xs);
                const minY = Math.min(...ys);
                const maxY = Math.max(...ys);
                const bw = Math.max(10, maxX - minX);
                const bh = Math.max(10, maxY - minY);
                const cx = (minX + maxX) / 2;
                const cy = (minY + maxY) / 2;

                const isEditingVertices = editingShapeId === shape.id;
                const customStyleObj = parseCssDeclarations(st.customCss);

                return (
                  <g key={shape.id}>
                    {shape.customSvg && shape.customSvg.trim().includes('<svg') ? (
                      <image
                        href={`data:image/svg+xml;utf8,${encodeURIComponent(shape.customSvg)}`}
                        x={minX}
                        y={minY}
                        width={bw}
                        height={bh}
                        opacity={st.opacity}
                        style={{ ...customStyleObj, cursor: tool === 'select' ? 'move' : undefined }}
                        onDoubleClick={(e) => {
                          if (tool !== 'select') return;
                          e.stopPropagation();
                          onSelect({ type: 'shape', id: shape.id });
                          setEditingShapeId(shape.id);
                        }}
                        onMouseDown={(e) => {
                          if (tool !== 'select' || e.button !== 0 || spacePressed) return;
                          e.stopPropagation();
                          onMultiSelect?.([]);
                          onSelect({ type: 'shape', id: shape.id });
                          const pt = clientToCanvas(e.clientX, e.clientY);
                          setDraggingShape({
                            id: shape.id,
                            startCanvasX: pt.x,
                            startCanvasY: pt.y,
                            origPoints: shape.points.map((p) => ({ ...p })),
                            origHandles: cloneHandles(),
                          });
                        }}
                      />
                    ) : (
                      <path
                        d={d}
                        fill={st.fill}
                        fillOpacity={st.opacity}
                        stroke={isSel ? '#E42313' : st.stroke || 'none'}
                        strokeWidth={isSel ? 2 : st.strokeWidth}
                        strokeDasharray={isSel ? '6 4' : undefined}
                        style={{ ...customStyleObj, cursor: tool === 'select' ? 'move' : undefined }}
                        onDoubleClick={(e) => {
                          if (tool !== 'select') return;
                          e.stopPropagation();
                          onMultiSelect?.([]);
                          onSelect({ type: 'shape', id: shape.id });
                          setEditingShapeId(shape.id);
                        }}
                        onMouseDown={(e) => {
                          if (tool !== 'select' || e.button !== 0 || spacePressed) return;
                          e.stopPropagation();
                          if (e.shiftKey && onMultiSelect) {
                            const exists = multiSelection.some(
                              (m) => m.type === 'shape' && m.id === shape.id
                            );
                            const base =
                              multiSelection.length > 0
                                ? multiSelection
                                : selection &&
                                  (selection.type === 'station' ||
                                    selection.type === 'svg' ||
                                    selection.type === 'shape')
                                ? [selection]
                                : [];
                            const next = exists
                              ? base.filter((m) => !(m.type === 'shape' && m.id === shape.id))
                              : [...base, { type: 'shape' as const, id: shape.id }];
                            onSelect(null);
                            onMultiSelect(next);
                            return;
                          }
                          if (isMulti && multiSelection.length >= 2) {
                            const pt = clientToCanvas(e.clientX, e.clientY);
                            setDraggingMulti({ lastX: pt.x, lastY: pt.y });
                            return;
                          }
                          onMultiSelect?.([]);
                          onSelect({ type: 'shape', id: shape.id });
                          if (isEditingVertices) return;
                          const pt = clientToCanvas(e.clientX, e.clientY);
                          setDraggingShape({
                            id: shape.id,
                            startCanvasX: pt.x,
                            startCanvasY: pt.y,
                            origPoints: shape.points.map((p) => ({ ...p })),
                            origHandles: cloneHandles(),
                          });
                        }}
                      />
                    )}

                    {/* Transform box (single click) or Vertex Editor (double click) */}
                    {selection?.type === 'shape' && selection.id === shape.id && (
                      <g data-export-ignore="true">
                        {!isEditingVertices && (
                          <>
                            <rect
                              x={minX}
                              y={minY}
                              width={bw}
                              height={bh}
                              fill="none"
                              stroke="#E42313"
                              strokeWidth={1}
                              strokeDasharray="3 3"
                              pointerEvents="none"
                            />
                            {/* Top rotation handle */}
                            <line
                              x1={cx}
                              y1={minY}
                              x2={cx}
                              y2={minY - 22}
                              stroke="#E42313"
                              strokeWidth={1.2}
                              pointerEvents="none"
                            />
                            <circle
                              cx={cx}
                              cy={minY - 22}
                              r={6}
                              fill="#FFFFFF"
                              stroke="#E42313"
                              strokeWidth={1.8}
                              style={{ cursor: 'grab' }}
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                const pt = clientToCanvas(e.clientX, e.clientY);
                                setRotatingShape({
                                  id: shape.id,
                                  cx,
                                  cy,
                                  startAngle: Math.atan2(pt.y - cy, pt.x - cx),
                                  origPoints: shape.points.map((p) => ({ ...p })),
                                  origHandles: cloneHandles(),
                                });
                              }}
                            />
                            {/* Bottom-right resize handle */}
                            <rect
                              x={maxX - 5}
                              y={maxY - 5}
                              width={10}
                              height={10}
                              rx={2}
                              fill="#FFFFFF"
                              stroke="#E42313"
                              strokeWidth={1.8}
                              style={{ cursor: 'nwse-resize' }}
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                setResizingShape({
                                  id: shape.id,
                                  minX,
                                  minY,
                                  origW: bw,
                                  origH: bh,
                                  origPoints: shape.points.map((p) => ({ ...p })),
                                  origHandles: cloneHandles(),
                                });
                              }}
                            />
                          </>
                        )}
                        {/* Full Vector Editor: edge midpoint inserters + cubic Bezier handles + anchor vertices */}
                        {isEditingVertices && (
                          <>
                            {/* Segment midpoint "+" inserters */}
                            {shape.points.map((pt, vIdx) => {
                              const nextPt = shape.points[(vIdx + 1) % shape.points.length];
                              const mx = (pt.x + nextPt.x) / 2;
                              const my = (pt.y + nextPt.y) / 2;
                              if (Math.hypot(nextPt.x - pt.x, nextPt.y - pt.y) < 26) return null;
                              return (
                                <g
                                  key={`mid-${vIdx}`}
                                  transform={`translate(${mx}, ${my})`}
                                  style={{ cursor: 'copy' }}
                                  onMouseDown={(e) => {
                                    e.stopPropagation();
                                    const insertIdx = vIdx + 1;
                                    const nextPts = [
                                      ...shape.points.slice(0, insertIdx),
                                      { x: Math.round(mx), y: Math.round(my) },
                                      ...shape.points.slice(insertIdx),
                                    ];
                                    const nextHandles = shape.bezierHandles
                                      ? [
                                          ...shape.bezierHandles.slice(0, insertIdx),
                                          undefined,
                                          ...shape.bezierHandles.slice(insertIdx),
                                        ]
                                      : undefined;
                                    commitShapeGeo(shape.id, nextPts, nextHandles, true);
                                    setSelectedVertexIndices([insertIdx]);
                                  }}
                                >
                                  <circle
                                    r={4.2}
                                    fill="#FFFFFF"
                                    stroke="#94A3B8"
                                    strokeWidth={1.2}
                                  />
                                  <path
                                    d="M -2 0 L 2 0 M 0 -2 L 0 2"
                                    stroke="#64748B"
                                    strokeWidth={1.1}
                                  />
                                </g>
                              );
                            })}

                            {/* Cubic Bezier handles & tangent arms (shown immediately for selected vertex or any vertex with Bezier handles!) */}
                            {shape.points.map((pt, vIdx) => {
                              const vSel = selectedVertexIndices.includes(vIdx);
                              const existingH = shape.bezierHandles?.[vIdx];
                              let h: BezierHandlePair | undefined = existingH;
                              let anchorPt: Point = pt;

                              if (!h && vSel) {
                                const n = shape.points.length;
                                const prevPt = shape.points[(vIdx - 1 + n) % n];
                                const nextPt = shape.points[(vIdx + 1) % n];
                                if (shapeCornerRadius > 0.5) {
                                  // Place virtual anchor & tangents directly on the visible rounded Q-arc
                                  // so starting a Bezier drag NEVER jumps or changes the contour size!
                                  const v1x = prevPt.x - pt.x;
                                  const v1y = prevPt.y - pt.y;
                                  const v2x = nextPt.x - pt.x;
                                  const v2y = nextPt.y - pt.y;
                                  const len1 = Math.hypot(v1x, v1y) || 1;
                                  const len2 = Math.hypot(v2x, v2y) || 1;
                                  const d = Math.min(shapeCornerRadius, len1 * 0.45, len2 * 0.45);
                                  const entry = {
                                    x: pt.x + (v1x / len1) * d,
                                    y: pt.y + (v1y / len1) * d,
                                  };
                                  const exit = {
                                    x: pt.x + (v2x / len2) * d,
                                    y: pt.y + (v2y / len2) * d,
                                  };
                                  anchorPt = {
                                    x: Math.round(0.25 * entry.x + 0.5 * pt.x + 0.25 * exit.x),
                                    y: Math.round(0.25 * entry.y + 0.5 * pt.y + 0.25 * exit.y),
                                  };
                                  h = {
                                    in: {
                                      x: Math.round((entry.x + pt.x) / 2),
                                      y: Math.round((entry.y + pt.y) / 2),
                                    },
                                    out: {
                                      x: Math.round((pt.x + exit.x) / 2),
                                      y: Math.round((pt.y + exit.y) / 2),
                                    },
                                  };
                                } else {
                                  const tx = (nextPt.x - prevPt.x) * 0.2;
                                  const ty = (nextPt.y - prevPt.y) * 0.2;
                                  h = {
                                    in: { x: Math.round(pt.x - tx), y: Math.round(pt.y - ty) },
                                    out: { x: Math.round(pt.x + tx), y: Math.round(pt.y + ty) },
                                  };
                                }
                              }
                              if (!h) return null;
                              const seedHandleAndDrag = (which: 'in' | 'out') => (e: React.MouseEvent) => {
                                e.stopPropagation();
                                if (!existingH && h) {
                                  const nextPts = shape.points.map((p, i) =>
                                    i === vIdx ? { ...anchorPt } : p
                                  );
                                  const nextHandles: Array<BezierHandlePair | undefined> =
                                    shape.points.map((_, i) =>
                                      shape.bezierHandles?.[i]
                                        ? { ...shape.bezierHandles[i] }
                                        : undefined
                                    );
                                  nextHandles[vIdx] = {
                                    in: h.in ? { ...h.in } : undefined,
                                    out: h.out ? { ...h.out } : undefined,
                                  };
                                  commitShapeGeo(shape.id, nextPts, nextHandles, false);
                                }
                                setDraggingBezierHandle({
                                  id: shape.id,
                                  vertexIdx: vIdx,
                                  handle: which,
                                });
                              };
                              return (
                                <g key={`bez-${vIdx}`}>
                                  {h.in && (
                                    <>
                                      <line
                                        x1={anchorPt.x}
                                        y1={anchorPt.y}
                                        x2={h.in.x}
                                        y2={h.in.y}
                                        stroke="#2563EB"
                                        strokeWidth={1.3}
                                        strokeDasharray="2.5 2"
                                        pointerEvents="none"
                                      />
                                      <circle
                                        cx={h.in.x}
                                        cy={h.in.y}
                                        r={4.8}
                                        fill="#FFFFFF"
                                        stroke="#2563EB"
                                        strokeWidth={1.9}
                                        style={{ cursor: 'grab' }}
                                        onMouseDown={seedHandleAndDrag('in')}
                                      />
                                    </>
                                  )}
                                  {h.out && (
                                    <>
                                      <line
                                        x1={anchorPt.x}
                                        y1={anchorPt.y}
                                        x2={h.out.x}
                                        y2={h.out.y}
                                        stroke="#2563EB"
                                        strokeWidth={1.3}
                                        strokeDasharray="2.5 2"
                                        pointerEvents="none"
                                      />
                                      <circle
                                        cx={h.out.x}
                                        cy={h.out.y}
                                        r={4.8}
                                        fill="#2563EB"
                                        stroke="#FFFFFF"
                                        strokeWidth={1.5}
                                        style={{ cursor: 'grab' }}
                                        onMouseDown={seedHandleAndDrag('out')}
                                      />
                                    </>
                                  )}
                                </g>
                              );
                            })}

                            {/* Anchor vertices (always sit strictly on the visible contour, even on rounded corners!) */}
                            {shape.points.map((pt, vIdx) => {
                              const vSel = selectedVertexIndices.includes(vIdx);
                              const hasBezier = Boolean(
                                shape.bezierHandles?.[vIdx]?.in || shape.bezierHandles?.[vIdx]?.out
                              );
                              let visPt: Point = pt;
                              if (!hasBezier && shapeCornerRadius > 0.5) {
                                const n = shape.points.length;
                                const prevPt = shape.points[(vIdx - 1 + n) % n];
                                const nextPt = shape.points[(vIdx + 1) % n];
                                const v1x = prevPt.x - pt.x;
                                const v1y = prevPt.y - pt.y;
                                const v2x = nextPt.x - pt.x;
                                const v2y = nextPt.y - pt.y;
                                const len1 = Math.hypot(v1x, v1y) || 1;
                                const len2 = Math.hypot(v2x, v2y) || 1;
                                const d = Math.min(shapeCornerRadius, len1 * 0.45, len2 * 0.45);
                                const entryX = pt.x + (v1x / len1) * d;
                                const entryY = pt.y + (v1y / len1) * d;
                                const exitX = pt.x + (v2x / len2) * d;
                                const exitY = pt.y + (v2y / len2) * d;
                                visPt = {
                                  x: 0.25 * entryX + 0.5 * pt.x + 0.25 * exitX,
                                  y: 0.25 * entryY + 0.5 * pt.y + 0.25 * exitY,
                                };
                              }
                              return (
                                <circle
                                  key={vIdx}
                                  cx={visPt.x}
                                  cy={visPt.y}
                                  r={vSel ? 6.5 : 5.5}
                                  fill={vSel ? '#E42313' : hasBezier ? '#EFF6FF' : '#FFFFFF'}
                                  stroke={vSel ? '#FFFFFF' : hasBezier ? '#2563EB' : '#E42313'}
                                  strokeWidth={2}
                                  style={{ cursor: 'move' }}
                                  onDoubleClick={(e) => {
                                    e.stopPropagation();
                                    const n = shape.points.length;
                                    const prevPt = shape.points[(vIdx - 1 + n) % n];
                                    const nextPt = shape.points[(vIdx + 1) % n];
                                    const nextHandles: Array<BezierHandlePair | undefined> =
                                      shape.points.map((_, i) =>
                                        shape.bezierHandles?.[i]
                                          ? { ...shape.bezierHandles[i] }
                                          : undefined
                                      );
                                    if (hasBezier) {
                                      nextHandles[vIdx] = undefined;
                                    } else {
                                      const tx = (nextPt.x - prevPt.x) * 0.22;
                                      const ty = (nextPt.y - prevPt.y) * 0.22;
                                      nextHandles[vIdx] = {
                                        in: { x: Math.round(pt.x - tx), y: Math.round(pt.y - ty) },
                                        out: { x: Math.round(pt.x + tx), y: Math.round(pt.y + ty) },
                                      };
                                    }
                                    commitShapeGeo(shape.id, shape.points, nextHandles, true);
                                  }}
                                  onMouseDown={(e) => {
                                    e.stopPropagation();
                                    if (e.shiftKey) {
                                      setSelectedVertexIndices((prev) =>
                                        prev.includes(vIdx)
                                          ? prev.filter((i) => i !== vIdx)
                                          : [...prev, vIdx]
                                      );
                                      return;
                                    }
                                    const activeIndices = vSel
                                      ? selectedVertexIndices
                                      : [vIdx];
                                    if (!vSel) setSelectedVertexIndices([vIdx]);
                                    const cpt = clientToCanvas(e.clientX, e.clientY);
                                    setDraggingVertexGroup({
                                      id: shape.id,
                                      indices: activeIndices,
                                      startX: cpt.x,
                                      startY: cpt.y,
                                      origPoints: shape.points.map((p) => ({ ...p })),
                                      origHandles: cloneHandles(),
                                    });
                                  }}
                                />
                              );
                            })}
                          </>
                        )}
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* In-progress Pen Tool Polygon Preview */}
          {tool === 'pen' && penPoints.length > 0 && (
            <g pointerEvents="none" data-export-ignore="true">
              <polyline
                points={[...penPoints, ...(hoverPoint ? [hoverPoint] : [])]
                  .map((p) => `${p.x},${p.y}`)
                  .join(' ')}
                fill="rgba(163, 217, 119, 0.24)"
                stroke="#E42313"
                strokeWidth={2}
                strokeDasharray="5 4"
              />
              {penPoints.map((pt, idx) => (
                <circle
                  key={idx}
                  cx={pt.x}
                  cy={pt.y}
                  r={idx === 0 && penPoints.length >= 3 ? 6 : 4}
                  fill={idx === 0 ? '#E42313' : '#FFFFFF'}
                  stroke="#E42313"
                  strokeWidth={2}
                />
              ))}
            </g>
          )}

          {map.settings.showRiver &&
            map.rivers.map((river) => (
              <g key={river.id} pointerEvents="none">
                <path
                  d={buildSmoothRiverPath(river.points)}
                  fill="none"
                  stroke={theme.riverColor}
                  strokeWidth={theme.riverWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            ))}

          {/* Map Title Block (with official city metro SVG logo if present) */}
          <g transform="translate(28, 36)" pointerEvents="none">
            {map.cityLogo && (
              <image
                href={assetUrl(map.cityLogo)}
                x={0}
                y={-22}
                width={32}
                height={32}
                preserveAspectRatio="xMidYMid meet"
              />
            )}
            <g transform={map.cityLogo ? 'translate(42, 0)' : undefined}>
              <text
                fontFamily={theme.fontFamily}
                fontSize={22}
                fontWeight={700}
                fill={theme.labelColor}
              >
                {map.title}
              </text>
              {map.subtitle && (
                <text
                  y={18}
                  fontFamily={theme.fontFamily}
                  fontSize={12}
                  fontWeight={400}
                  fill={theme.labelEnColor}
                >
                  {map.subtitle}
                </text>
              )}
            </g>
          </g>

          {/* Lines Layer (includes non-transfer station ticks in proper per-line z-order!) */}
          <g pointerEvents={lockStationsForPen ? 'none' : undefined}>
            {map.lines.map((line) => {
              if (!line.visible || line.stationIds.length < 2) return null;
              const lm = map.settings.layoutMode;
              const curveMode: 'octolinear' | 'straight' | 'organic' =
                lm === 'organic'
                  ? 'organic'
                  : lm === 'geo' || lm === 'concentric'
                  ? 'straight'
                  : 'octolinear';
              const d = buildLinePath(line, moscow2026Data.renderStations, cornerRadius, curveMode);
              const isSelected = selection?.type === 'line' && selection.id === line.id;
              const isDashed = line.status !== 'active';
              const presetLtDef = line.customLineTypeId?.startsWith('preset:')
                ? NATIVE_LINE_TYPE_PRESETS.find((lt) => lt.id === line.customLineTypeId?.slice(7))
                : undefined;
              const customLtDef =
                line.customLineTypeId && !line.customLineTypeId.startsWith('preset:')
                  ? theme.customLineTypes?.find((lt) => lt.id === line.customLineTypeId)
                  : undefined;
              const presetStatusDef = line.customStatusId?.startsWith('preset:')
                ? NATIVE_STATUS_PRESETS.find((st) => st.id === line.customStatusId?.slice(7))
                : undefined;
              const customStatusDef =
                line.customStatusId && !line.customStatusId.startsWith('preset:')
                  ? theme.customStationStatuses?.find((st) => st.id === line.customStatusId)
                  : undefined;
              const effectiveLineType = customLtDef?.baseType ?? presetLtDef?.baseType ?? line.lineType;
              const isRailDouble = effectiveLineType === 'mck' || effectiveLineType === 'mcd';

              return (
                <g
                  key={line.id}
                  style={{ cursor: 'pointer' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onLineClick(line.id);
                  }}
                >
                  {/* Selection halo */}
                  {isSelected && (
                    <path
                      data-export-ignore="true"
                      d={d}
                      fill="none"
                      stroke={line.color}
                      strokeOpacity={0.25}
                      strokeWidth={lineWidth + 10}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {/* Wide hit target */}
                  <path
                    data-export-ignore="true"
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={Math.max(18, lineWidth + 10)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Main colored stroke (butt cap for non-loop tick styles so T-bar closes line cleanly!) */}
                  {(() => {
                    // Authentic mosmetro.ru 2026: MCC (МЦК) and MCD (МЦД) are slightly thinner than metro (~5.5px vs 7px)
                    // and both render as two thin parallel colored rails with empty background inside (no railway ties!)
                    const railOuterWidth = Math.max(4.6, lineWidth * 0.8);
                    const railEdge = Math.max(1.35, lineWidth * 0.21);
                    const railInnerWidth = Math.max(1.8, railOuterWidth - railEdge * 2);
                    const combinedCss = [
                      presetLtDef ? presetLtDef.makeCss(line.color, lineWidth) : undefined,
                      customLtDef?.css,
                      presetStatusDef ? presetStatusDef.makeCss() : undefined,
                      customStatusDef?.css,
                      line.customCss,
                    ]
                      .filter(Boolean)
                      .join('\n');
                    const parsedLineCss = parseLineCss(combinedCss);
                    // Scale custom CSS strokeWidth with lineWidthScale so the theme/map line-width slider affects ALL lines!
                    const effectiveLineStyle = { ...parsedLineCss.style };
                    if (effectiveLineStyle.strokeWidth !== undefined) {
                      const rawW = parseFloat(String(effectiveLineStyle.strokeWidth));
                      if (Number.isFinite(rawW) && rawW > 0) {
                        effectiveLineStyle.strokeWidth = `${+(rawW * map.settings.lineWidthScale).toFixed(2)}px`;
                      }
                    }
                    const showInnerStripe =
                      (isRailDouble || Boolean(parsedLineCss.innerStripeStroke)) && !isDashed;
                    return (
                      <>
                        <path
                          d={d}
                          fill="none"
                          stroke={line.color}
                          strokeWidth={isRailDouble ? railOuterWidth : lineWidth}
                          strokeLinecap={
                            !line.isLoop &&
                            (theme.stationMarkerStyle === 'moscow-tick' ||
                              theme.stationMarkerStyle === 'london-tick')
                              ? 'butt'
                              : 'round'
                          }
                          strokeLinejoin="round"
                          strokeDasharray={isDashed ? '8 6' : undefined}
                          opacity={line.status === 'closed' ? 0.55 : 1}
                          style={effectiveLineStyle}
                        />
                        {showInnerStripe && (
                          <path
                            d={d}
                            fill="none"
                            stroke={parsedLineCss.innerStripeStroke || canvasBg}
                            strokeWidth={parsedLineCss.innerStripeWidth ?? railInnerWidth}
                            strokeLinecap={!line.isLoop ? 'butt' : 'round'}
                            strokeLinejoin="round"
                          />
                        )}
                      </>
                    );
                  })()}
                  {/* Render non-transfer station ticks inside their own line layer so upper lines cleanly cover lower ticks */}
                  {(theme.stationMarkerStyle === 'moscow-tick' ||
                    theme.stationMarkerStyle === 'london-tick') &&
                    line.stationIds.map((sid) => {
                      const st = moscow2026Data.renderStations[sid];
                      if (!st) return null;
                      const linesHere = stationLinesMap[sid] || [];
                      const isMulti = linesHere.length > 1 || transferStationSet.has(sid);
                      if (isMulti) return null;
                      const tickNormal = getStationTickNormal(
                        line,
                        st,
                        moscow2026Data.renderStations
                      );
                      const isEnd =
                        !line.isLoop &&
                        (line.stationIds[0] === sid ||
                          line.stationIds[line.stationIds.length - 1] === sid);
                      const showTBar = Boolean(st.isTerminal || isEnd);
                      const stDashed = st.status !== 'active';

                      return showTBar ? (
                        <line
                          key={`tick-${sid}`}
                          x1={st.x - tickNormal.x * 7.5}
                          y1={st.y - tickNormal.y * 7.5}
                          x2={st.x + tickNormal.x * 7.5}
                          y2={st.y + tickNormal.y * 7.5}
                          stroke={line.color}
                          strokeWidth={4.2}
                          strokeLinecap="butt"
                          strokeDasharray={stDashed ? '3 2' : undefined}
                          pointerEvents="none"
                        />
                      ) : (
                        <line
                          key={`tick-${sid}`}
                          x1={st.x}
                          y1={st.y}
                          x2={st.x + tickNormal.x * (lineWidth * 0.95)}
                          y2={st.y + tickNormal.y * (lineWidth * 0.95)}
                          stroke={line.color}
                          strokeWidth={theme.stationMarkerStyle === 'london-tick' ? 3.8 : 4.2}
                          strokeLinecap="butt"
                          strokeDasharray={stDashed ? '2.5 2' : undefined}
                          pointerEvents="none"
                        />
                      );
                    })}
                </g>
              );
            })}
          </g>

          {/* Draw Mode Live Preview */}
          {drawPreviewPath && hoverPoint && (
            <g data-export-ignore="true" pointerEvents="none">
              <path
                d={drawPreviewPath.d}
                fill="none"
                stroke={drawPreviewPath.color}
                strokeWidth={lineWidth}
                strokeOpacity={0.45}
                strokeDasharray="6 6"
                strokeLinecap="round"
              />
              <circle
                cx={hoverPoint.x}
                cy={hoverPoint.y}
                r={6}
                fill={drawPreviewPath.color}
                fillOpacity={0.6}
              />
            </g>
          )}

          {/* Transfer Connectors Layer */}
          <g>
            {map.transfers.map((tr) => {
              const pts = tr.stationIds
                .map((id) => map.stations[id])
                .filter((s): s is MetroStation => Boolean(s));
              if (pts.length < 2) return null;

              if (tr.type === 'walking') {
                const a = pts[0];
                const b = pts[1];
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;
                return (
                  <g key={tr.id}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="#6B8EAE"
                      strokeWidth={3}
                      strokeDasharray="3 4"
                      strokeLinecap="round"
                    />
                    {tr.walkMinutes && (
                      <g transform={`translate(${mx}, ${my})`}>
                        <rect
                          x={-11}
                          y={-8}
                          width={22}
                          height={15}
                          rx={4}
                          fill={canvasBg}
                          stroke="#6B8EAE"
                          strokeWidth={1}
                        />
                        <text
                          y={3}
                          textAnchor="middle"
                          fontSize={9}
                          fontWeight={700}
                          fill="#476A8A"
                          fontFamily={theme.fontFamily}
                        >
                          {tr.walkMinutes}'
                        </text>
                      </g>
                    )}
                  </g>
                );
              }

              // Direct transfer: use explicit links if defined (supports triangles 1-2, 2-3, 1-3!), else consecutive pairs
              const segments: Array<[MetroStation, MetroStation]> = [];
              if (tr.links && tr.links.length > 0) {
                for (const [idA, idB] of tr.links) {
                  const sa = map.stations[idA];
                  const sb = map.stations[idB];
                  if (sa && sb) segments.push([sa, sb]);
                }
              } else {
                for (let i = 0; i < pts.length - 1; i++) {
                  segments.push([pts[i], pts[i + 1]]);
                }
              }
              const isMoscowClassic = theme.transferStyle === 'moscow-rings';
              const isMoscow2026 = theme.transferStyle === 'moscow-2026';
              const isSpbSplit = theme.transferStyle === 'spb-split';

              if (isSpbSplit) {
                // Saint Petersburg signature split-sector interchange circle:
                // Centered on the exact snapped intersection, with ONE unified central radial glow
                // (gradientUnits="userSpaceOnUse") across all wedges — matching official SPb metro maps 1:1.
                const renderPts = pts.map((p) => moscow2026Data.renderStations[p.id] || p);
                const cx = renderPts.reduce((acc, p) => acc + p.x, 0) / renderPts.length;
                const cy = renderPts.reduce((acc, p) => acc + p.y, 0) / renderPts.length;
                const R = Math.max(12.5, lineWidth * 1.45);
                const ordered = [...pts].sort((a, b) => {
                  const ca = stationLinesMap[a.id]?.[0]?.code || '';
                  const cb = stationLinesMap[b.id]?.[0]?.code || '';
                  return ca.localeCompare(cb);
                });
                const n = ordered.length;
                // 2-line: vertical white divider (-90° -> +90°); 3-line: SPb Y-split (180° -> 300° -> 60°)
                const startBase = n === 2 ? Math.PI / 2 : Math.PI;
                const step = (Math.PI * 2) / n;

                return (
                  <g
                    key={tr.id}
                    style={{ cursor: 'pointer' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect({ type: 'transfer', id: tr.id });
                    }}
                  >
                    <defs>
                      {ordered.map((stPt, wi) => {
                        const ln = stationLinesMap[stPt.id]?.[0];
                        const col = ln?.color || '#64748B';
                        return (
                          <radialGradient
                            key={`spb-tr-g-${tr.id}-${wi}`}
                            id={`spb-tr-g-${tr.id}-${wi}`}
                            gradientUnits="userSpaceOnUse"
                            cx={cx}
                            cy={cy}
                            r={R * 1.05}
                          >
                            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
                            <stop offset="28%" stopColor={col} stopOpacity="0.58" />
                            <stop offset="72%" stopColor={col} stopOpacity="0.96" />
                            <stop offset="100%" stopColor={col} stopOpacity="1" />
                          </radialGradient>
                        );
                      })}
                    </defs>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={R + 2.2}
                      fill="#FFFFFF"
                      stroke={selection?.type === 'transfer' && selection.id === tr.id ? '#2563EB' : 'none'}
                      strokeWidth={2}
                    />
                    {ordered.map((stPt, wi) => {
                      const a0 = startBase + wi * step;
                      const a1 = a0 + step;
                      const x0 = cx + Math.cos(a0) * R;
                      const y0 = cy + Math.sin(a0) * R;
                      const x1 = cx + Math.cos(a1) * R;
                      const y1 = cy + Math.sin(a1) * R;
                      const largeArc = step > Math.PI ? 1 : 0;
                      const d = `M ${cx.toFixed(2)} ${cy.toFixed(2)} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${R.toFixed(2)} ${R.toFixed(2)} 0 ${largeArc} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
                      return (
                        <path
                          key={`wedge-${stPt.id}`}
                          d={d}
                          fill={`url(#spb-tr-g-${tr.id}-${wi})`}
                          stroke="#FFFFFF"
                          strokeWidth={1.8}
                          strokeLinejoin="round"
                        />
                      );
                    })}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={R}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={1.6}
                    />
                  </g>
                );
              }

              if (isMoscow2026) {
                // Universal mosmetro.ru 2026 transfer rules:
                // 1) Same-name stations within <= 26px merge into a single gradient ring (regardless of metro/MCD/MCC).
                // 2) Non-merged pairs (> 26px or different names):
                //    - Involving MCC (mck), MCD (mcd), or BKL (11): gray round-dot dashed connector
                //    - Metro <-> Metro: smooth gradient bridge (20% -> 80%, no white outline)
                const drawnEndpoints = new Set<string>();
                return (
                  <g key={tr.id}>
                    {segments.map(([a, b], idx) => {
                      const ra = moscow2026Data.renderStations[a.id] || a;
                      const rb = moscow2026Data.renderStations[b.id] || b;
                      const dx = rb.x - ra.x;
                      const dy = rb.y - ra.y;
                      const dist = Math.hypot(dx, dy);
                      // Stations merged into the SAME ring share identical render coordinates (dist === 0)
                      if (dist < 6) return null;

                      // Deduplicate overlapping connectors between two separate merged rings (e.g. Belorusskaya Metro <-> MCD)
                      const k1 = `${Math.round(ra.x)},${Math.round(ra.y)}`;
                      const k2 = `${Math.round(rb.x)},${Math.round(rb.y)}`;
                      const pairKey = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
                      if (drawnEndpoints.has(pairKey)) return null;
                      drawnEndpoints.add(pairKey);

                      const lineA = stationLinesMap[a.id]?.[0];
                      const lineB = stationLinesMap[b.id]?.[0];
                      const isDotted =
                        (lineA &&
                          (lineA.lineType === 'mck' ||
                            lineA.lineType === 'mcd' ||
                            lineA.code === '11')) ||
                        (lineB &&
                          (lineB.lineType === 'mck' ||
                            lineB.lineType === 'mcd' ||
                            lineB.code === '11'));

                      if (isDotted) {
                        const inset = Math.min(10, dist * 0.24);
                        const ux = dx / dist;
                        const uy = dy / dist;
                        const x1 = ra.x + ux * inset;
                        const y1 = ra.y + uy * inset;
                        const x2 = rb.x - ux * inset;
                        const y2 = rb.y - uy * inset;
                        return (
                          <line
                            key={`dots-${idx}`}
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke={theme.isDark ? '#64748B' : '#C8CDD5'}
                            strokeWidth={3.1}
                            strokeDasharray="0.1 6.2"
                            strokeLinecap="round"
                            pointerEvents="none"
                          />
                        );
                      }

                      // Metro <-> Metro gradient bridge (matches mosmetro.ru SVG: 20% -> 80% linearGradient, no white outline)
                      const colorA = lineA?.color || '#64748B';
                      const colorB = lineB?.color || colorA;
                      const gradId = `m26-tr-grad-${tr.id}-${idx}`;
                      return (
                        <React.Fragment key={`grad-${idx}`}>
                          <defs>
                            <linearGradient
                              id={gradId}
                              gradientUnits="userSpaceOnUse"
                              x1={ra.x}
                              y1={ra.y}
                              x2={rb.x}
                              y2={rb.y}
                            >
                              <stop offset="0%" stopColor={colorA} />
                              <stop offset="20%" stopColor={colorA} />
                              <stop offset="80%" stopColor={colorB} />
                              <stop offset="100%" stopColor={colorB} />
                            </linearGradient>
                          </defs>
                          <line
                            x1={ra.x}
                            y1={ra.y}
                            x2={rb.x}
                            y2={rb.y}
                            stroke={colorA === colorB ? colorA : `url(#${gradId})`}
                            strokeWidth={Math.max(4.5, lineWidth * 0.95)}
                            strokeLinecap="round"
                            pointerEvents="none"
                          />
                        </React.Fragment>
                      );
                    })}
                  </g>
                );
              }

              return (
                <g key={tr.id}>
                  {segments.map(([a, b], idx) => {
                    if (isMoscowClassic) {
                      const colorA = stationLinesMap[a.id]?.[0]?.color || '#64748B';
                      const colorB = stationLinesMap[b.id]?.[0]?.color || colorA;
                      const gradId = `tr-grad-${tr.id}-${idx}`;
                      return (
                        <React.Fragment key={idx}>
                          <defs>
                            <linearGradient
                              id={gradId}
                              gradientUnits="userSpaceOnUse"
                              x1={a.x}
                              y1={a.y}
                              x2={b.x}
                              y2={b.y}
                            >
                              <stop offset="0%" stopColor={colorA} />
                              <stop offset="32%" stopColor={colorA} />
                              <stop offset="68%" stopColor={colorB} />
                              <stop offset="100%" stopColor={colorB} />
                            </linearGradient>
                          </defs>
                          <line
                            x1={a.x}
                            y1={a.y}
                            x2={b.x}
                            y2={b.y}
                            stroke={colorA === colorB ? colorA : `url(#${gradId})`}
                            strokeWidth={Math.max(4.5, lineWidth * 0.9)}
                            strokeLinecap="round"
                          />
                        </React.Fragment>
                      );
                    }
                    return (
                      <React.Fragment key={idx}>
                        <line
                          x1={a.x}
                          y1={a.y}
                          x2={b.x}
                          y2={b.y}
                          stroke={canvasBg}
                          strokeWidth={lineWidth + 7}
                          strokeLinecap="round"
                        />
                        <line
                          x1={a.x}
                          y1={a.y}
                          x2={b.x}
                          y2={b.y}
                          stroke={theme.isDark ? '#E2E8F0' : '#2D3138'}
                          strokeWidth={lineWidth + 2}
                          strokeLinecap="round"
                        />
                        <line
                          x1={a.x}
                          y1={a.y}
                          x2={b.x}
                          y2={b.y}
                          stroke={canvasBg}
                          strokeWidth={lineWidth - 2.5}
                          strokeLinecap="round"
                        />
                      </React.Fragment>
                    );
                  })}
                </g>
              );
            })}
          </g>

          {/* Transfer Preview Line when hovering a target station in Transfer mode */}
          {tool === 'transfer' &&
            transferSourceId &&
            hoveredStationId &&
            hoveredStationId !== transferSourceId &&
            map.stations[transferSourceId] &&
            map.stations[hoveredStationId] && (
              <line
                data-export-ignore="true"
                x1={map.stations[transferSourceId].x}
                y1={map.stations[transferSourceId].y}
                x2={map.stations[hoveredStationId].x}
                y2={map.stations[hoveredStationId].y}
                stroke="#2563EB"
                strokeWidth={3}
                strokeDasharray="5 4"
                strokeLinecap="round"
                pointerEvents="none"
              />
            )}

          {/* Unified Multi-Color Gradient Rings for Moscow 2026 (2, 3, or N colors!) */}
          {moscow2026Data.mergedRings.length > 0 && (
            <g pointerEvents="none">
              {moscow2026Data.mergedRings.map((ring) => {
                const gradId = `tr-ring26-${ring.id}`;
                const radius = ring.colors.length >= 3 ? 11.5 : 10;
                return (
                  <React.Fragment key={ring.id}>
                    <defs>
                      <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                        {ring.colors.map((col, ci) => (
                          <stop
                            key={ci}
                            offset={`${
                              ring.colors.length === 1
                                ? 0
                                : Math.round((ci / (ring.colors.length - 1)) * 100)
                            }%`}
                            stopColor={col}
                          />
                        ))}
                      </linearGradient>
                    </defs>
                    <circle
                      cx={ring.x}
                      cy={ring.y}
                      r={radius}
                      fill={canvasBg}
                      stroke={ring.colors.length === 1 ? ring.colors[0] : `url(#${gradId})`}
                      strokeWidth={4.4}
                    />
                  </React.Fragment>
                );
              })}
            </g>
          )}

          {/* Stations Layer */}
          <g pointerEvents={lockStationsForPen ? 'none' : undefined}>
            {Object.values(map.stations).map((station) => {
              const linesHere = stationLinesMap[station.id] || [];
              if (linesHere.length === 0) return null;
              const primaryLine = linesHere[0];
              const isMultiLine = linesHere.length > 1 || transferStationSet.has(station.id);
              const isMultiSelected = multiSelection.some(
                (m) => m.type === 'station' && m.id === station.id
              );
              const isSelected =
                (selection?.type === 'station' && selection.id === station.id) || isMultiSelected;
              const isTransferSource = transferSourceId === station.id;
              const isDashed = station.status !== 'active';

              const tangent = getStationTangent(primaryLine, station.id, map.stations);
              const tickNormal = getStationTickNormal(primaryLine, station, map.stations);
              const isEndpoint =
                !primaryLine.isLoop &&
                (primaryLine.stationIds[0] === station.id ||
                  primaryLine.stationIds[primaryLine.stationIds.length - 1] === station.id);
              const showTerminalBar = Boolean(station.isTerminal || isEndpoint) && !isMultiLine;

              const activeLangs: LabelLanguagePref[] =
                map.settings.labelLanguages && map.settings.labelLanguages.length > 0
                  ? map.settings.labelLanguages
                  : [
                      { lang: 'ru', enabled: true },
                      { lang: 'en', enabled: Boolean(map.settings.showBilingual) },
                      { lang: 'local', enabled: false },
                    ];
              const labelLines: string[] = [];
              for (const pref of activeLangs) {
                if (!pref.enabled) continue;
                const val =
                  pref.lang === 'ru'
                    ? station.name
                    : pref.lang === 'en'
                    ? station.nameEn
                    : station.nameLocal || '';
                const trimmed = (val || '').trim();
                if (trimmed && !labelLines.some((l) => l.toLowerCase() === trimmed.toLowerCase())) {
                  labelLines.push(trimmed);
                }
              }
              const showLabels = map.settings.showStationLabels !== false;

              const labelOffset =
                typeof station.labelDistance === 'number' && !Number.isNaN(station.labelDistance)
                  ? station.labelDistance
                  : isMultiLine
                  ? 14
                  : 11;
              const primaryLen = (labelLines[0] || station.name || '').length;
              const secondaryLen = labelLines[1] ? labelLines[1].length * (theme.labelEnSize / theme.labelSize) : 0;
              const estTextWidth = Math.max(24, Math.max(primaryLen, secondaryLen) * theme.labelSize * 0.56);
              const estTextHeight =
                theme.labelSize + Math.max(0, labelLines.length - 1) * (theme.labelEnSize * 1.15);
              const { dx, dy, textAnchor } = getLabelLayout(
                station.labelPosition,
                labelOffset,
                station.labelAngle,
                estTextWidth,
                estTextHeight
              );
              const textColor =
                station.status === 'closed' ? theme.closedLabelColor : theme.labelColor;

              // In moscow-2026 style, check if this station is merged into a unified same-name gradient ring
              const isMerged2026Ring = moscow2026Data.mergedStationIds.has(station.id);
              const rs = moscow2026Data.renderStations[station.id] || station;

              return (
                <g
                  key={station.id}
                  style={{ cursor: readOnly ? 'pointer' : tool === 'select' ? 'grab' : 'pointer' }}
                  onMouseEnter={() => setHoveredStationId(station.id)}
                  onMouseLeave={() =>
                    setHoveredStationId((prev) => (prev === station.id ? null : prev))
                  }
                  onMouseDown={(e) => {
                    if (tool === 'pen' || spacePressed) return;
                    e.stopPropagation();
                    if (tool === 'select' && e.button === 0) {
                      if (e.shiftKey && onMultiSelect) {
                        const base =
                          multiSelection.length > 0
                            ? multiSelection
                            : selection &&
                              (selection.type === 'station' ||
                                selection.type === 'svg' ||
                                selection.type === 'shape')
                            ? [selection]
                            : [];
                        const exists = base.some(
                          (m) => m.type === 'station' && m.id === station.id
                        );
                        const next = exists
                          ? base.filter((m) => !(m.type === 'station' && m.id === station.id))
                          : [...base, { type: 'station' as const, id: station.id }];
                        onSelect(null);
                        onMultiSelect(next);
                        return;
                      }
                      if (isMultiSelected && multiSelection.length >= 2) {
                        const pt = clientToCanvas(e.clientX, e.clientY);
                        setDraggingMulti({ lastX: pt.x, lastY: pt.y });
                        return;
                      }
                      onMultiSelect?.([]);
                      onSelect({ type: 'station', id: station.id });
                      if (!readOnly) {
                        setDraggingStationId(station.id);
                      }
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onStationClick(station.id);
                  }}
                >
                  {/* Station Marker Geometry */}
                  {isMerged2026Ring || (isMultiLine && theme.transferStyle === 'spb-split') ? (
                    <circle
                      data-export-ignore="true"
                      cx={rs.x}
                      cy={rs.y}
                      r={12}
                      fill="transparent"
                    />
                  ) : isMultiLine ? (
                    theme.transferStyle === 'london-roundel' ? (
                      <g>
                        <circle
                          cx={rs.x}
                          cy={rs.y}
                          r={8}
                          fill="#FFFFFF"
                          stroke="#141414"
                          strokeWidth={2.6}
                          strokeDasharray={isDashed ? '3 2' : undefined}
                        />
                      </g>
                    ) : (
                      <g>
                        <circle
                          cx={rs.x}
                          cy={rs.y}
                          r={6.8}
                          fill={canvasBg}
                          stroke={primaryLine.color}
                          strokeWidth={3.6}
                          strokeDasharray={isDashed ? '3 2' : undefined}
                        />
                      </g>
                    )
                  ) : (() => {
                    const customMarkerId = primaryLine.customMarkerId || theme.activeCustomMarkerId;
                    const presetMarker = customMarkerId?.startsWith('preset:')
                      ? NATIVE_MARKER_PRESETS.find((pr) => pr.id === customMarkerId.slice(7))
                      : undefined;
                    const customMarker =
                      !presetMarker && customMarkerId
                        ? theme.customMarkers?.find((m) => m.id === customMarkerId)
                        : undefined;
                    const effMarkerStyle =
                      presetMarker?.baseStyle ?? customMarker?.baseStyle ?? theme.stationMarkerStyle;
                    const customMarkerCss = presetMarker
                      ? parseCssDeclarations(presetMarker.makeCss())
                      : customMarker
                      ? parseCssDeclarations(customMarker.css)
                      : undefined;

                    if (effMarkerStyle === 'moscow-tick' || effMarkerStyle === 'london-tick') {
                      return (
                        <circle
                          data-export-ignore="true"
                          cx={rs.x}
                          cy={rs.y}
                          r={10}
                          fill="transparent"
                        />
                      );
                    }
                    if (effMarkerStyle === 'spb-glossy') {
                      const dotR = Math.max(6.8, lineWidth * 0.8);
                      return (
                        <circle
                          cx={rs.x}
                          cy={rs.y}
                          r={dotR}
                          fill={
                            station.status === 'closed'
                              ? 'url(#spb-dot-closed)'
                              : `url(#spb-dot-${primaryLine.id})`
                          }
                          stroke="#FFFFFF"
                          strokeWidth={1.8}
                          strokeDasharray={isDashed ? '3 2' : undefined}
                          style={{ color: primaryLine.color, ...customMarkerCss }}
                        />
                      );
                    }
                    if (effMarkerStyle === 'tokyo-pill') {
                      return (
                        <rect
                          x={rs.x - 5.5}
                          y={rs.y - 5.5}
                          width={11}
                          height={11}
                          rx={3.5}
                          fill={canvasBg}
                          stroke={primaryLine.color}
                          strokeWidth={2.8}
                          strokeDasharray={isDashed ? '3 2' : undefined}
                          transform={`rotate(${(Math.atan2(tangent.y, tangent.x) * 180) / Math.PI}, ${rs.x}, ${rs.y})`}
                          style={{ color: primaryLine.color, ...customMarkerCss }}
                        />
                      );
                    }
                    return (
                      <circle
                        cx={rs.x}
                        cy={rs.y}
                        r={5.2}
                        fill={canvasBg}
                        stroke={primaryLine.color}
                        strokeWidth={2.8}
                        strokeDasharray={isDashed ? '3 2' : undefined}
                        style={{ color: primaryLine.color, ...customMarkerCss }}
                      />
                    );
                  })()}

                  {/* Hover halo rendered ON TOP of station & tick so tool highlight covers everything cleanly */}
                  {hoveredStationId === station.id && !isSelected && !isTransferSource && (
                    <circle
                      data-export-ignore="true"
                      cx={rs.x}
                      cy={rs.y}
                      r={tool === 'erase' || tool === 'transfer' ? 14 : 11}
                      fill={
                        tool === 'erase'
                          ? 'rgba(239, 68, 68, 0.18)'
                          : tool === 'transfer'
                          ? 'rgba(37, 99, 235, 0.18)'
                          : 'rgba(15, 23, 42, 0.08)'
                      }
                      stroke={
                        tool === 'erase'
                          ? '#EF4444'
                          : tool === 'transfer'
                          ? '#2563EB'
                          : 'rgba(15, 23, 42, 0.32)'
                      }
                      strokeWidth={tool === 'erase' || tool === 'transfer' ? 2 : 1.2}
                      strokeDasharray={tool === 'erase' ? '3 2' : undefined}
                      pointerEvents="none"
                    />
                  )}

                  {/* Selection / Transfer-source halo */}
                  {(isSelected || isTransferSource) && (
                    <circle
                      data-export-ignore="true"
                      cx={rs.x}
                      cy={rs.y}
                      r={14}
                      fill="none"
                      stroke={isTransferSource ? '#2563EB' : '#E42313'}
                      strokeWidth={2}
                      strokeDasharray={isTransferSource ? '3 2' : undefined}
                      pointerEvents="none"
                    />
                  )}

                  {/* Lock/Unlock toggle button right next to a selected transfer hub */}
                  {isSelected &&
                    (() => {
                      const hub = map.transfers.find((t) => t.stationIds.includes(station.id));
                      if (!hub || !onToggleTransferLock) return null;
                      const isLocked = Boolean(hub.locked);
                      const bx = rs.x + 19;
                      const by = rs.y - 19;
                      return (
                        <g
                          data-export-ignore="true"
                          transform={`translate(${bx}, ${by})`}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleTransferLock(hub.id);
                          }}
                        >
                          <g className="transfer-lock-btn">
                            <title>
                              {isLocked
                                ? 'Замок включён: двигать весь узел вместе (нажмите, чтобы разблокировать)'
                                : 'Замок выключен: станции двигаются отдельно (нажмите, чтобы связать)'}
                            </title>
                            <circle
                              r={10.5}
                              fill={isLocked ? '#14181F' : '#FFFFFF'}
                              stroke={isLocked ? '#14181F' : '#94A3B8'}
                              strokeWidth={1.5}
                              style={{ transition: 'fill 0.18s ease, stroke 0.18s ease' }}
                            />
                            <path
                              className="transfer-lock-shackle"
                              d="M -2.3 -0.4 V -2.6 A 2.3 2.3 0 0 1 2.3 -2.6 V -0.4"
                              fill="none"
                              stroke={isLocked ? '#FFFFFF' : '#475569'}
                              strokeWidth={1.5}
                              strokeLinecap="round"
                              style={{
                                transform: isLocked
                                  ? 'translate(0px, 0px) rotate(0deg)'
                                  : 'translate(0px, -1.7px) rotate(-22deg)',
                              }}
                            />
                            <rect
                              x={-3.6}
                              y={-0.6}
                              width={7.2}
                              height={5.2}
                              rx={1.2}
                              fill={isLocked ? '#FFFFFF' : 'none'}
                              stroke={isLocked ? '#FFFFFF' : '#475569'}
                              strokeWidth={1.5}
                              style={{ transition: 'fill 0.18s ease, stroke 0.18s ease' }}
                            />
                          </g>
                        </g>
                      );
                    })()}

                  {/* Station Label (configurable 1–3 languages in user-defined order) */}
                  {showLabels && labelLines.length > 0 && !hiddenDuplicateLabelSet.has(station.id) && (
                    <g
                      transform={`translate(${station.x + dx}, ${station.y + dy})`}
                      pointerEvents="none"
                    >
                      {labelLines.map((lineText, lineIdx) => {
                        const isPrimary = lineIdx === 0;
                        const yOffset =
                          lineIdx === 0
                            ? 0
                            : theme.labelSize * 0.92 + (lineIdx - 1) * (theme.labelEnSize * 1.15);
                        const moscowPreset =
                          theme.id === 'moscow-2026'
                            ? map.settings.moscowFontPreset || 'moscow-sans'
                            : null;
                        const labelFontFamily =
                          moscowPreset === 'moscow-light'
                            ? '"Helvetica Neue", "Inter", "Moscow Sans", sans-serif'
                            : theme.fontFamily;
                        const labelFontWeight =
                          moscowPreset === 'moscow-light'
                            ? isPrimary
                              ? isMultiLine || showTerminalBar
                                ? 400
                                : 300
                              : 300
                            : isPrimary
                            ? isMultiLine || showTerminalBar
                              ? 600
                              : 400
                            : 400;
                        const picList = isPrimary && station.badges ? station.badges : [];
                        const isSpbTheme = theme.transferStyle === 'spb-split';
                        const approxW = lineText.length * theme.labelSize * (isSpbTheme ? 0.68 : 0.54);
                        const picStartX =
                          textAnchor === 'start'
                            ? approxW + 6
                            : textAnchor === 'end'
                            ? 6
                            : approxW / 2 + 6;
                        const renderedText = isSpbTheme ? lineText.toUpperCase() : lineText;
                        const spbFill = isSpbTheme
                          ? station.status === 'closed'
                            ? theme.closedLabelColor
                            : isMultiLine
                            ? primaryLine.color
                            : isPrimary
                            ? textColor
                            : theme.labelEnColor
                          : isPrimary
                          ? textColor
                          : station.status === 'closed'
                          ? theme.closedLabelColor
                          : theme.labelEnColor;
                        return (
                          <g key={lineIdx}>
                            <text
                              y={yOffset}
                              textAnchor={textAnchor}
                              fontFamily={labelFontFamily}
                              fontSize={isPrimary ? theme.labelSize : theme.labelEnSize}
                              fontWeight={isSpbTheme ? (isPrimary ? 700 : 500) : labelFontWeight}
                              fill={spbFill}
                              stroke={canvasBg}
                              strokeWidth={isPrimary ? 3.5 : 2.8}
                              paintOrder="stroke"
                              strokeLinejoin="round"
                            >
                              {renderedText}
                            </text>
                            {picList.map((badgeKey, bIdx) => {
                              const svgStr = STATION_PICTOGRAMS[badgeKey];
                              if (!svgStr) return null;
                              return (
                                <image
                                  key={badgeKey}
                                  href={`data:image/svg+xml;utf8,${encodeURIComponent(svgStr)}`}
                                  x={picStartX + bIdx * 15}
                                  y={yOffset - 10}
                                  width={13}
                                  height={13}
                                  preserveAspectRatio="xMidYMid meet"
                                />
                              );
                            })}
                          </g>
                        );
                      })}
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* Selected Line Interactive Bend Handles (drag '+' to add a 90°/45° bend, double-click handle to delete) */}
          {!readOnly &&
            tool === 'select' &&
            selection?.type === 'line' &&
            onUpdateLineWaypoints &&
            (() => {
              const selLine = map.lines.find((l) => l.id === selection.id);
              if (!selLine || !selLine.visible || selLine.stationIds.length < 2) return null;
              const validIds = selLine.stationIds.filter((id) => Boolean(map.stations[id]));
              const segCount = selLine.isLoop ? validIds.length : validIds.length - 1;
              const wpMap = selLine.segmentWaypoints || {};

              return (
                <g data-export-ignore="true">
                  {Array.from({ length: segCount }).map((_, si) => {
                    const aId = validIds[si];
                    const bId = validIds[(si + 1) % validIds.length];
                    const a = moscow2026Data.renderStations[aId] || map.stations[aId];
                    const b = moscow2026Data.renderStations[bId] || map.stations[bId];
                    if (!a || !b) return null;
                    const segKey = `${aId}->${bId}`;
                    const bends = wpMap[segKey] || [];
                    const chain: Point[] = [{ x: a.x, y: a.y }, ...bends, { x: b.x, y: b.y }];

                    return (
                      <g key={`bend-seg-${segKey}`}>
                        {/* Midpoint '+' handles on EVERY sub-segment (station↔bend, bend↔bend, station↔station) */}
                        {bends.length < 12 &&
                          chain.slice(0, -1).map((p1, ci) => {
                            const p2 = chain[ci + 1];
                            if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 28) return null;
                            const mx = (p1.x + p2.x) / 2;
                            const my = (p1.y + p2.y) / 2;
                            return (
                              <g
                                key={`add-bp-${segKey}-${ci}`}
                                style={{ cursor: 'crosshair' }}
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  const nextBends = [...bends];
                                  nextBends.splice(ci, 0, { x: Math.round(mx), y: Math.round(my) });
                                  const nextMap = { ...wpMap, [segKey]: nextBends };
                                  onUpdateLineWaypoints(selLine.id, nextMap, false);
                                  setDraggingBend({
                                    lineId: selLine.id,
                                    segKey,
                                    idx: ci,
                                    anchorA: p1,
                                    anchorB: p2,
                                  });
                                }}
                              >
                                <circle
                                  cx={mx}
                                  cy={my}
                                  r={7}
                                  fill="#FFFFFF"
                                  fillOpacity={0.92}
                                  stroke={selLine.color}
                                  strokeWidth={1.6}
                                  strokeDasharray="2 1.5"
                                />
                                <path
                                  d={`M ${mx - 3} ${my} L ${mx + 3} ${my} M ${mx} ${my - 3} L ${mx} ${my + 3}`}
                                  stroke={selLine.color}
                                  strokeWidth={1.5}
                                  strokeLinecap="round"
                                />
                              </g>
                            );
                          })}
                        {/* Existing draggable bend handles (double-click to delete) */}
                        {bends.map((bp, bi) => (
                          <g
                            key={`bp-${segKey}-${bi}`}
                            style={{ cursor: 'grab' }}
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              setDraggingBend({
                                lineId: selLine.id,
                                segKey,
                                idx: bi,
                                anchorA: chain[bi],
                                anchorB: chain[bi + 2],
                              });
                            }}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              const nextMap = { ...wpMap };
                              const filtered = bends.filter((_, idx) => idx !== bi);
                              if (filtered.length > 0) nextMap[segKey] = filtered;
                              else delete nextMap[segKey];
                              onUpdateLineWaypoints(selLine.id, nextMap, true);
                            }}
                          >
                            <rect
                              x={bp.x - 5.5}
                              y={bp.y - 5.5}
                              width={11}
                              height={11}
                              rx={2}
                              transform={`rotate(45, ${bp.x}, ${bp.y})`}
                              fill="#FFFFFF"
                              stroke="#2563EB"
                              strokeWidth={2}
                            />
                          </g>
                        ))}
                      </g>
                    );
                  })}
                </g>
              );
            })()}

          {/* Terminal Line Badges */}
          {map.settings.showLineBadges && (
            <g pointerEvents="none">
              {map.lines.map((line) => {
                if (!line.visible || line.stationIds.length < 2 || line.isLoop) return null;
                const first = map.stations[line.stationIds[0]];
                const second = map.stations[line.stationIds[1]];
                const last = map.stations[line.stationIds[line.stationIds.length - 1]];
                const prevLast = map.stations[line.stationIds[line.stationIds.length - 2]];
                if (!first || !second || !last || !prevLast) return null;

                const b1 = getTerminalBadgePosition(
                  first,
                  second,
                  line.startBadgeAngle,
                  line.startBadgeDistance,
                  24
                );
                const b2 = getTerminalBadgePosition(
                  last,
                  prevLast,
                  line.endBadgeAngle,
                  line.endBadgeDistance,
                  24
                );

                return (
                  <React.Fragment key={`badges-${line.id}`}>
                    {line.showStartBadge !== false &&
                      renderSvgLineBadge(line, b1.x, b1.y, `${line.id}-start`)}
                    {line.showEndBadge !== false &&
                      renderSvgLineBadge(line, b2.x, b2.y, `${line.id}-end`)}
                  </React.Fragment>
                );
              })}
            </g>
          )}

          {/* Placed SVG Landmarks / Buildings Overlays */}
          {map.svgOverlays && map.svgOverlays.length > 0 && (
            <g pointerEvents={lockStationsForPen ? 'none' : undefined}>
              {map.svgOverlays.map((ov) => {
                const isMulti = multiSelection.some((m) => m.type === 'svg' && m.id === ov.id);
                const isSel = (selection?.type === 'svg' && selection.id === ov.id) || isMulti;
                const isHov =
                  isSel ||
                  hoveredOverlayId === ov.id ||
                  draggingOverlay?.id === ov.id ||
                  resizingOverlay?.id === ov.id ||
                  rotatingOverlay?.id === ov.id;
                const rot = ov.rotation ?? 0;
                const cx = ov.width / 2;
                const cy = ov.height / 2;
                return (
                  <g
                    key={ov.id}
                    transform={`translate(${ov.x}, ${ov.y}) rotate(${rot}, ${cx}, ${cy})`}
                    opacity={ov.opacity ?? 1}
                    style={{ cursor: draggingOverlay?.id === ov.id ? 'grabbing' : 'grab' }}
                    onMouseEnter={() => setHoveredOverlayId(ov.id)}
                    onMouseLeave={() => setHoveredOverlayId(null)}
                    onMouseDown={(e) => {
                      if (tool === 'pen' || spacePressed || e.button !== 0) return;
                      e.stopPropagation();
                      if (e.shiftKey && onMultiSelect) {
                        const base =
                          multiSelection.length > 0
                            ? multiSelection
                            : selection &&
                              (selection.type === 'station' ||
                                selection.type === 'svg' ||
                                selection.type === 'shape')
                            ? [selection]
                            : [];
                        const exists = base.some((m) => m.type === 'svg' && m.id === ov.id);
                        const next = exists
                          ? base.filter((m) => !(m.type === 'svg' && m.id === ov.id))
                          : [...base, { type: 'svg' as const, id: ov.id }];
                        onSelect(null);
                        onMultiSelect(next);
                        return;
                      }
                      if (isMulti && multiSelection.length >= 2) {
                        const pt = clientToCanvas(e.clientX, e.clientY);
                        setDraggingMulti({ lastX: pt.x, lastY: pt.y });
                        return;
                      }
                      onMultiSelect?.([]);
                      onSelect({ type: 'svg', id: ov.id });
                      const pt = clientToCanvas(e.clientX, e.clientY);
                      setDraggingOverlay({
                        id: ov.id,
                        offsetX: pt.x - ov.x,
                        offsetY: pt.y - ov.y,
                      });
                    }}
                  >
                    {isHov && (
                      <rect
                        data-export-ignore="true"
                        x={-4}
                        y={-4}
                        width={ov.width + 8}
                        height={ov.height + 8}
                        rx={6}
                        fill="rgba(228, 35, 19, 0.05)"
                        stroke="#E42313"
                        strokeWidth={isSel ? 1.8 : 1.1}
                        strokeDasharray={isSel ? undefined : '3 2'}
                      />
                    )}
                    <image
                      href={`data:image/svg+xml;utf8,${encodeURIComponent(ov.svg)}`}
                      x={0}
                      y={0}
                      width={ov.width}
                      height={ov.height}
                      preserveAspectRatio="xMidYMid meet"
                    />
                    {/* Top on-canvas rotation handle */}
                    {isHov && onRotateSvgOverlay && (
                      <g data-export-ignore="true">
                        <line
                          x1={cx}
                          y1={-4}
                          x2={cx}
                          y2={-22}
                          stroke="#E42313"
                          strokeWidth={1.3}
                          pointerEvents="none"
                        />
                        <circle
                          cx={cx}
                          cy={-22}
                          r={6}
                          fill="#FFFFFF"
                          stroke="#E42313"
                          strokeWidth={1.8}
                          style={{ cursor: 'grab' }}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            onSelect({ type: 'svg', id: ov.id });
                            setRotatingOverlay({
                              id: ov.id,
                              cx: ov.x + cx,
                              cy: ov.y + cy,
                            });
                          }}
                        />
                      </g>
                    )}
                    {isHov && onResizeSvgOverlay && (
                      <g
                        data-export-ignore="true"
                        transform={`translate(${ov.width + 2}, ${ov.height + 2})`}
                        style={{ cursor: 'nwse-resize' }}
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          onSelect({ type: 'svg', id: ov.id });
                          setResizingOverlay({
                            id: ov.id,
                            startX: e.clientX,
                            startY: e.clientY,
                            startW: ov.width,
                            startH: ov.height,
                          });
                        }}
                      >
                        <circle r={6.5} fill="#FFFFFF" stroke="#E42313" strokeWidth={1.8} />
                      </g>
                    )}
                    {isHov && onDeleteSvgOverlay && (
                      <g
                        data-export-ignore="true"
                        transform={`translate(${ov.width + 2}, -2)`}
                        style={{ cursor: 'pointer' }}
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSvgOverlay(ov.id);
                        }}
                      >
                        <circle r={7.5} fill="#E42313" />
                        <path
                          d="M -2.8 -2.8 L 2.8 2.8 M 2.8 -2.8 L -2.8 2.8"
                          stroke="#FFFFFF"
                          strokeWidth={1.6}
                          strokeLinecap="round"
                        />
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* Figma-style Marquee Selection Rectangle */}
          {marquee && (
            <rect
              data-export-ignore="true"
              pointerEvents="none"
              x={Math.min(marquee.x1, marquee.x2)}
              y={Math.min(marquee.y1, marquee.y2)}
              width={Math.abs(marquee.x2 - marquee.x1)}
              height={Math.abs(marquee.y2 - marquee.y1)}
              fill="rgba(228, 35, 19, 0.08)"
              stroke="#E42313"
              strokeWidth={1.4 / Math.max(0.4, zoom)}
              strokeDasharray={`${5 / Math.max(0.4, zoom)} ${3 / Math.max(0.4, zoom)}`}
            />
          )}

          {/* Embedded SVG Legend (top-right, resizable from bottom-left corner) */}
          {map.settings.showLegend &&
            map.lines.some((l) => l.visible) &&
            (() => {
              const visibleLines = map.lines.filter((l) => l.visible);
              const baseW = 214;
              const baseH = 24 + visibleLines.length * 22 + 10;
              const legendScale = map.settings.legendScale ?? 1;
              const showHandle = hoveredLegend || Boolean(resizingLegend);

              return (
                <g
                  transform={`translate(${map.canvasWidth - 22}, 24) scale(${legendScale}) translate(${-baseW}, 0)`}
                  onMouseEnter={() => setHoveredLegend(true)}
                  onMouseLeave={() => setHoveredLegend(false)}
                >
                  <rect
                    x={0}
                    y={0}
                    width={baseW}
                    height={baseH}
                    rx={10}
                    fill={theme.legendBg}
                    stroke={resizingLegend ? '#14181F' : theme.legendBorder}
                    strokeWidth={resizingLegend ? 1.5 : 1}
                  />
                  <text
                    x={14}
                    y={20}
                    fontFamily={theme.fontFamily}
                    fontSize={10}
                    fontWeight={700}
                    fill={theme.labelEnColor}
                    letterSpacing="0.06em"
                    pointerEvents="none"
                  >
                    {t.lines.toUpperCase()}
                  </text>
                  {visibleLines.map((line, idx) => (
                    <g key={line.id} transform={`translate(14, ${36 + idx * 22})`} pointerEvents="none">
                      <g transform="scale(0.75)">
                        {renderSvgLineBadge(line, 10, 0, `leg-${line.id}`)}
                      </g>
                      <text
                        x={24}
                        y={4}
                        fontFamily={theme.fontFamily}
                        fontSize={11}
                        fontWeight={500}
                        fill={theme.labelColor}
                      >
                        {line.name.length > 22 ? line.name.slice(0, 21) + '…' : line.name}
                      </text>
                    </g>
                  ))}

                  {/* Bottom-left resize handle (drag left-down to scale legend) */}
                  {onResizeLegend && (
                    <g
                      style={{ cursor: 'nesw-resize' }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setResizingLegend({
                          startX: e.clientX,
                          startY: e.clientY,
                          startScale: legendScale,
                          baseW,
                          baseH,
                        });
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onResizeLegend(1);
                      }}
                    >
                      <title>{t.legendResizeHint}</title>
                      <rect
                        x={-6}
                        y={baseH - 18}
                        width={24}
                        height={24}
                        rx={6}
                        fill="transparent"
                      />
                      <g opacity={showHandle ? 0.9 : 0.25} style={{ transition: 'opacity 0.15s ease' }}>
                        <path
                          d={`M 5 ${baseH - 11} L 5 ${baseH - 5} L 11 ${baseH - 5}`}
                          fill="none"
                          stroke={theme.isDark ? '#CBD5E1' : '#475569'}
                          strokeWidth={1.6}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d={`M 9 ${baseH - 13} L 9 ${baseH - 9} L 13 ${baseH - 9}`}
                          fill="none"
                          stroke={theme.isDark ? '#94A3B8' : '#64748B'}
                          strokeWidth={1.2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </g>
                    </g>
                  )}
                </g>
              );
            })()}
        </svg>
      </div>

      {/* Closable Vector Editor Cheat-Sheet Card in bottom-left corner */}
      {editingShapeId && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            left: 14,
            bottom: 14,
            zIndex: 25,
          }}
        >
          {showVectorGuide ? (
            <div
              style={{
                width: 248,
                background: 'rgba(255, 255, 255, 0.96)',
                backdropFilter: 'blur(8px)',
                border: '1px solid #E2E8F0',
                borderRadius: 10,
                boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
                padding: '10px 12px',
                fontSize: 11.5,
                color: '#334155',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 6,
                }}
              >
                <strong style={{ fontSize: 12, color: '#0F172A' }}>
                  {uiLang === 'ru' ? 'Векторный редактор' : 'Vector Editor'}
                </strong>
                <button
                  type="button"
                  className="icon-mini-btn"
                  style={{ width: 20, height: 20, fontSize: 11 }}
                  title={uiLang === 'ru' ? 'Скрыть памятку' : 'Hide guide'}
                  onClick={() => setShowVectorGuide(false)}
                >
                  ✕
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4.5, lineHeight: 1.35 }}>
                <div>
                  <strong style={{ color: '#0F172A' }}>{uiLang === 'ru' ? 'Клик по точке' : 'Click point'}</strong> —{' '}
                  {uiLang === 'ru' ? 'показать ручки Безье' : 'show Bezier handles'}
                </div>
                <div>
                  <strong style={{ color: '#0F172A' }}>{uiLang === 'ru' ? '2× клик по точке' : '2× click point'}</strong> —{' '}
                  {uiLang === 'ru' ? 'плавный / острый угол' : 'smooth / corner'}
                </div>
                <div>
                  <strong style={{ color: '#0F172A' }}>Alt + {uiLang === 'ru' ? 'ручка' : 'handle'}</strong> —{' '}
                  {uiLang === 'ru' ? 'сломать симметрию' : 'break symmetry'}
                </div>
                <div>
                  <strong style={{ color: '#0F172A' }}>«+» {uiLang === 'ru' ? 'на ребре' : 'on edge'}</strong> —{' '}
                  {uiLang === 'ru' ? 'добавить точку' : 'insert point'}
                </div>
                <div>
                  <strong style={{ color: '#0F172A' }}>Del / Backspace</strong> —{' '}
                  {uiLang === 'ru' ? 'удалить точку' : 'delete point'}
                </div>
                <div>
                  <strong style={{ color: '#0F172A' }}>Enter / Esc / 2× {uiLang === 'ru' ? 'фон' : 'canvas'}</strong> —{' '}
                  {uiLang === 'ru' ? 'выйти' : 'exit'}
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="btn"
              style={{
                height: 30,
                padding: '0 10px',
                fontSize: 11.5,
                background: 'rgba(255,255,255,0.95)',
                boxShadow: '0 4px 12px rgba(15,23,42,0.1)',
              }}
              onClick={() => setShowVectorGuide(true)}
            >
              ? {uiLang === 'ru' ? 'Памятка' : 'Guide'}
            </button>
          )}
        </div>
      )}

      {/* Bottom Zoom HUD */}
      <div className="canvas-hud-bottom">
        <button
          className="btn btn-icon"
          title={t.zoomOut}
          onClick={() => setZoom((z) => Math.max(0.2, +(z - 0.1).toFixed(2)))}
        >
          <Minus size={14} />
        </button>
        <span className="zoom-label">{Math.round(zoom * 100)}%</span>
        <button
          className="btn btn-icon"
          title={t.zoomIn}
          onClick={() =>
            setZoom((z) =>
              Math.min(
                50.0,
                +(z >= 10 ? z * 1.25 : z >= 2 ? z + 0.5 : z + 0.2).toFixed(2)
              )
            )
          }
        >
          <Plus size={14} />
        </button>
        <div className="divider-v" />
        <button
          className="btn btn-icon"
          title={t.fitToScreen}
          onClick={fitToView}
        >
          <Maximize2 size={14} />
        </button>
      </div>
    </div>
  );
};
