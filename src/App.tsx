import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Download,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  FileJson,
  GitBranch,
  Github,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  Monitor,
  Moon,
  MousePointer2,
  PenTool,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Send,
  Share2,
  Spline,
  Sun,
  Trash2,
  Undo2,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  BezierHandlePair,
  EditorTool,
  MapPolygonShape,
  MapSettings,
  MapSvgOverlay,
  MetroLine,
  MetroMapData,
  MetroStation,
  MultiSelectItem,
  Point,
  Selection,
  SvgBucketAsset,
  ZoneTypeStyle,
} from './types/metro';
import {
  AlignMode,
  alignSelectedObjects,
  getZoneTypes,
} from './utils/zoneTypes';
import { assetUrl } from './utils/assetUrl';
import { createSharedMapLink, fetchSharedMap } from './utils/shareApi';
import {
  CustomBadgeDef,
  CustomLineTypeDef,
  CustomMarkerDef,
  CustomStationStatusDef,
  METRO_THEMES,
  MetroTheme,
  THEME_LIST,
} from './themes/themes';
import { createEmptyMapPreset, createMoscowDemoPreset } from './data/presets';
import { createMoscowFullPreset } from './data/moscowFullPreset';
import { lookupMoscowGeo } from './data/moscowGeoCoords';
import { createShowcasePreset } from './data/showcasePreset';
import { getCitySources } from './data/citySources';
import { MetroCanvas } from './components/MetroCanvas';
import { DeletedStationItem, InspectorPanel } from './components/InspectorPanel';
import { LineBadge } from './components/LineBadge';
import { DropdownSelect, DropdownGroup } from './components/DropdownSelect';
import { AccountModal } from './components/AccountModal';
import { CustomStyleModal } from './components/CustomStyleModal';
import { SvgBucketModal } from './components/SvgBucketModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { APP_VERSION, ChangelogModal } from './components/ChangelogModal';
import defaultMosmetroSvgAssets from './data/mosmetroSvgAssets.json';
import {
  autosaveCurrentProjectVersion,
  deleteUserCustomTheme,
  deleteUserProject,
  getSignedInEmail,
  loadUserCustomThemes,
  loadUserProfile,
  loadUserProjects,
  ProjectVersion,
  saveUserCustomTheme,
  saveUserProfile,
  signOutAccount,
  stripOfficialMetadataForUserMap,
  upsertProjectVersion,
  UserProfile,
  UserProject,
} from './utils/accountStore';
import { exportMapJson, exportMapPng, exportMapSvg } from './utils/export';
import { getThemeName, UI_LANG_OPTIONS, UI_TEXT, UiLang } from './utils/i18n';
import {
  applyAutoLayout,
  applyClassicLayout,
  applyConcentricLayout,
  applyGeoLayout,
  applyOrganicLayout,
  autoLayoutSingleLine,
  resizeArtboard,
  resizeArtboardToFit,
} from './utils/autoLayout';

const STORAGE_KEY = 'metro-studio-state-v5';
const SAVED_VERSIONS_KEY = 'metro-studio-saved-versions-v1';

const FLAG_BY_SLUG: Record<string, string> = {
  moscow: '🇷🇺',
  'moscow-full': '🇷🇺',
  'moscow-mini': '🇷🇺',
  'saint-petersburg': '🇷🇺',
  novosibirsk: '🇷🇺',
  yekaterinburg: '🇷🇺',
  'nizhny-novgorod': '🇷🇺',
  kazan: '🇷🇺',
  samara: '🇷🇺',
  minsk: '🇧🇾',
  yerevan: '🇦🇲',
  tbilisi: '🇬🇪',
  baku: '🇦🇿',
  tashkent: '🇺🇿',
  almaty: '🇰🇿',
  london: '🇬🇧',
  paris: '🇫🇷',
  berlin: '🇩🇪',
  madrid: '🇪🇸',
  'new-york': '🇺🇸',
  tokyo: '🇯🇵',
  seoul: '🇰🇷',
};

function getCityFlag(slug?: string): string {
  if (!slug) return '🗺️';
  return FLAG_BY_SLUG[slug] || '🗺️';
}

type LineSortMode = 'number' | 'name' | 'year';

interface CityPresetIndexItem {
  slug: string;
  nameRu: string;
  nameEn: string;
  region: string;
  regionRu: string;
  regionOrder: number;
  themeId: string;
  linesCount: number;
  stationsCount: number;
  transfersCount: number;
  withRidership: number;
  referenceUrl: string | null;
  presetUrl: string;
}

interface SavedMapVersion {
  id: string;
  label: string;
  savedAt: string;
  data: MetroMapData;
}

function loadSavedVersions(): SavedMapVersion[] {
  try {
    const raw = localStorage.getItem(SAVED_VERSIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function loadInitialMap(): MetroMapData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MetroMapData;
      if (parsed && parsed.lines && parsed.stations) {
        // Hydrate official Moscow geo coordinates if a saved Moscow map lacks them
        const isMoscow =
          parsed.sourcePresetId === 'moscow-full' ||
          parsed.city?.toLowerCase().includes('москв') ||
          parsed.city?.toLowerCase().includes('moscow');
        if (isMoscow) {
          // Auto-upgrade older incomplete Moscow cache (< 400 stations) or bad MCC opening year (< 2016)
          const mckLine = parsed.lines.find((l) => l.code === '14');
          const mckHasBadYear =
            mckLine?.stationIds.some((sid) => {
              const yr = parsed.stations[sid]?.openedYear;
              return yr !== undefined && yr < 2016;
            }) ?? false;
          if (Object.keys(parsed.stations).length < 400 || mckHasBadYear) {
            return { ...createMoscowFullPreset(), isOfficial: false, sourcePresetId: 'moscow-full' };
          }
          let hydrated = false;
          const nextStations: Record<string, MetroStation> = { ...parsed.stations };
          for (const [id, st] of Object.entries(nextStations)) {
            if (!st.geo) {
              const geo = lookupMoscowGeo(st.name);
              if (geo) {
                nextStations[id] = { ...st, geo };
                hydrated = true;
              }
            }
          }
          let nextTransfers = parsed.transfers;
          if (!nextTransfers || nextTransfers.length < 60) {
            const fresh = createMoscowFullPreset();
            nextTransfers = fresh.transfers.filter((tr) =>
              tr.stationIds.every((id) => Boolean(nextStations[id]))
            );
            hydrated = true;
          }
          if (hydrated) {
            return {
              ...parsed,
              stations: nextStations,
              transfers: nextTransfers,
              isOfficial: false,
            };
          }
        }
        return { ...parsed, isOfficial: false };
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  return { ...createMoscowFullPreset(), isOfficial: false, sourcePresetId: 'moscow-full' };
}

export function App() {
  const [historyState, setHistoryState] = useState<{
    past: MetroMapData[];
    present: MetroMapData;
    future: MetroMapData[];
  }>(() => ({
    past: [],
    present: loadInitialMap(),
    future: [],
  }));
  const map = historyState.present;
  const history = historyState.past;
  const future = historyState.future;
  const setMap = useCallback(
    (updater: MetroMapData | ((prev: MetroMapData) => MetroMapData)) => {
      setHistoryState((prev) => ({
        ...prev,
        present: typeof updater === 'function' ? updater(prev.present) : updater,
      }));
    },
    []
  );
  const dragStartMapRef = useRef<MetroMapData | null>(null);

  const [userEmail, setUserEmail] = useState<string | null>(getSignedInEmail);
  const [userProfile, setUserProfile] = useState<UserProfile | undefined>(() => {
    const em = getSignedInEmail();
    return em ? loadUserProfile(em) : undefined;
  });
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);
  const [userProjects, setUserProjects] = useState<UserProject[]>(() => {
    const em = getSignedInEmail();
    return em ? loadUserProjects(em) : [];
  });
  const [customThemes, setCustomThemes] = useState<MetroTheme[]>(() => {
    const em = getSignedInEmail();
    return em ? loadUserCustomThemes(em) : [];
  });
  const [customStyleModalOpen, setCustomStyleModalOpen] = useState(false);
  const [editingCustomTheme, setEditingCustomTheme] = useState<MetroTheme | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [svgBucketOpen, setSvgBucketOpen] = useState(false);
  const [ioMenuOpen, setIoMenuOpen] = useState(false);
  const [sharingLink, setSharingLink] = useState(false);
  const [sharedThemeOverride, setSharedThemeOverride] = useState<MetroTheme | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [authorModalOpen, setAuthorModalOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const linesListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rt = params.get('reset_token');
    if (rt) {
      setResetToken(rt);
      setAccountModalOpen(true);
    }
    if (params.has('changelog')) {
      setChangelogOpen(true);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareId = params.get('share');
    if (!shareId) return;
    fetchSharedMap(shareId)
      .then((rec) => {
        if (!rec?.map) return;
        if (rec.theme) setSharedThemeOverride(rec.theme);
        setActiveProjectId(null);
        setMap(rec.map);
        setHasUnsavedChanges(false);
        showToast(
          uiLang === 'ru'
            ? `Открыта схема по ссылке: ${rec.title}`
            : `Opened shared map: ${rec.title}`
        );
      })
      .catch(() => {});
  }, []);

  const handleShareLink = async () => {
    if (sharingLink) return;
    setSharingLink(true);
    try {
      const isCustom = !METRO_THEMES[theme.id];
      const { url } = await createSharedMapLink(map, isCustom ? theme : null);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      showToast(
        uiLang === 'ru'
          ? `Ссылка скопирована: ${url}`
          : `Link copied: ${url}`
      );
    } catch {
      showToast(
        uiLang === 'ru'
          ? 'Не удалось создать ссылку'
          : 'Failed to create share link'
      );
    } finally {
      setSharingLink(false);
    }
  };

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [profileMenuOpen]);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message?: string;
    onConfirm: () => void;
  } | null>(null);

  const builtinSvgAssets: SvgBucketAsset[] = (defaultMosmetroSvgAssets as SvgBucketAsset[]).map(
    (a) => ({ ...a, builtin: true, city: 'Москва' })
  );
  const [userSvgAssets, setUserSvgAssets] = useState<SvgBucketAsset[]>(() => {
    try {
      const raw = localStorage.getItem('metro-studio-user-svg-v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('metro-studio-user-svg-v1', JSON.stringify(userSvgAssets));
    } catch {
      // ignore
    }
  }, [userSvgAssets]);

  const [cityCatalog, setCityCatalog] = useState<CityPresetIndexItem[]>([]);
  const [savedVersions, setSavedVersions] = useState<SavedMapVersion[]>(loadSavedVersions);
  const [loadingPreset, setLoadingPreset] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [tool, setTool] = useState<EditorTool>('select');
  const [activeLineId, setActiveLineId] = useState<string | null>(
    () => map.lines[0]?.id ?? null
  );
  const [selection, setSelection] = useState<Selection>(null);
  const [multiSelection, setMultiSelection] = useState<MultiSelectItem[]>([]);
  const [selectedVertices, setSelectedVertices] = useState<{
    shapeId: string;
    indices: number[];
  } | null>(null);
  const [focusPoint, setFocusPoint] = useState<{ x: number; y: number; seq: number } | null>(null);
  const [transferSourceId, setTransferSourceId] = useState<string | null>(null);
  const [referenceModalOpen, setReferenceModalOpen] = useState(false);
  const [sourcesModalOpen, setSourcesModalOpen] = useState(false);
  const [lineSort, setLineSort] = useState<LineSortMode>('number');
  const [uiLang, setUiLang] = useState<UiLang>(() => {
    try {
      return localStorage.getItem('metro-studio-ui-lang') === 'en' ? 'en' : 'ru';
    } catch {
      return 'ru';
    }
  });
  const [deletedLines, setDeletedLines] = useState<MetroLine[]>([]);
  const [deletedStations, setDeletedStations] = useState<DeletedStationItem[]>([]);
  const [uiColorMode, setUiColorMode] = useState<'dark' | 'light' | 'system'>(() => {
    try {
      const saved = localStorage.getItem('metro-studio-ui-theme-v1');
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });

  const t = UI_TEXT[uiLang];

  useEffect(() => {
    try {
      localStorage.setItem('metro-studio-ui-theme-v1', uiColorMode);
    } catch {
      // ignore
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = uiColorMode === 'system' ? (mq.matches ? 'dark' : 'light') : uiColorMode;
      document.documentElement.dataset.uiTheme = resolved;
    };
    apply();
    if (uiColorMode === 'system') {
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [uiColorMode]);

  useEffect(() => {
    try {
      localStorage.setItem('metro-studio-ui-lang', uiLang);
    } catch {
      // ignore
    }
  }, [uiLang]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allThemesMap: Record<string, MetroTheme> = {
    ...METRO_THEMES,
    ...(sharedThemeOverride ? { [sharedThemeOverride.id]: sharedThemeOverride } : {}),
    ...Object.fromEntries(customThemes.map((ct) => [ct.id, ct])),
  };
  const theme = allThemesMap[map.themeId] || METRO_THEMES['moscow-2026'];

  // Load 20-city catalog index
  useEffect(() => {
    fetch(assetUrl('/presets/index.json')!, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.cities) setCityCatalog(data.cities);
      })
      .catch(() => {});
  }, []);

  // Persist current map to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch {
      // ignore quota errors
    }
  }, [map]);

  // Persist saved versions
  useEffect(() => {
    try {
      localStorage.setItem(SAVED_VERSIONS_KEY, JSON.stringify(savedVersions));
    } catch {
      // ignore quota errors
    }
  }, [savedVersions]);

  const commitChange = useCallback(
    (updater: (prev: MetroMapData) => MetroMapData, markDirty = true) => {
      setHistoryState((prev) => {
        const next = updater(prev.present);
        if (next === prev.present) return prev;
        return {
          past: [...prev.past.slice(-49), prev.present],
          present: next,
          future: [],
        };
      });
      if (markDirty) setHasUnsavedChanges(true);
    },
    []
  );

  // Autosave edits directly into the current (latest) version of the active user project and mark as Saved!
  useEffect(() => {
    if (!hasUnsavedChanges || !userEmail || !activeProjectId || !isOnline) return;
    const timer = window.setTimeout(() => {
      const next = autosaveCurrentProjectVersion(userEmail, activeProjectId, map);
      setUserProjects(next);
      setHasUnsavedChanges(false);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [map, hasUnsavedChanges, userEmail, activeProjectId, isOnline]);

  // Warn user before reloading/closing page if there are unsaved edits
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges]);

  const handleUndo = useCallback(() => {
    setHistoryState((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future.slice(0, 49)],
      };
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryState((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      return {
        past: [...prev.past.slice(-49), prev.present],
        present: next,
        future: prev.future.slice(1),
      };
    });
  }, []);

  // Keyboard shortcuts (uses physical `e.code` so Cmd+Z / Shift+Cmd+Z and tools work on ANY keyboard layout!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const isZ = e.code === 'KeyZ' || e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'я';
      const isY = e.code === 'KeyY' || e.key.toLowerCase() === 'y' || e.key.toLowerCase() === 'н';
      if ((e.metaKey || e.ctrlKey) && isZ) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && isY) {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (e.key === 'Escape') {
        setTool('select');
        setTransferSourceId(null);
        setSelection(null);
        setMultiSelection([]);
      } else if (e.code === 'KeyV') {
        setTool('select');
        setTransferSourceId(null);
      } else if (e.code === 'KeyL') {
        setTool('draw');
        setTransferSourceId(null);
      } else if (e.code === 'KeyT') {
        setTool('transfer');
        setTransferSourceId(null);
      } else if (e.code === 'KeyE') {
        setTool('erase');
        setTransferSourceId(null);
      } else if (e.code === 'KeyP') {
        setTool('pen');
        setTransferSourceId(null);
      } else if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        if (multiSelection.length > 0) {
          e.preventDefault();
          handleMoveMulti(dx, dy, true);
        } else if (selection?.type === 'station') {
          const st = map.stations[selection.id];
          if (st) {
            e.preventDefault();
            handleMoveStation(st.id, st.x + dx, st.y + dy, true);
          }
        } else if (selection?.type === 'svg') {
          const ov = map.svgOverlays?.find((o) => o.id === selection.id);
          if (ov) {
            e.preventDefault();
            handleMoveSvgOverlay(ov.id, ov.x + dx, ov.y + dy, true);
          }
        } else if (selection?.type === 'shape') {
          const sh = map.underlayShapes?.find((s) => s.id === selection.id);
          if (sh) {
            e.preventDefault();
            const nextPts = sh.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
            const nextHandles = sh.bezierHandles
              ? sh.bezierHandles.map((h) =>
                  h
                    ? {
                        in: h.in ? { x: h.in.x + dx, y: h.in.y + dy } : undefined,
                        out: h.out ? { x: h.out.x + dx, y: h.out.y + dy } : undefined,
                      }
                    : undefined
                )
              : undefined;
            handleUpdateShapeGeometry(sh.id, nextPts, nextHandles, true);
          }
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedVertices && selectedVertices.indices.length > 0) return;
        if (multiSelection.length > 0) {
          e.preventDefault();
          const stIds = new Set(
            multiSelection.filter((m) => m.type === 'station').map((m) => m.id)
          );
          const svgIds = new Set(multiSelection.filter((m) => m.type === 'svg').map((m) => m.id));
          const shapeIds = new Set(
            multiSelection.filter((m) => m.type === 'shape').map((m) => m.id)
          );
          commitChange((prev) => {
            const nextStations = { ...prev.stations };
            for (const sid of stIds) delete nextStations[sid];
            return {
              ...prev,
              stations: nextStations,
              lines: prev.lines.map((l) => ({
                ...l,
                stationIds: l.stationIds.filter((s) => !stIds.has(s)),
              })),
              transfers: prev.transfers
                .map((tr) => ({
                  ...tr,
                  stationIds: tr.stationIds.filter((s) => !stIds.has(s)),
                  links: tr.links?.filter(([a, b]) => !stIds.has(a) && !stIds.has(b)),
                }))
                .filter((tr) => tr.stationIds.length >= 2),
              svgOverlays: prev.svgOverlays?.filter((o) => !svgIds.has(o.id)),
              underlayShapes: prev.underlayShapes?.filter((sh) => !shapeIds.has(sh.id)),
            };
          });
          setMultiSelection([]);
          setSelection(null);
        } else if (selection?.type === 'station') {
          e.preventDefault();
          handleDeleteStation(selection.id);
        } else if (selection?.type === 'svg') {
          e.preventDefault();
          handleRemoveSvgFromMap(selection.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, selection, multiSelection, selectedVertices, commitChange, map]);

  const handleAddLine = () => {
    const usedColors = new Set(map.lines.map((l) => l.color.toLowerCase()));
    const unusedSwatch = theme.palette.find((p) => !usedColors.has(p.color.toLowerCase()));
    const fallbackColors = [
      '#E42313', '#2DBE2C', '#0078BE', '#00BFFF', '#8D5B2D', '#ED9121',
      '#800080', '#FFCD1C', '#A1A2A3', '#99CC00', '#82C0C0', '#A1B3D4',
      '#DE64A1', '#03795F', '#D81B60', '#3949AB', '#00897B', '#F4511E',
    ];
    const nextColor =
      unusedSwatch?.color ||
      fallbackColors.find((c) => !usedColors.has(c.toLowerCase())) ||
      fallbackColors[map.lines.length % fallbackColors.length];

    const usedCodes = new Set(map.lines.map((l) => l.code.trim().toLowerCase()));
    let num = map.lines.length + 1;
    while (usedCodes.has(String(num))) num += 1;
    const nextCode = String(num);

    const newLine: MetroLine = {
      id: `line-${Date.now()}`,
      code: nextCode,
      name: uiLang === 'ru' ? `Новая линия ${nextCode}` : `New Line ${nextCode}`,
      nameEn: `New Line ${nextCode}`,
      color: nextColor,
      textColor: '#FFFFFF',
      lineType: 'metro',
      badgeStyle: 'circle',
      status: 'active',
      visible: true,
      stationIds: [],
    };

    commitChange((prev) => ({
      ...prev,
      lines: [...prev.lines, newLine],
    }));
    setActiveLineId(newLine.id);
    setSelection({ type: 'line', id: newLine.id });
    setTool('draw');

    requestAnimationFrame(() => {
      if (linesListRef.current) {
        linesListRef.current.scrollTo({
          top: linesListRef.current.scrollHeight,
          behavior: 'smooth',
        });
      }
      setTimeout(() => {
        const input = document.querySelector<HTMLInputElement>('input[data-line-name-input="true"]');
        if (input) {
          input.focus();
          input.select();
        }
      }, 40);
    });
  };

  const handleUpdateLineWaypoints = (
    lineId: string,
    segmentWaypoints: Record<string, Point[]>,
    commit = false
  ) => {
    const updater = (prev: MetroMapData): MetroMapData => ({
      ...prev,
      lines: prev.lines.map((ln) =>
        ln.id === lineId ? { ...ln, segmentWaypoints } : ln
      ),
    });
    if (commit) {
      commitChange(updater);
    } else {
      setMap(updater);
    }
  };

  const handleMoveStation = (stationId: string, x: number, y: number, commit = false) => {
    const updater = (prev: MetroMapData): MetroMapData => {
      const st = prev.stations[stationId];
      if (!st) return prev;
      const dx = x - st.x;
      const dy = y - st.y;

      // Only move all hub stations together when the lock toggle is explicitly enabled
      const hub = prev.transfers.find((t) => t.stationIds.includes(stationId));
      const moveIds =
        hub && Boolean(hub.locked)
          ? hub.stationIds.filter((id) => Boolean(prev.stations[id]))
          : [stationId];

      const nextStations = { ...prev.stations };
      for (const id of moveIds) {
        const cur = prev.stations[id];
        if (!cur) continue;
        nextStations[id] =
          id === stationId
            ? { ...cur, x, y }
            : { ...cur, x: Math.round(cur.x + dx), y: Math.round(cur.y + dy) };
      }

      return {
        ...prev,
        stations: nextStations,
      };
    };
    if (commit) {
      const beforeDrag = dragStartMapRef.current;
      dragStartMapRef.current = null;
      setHistoryState((prev) => {
        const next = updater(prev.present);
        const snap = beforeDrag ?? prev.present;
        return {
          past: [...prev.past.slice(-49), snap],
          present: next,
          future: [],
        };
      });
    } else {
      if (!dragStartMapRef.current) {
        dragStartMapRef.current = map;
      }
      setMap(updater);
    }
  };

  const handleToggleTransferLock = (transferId: string) => {
    commitChange((prev) => ({
      ...prev,
      transfers: prev.transfers.map((t) => {
        if (t.id !== transferId) return t;
        const nextLocked = !(t.locked ?? false);
        return { ...t, locked: nextLocked };
      }),
    }));
  };

  const handleCanvasDrawClick = (x: number, y: number) => {
    if (!activeLineId) return;
    const stationId = `st-${Date.now()}`;
    const count = Object.keys(map.stations).length + 1;
    const newStation: MetroStation = {
      id: stationId,
      name: `Станция ${count}`,
      nameEn: `Station ${count}`,
      x,
      y,
      labelPosition: 'right',
      status: 'active',
    };

    commitChange((prev) => ({
      ...prev,
      stations: { ...prev.stations, [stationId]: newStation },
      lines: prev.lines.map((l) =>
        l.id === activeLineId ? { ...l, stationIds: [...l.stationIds, stationId] } : l
      ),
    }));
    setSelection({ type: 'station', id: stationId });
  };

  const handleDeleteStation = (stationId: string) => {
    const st = map.stations[stationId];
    if (st) {
      const lineIds = map.lines.filter((l) => l.stationIds.includes(stationId)).map((l) => l.id);
      setDeletedStations((prev) => [
        { station: st, lineIds },
        ...prev.filter((d) => d.station.id !== stationId),
      ]);
    }
    commitChange((prev) => {
      const nextStations = { ...prev.stations };
      delete nextStations[stationId];
      return {
        ...prev,
        stations: nextStations,
        lines: prev.lines.map((l) => ({
          ...l,
          stationIds: l.stationIds.filter((id) => id !== stationId),
        })),
        transfers: prev.transfers
          .map((t) => ({
            ...t,
            stationIds: t.stationIds.filter((id) => id !== stationId),
            links: t.links?.filter(([a, b]) => a !== stationId && b !== stationId),
          }))
          .filter((t) => t.stationIds.length >= 2),
      };
    });
    if (selection?.type === 'station' && selection.id === stationId) {
      setSelection(null);
    }
  };

  const handleRestoreStation = (stationId: string) => {
    const item = deletedStations.find((d) => d.station.id === stationId);
    if (!item) return;
    setDeletedStations((prev) => prev.filter((d) => d.station.id !== stationId));
    commitChange((prev) => ({
      ...prev,
      stations: { ...prev.stations, [item.station.id]: item.station },
      lines: prev.lines.map((l) =>
        item.lineIds.includes(l.id) && !l.stationIds.includes(item.station.id)
          ? { ...l, stationIds: [...l.stationIds, item.station.id] }
          : l
      ),
    }));
  };

  const handlePermanentDeleteStation = (stationId: string) => {
    setDeletedStations((prev) => prev.filter((d) => d.station.id !== stationId));
  };

  const handleStationClick = (stationId: string) => {
    if (tool === 'select') {
      setSelection({ type: 'station', id: stationId });
      return;
    }

    if (tool === 'erase') {
      handleDeleteStation(stationId);
      return;
    }

    if (tool === 'draw' && activeLineId) {
      // Connect active line through this existing station
      commitChange((prev) => ({
        ...prev,
        lines: prev.lines.map((l) => {
          if (l.id !== activeLineId) return l;
          if (l.stationIds[l.stationIds.length - 1] === stationId) return l;
          return { ...l, stationIds: [...l.stationIds, stationId] };
        }),
      }));
      setSelection({ type: 'station', id: stationId });
      return;
    }

    if (tool === 'transfer') {
      if (!transferSourceId) {
        setTransferSourceId(stationId);
      } else if (transferSourceId === stationId) {
        setTransferSourceId(null);
      } else {
        const a = transferSourceId;
        const b = stationId;
        commitChange((prev) => {
          const pairMatches = (l: [string, string]) =>
            (l[0] === a && l[1] === b) || (l[0] === b && l[1] === a);

          const hubLinksOf = (tr: typeof prev.transfers[number]): Array<[string, string]> => {
            if (tr.links && tr.links.length > 0) return tr.links;
            const res: Array<[string, string]> = [];
            for (let i = 0; i < tr.stationIds.length - 1; i++) {
              res.push([tr.stationIds[i], tr.stationIds[i + 1]]);
            }
            return res;
          };

          const sameHub = prev.transfers.find(
            (t) => t.stationIds.includes(a) && t.stationIds.includes(b)
          );
          if (sameHub) {
            const curLinks = hubLinksOf(sameHub);
            const hasEdge = curLinks.some(pairMatches);
            if (hasEdge) {
              // Remove just this specific link (if no links left, remove hub)
              const nextLinks = curLinks.filter((l) => !pairMatches(l));
              const connectedIds = Array.from(new Set(nextLinks.flat()));
              const nextTransfers = prev.transfers
                .map((t) =>
                  t.id === sameHub.id
                    ? { ...t, stationIds: connectedIds, links: nextLinks }
                    : t
                )
                .filter((t) => t.stationIds.length >= 2);
              return { ...prev, transfers: nextTransfers };
            } else {
              // Add the 3rd edge (e.g. 1->3 closing a triangle 1-2, 2-3, 1-3!)
              const nextLinks: Array<[string, string]> = [...curLinks, [a, b]];
              return {
                ...prev,
                transfers: prev.transfers.map((t) =>
                  t.id === sameHub.id ? { ...t, links: nextLinks } : t
                ),
              };
            }
          }

          // Merge into existing direct transfer hub(s) so 3, 4+ stations cleanly form one multi-color hub!
          const matchingDirect = prev.transfers.filter(
            (t) =>
              t.type === 'direct' && (t.stationIds.includes(a) || t.stationIds.includes(b))
          );
          const mergedIds = Array.from(
            new Set([a, b, ...matchingDirect.flatMap((t) => t.stationIds)])
          );
          const mergedLinks: Array<[string, string]> = [
            ...matchingDirect.flatMap((t) => hubLinksOf(t)),
            [a, b],
          ];
          const remaining = prev.transfers.filter((t) => !matchingDirect.includes(t));
          const stA = prev.stations[a];
          const stB = prev.stations[b];
          const sameName =
            stA && stB && stA.name.trim().toLowerCase() === stB.name.trim().toLowerCase();

          return {
            ...prev,
            transfers: [
              ...remaining,
              {
                id: matchingDirect[0]?.id || `tr-${Date.now()}`,
                stationIds: mergedIds,
                links: mergedLinks,
                type: 'direct',
                locked: Boolean(sameName),
              },
            ],
          };
        });
        setTransferSourceId(null);
      }
    }
  };

  const handleLineClick = (lineId: string) => {
    setActiveLineId(lineId);
    setSelection({ type: 'line', id: lineId });
  };

  const handleUpdateStation = (id: string, patch: Partial<MetroStation>) => {
    commitChange((prev) => {
      const st = prev.stations[id];
      if (!st) return prev;
      return {
        ...prev,
        stations: { ...prev.stations, [id]: { ...st, ...patch } },
      };
    });
  };

  const handleUpdateLine = (id: string, patch: Partial<MetroLine>) => {
    const STYLE_KEYS: Array<keyof MetroLine> = [
      'color',
      'textColor',
      'lineType',
      'badgeStyle',
      'customLineTypeId',
      'customBadgeId',
      'badgeSvg',
      'customCss',
    ];
    const stylePatch: Partial<MetroLine> = {};
    for (const k of STYLE_KEYS) {
      if (k in patch) {
        (stylePatch as Record<string, unknown>)[k] = patch[k];
      }
    }
    const isStyleEdit = Object.keys(stylePatch).length > 0 && !('code' in patch);
    const targetLine = map.lines.find((l) => l.id === id);
    const sharedCode = targetLine?.code.trim().toLowerCase();

    commitChange((prev) => ({
      ...prev,
      lines: prev.lines.map((l) => {
        if (l.id === id) return { ...l, ...patch };
        // Design-system propagation: editing style of a line entity updates all lines assigned that same palette code
        if (isStyleEdit && sharedCode && l.code.trim().toLowerCase() === sharedCode) {
          return { ...l, ...stylePatch };
        }
        return l;
      }),
    }));

    // If active theme is a user's custom style, sync changes back into its palette swatch too
    // IMPORTANT: use functional updater so we never overwrite customBadges/customLineTypes added in the same tick!
    if (isStyleEdit && sharedCode && userEmail) {
      setCustomThemes((prevThemes) => {
        const currentCustom = prevThemes.find((ct) => ct.id === map.themeId);
        if (!currentCustom) return prevThemes;
        const hasSwatch = currentCustom.palette.some(
          (sw) => sw.code.trim().toLowerCase() === sharedCode
        );
        if (!hasSwatch) return prevThemes;
        const nextPalette = currentCustom.palette.map((sw) => {
          if (sw.code.trim().toLowerCase() !== sharedCode) return sw;
          return {
            ...sw,
            color: stylePatch.color ?? sw.color,
            textColor: stylePatch.textColor ?? sw.textColor,
            lineType: stylePatch.lineType ?? sw.lineType,
            badgeStyle: stylePatch.badgeStyle ?? sw.badgeStyle,
            customLineTypeId:
              'customLineTypeId' in stylePatch ? stylePatch.customLineTypeId : sw.customLineTypeId,
            customBadgeId:
              'customBadgeId' in stylePatch ? stylePatch.customBadgeId : sw.customBadgeId,
            badgeSvg: 'badgeSvg' in stylePatch ? stylePatch.badgeSvg : sw.badgeSvg,
            lineCss: 'customCss' in stylePatch ? stylePatch.customCss : sw.lineCss,
          };
        });
        return saveUserCustomTheme(userEmail, { ...currentCustom, palette: nextPalette });
      });
    }
  };

  const handleDeleteLine = (id: string) => {
    const found = map.lines.find((l) => l.id === id);
    if (found) {
      setDeletedLines((prev) => [found, ...prev.filter((l) => l.id !== id)]);
    }
    commitChange((prev) => ({
      ...prev,
      lines: prev.lines.filter((l) => l.id !== id),
    }));
    if (activeLineId === id) setActiveLineId(null);
    if (selection?.type === 'line' && selection.id === id) setSelection(null);
  };

  const handleRestoreLine = (id: string) => {
    const found = deletedLines.find((l) => l.id === id);
    if (!found) return;
    setDeletedLines((prev) => prev.filter((l) => l.id !== id));
    commitChange((prev) => ({
      ...prev,
      lines: [...prev.lines, found],
    }));
  };

  const handlePermanentDeleteLine = (id: string) => {
    setDeletedLines((prev) => prev.filter((l) => l.id !== id));
  };

  const handleRemoveStationFromLine = (lineId: string, stationId: string) => {
    const st = map.stations[stationId];
    if (st) {
      setDeletedStations((prev) => {
        const existing = prev.find((d) => d.station.id === stationId);
        if (existing) {
          return prev.map((d) =>
            d.station.id === stationId
              ? { ...d, lineIds: Array.from(new Set([...d.lineIds, lineId])) }
              : d
          );
        }
        return [{ station: st, lineIds: [lineId] }, ...prev];
      });
    }
    commitChange((prev) => ({
      ...prev,
      lines: prev.lines.map((l) =>
        l.id === lineId
          ? { ...l, stationIds: l.stationIds.filter((s) => s !== stationId) }
          : l
      ),
    }));
  };

  const handleDeleteTransfer = (transferId: string) => {
    commitChange((prev) => ({
      ...prev,
      transfers: prev.transfers.filter((t) => t.id !== transferId),
    }));
  };

  const handleUpdateMapMeta = (
    patch: Partial<Pick<MetroMapData, 'title' | 'subtitle' | 'city' | 'referenceImage' | 'emoji' | 'gridSize'>>
  ) => {
    commitChange((prev) => {
      if (patch.gridSize !== undefined && patch.gridSize > 0 && prev.settings.snapToGrid) {
        const g = patch.gridSize;
        const snap = (v: number) => Math.round(v / g) * g;
        const nextStations: MetroMapData['stations'] = {};
        for (const [sid, st] of Object.entries(prev.stations)) {
          nextStations[sid] = { ...st, x: snap(st.x), y: snap(st.y) };
        }
        const nextLines = prev.lines.map((ln) => {
          if (!ln.segmentWaypoints) return ln;
          const nextWps: Record<string, Point[]> = {};
          for (const [k, pts] of Object.entries(ln.segmentWaypoints)) {
            nextWps[k] = pts.map((p) => ({ x: snap(p.x), y: snap(p.y) }));
          }
          return { ...ln, segmentWaypoints: nextWps };
        });
        return { ...prev, ...patch, stations: nextStations, lines: nextLines };
      }
      return { ...prev, ...patch };
    });
  };

  const handleUpdateSettings = (patch: Partial<MapSettings>) => {
    commitChange((prev) => {
      const next: MetroMapData = {
        ...prev,
        settings: { ...prev.settings, ...patch },
      };
      if (patch.geoGridDensity !== undefined && next.settings.layoutMode === 'geo') {
        return applyGeoLayout(next);
      }
      return next;
    });
  };

  const handleThemeChange = (themeId: string) => {
    commitChange((prev) => ({ ...prev, themeId }));
  };

  const handleLoadPreset = useCallback(async (presetKey: string) => {
    if (presetKey.startsWith('project:')) {
      const projId = presetKey.slice('project:'.length);
      const found = userProjects.find((p) => p.id === projId);
      if (found) {
        commitChange(() => ({ ...found.currentData, isOfficial: false }), false);
        setActiveProjectId(found.id);
        setActiveLineId(found.currentData.lines[0]?.id ?? null);
        setSelection(null);
        setTool('select');
        setHasUnsavedChanges(false);
      }
      return;
    }

    if (presetKey.startsWith('saved:')) {
      const savedId = presetKey.slice('saved:'.length);
      const found = savedVersions.find((v) => v.id === savedId);
      if (found) {
        commitChange(() => ({ ...found.data, isOfficial: false }), false);
        setActiveProjectId(null);
        setActiveLineId(found.data.lines[0]?.id ?? null);
        setSelection(null);
        setTool('select');
        setHasUnsavedChanges(false);
      }
      return;
    }

    if (presetKey === 'moscow-full') {
      const next: MetroMapData = {
        ...createMoscowFullPreset(),
        isOfficial: false,
        sourcePresetId: 'moscow-full',
      };
      commitChange(() => next, false);
      setActiveProjectId(null);
      setActiveLineId(next.lines[0]?.id ?? null);
      setSelection(null);
      setTool('select');
      setHasUnsavedChanges(false);
      return;
    }

    if (presetKey === 'moscow-mini') {
      const next: MetroMapData = {
        ...createMoscowDemoPreset(),
        isOfficial: false,
        sourcePresetId: 'moscow-mini',
      };
      setActiveProjectId(null);
      setHasUnsavedChanges(false);
      commitChange(() => next, false);
      setActiveLineId(next.lines[0]?.id ?? null);
      setSelection(null);
      setMultiSelection([]);
      setTool('select');
      return;
    }

    if (presetKey === 'showcase') {
      const next: MetroMapData = {
        ...createShowcasePreset(),
        isOfficial: false,
        sourcePresetId: 'showcase',
      };
      setActiveProjectId(null);
      setHasUnsavedChanges(false);
      commitChange(() => next, false);
      setActiveLineId(next.lines[0]?.id ?? null);
      setSelection(null);
      setMultiSelection([]);
      setTool('select');
      return;
    }

    if (presetKey === 'empty') {
      const baseEmpty = createEmptyMapPreset(map.themeId);
      const nextNum = userProjects.length + 1;
      const newTitle = uiLang === 'ru' ? `Новая схема ${nextNum}` : `New Map ${nextNum}`;
      const next: MetroMapData = {
        ...baseEmpty,
        title: newTitle,
        city: newTitle,
        emoji: '🚇',
        isOfficial: false,
        sourcePresetId: undefined,
      };
      commitChange(() => next, false);
      setActiveLineId(next.lines[0]?.id ?? null);
      setSelection(null);
      setMultiSelection([]);
      setTool('draw');
      if (userEmail) {
        const { projects, savedProject } = upsertProjectVersion(userEmail, next, {
          name: newTitle,
          note: 'v1',
        });
        setUserProjects(projects);
        setActiveProjectId(savedProject.id);
        setHasUnsavedChanges(false);
        showToast(
          uiLang === 'ru'
            ? `Создана и сохранена в «Мои»: ${savedProject.name}`
            : `Created and saved to My: ${savedProject.name}`
        );
      } else {
        setActiveProjectId(null);
        setHasUnsavedChanges(false);
      }
      return;
    }

    // Load any of the 20 real-world city presets from /presets/<slug>.json
    try {
      setLoadingPreset(true);
      const res = await fetch(assetUrl(`/presets/${presetKey}.json`)!, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const loaded = (await res.json()) as MetroMapData;
      const next: MetroMapData = {
        ...loaded,
        isOfficial: false,
        sourcePresetId: presetKey,
      };
      setActiveProjectId(null);
      setHasUnsavedChanges(false);
      commitChange(() => next, false);
      setActiveLineId(next.lines[0]?.id ?? null);
      setSelection(null);
      setMultiSelection([]);
      setTool('select');
    } catch (err) {
      console.error('Failed to load preset:', presetKey, err);
      alert(`Не удалось загрузить карту города (${presetKey}).`);
    } finally {
      setLoadingPreset(false);
    }
  }, [commitChange, map.themeId, savedVersions, userProjects]);

  const showToast = (msg: string) => {
    setSaveToast(msg);
    window.setTimeout(() => setSaveToast(null), 2600);
  };

  const handleSignInEmail = (email: string) => {
    setUserEmail(email);
    setUserProjects(loadUserProjects(email));
    setCustomThemes(loadUserCustomThemes(email));
  };

  const handleSaveCustomTheme = (nextTheme: MetroTheme) => {
    if (!userEmail) return;
    const list = saveUserCustomTheme(userEmail, nextTheme);
    setCustomThemes(list);
    handleThemeChange(nextTheme.id);
    showToast(`${uiLang === 'ru' ? 'Стиль сохранён' : 'Style saved'}: ${nextTheme.name}`);
  };

  const handleDeleteCustomTheme = (themeId: string) => {
    if (!userEmail) return;
    const list = deleteUserCustomTheme(userEmail, themeId);
    setCustomThemes(list);
    if (map.themeId === themeId) handleThemeChange('moscow-2026');
  };

  const handleUploadSvgAsset = (file: File, publishToCommunity: boolean) => {
    if (!userEmail) {
      setAccountModalOpen(true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '').trim();
      if (!text.includes('<svg')) {
        alert(uiLang === 'ru' ? 'Выберите корректный .svg файл.' : 'Please select a valid .svg file.');
        return;
      }
      const asset: SvgBucketAsset = {
        id: `usr-svg-${Date.now()}`,
        name: file.name.replace(/\.svg$/i, ''),
        category: publishToCommunity
          ? uiLang === 'ru' ? 'Комьюнити' : 'Community'
          : uiLang === 'ru' ? 'Мои SVG' : 'My SVGs',
        width: 56,
        height: 56,
        svg: text,
        builtin: false,
        community: publishToCommunity,
        ownerEmail: userEmail,
      };
      setUserSvgAssets((prev) => [asset, ...prev]);
    };
    reader.readAsText(file);
  };

  const handleDeleteSvgAsset = (assetId: string) => {
    setUserSvgAssets((prev) => prev.filter((a) => a.id !== assetId));
  };

  const handleInsertSvgToMap = (asset: SvgBucketAsset) => {
    const ov: MapSvgOverlay = {
      id: `ov-${Date.now()}`,
      assetId: asset.id,
      name: asset.name,
      x: Math.round(map.canvasWidth / 2 - asset.width / 2),
      y: Math.round(map.canvasHeight / 2 - asset.height / 2),
      width: asset.width,
      height: asset.height,
      rotation: 0,
      opacity: 1,
      svg: asset.svg,
    };
    commitChange((prev) => ({
      ...prev,
      svgOverlays: [...(prev.svgOverlays || []), ov],
    }));
    setSvgBucketOpen(false);
    setTool('select');
    setMultiSelection([]);
    setSelection({ type: 'svg', id: ov.id });
    setFocusPoint({
      x: ov.x + ov.width / 2,
      y: ov.y + ov.height / 2,
      seq: Date.now(),
    });
    showToast(`${uiLang === 'ru' ? 'Добавлено на карту' : 'Inserted'}: ${asset.name}`);
  };

  const handleMoveSvgOverlay = (overlayId: string, x: number, y: number, commit = false) => {
    const updater = (prev: MetroMapData): MetroMapData => ({
      ...prev,
      svgOverlays: (prev.svgOverlays || []).map((o) =>
        o.id === overlayId ? { ...o, x, y } : o
      ),
    });
    if (commit) commitChange(updater);
    else setMap(updater);
  };

  const handleResizeSvgOverlay = (
    overlayId: string,
    width: number,
    height: number,
    commit = false
  ) => {
    const updater = (prev: MetroMapData): MetroMapData => ({
      ...prev,
      svgOverlays: (prev.svgOverlays || []).map((o) =>
        o.id === overlayId ? { ...o, width, height } : o
      ),
    });
    if (commit) commitChange(updater);
    else setMap(updater);
  };

  const handleRotateSvgOverlay = (overlayId: string, rotation: number, commit = false) => {
    const updater = (prev: MetroMapData): MetroMapData => ({
      ...prev,
      svgOverlays: (prev.svgOverlays || []).map((o) =>
        o.id === overlayId ? { ...o, rotation } : o
      ),
    });
    if (commit) commitChange(updater);
    else setMap(updater);
  };

  const handleUpdateSvgOverlay = (overlayId: string, patch: Partial<MapSvgOverlay>) => {
    commitChange((prev) => ({
      ...prev,
      svgOverlays: (prev.svgOverlays || []).map((o) =>
        o.id === overlayId ? { ...o, ...patch } : o
      ),
    }));
  };

  const handleRemoveSvgFromMap = (overlayId: string) => {
    commitChange((prev) => ({
      ...prev,
      svgOverlays: (prev.svgOverlays || []).filter((o) => o.id !== overlayId),
    }));
    if (selection?.type === 'svg' && selection.id === overlayId) setSelection(null);
  };

  const handleCreateShape = (points: Point[]) => {
    const zts = getZoneTypes(map);
    const park = zts[0];
    const shape: MapPolygonShape = {
      id: `shape-${Date.now()}`,
      name: park.name,
      zoneTypeId: park.id,
      points,
      fill: park.fill,
      stroke: park.stroke,
      opacity: park.opacity,
      smooth: false,
      cornerRadius: 0,
    };
    commitChange((prev) => ({
      ...prev,
      zoneTypes: prev.zoneTypes && prev.zoneTypes.length > 0 ? prev.zoneTypes : zts,
      underlayShapes: [...(prev.underlayShapes || []), shape],
    }));
    setTool('select');
    setMultiSelection([]);
    setSelection({ type: 'shape', id: shape.id });
  };

  const handleUpdateShapePoints = (shapeId: string, points: Point[], commit = false) => {
    const updater = (prev: MetroMapData): MetroMapData => ({
      ...prev,
      underlayShapes: (prev.underlayShapes || []).map((s) =>
        s.id === shapeId ? { ...s, points } : s
      ),
    });
    if (commit) commitChange(updater);
    else setMap(updater);
  };

  const handleUpdateShapeGeometry = (
    shapeId: string,
    points: Point[],
    bezierHandles?: Array<BezierHandlePair | undefined>,
    commit = false
  ) => {
    const updater = (prev: MetroMapData): MetroMapData => ({
      ...prev,
      underlayShapes: (prev.underlayShapes || []).map((s) =>
        s.id === shapeId ? { ...s, points, bezierHandles } : s
      ),
    });
    if (commit) commitChange(updater);
    else setMap(updater);
  };

  const isCustomTheme = customThemes.some((ct) => ct.id === map.themeId);

  const handleUpsertCustomLineType = (def: CustomLineTypeDef) => {
    if (!userEmail) return;
    setCustomThemes((prevThemes) => {
      const current = prevThemes.find((ct) => ct.id === map.themeId);
      if (!current) return prevThemes;
      const list = current.customLineTypes || [];
      const nextList = list.some((x) => x.id === def.id)
        ? list.map((x) => (x.id === def.id ? def : x))
        : [...list, def];
      return saveUserCustomTheme(userEmail, { ...current, customLineTypes: nextList });
    });
  };

  const handleDeleteCustomLineType = (id: string) => {
    if (!userEmail) return;
    const current = customThemes.find((ct) => ct.id === map.themeId);
    if (!current) return;
    const nextList = (current.customLineTypes || []).filter((x) => x.id !== id);
    const nextPalette = current.palette.map((sw) =>
      sw.customLineTypeId === id ? { ...sw, customLineTypeId: undefined, lineCss: undefined } : sw
    );
    setCustomThemes(
      saveUserCustomTheme(userEmail, { ...current, customLineTypes: nextList, palette: nextPalette })
    );
    commitChange((prev) => ({
      ...prev,
      lines: prev.lines.map((l) =>
        l.customLineTypeId === id ? { ...l, customLineTypeId: undefined } : l
      ),
    }));
  };

  const handleUpsertCustomBadge = (def: CustomBadgeDef) => {
    if (!userEmail) return;
    setCustomThemes((prevThemes) => {
      const current = prevThemes.find((ct) => ct.id === map.themeId);
      if (!current) return prevThemes;
      const list = current.customBadges || [];
      const nextList = list.some((x) => x.id === def.id)
        ? list.map((x) => (x.id === def.id ? def : x))
        : [...list, def];
      return saveUserCustomTheme(userEmail, { ...current, customBadges: nextList });
    });
  };

  const handleDeleteCustomBadge = (id: string) => {
    if (!userEmail) return;
    const current = customThemes.find((ct) => ct.id === map.themeId);
    if (!current) return;
    const nextList = (current.customBadges || []).filter((x) => x.id !== id);
    const nextPalette = current.palette.map((sw) =>
      sw.customBadgeId === id ? { ...sw, customBadgeId: undefined, badgeSvg: undefined } : sw
    );
    setCustomThemes(
      saveUserCustomTheme(userEmail, { ...current, customBadges: nextList, palette: nextPalette })
    );
    commitChange((prev) => ({
      ...prev,
      lines: prev.lines.map((l) =>
        l.customBadgeId === id ? { ...l, customBadgeId: undefined, badgeSvg: undefined } : l
      ),
    }));
  };

  const handleUpsertCustomMarker = (def: CustomMarkerDef) => {
    if (!userEmail) return;
    setCustomThemes((prevThemes) => {
      const current = prevThemes.find((ct) => ct.id === map.themeId);
      if (!current) return prevThemes;
      const list = current.customMarkers || [];
      const nextList = list.some((x) => x.id === def.id)
        ? list.map((x) => (x.id === def.id ? def : x))
        : [...list, def];
      return saveUserCustomTheme(userEmail, { ...current, customMarkers: nextList });
    });
  };

  const handleDeleteCustomMarker = (id: string) => {
    if (!userEmail) return;
    const current = customThemes.find((ct) => ct.id === map.themeId);
    if (!current) return;
    const nextList = (current.customMarkers || []).filter((x) => x.id !== id);
    setCustomThemes(
      saveUserCustomTheme(userEmail, {
        ...current,
        customMarkers: nextList,
        activeCustomMarkerId:
          current.activeCustomMarkerId === id ? undefined : current.activeCustomMarkerId,
      })
    );
    commitChange((prev) => ({
      ...prev,
      lines: prev.lines.map((l) =>
        l.customMarkerId === id ? { ...l, customMarkerId: undefined } : l
      ),
    }));
  };

  const handleUpsertCustomStatus = (def: CustomStationStatusDef) => {
    if (!userEmail) return;
    setCustomThemes((prevThemes) => {
      const current = prevThemes.find((ct) => ct.id === map.themeId);
      if (!current) return prevThemes;
      const list = current.customStationStatuses || [];
      const nextList = list.some((x) => x.id === def.id)
        ? list.map((x) => (x.id === def.id ? def : x))
        : [...list, def];
      return saveUserCustomTheme(userEmail, { ...current, customStationStatuses: nextList });
    });
  };

  const handleDeleteCustomStatus = (id: string) => {
    if (!userEmail) return;
    const current = customThemes.find((ct) => ct.id === map.themeId);
    if (!current) return;
    const nextList = (current.customStationStatuses || []).filter((x) => x.id !== id);
    setCustomThemes(saveUserCustomTheme(userEmail, { ...current, customStationStatuses: nextList }));
    commitChange((prev) => {
      const nextStations = { ...prev.stations };
      for (const sid of Object.keys(nextStations)) {
        if (nextStations[sid].customStatusId === id) {
          nextStations[sid] = { ...nextStations[sid], customStatusId: undefined };
        }
      }
      return { ...prev, stations: nextStations };
    });
  };

  const handleAddPaletteSwatch = (lineId: string) => {
    if (!userEmail) {
      setAccountModalOpen(true);
      return;
    }
    const current = customThemes.find((ct) => ct.id === map.themeId);
    if (!current) {
      setEditingCustomTheme(null);
      setCustomStyleModalOpen(true);
      return;
    }
    const freshColors = [
      '#E42313', '#0078C9', '#009A49', '#F59E0B', '#8B5CF6', '#EC4899',
      '#14B8A6', '#F97316', '#4F46E5', '#84CC16', '#991B1B', '#0EA5E9',
      '#059669', '#FB7185', '#7E22CE', '#D97706', '#475569', '#10B981',
      '#BE185D', '#1D4ED8', '#65A30D', '#C2410C', '#6366F1', '#334155',
    ];
    const nextNum = current.palette.length + 1;
    const nextCode = String(nextNum);
    const nextColor = freshColors[(nextNum - 1) % freshColors.length];
    const newSwatch = {
      code: nextCode,
      name: uiLang === 'en' ? `Line ${nextCode}` : `Линия ${nextCode}`,
      nameEn: `Line ${nextCode}`,
      color: nextColor,
      textColor: '#FFFFFF',
      lineType: 'metro' as const,
      badgeStyle: 'circle' as const,
    };
    const nextTheme: MetroTheme = {
      ...current,
      palette: [...current.palette, newSwatch],
    };
    setCustomThemes(saveUserCustomTheme(userEmail, nextTheme));
    commitChange((prev) => ({
      ...prev,
      lines: prev.lines.map((l) =>
        l.id === lineId
          ? {
              ...l,
              code: newSwatch.code,
              color: newSwatch.color,
              textColor: newSwatch.textColor,
              lineType: newSwatch.lineType,
              badgeStyle: newSwatch.badgeStyle,
              customLineTypeId: undefined,
              customBadgeId: undefined,
              badgeSvg: undefined,
              customCss: undefined,
            }
          : l
      ),
    }));
    setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>('input[data-line-name-input="true"]');
      if (input) {
        input.focus();
        input.select();
      }
    }, 40);
  };

  const handleUpdateShape = (shapeId: string, patch: Partial<MapPolygonShape>) => {
    commitChange((prev) => ({
      ...prev,
      underlayShapes: (prev.underlayShapes || []).map((s) =>
        s.id === shapeId ? { ...s, ...patch } : s
      ),
    }));
  };

  const handleDeleteShape = (shapeId: string) => {
    commitChange((prev) => ({
      ...prev,
      underlayShapes: (prev.underlayShapes || []).filter((s) => s.id !== shapeId),
    }));
    if (selection?.type === 'shape' && selection.id === shapeId) setSelection(null);
  };

  const handleUpdateZoneType = (zoneTypeId: string, patch: Partial<ZoneTypeStyle>) => {
    commitChange((prev) => {
      const list = getZoneTypes(prev);
      return {
        ...prev,
        zoneTypes: list.map((z) => (z.id === zoneTypeId ? { ...z, ...patch } : z)),
      };
    });
  };

  const handleCreateZoneType = (name: string, fill: string, stroke?: string): string => {
    const id = `zone-${Date.now()}`;
    const newZone: ZoneTypeStyle = {
      id,
      name,
      fill,
      stroke,
      strokeWidth: stroke ? 1.5 : 0,
      opacity: 0.75,
    };
    commitChange((prev) => ({
      ...prev,
      zoneTypes: [...getZoneTypes(prev), newZone],
    }));
    return id;
  };

  const handleMoveMulti = (dx: number, dy: number, commit = false) => {
    const updater = (prev: MetroMapData): MetroMapData => {
      if (dx === 0 && dy === 0) return prev;
      const nextStations = { ...prev.stations };
      const nextSvgs = prev.svgOverlays ? [...prev.svgOverlays] : undefined;
      const nextShapes = prev.underlayShapes ? [...prev.underlayShapes] : undefined;
      for (const it of multiSelection) {
        if (it.type === 'station' && nextStations[it.id]) {
          const st = nextStations[it.id];
          nextStations[it.id] = { ...st, x: st.x + dx, y: st.y + dy };
        } else if (it.type === 'svg' && nextSvgs) {
          const idx = nextSvgs.findIndex((o) => o.id === it.id);
          if (idx >= 0) {
            nextSvgs[idx] = { ...nextSvgs[idx], x: nextSvgs[idx].x + dx, y: nextSvgs[idx].y + dy };
          }
        } else if (it.type === 'shape' && nextShapes) {
          const idx = nextShapes.findIndex((s) => s.id === it.id);
          if (idx >= 0) {
            nextShapes[idx] = {
              ...nextShapes[idx],
              points: nextShapes[idx].points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
            };
          }
        }
      }
      return { ...prev, stations: nextStations, svgOverlays: nextSvgs, underlayShapes: nextShapes };
    };
    if (commit) commitChange(updater);
    else setMap(updater);
  };

  const handleAlignMulti = (mode: AlignMode) => {
    if (multiSelection.length < 2) return;
    commitChange((prev) => alignSelectedObjects(prev, multiSelection, mode));
  };

  const handleAlignVertices = (
    mode: 'left' | 'center-x' | 'right' | 'top' | 'center-y' | 'bottom'
  ) => {
    if (!selectedVertices || selectedVertices.indices.length < 2) return;
    commitChange((prev) => {
      const sh = prev.underlayShapes?.find((s) => s.id === selectedVertices.shapeId);
      if (!sh) return prev;
      const pts = selectedVertices.indices
        .map((i) => sh.points[i])
        .filter((p): p is Point => Boolean(p));
      if (pts.length < 2) return prev;
      const minX = Math.min(...pts.map((p) => p.x));
      const maxX = Math.max(...pts.map((p) => p.x));
      const minY = Math.min(...pts.map((p) => p.y));
      const maxY = Math.max(...pts.map((p) => p.y));
      const cx = Math.round((minX + maxX) / 2);
      const cy = Math.round((minY + maxY) / 2);
      const selSet = new Set(selectedVertices.indices);
      const nextPts = sh.points.map((p, i) => {
        if (!selSet.has(i)) return p;
        if (mode === 'left') return { ...p, x: minX };
        if (mode === 'right') return { ...p, x: maxX };
        if (mode === 'center-x') return { ...p, x: cx };
        if (mode === 'top') return { ...p, y: minY };
        if (mode === 'bottom') return { ...p, y: maxY };
        return { ...p, y: cy };
      });
      return {
        ...prev,
        underlayShapes: (prev.underlayShapes || []).map((s) =>
          s.id === sh.id ? { ...s, points: nextPts } : s
        ),
      };
    });
  };

  const handleSignOutEmail = () => {
    signOutAccount();
    setUserEmail(null);
    setUserProfile(undefined);
    setUserProjects([]);
    setCustomThemes([]);
    setActiveProjectId(null);
  };

  const handleUpdateProfile = (profile: UserProfile) => {
    if (!userEmail) return;
    const saved = saveUserProfile(userEmail, profile);
    setUserProfile(saved);
  };

  const authorLabel = userProfile?.displayName?.trim()
    ? userProfile.nickname?.trim()
      ? `${userProfile.displayName.trim()} (@${userProfile.nickname.trim()})`
      : userProfile.displayName.trim()
    : userProfile?.nickname?.trim()
    ? `@${userProfile.nickname.trim()}`
    : userEmail?.split('@')[0] || 'User';

  const handleAddUserSvg = (data: {
    name: string;
    category: string;
    svg: string;
    publishToCommunity: boolean;
  }) => {
    if (!userEmail) return;
    const asset: SvgBucketAsset = {
      id: `user-svg-${Date.now()}`,
      name: data.name,
      category: data.category,
      city: data.category,
      width: 64,
      height: 64,
      svg: data.svg,
      community: data.publishToCommunity,
      ownerEmail: userEmail,
      authorName: authorLabel,
    };
    setUserSvgAssets((prev) => [asset, ...prev]);
    showToast(
      data.publishToCommunity
        ? uiLang === 'ru'
          ? `SVG «${data.name}» опубликован в комьюнити`
          : `SVG "${data.name}" published to community`
        : uiLang === 'ru'
        ? `SVG «${data.name}» добавлен в «Мои SVG»`
        : `SVG "${data.name}" saved to My SVGs`
    );
  };

  const maybeForkCustomStyleForMap = (targetMap: MetroMapData, styleLabel: string): MetroMapData => {
    if (!userEmail) return targetMap;
    // If map uses a built-in stock style AND user customized visual style properties, auto-save a linked custom style
    const isStockTheme = Boolean(METRO_THEMES[targetMap.themeId]);
    if (!isStockTheme) return targetMap;
    const hasStyleEdits =
      Math.abs((targetMap.settings.lineWidthScale ?? 1) - 1) > 0.01 ||
      Math.abs((targetMap.settings.cornerRadiusScale ?? 1) - 1) > 0.01 ||
      Boolean(targetMap.settings.moscowFontPreset && targetMap.settings.moscowFontPreset !== 'moscow-sans') ||
      targetMap.lines.some((l) => Boolean(l.customCss?.trim() || l.badgeSvg?.trim())) ||
      Boolean(targetMap.zoneTypes && targetMap.zoneTypes.length > 0);
    if (!hasStyleEdits) return targetMap;

    const baseTheme = METRO_THEMES[targetMap.themeId] || METRO_THEMES['moscow-2026'];
    const newThemeId = `custom-style-${Date.now()}`;
    const forkedTheme: MetroTheme = {
      ...baseTheme,
      id: newThemeId,
      name: `${styleLabel} (${uiLang === 'ru' ? 'Стиль' : 'Style'})`,
      cityLabel: targetMap.city,
      lineWidth: +(baseTheme.lineWidth * (targetMap.settings.lineWidthScale ?? 1)).toFixed(1),
      cornerRadius: Math.round(baseTheme.cornerRadius * (targetMap.settings.cornerRadiusScale ?? 1)),
      palette: targetMap.lines.slice(0, 24).map((l) => ({
        code: l.code,
        name: l.name,
        nameEn: l.nameEn,
        color: l.color,
        textColor: l.textColor || '#FFFFFF',
        lineType: l.lineType,
        badgeStyle: l.badgeStyle,
        lineCss: l.customCss,
        badgeSvg: l.badgeSvg,
      })),
    };
    const nextThemes = saveUserCustomTheme(userEmail, forkedTheme);
    setCustomThemes(nextThemes);
    const updatedMap: MetroMapData = { ...targetMap, themeId: newThemeId };
    setMap(updatedMap);
    return updatedMap;
  };

  const handleSaveNewAccountProject = (name: string, note: string) => {
    if (!userEmail) {
      setAccountModalOpen(true);
      return;
    }
    const mapToSave = stripOfficialMetadataForUserMap(maybeForkCustomStyleForMap(map, name));
    setMap(mapToSave);
    const { projects, savedProject } = upsertProjectVersion(userEmail, mapToSave, {
      name,
      note: note || 'v1',
    });
    setUserProjects(projects);
    setActiveProjectId(savedProject.id);
    setHasUnsavedChanges(false);
    showToast(`${uiLang === 'ru' ? 'Сохранено' : 'Saved'}: ${savedProject.name}`);
  };

  const handleSaveAccountVersion = (projectId: string, note: string) => {
    if (!userEmail) return;
    const existing = userProjects.find((p) => p.id === projectId);
    const hitLimit = Boolean(existing && existing.versions.length >= 5);
    const mapToSave = stripOfficialMetadataForUserMap(
      maybeForkCustomStyleForMap(map, existing?.name || map.city)
    );
    setMap(mapToSave);
    const { projects, savedProject } = upsertProjectVersion(userEmail, mapToSave, {
      projectId,
      note,
    });
    setUserProjects(projects);
    setActiveProjectId(savedProject.id);
    setHasUnsavedChanges(false);
    showToast(
      hitLimit
        ? uiLang === 'ru'
          ? `Достигнут лимит 5 версий — самая старая версия заменена (${savedProject.name})`
          : `Max 5 versions reached — oldest version replaced (${savedProject.name})`
        : `${uiLang === 'ru' ? 'Версия сохранена' : 'Version saved'}: ${savedProject.name} (${savedProject.versions.length}/5)`
    );
  };

  const handleOpenAccountProject = (proj: UserProject) => {
    if (userEmail) {
      setCustomThemes(loadUserCustomThemes(userEmail));
    }
    const resolvedThemeId = proj.currentData.themeId || proj.themeId;
    commitChange(
      () => ({ ...proj.currentData, themeId: resolvedThemeId, isOfficial: false }),
      false
    );
    setActiveProjectId(proj.id);
    setActiveLineId(proj.currentData.lines[0]?.id ?? null);
    setSelection(null);
    setMultiSelection([]);
    setTool('select');
    setHasUnsavedChanges(false);
  };

  const handleRestoreAccountVersion = (proj: UserProject, ver: ProjectVersion) => {
    if (userEmail) {
      setCustomThemes(loadUserCustomThemes(userEmail));
    }
    const resolvedThemeId = ver.data.themeId || proj.themeId;
    commitChange(
      () => ({ ...ver.data, themeId: resolvedThemeId, isOfficial: false }),
      false
    );
    setActiveProjectId(proj.id);
    setActiveLineId(ver.data.lines[0]?.id ?? null);
    setSelection(null);
    setMultiSelection([]);
    setTool('select');
    setHasUnsavedChanges(false);
    showToast(`${uiLang === 'ru' ? 'Открыта версия' : 'Restored'}: ${ver.note}`);
  };

  const handleDeleteAccountProject = (projectId: string) => {
    if (!userEmail) return;
    const next = deleteUserProject(userEmail, projectId);
    setUserProjects(next);
    if (activeProjectId === projectId) setActiveProjectId(null);
  };

  const handleImportAccountProjectFile = (file: File) => {
    if (!userEmail) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as MetroMapData;
        if (parsed && parsed.lines && parsed.stations) {
          const baseName = file.name.replace(/\.json$/i, '') || parsed.title || parsed.city;
          const { projects, savedProject } = upsertProjectVersion(userEmail, parsed, {
            name: baseName,
            note: 'Import JSON',
          });
          setUserProjects(projects);
          setActiveProjectId(savedProject.id);
          commitChange(() => ({ ...parsed, isOfficial: false }));
          setActiveLineId(parsed.lines[0]?.id ?? null);
          setSelection(null);
          showToast(`${uiLang === 'ru' ? 'Импортировано' : 'Imported'}: ${savedProject.name}`);
        }
      } catch {
        alert(uiLang === 'ru' ? 'Не удалось прочитать JSON-файл схемы.' : 'Failed to read JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const handleSaveVersion = () => {
    if (!userEmail) {
      setAccountModalOpen(true);
      return;
    }
    if (activeProjectId && userProjects.some((p) => p.id === activeProjectId)) {
      handleSaveAccountVersion(activeProjectId, '');
      return;
    }
    const defaultName = `${map.city || map.title} (${new Date().toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    })})`;
    const label = window.prompt(
      uiLang === 'ru' ? 'Название карты для личного кабинета:' : 'Map name for your account:',
      defaultName
    );
    if (!label || !label.trim()) return;
    handleSaveNewAccountProject(label.trim(), 'v1');
  };

  const handleResetToOriginal = () => {
    const key = map.sourcePresetId;
    if (key) {
      handleLoadPreset(key);
    }
  };

  const handleSetLayoutMode = (
    mode: 'classic' | 'geo' | 'octolinear' | 'concentric' | 'organic'
  ) => {
    commitChange((prev) => {
      if (mode === 'classic') return applyClassicLayout(prev);
      if (mode === 'geo') return applyGeoLayout(prev);
      if (mode === 'concentric') return applyConcentricLayout(prev);
      if (mode === 'organic') return applyOrganicLayout(prev);
      return applyAutoLayout(prev, { snapToGrid: true, strength: 0.6, iterations: 22 });
    });
  };

  const handleAutoLayoutLine = (lineId: string) => {
    commitChange((prev) => autoLayoutSingleLine(prev, lineId));
  };

  const handleResizeArtboard = (w: number, h: number) => {
    commitChange((prev) => resizeArtboard(prev, w, h));
  };

  const handleResizeArtboardToFit = () => {
    commitChange((prev) => resizeArtboardToFit(prev));
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as MetroMapData;
        if (parsed && parsed.lines && parsed.stations) {
          commitChange(() => parsed);
          setActiveLineId(parsed.lines[0]?.id ?? null);
          setSelection(null);
        }
      } catch {
        alert('Не удалось прочитать JSON-файл схемы.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const lnUnit = t.linesShort;
  const stUnit = t.stationsShort;

  const mySavedOptions = [
    ...userProjects.map((p) => ({
      value: `project:${p.id}`,
      label: `${p.emoji || '🚇'} ${p.name}`,
      badges: [`${p.linesCount} ${lnUnit}`, `${p.stationsCount} ${stUnit}`],
    })),
    ...savedVersions.map((v) => ({
      value: `saved:${v.id}`,
      label: `★ ${v.label}`,
    })),
  ];

  const cityDropdownGroups: DropdownGroup[] = [
    {
      label: t.groupMy,
      options: [
        ...mySavedOptions,
        { value: 'empty', label: t.addAction },
      ],
    },
    {
      label: t.groupRussia,
      options: [
        {
          value: 'moscow-full',
          label: uiLang === 'ru' ? '🇷🇺 Москва' : '🇷🇺 Moscow',
          badges: [`21 ${lnUnit}`, `441 ${stUnit}`],
        },
        ...cityCatalog
          .filter((c) => c.region.toLowerCase() === 'russia' && c.slug !== 'moscow')
          .map((c) => ({
            value: c.slug,
            label: `${getCityFlag(c.slug)} ${uiLang === 'en' ? c.nameEn : c.nameRu}`,
            badges: [`${c.linesCount} ${lnUnit}`, `${c.stationsCount} ${stUnit}`],
          })),
      ],
    },
    {
      label: t.groupCis,
      options: cityCatalog
        .filter((c) => c.region.toLowerCase().includes('cis'))
        .map((c) => ({
          value: c.slug,
          label: `${getCityFlag(c.slug)} ${uiLang === 'en' ? c.nameEn : c.nameRu}`,
          badges: [uiLang === 'ru' ? 'бета' : 'beta'],
        })),
    },
    {
      label: t.groupWorld,
      options: cityCatalog
        .filter((c) => c.region.toLowerCase() === 'world')
        .map((c) => ({
          value: c.slug,
          label: `${getCityFlag(c.slug)} ${uiLang === 'en' ? c.nameEn : c.nameRu}`,
          badges: [uiLang === 'ru' ? 'бета' : 'beta'],
        })),
    },
    {
      label: t.groupDemo,
      options: [{ value: 'showcase', label: t.showcaseTitle }],
    },
  ];

  const activeCitySources = getCitySources(map.sourcePresetId, map.city);

  return (
    <div className="app-shell">
      {/* Top Toolbar */}
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 17L10 7L15 14L20 6"
                  stroke="#FFFFFF"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="4" cy="17" r="2.6" fill="#38BDF8" />
                <circle cx="10" cy="7" r="2.6" fill="#4ADE80" />
                <circle cx="15" cy="14" r="2.6" fill="#FBBF24" />
                <circle cx="20" cy="6" r="2.6" fill="#F472B6" />
              </svg>
            </div>
            <div className="brand-text">
              <span className="brand-title">Metro Studio</span>
              <span className="brand-sub">{t.studioSub}</span>
            </div>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--ui-text-muted)', fontWeight: 500 }}>
              {t.style}
            </span>
            <DropdownSelect
              title={t.style}
              value={theme.id}
              displayLabel={getThemeName(theme.id, theme.name, uiLang)}
              groups={[
                {
                  label: t.groupMy,
                  options: [
                    ...customThemes.map((ct) => ({
                      value: ct.id,
                      label: `★ ${ct.name}`,
                      onEdit: () => {
                        setEditingCustomTheme(ct);
                        setCustomStyleModalOpen(true);
                      },
                    })),
                    {
                      value: '__create_custom_style__',
                      label: t.addAction,
                    },
                  ],
                },
                {
                  label: t.groupPresets,
                  options: THEME_LIST.map((th) => ({
                    value: th.id,
                    label: getThemeName(th.id, th.name, uiLang),
                  })),
                },
              ]}
              onChange={(val) => {
                if (val === '__create_custom_style__') {
                  if (!userEmail) {
                    setAccountModalOpen(true);
                  } else {
                    setEditingCustomTheme(null);
                    setCustomStyleModalOpen(true);
                  }
                  return;
                }
                handleThemeChange(val);
              }}
              minWidth={170}
              noTruncate
            />
          </div>

          <div className="divider-v" />

          <DropdownSelect
            title={t.city}
            value={activeProjectId ? `project:${activeProjectId}` : map.sourcePresetId || ''}
            displayLabel={
              loadingPreset
                ? '…'
                : activeProjectId
                ? `${map.emoji || userProjects.find((p) => p.id === activeProjectId)?.emoji || '🚇'} ${userProjects.find((p) => p.id === activeProjectId)?.name || map.city}`
                : `${map.sourcePresetId === 'showcase' ? '✨' : getCityFlag(map.sourcePresetId)} ${map.city}`
            }
            groups={cityDropdownGroups}
            disabled={loadingPreset}
            onChange={(val) => {
              if (val) handleLoadPreset(val);
            }}
            minWidth={165}
            menuMinWidth={280}
            noTruncate
          />

          <div className="divider-v" />

          <button
            className={!activeProjectId || hasUnsavedChanges ? 'btn btn-primary' : 'btn'}
            disabled={Boolean(activeProjectId && !hasUnsavedChanges)}
            title={
              !activeProjectId
                ? uiLang === 'ru'
                  ? 'Сохранить эту карту и стиль к себе в «Мои»'
                  : 'Save this map & style to My maps'
                : uiLang === 'ru'
                ? 'Сохранить новую версию в истории'
                : 'Save a new version snapshot'
            }
            onClick={() => {
              if (!activeProjectId) {
                if (!userEmail) {
                  setAccountModalOpen(true);
                  return;
                }
                // Fork stock style + save map directly into My projects
                const baseTheme = allThemesMap[map.themeId] || METRO_THEMES['moscow-2026'];
                let mapToSave = map;
                if (METRO_THEMES[map.themeId]) {
                  const newThemeId = `custom-style-${Date.now()}`;
                  const forkedTheme: MetroTheme = {
                    ...baseTheme,
                    id: newThemeId,
                    name: map.city || baseTheme.name,
                    cityLabel: map.city,
                  };
                  setCustomThemes(saveUserCustomTheme(userEmail, forkedTheme));
                  mapToSave = stripOfficialMetadataForUserMap({
                    ...map,
                    themeId: newThemeId,
                    isOfficial: false,
                  });
                  setMap(mapToSave);
                } else {
                  mapToSave = stripOfficialMetadataForUserMap(map);
                  setMap(mapToSave);
                }
                const { projects, savedProject } = upsertProjectVersion(userEmail, mapToSave, {
                  name: map.title || map.city,
                  note: 'v1',
                });
                setUserProjects(projects);
                setActiveProjectId(savedProject.id);
                setHasUnsavedChanges(false);
                showToast(
                  uiLang === 'ru'
                    ? `Карта и стиль сохранены в «Мои»: ${savedProject.name}`
                    : `Map & style saved to My: ${savedProject.name}`
                );
                return;
              }
              handleSaveVersion();
              setHasUnsavedChanges(false);
            }}
          >
            <Save size={13} />{' '}
            {!activeProjectId ? t.saveToMy : t.save}
          </button>

          {activeProjectId && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
                color: !isOnline ? '#DC2626' : hasUnsavedChanges ? '#B45309' : '#16A34A',
                whiteSpace: 'nowrap',
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 999,
                  background: !isOnline ? '#DC2626' : hasUnsavedChanges ? '#F59E0B' : '#22C55E',
                  flexShrink: 0,
                }}
              />
              <span>
                {!isOnline ? t.offline : hasUnsavedChanges ? t.autosaved : t.saved}
              </span>
            </span>
          )}

          {!activeProjectId && map.sourcePresetId && map.sourcePresetId !== 'empty' && (
            <button
              className="btn"
              title={t.reset}
              onClick={handleResetToOriginal}
            >
              <RotateCcw size={13} /> {t.reset}
            </button>
          )}

          {saveToast && (
            <div
              style={{
                position: 'fixed',
                top: 14,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 260,
                fontSize: 12,
                fontWeight: 600,
                color: '#FFFFFF',
                background: '#14181F',
                border: '1px solid rgba(255,255,255,0.14)',
                padding: '7px 14px',
                borderRadius: 999,
                boxShadow: '0 10px 30px rgba(15, 23, 42, 0.32)',
                pointerEvents: 'none',
              }}
            >
              {saveToast}
            </div>
          )}
        </div>

        <div className="topbar-right">
          <DropdownSelect
            title={t.interfaceLanguage}
            value={uiLang}
            options={UI_LANG_OPTIONS.map((opt) => ({
              value: opt.code,
              label: `${opt.flag} ${opt.label}`,
            }))}
            onChange={(val) => setUiLang(val as UiLang)}
          />

          <div className="divider-v" />

          <button
            className="btn btn-icon"
            title={t.undo}
            disabled={history.length === 0}
            onClick={handleUndo}
          >
            <Undo2 size={15} />
          </button>
          <button
            className="btn btn-icon"
            title={t.redo}
            disabled={future.length === 0}
            onClick={handleRedo}
          >
            <Redo2 size={15} />
          </button>

          <div className="divider-v" />

          <button
            className="btn"
            onClick={() => setSvgBucketOpen(true)}
            title={t.svgLibrary}
          >
            <Layers size={14} /> SVG
            {(map.svgOverlays?.length ?? 0) > 0 && (
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  padding: '0 5px',
                  borderRadius: 999,
                  background: '#E42313',
                  color: '#FFFFFF',
                }}
              >
                {map.svgOverlays?.length}
              </span>
            )}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleImportJson}
          />
          <div style={{ position: 'relative' }}>
            <button
              className="btn"
              onClick={() => setIoMenuOpen((v) => !v)}
              title={t.importExport}
            >
              <Share2 size={14} /> {t.importExport}
            </button>
            {ioMenuOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 5px)',
                  right: 0,
                  minWidth: '100%',
                  width: 'max-content',
                  boxSizing: 'border-box',
                  background: 'var(--ui-panel)',
                  border: '1px solid var(--ui-border)',
                  borderRadius: 10,
                  boxShadow: '0 10px 28px rgba(15, 23, 42, 0.14)',
                  padding: 5,
                  zIndex: 100,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
                onMouseLeave={() => setIoMenuOpen(false)}
              >
                <div
                  style={{
                    padding: '4px 8px 2px',
                    fontSize: 12,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    color: '#94A3B8',
                  }}
                >
                  {t.import}
                </div>
                <button
                  className="btn"
                  style={{ border: 'none', justifyContent: 'flex-start', height: 30, fontSize: 12 }}
                  onClick={() => {
                    setIoMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                >
                  <Upload size={13} /> JSON
                </button>
                <div style={{ height: 1, background: 'var(--ui-border)', margin: '4px 4px' }} />
                <div
                  style={{
                    padding: '3px 8px 2px',
                    fontSize: 12,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    color: '#94A3B8',
                  }}
                >
                  {t.exportLabel}
                </div>
                <button
                  className="btn"
                  style={{ border: 'none', justifyContent: 'flex-start', height: 30, fontSize: 12 }}
                  onClick={() => {
                    setIoMenuOpen(false);
                    exportMapJson(map);
                  }}
                >
                  <FileJson size={13} /> JSON
                </button>
                <button
                  className="btn"
                  style={{ border: 'none', justifyContent: 'flex-start', height: 30, fontSize: 12 }}
                  onClick={() => {
                    setIoMenuOpen(false);
                    exportMapSvg(svgRef.current, `${map.id || 'metro'}.svg`);
                  }}
                >
                  <Download size={13} /> SVG
                </button>
                <button
                  className="btn"
                  style={{ border: 'none', justifyContent: 'flex-start', height: 30, fontSize: 12 }}
                  onClick={() => {
                    setIoMenuOpen(false);
                    exportMapPng(
                      svgRef.current,
                      map.canvasWidth,
                      map.canvasHeight,
                      map.settings.canvasBg || theme.background,
                      `${map.id || 'metro'}.png`,
                      2
                    );
                  }}
                >
                  <ImageIcon size={13} /> PNG 2×
                </button>
                <div style={{ height: 1, background: 'var(--ui-border)', margin: '4px 4px' }} />
                <button
                  className="btn"
                  style={{
                    border: 'none',
                    justifyContent: 'flex-start',
                    height: 30,
                    fontSize: 12,
                    color: '#E42313',
                    fontWeight: 600,
                  }}
                  disabled={sharingLink}
                  onClick={() => {
                    setIoMenuOpen(false);
                    handleShareLink();
                  }}
                >
                  <Share2 size={13} /> {t.importExport}
                </button>
              </div>
            )}
          </div>

          <div className="divider-v" />

          <div ref={profileMenuRef} style={{ position: 'relative' }}>
            <button
              className={userEmail ? 'btn' : 'btn btn-primary'}
              style={{
                height: 32,
                padding: '0 10px',
                fontSize: 12,
                fontWeight: 600,
              }}
              onClick={() => setProfileMenuOpen((v) => !v)}
              title={t.profile}
            >
              <User size={13} />
              <span>{t.profile}</span>
              {userEmail && userProjects.length > 0 && (
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    padding: '0 5px',
                    borderRadius: 999,
                    background: '#E42313',
                    color: '#FFFFFF',
                  }}
                >
                  {userProjects.length}
                </span>
              )}
              <ChevronDown
                size={12}
                style={{
                  opacity: 0.7,
                  transform: profileMenuOpen ? 'rotate(180deg)' : undefined,
                  transition: 'transform 0.14s ease',
                }}
              />
            </button>

            {profileMenuOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 5px)',
                  right: 0,
                  minWidth: 224,
                  boxSizing: 'border-box',
                  background: 'var(--ui-panel)',
                  border: '1px solid var(--ui-border)',
                  borderRadius: 12,
                  boxShadow: '0 14px 36px rgba(15, 23, 42, 0.16)',
                  padding: 6,
                  zIndex: 200,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <button
                  className="btn"
                  style={{
                    border: 'none',
                    justifyContent: 'space-between',
                    height: 32,
                    fontSize: 12,
                    fontWeight: 500,
                    width: '100%',
                    padding: '0 8px',
                  }}
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setAccountModalOpen(true);
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <User size={14} /> {userEmail ? t.account : t.signIn}
                  </span>
                  {userEmail && userProjects.length > 0 && (
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        padding: '0 6px',
                        borderRadius: 999,
                        background: '#FEF2F2',
                        color: '#E42313',
                      }}
                    >
                      {userProjects.length}
                    </span>
                  )}
                </button>

                <div style={{ height: 1, background: 'var(--ui-border)', margin: '4px 4px' }} />

                <a
                  href="https://t.me/productorial"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                  style={{
                    border: 'none',
                    justifyContent: 'space-between',
                    height: 32,
                    fontSize: 12.5,
                    textDecoration: 'none',
                    color: 'var(--ui-text)',
                    width: '100%',
                    padding: '0 8px',
                  }}
                  onClick={() => setProfileMenuOpen(false)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <Send size={13} /> Telegram
                  </span>
                  <ExternalLink size={12} style={{ opacity: 0.45 }} />
                </a>
                <a
                  href={
                    typeof window !== 'undefined' &&
                    window.location.hostname === 'khachatur.ru'
                      ? 'https://khachatur.ru/metro/storybook/'
                      : 'http://localhost:6006'
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                  style={{
                    border: 'none',
                    justifyContent: 'space-between',
                    height: 32,
                    fontSize: 12.5,
                    textDecoration: 'none',
                    color: 'var(--ui-text)',
                    width: '100%',
                    padding: '0 8px',
                  }}
                  onClick={() => setProfileMenuOpen(false)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <BookOpen size={13} /> Storybook
                  </span>
                  <ExternalLink size={12} style={{ opacity: 0.45 }} />
                </a>
                <a
                  href="https://github.com/Khachaturog/metro-studio"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                  style={{
                    border: 'none',
                    justifyContent: 'space-between',
                    height: 32,
                    fontSize: 12.5,
                    textDecoration: 'none',
                    color: 'var(--ui-text)',
                    width: '100%',
                    padding: '0 8px',
                  }}
                  onClick={() => setProfileMenuOpen(false)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <Github size={13} /> GitHub
                  </span>
                  <ExternalLink size={12} style={{ opacity: 0.45 }} />
                </a>
                <button
                  className="btn"
                  style={{
                    border: 'none',
                    justifyContent: 'flex-start',
                    gap: 8,
                    height: 32,
                    fontSize: 12.5,
                    width: '100%',
                    padding: '0 8px',
                  }}
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setAuthorModalOpen(true);
                  }}
                >
                  <MessageCircle size={13} /> {t.aboutProject}
                </button>

                <div style={{ height: 1, background: 'var(--ui-border)', margin: '4px 4px' }} />

                <div style={{ padding: '4px 6px 6px' }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: 'var(--ui-text-muted)',
                      marginBottom: 6,
                      padding: '0 2px',
                    }}
                  >
                    {uiLang === 'ru' ? 'Тема интерфейса' : 'Interface theme'}
                  </div>
                  <div
                    className="ui-theme-switcher"
                    role="group"
                    aria-label={uiLang === 'ru' ? 'Тема интерфейса' : 'Interface theme'}
                    style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}
                  >
                    <button
                      type="button"
                      className={`ui-theme-btn ${uiColorMode === 'light' ? 'active' : ''}`}
                      style={{ width: '100%', gap: 4, fontSize: 11, fontWeight: 500 }}
                      onClick={() => setUiColorMode('light')}
                    >
                      <Sun size={13} />
                      <span>{uiLang === 'ru' ? 'День' : 'Light'}</span>
                    </button>
                    <button
                      type="button"
                      className={`ui-theme-btn ${uiColorMode === 'dark' ? 'active' : ''}`}
                      style={{ width: '100%', gap: 4, fontSize: 11, fontWeight: 500 }}
                      onClick={() => setUiColorMode('dark')}
                    >
                      <Moon size={13} />
                      <span>{uiLang === 'ru' ? 'Ночь' : 'Dark'}</span>
                    </button>
                    <button
                      type="button"
                      className={`ui-theme-btn ${uiColorMode === 'system' ? 'active' : ''}`}
                      style={{ width: '100%', gap: 4, fontSize: 11, fontWeight: 500 }}
                      onClick={() => setUiColorMode('system')}
                    >
                      <Monitor size={13} />
                      <span>{uiLang === 'ru' ? 'Авто' : 'Auto'}</span>
                    </button>
                  </div>
                </div>

                <div style={{ height: 1, background: 'var(--ui-border)', margin: '4px 4px' }} />
                <button
                  type="button"
                  className="btn"
                  style={{
                    border: 'none',
                    height: 30,
                    padding: '0 8px',
                    fontSize: 12,
                    color: 'var(--ui-text-muted)',
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setChangelogOpen(true);
                  }}
                >
                  <span>{t.version}</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 600, color: 'var(--ui-text)' }}>
                    {APP_VERSION}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="workspace">
        {/* Left Sidebar: Tools & Lines */}
        <aside className="sidebar">
          <div className="panel-section">
            <div className="panel-heading">{t.tools}</div>
            <div className="tools-grid">
              <button
                className={`tool-btn ${tool === 'select' ? 'active' : ''}`}
                onClick={() => {
                  setTool('select');
                  setTransferSourceId(null);
                }}
              >
                <MousePointer2 size={14} />
                {t.select}
                <span className="tool-kbd">V</span>
              </button>
              <button
                className={`tool-btn ${tool === 'draw' ? 'active' : ''}`}
                onClick={() => {
                  setTool('draw');
                  setTransferSourceId(null);
                }}
              >
                <PenTool size={14} />
                {t.line}
                <span className="tool-kbd">L</span>
              </button>
              <button
                className={`tool-btn ${tool === 'transfer' ? 'active' : ''}`}
                onClick={() => {
                  setTool('transfer');
                  setTransferSourceId(null);
                }}
              >
                <GitBranch size={14} />
                {t.transfer}
                <span className="tool-kbd">T</span>
              </button>
              <button
                className={`tool-btn ${tool === 'erase' ? 'active' : ''}`}
                onClick={() => {
                  setTool('erase');
                  setTransferSourceId(null);
                }}
              >
                <Eraser size={14} />
                {t.erase}
                <span className="tool-kbd">E</span>
              </button>
              <button
                className={`tool-btn ${tool === 'pen' ? 'active' : ''}`}
                style={{ gridColumn: '1 / -1' }}
                onClick={() => {
                  setTool('pen');
                  setTransferSourceId(null);
                }}
              >
                <Spline size={14} />
                <span>{t.penTool}</span>
                <span className="tool-kbd">P</span>
              </button>
            </div>
          </div>

          <div ref={linesListRef} className="panel-section-scroll">
            <div className="panel-heading" style={{ gap: 6 }}>
              <span>
                {t.lines} ({map.lines.length})
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <DropdownSelect
                  compact
                  alignRight
                  title={t.lines}
                  value={lineSort}
                  options={[
                    { value: 'number', label: t.sortNum },
                    { value: 'name', label: t.sortName },
                    { value: 'year', label: t.sortYear },
                  ]}
                  onChange={(val) => setLineSort(val as LineSortMode)}
                />
                <button
                  className="btn btn-icon"
                  title={t.newLine}
                  style={{ width: 24, height: 24, padding: 0 }}
                  onClick={handleAddLine}
                >
                  <Plus size={13} />
                </button>
              </div>
            </div>

            {[...map.lines]
              .sort((a, b) => {
                if (lineSort === 'name') {
                  return a.name.localeCompare(b.name, 'ru');
                }
                if (lineSort === 'year') {
                  const getMinYear = (ln: MetroLine) => {
                    let minY = 9999;
                    for (const sid of ln.stationIds) {
                      const y = map.stations[sid]?.openedYear;
                      if (y && y < minY) minY = y;
                    }
                    return minY;
                  };
                  const ya = getMinYear(a);
                  const yb = getMinYear(b);
                  if (ya !== yb) return ya - yb;
                  return a.name.localeCompare(b.name, 'ru');
                }
                // Default: natural sort by line code (1, 2, ..., 10, 11, D1, U1...)
                return a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' });
              })
              .map((line) => {
                const isActive = activeLineId === line.id;
                let earliestYear: number | null = null;
                if (lineSort === 'year') {
                  for (const sid of line.stationIds) {
                    const y = map.stations[sid]?.openedYear;
                    if (y && (earliestYear === null || y < earliestYear)) earliestYear = y;
                  }
                }
                return (
                  <div
                    key={line.id}
                    className={`line-item ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      setActiveLineId(line.id);
                      setSelection({ type: 'line', id: line.id });
                    }}
                  >
                    <LineBadge
                      code={line.code}
                      color={line.color}
                      textColor={line.textColor}
                      badgeStyle={line.badgeStyle}
                      size={24}
                    />
                    <div className="line-item-info">
                      <div className="line-item-name">{line.name}</div>
                      <div className="line-item-meta">
                        {line.stationIds.length} {t.stationsShort}
                        {line.isLoop ? ` · ${t.ring}` : ''}
                        {earliestYear ? ` · ${earliestYear}` : ''}
                      </div>
                    </div>
                    <button
                      className="icon-mini-btn"
                      title={line.visible ? t.hideLine : t.showLine}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleUpdateLine(line.id, { visible: !line.visible });
                      }}
                    >
                      {line.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                  </div>
                );
              })}

            {deletedLines.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <div className="panel-heading" style={{ fontSize: 12, color: '#991B1B' }}>
                  {t.deleted} ({deletedLines.length})
                </div>
                {deletedLines.map((line) => (
                  <div
                    key={`del-line-${line.id}`}
                    className="line-item"
                    style={{
                      opacity: 0.78,
                      background: '#FEF2F2',
                      border: '1px dashed #FECACA',
                      cursor: 'default',
                    }}
                  >
                    <LineBadge
                      code={line.code}
                      color={line.color}
                      textColor={line.textColor}
                      badgeStyle={line.badgeStyle}
                      size={22}
                    />
                    <div className="line-item-info">
                      <div
                        className="line-item-name"
                        style={{ textDecoration: 'line-through', color: '#991B1B' }}
                      >
                        {line.name}
                      </div>
                    </div>
                    <button
                      className="icon-mini-btn"
                      title={t.restore}
                      onClick={() => handleRestoreLine(line.id)}
                    >
                      <RotateCcw size={13} />
                    </button>
                    <button
                      className="icon-mini-btn"
                      title={t.deleteForever}
                      onClick={() => handlePermanentDeleteLine(line.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Center Interactive SVG Canvas */}
        <MetroCanvas
          map={map}
          theme={theme}
          tool={tool}
          activeLineId={activeLineId}
          selection={selection}
          multiSelection={multiSelection}
          focusPoint={focusPoint}
          transferSourceId={transferSourceId}
          svgRef={svgRef}
          onSelect={setSelection}
          onMultiSelect={setMultiSelection}
          onMoveMulti={handleMoveMulti}
          onMoveStation={handleMoveStation}
          onUpdateLineWaypoints={handleUpdateLineWaypoints}
          onCanvasDrawClick={handleCanvasDrawClick}
          onStationClick={handleStationClick}
          onLineClick={handleLineClick}
          onToggleTransferLock={handleToggleTransferLock}
          onResizeLegend={(legendScale) => handleUpdateSettings({ legendScale })}
          onMoveSvgOverlay={handleMoveSvgOverlay}
          onResizeSvgOverlay={handleResizeSvgOverlay}
          onRotateSvgOverlay={handleRotateSvgOverlay}
          onDeleteSvgOverlay={handleRemoveSvgFromMap}
          onCreateShape={handleCreateShape}
          onDeleteShape={handleDeleteShape}
          onUpdateShapePoints={handleUpdateShapePoints}
          onUpdateShapeGeometry={handleUpdateShapeGeometry}
          selectedVertices={selectedVertices}
          onSelectedVerticesChange={setSelectedVertices}
          onFinishDraw={() => setTool('select')}
          doneLabel={t.done}
          uiLang={uiLang}
        />

        {/* Right Inspector Panel */}
        <InspectorPanel
          map={map}
          theme={theme}
          uiLang={uiLang}
          selection={selection}
          multiSelection={multiSelection}
          onClearMultiSelection={() => setMultiSelection([])}
          onAlignMulti={handleAlignMulti}
          selectedVertices={selectedVertices}
          onAlignVertices={handleAlignVertices}
          deletedStations={deletedStations}
          onRestoreStation={handleRestoreStation}
          onPermanentDeleteStation={handlePermanentDeleteStation}
          onUpdateStation={handleUpdateStation}
          onDeleteStation={handleDeleteStation}
          onUpdateLine={handleUpdateLine}
          onDeleteLine={handleDeleteLine}
          onRemoveStationFromLine={handleRemoveStationFromLine}
          onDeleteTransfer={handleDeleteTransfer}
          onUpdateMapMeta={handleUpdateMapMeta}
          onUpdateSettings={handleUpdateSettings}
          onSelect={setSelection}
          onOpenReferenceModal={() => setReferenceModalOpen(true)}
          onOpenSourcesModal={() => setSourcesModalOpen(true)}
          onSetLayoutMode={handleSetLayoutMode}
          onAutoLayoutLine={handleAutoLayoutLine}
          onResizeArtboard={handleResizeArtboard}
          onResizeArtboardToFit={handleResizeArtboardToFit}
          onUpdateSvgOverlay={handleUpdateSvgOverlay}
          onDeleteSvgOverlay={handleRemoveSvgFromMap}
          onUpdateShape={handleUpdateShape}
          onDeleteShape={handleDeleteShape}
          onUpdateZoneType={handleUpdateZoneType}
          onCreateZoneType={handleCreateZoneType}
          isCustomTheme={isCustomTheme}
          allCustomThemes={customThemes}
          onUpsertCustomLineType={handleUpsertCustomLineType}
          onDeleteCustomLineType={handleDeleteCustomLineType}
          onUpsertCustomBadge={handleUpsertCustomBadge}
          onDeleteCustomBadge={handleDeleteCustomBadge}
          onUpsertCustomMarker={handleUpsertCustomMarker}
          onDeleteCustomMarker={handleDeleteCustomMarker}
          onUpsertCustomStatus={handleUpsertCustomStatus}
          onDeleteCustomStatus={handleDeleteCustomStatus}
          onAddPaletteSwatch={handleAddPaletteSwatch}
          isUserSavedMap={Boolean(activeProjectId)}
          onDeleteSavedMap={
            activeProjectId
              ? () => {
                  const proj = userProjects.find((p) => p.id === activeProjectId);
                  setConfirmDialog({
                    title: uiLang === 'en' ? 'Delete map?' : 'Удалить карту?',
                    message:
                      uiLang === 'en'
                        ? `Map "${proj?.name || map.title}" and its saved versions will be permanently deleted.`
                        : `Карта «${proj?.name || map.title}» и все её версии будут удалены.`,
                    onConfirm: () => {
                      handleDeleteAccountProject(activeProjectId);
                      setConfirmDialog(null);
                      handleLoadPreset('moscow-full');
                    },
                  });
                }
              : undefined
          }
        />
      </div>

      {/* City Sources Cards Modal */}
      {sourcesModalOpen && activeCitySources && (
        <div
          onClick={() => setSourcesModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 110,
            padding: 24,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--ui-panel)',
              borderRadius: 14,
              width: 'min(760px, 92vw)',
              maxHeight: '85vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 24px 64px rgba(15, 23, 42, 0.3)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 18px',
                borderBottom: '1px solid var(--ui-border)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {map.cityLogo && (
                  <img
                    src={assetUrl(map.cityLogo)}
                    alt={activeCitySources.city}
                    style={{ width: 22, height: 22, objectFit: 'contain' }}
                  />
                )}
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ui-text)' }}>
                    {t.sources} · {activeCitySources.city}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ui-text-muted)' }}>
                    {activeCitySources.country} · {activeCitySources.links.length}
                  </div>
                </div>
              </div>
              <button className="btn" onClick={() => setSourcesModalOpen(false)}>
                {t.close}
              </button>
            </div>

            <div
              style={{
                padding: 18,
                overflowY: 'auto',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
                gap: 12,
                background: 'var(--ui-panel-subtle)',
              }}
            >
              {activeCitySources.links.map((src) => {
                let host = src.url;
                try {
                  host = new URL(src.url).hostname.replace(/^www\./, '');
                } catch {
                  // ignore
                }
                const kindMeta: Record<
                  string,
                  { label: string; bg: string; accent: string }
                > = {
                  map: {
                    label: 'Схема',
                    bg: 'linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)',
                    accent: '#1D4ED8',
                  },
                  wiki: {
                    label: 'Википедия',
                    bg: 'linear-gradient(135deg, #F1F5F9 0%, #E2E8F0 100%)',
                    accent: '#334155',
                  },
                  data: {
                    label: 'Открытые данные',
                    bg: 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)',
                    accent: '#047857',
                  },
                  design: {
                    label: 'Архив и дизайн',
                    bg: 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)',
                    accent: '#B45309',
                  },
                };
                const km = kindMeta[src.kind] || kindMeta.map;

                return (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      borderRadius: 10,
                      overflow: 'hidden',
                      border: '1px solid var(--ui-border)',
                      background: 'var(--ui-panel)',
                      textDecoration: 'none',
                      color: 'var(--ui-text)',
                      transition: 'transform 0.14s ease, box-shadow 0.14s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 10px 24px rgba(15, 23, 42, 0.1)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'none';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                    {/* Card Cover */}
                    <div
                      style={{
                        height: 86,
                        background: km.bg,
                        position: 'relative',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                        borderBottom: '1px solid var(--ui-border)',
                      }}
                    >
                      {src.kind === 'map' && map.referenceImage ? (
                        <img
                          src={assetUrl(map.referenceImage)}
                          alt={src.label}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            opacity: 0.85,
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            fontSize: 15,
                            fontWeight: 800,
                            letterSpacing: 0.4,
                            color: km.accent,
                            opacity: 0.85,
                          }}
                        >
                          {host}
                        </div>
                      )}
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          left: 8,
                          padding: '2px 7px',
                          borderRadius: 999,
                          fontSize: 12,
                          fontWeight: 700,
                          background: 'rgba(255,255,255,0.92)',
                          color: km.accent,
                          boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                        }}
                      >
                        {km.label}
                      </span>
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          right: 8,
                          width: 22,
                          height: 22,
                          borderRadius: 999,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: 'rgba(255,255,255,0.92)',
                          color: 'var(--ui-text)',
                        }}
                      >
                        <ExternalLink size={11} />
                      </span>
                    </div>

                    {/* Card Body */}
                    <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 600, lineHeight: 1.3 }}>
                        {src.label}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: 'var(--ui-text-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {src.url}
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Reference Map Lightbox Modal */}
      {referenceModalOpen && map.referenceImage && (
        <div
          onClick={() => setReferenceModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.72)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: 28,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--ui-panel)',
              borderRadius: 12,
              maxWidth: '90vw',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 24px 64px rgba(0,0,0,0.35)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 16px',
                borderBottom: '1px solid #E2E6EC',
              }}
            >
              <strong style={{ fontSize: 14 }}>
                {t.referenceMap} — {map.city}
              </strong>
              <button className="btn" onClick={() => setReferenceModalOpen(false)}>
                {t.close}
              </button>
            </div>
            <div style={{ overflow: 'auto', padding: 16, background: 'var(--ui-panel-subtle)' }}>
              <img
                src={assetUrl(map.referenceImage)}
                alt={`Референс ${map.city}`}
                style={{ maxWidth: '82vw', maxHeight: '78vh', display: 'block', margin: '0 auto' }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Email + Password Auth + Personal Account & 5-Version History Modal */}
      <AccountModal
        open={accountModalOpen}
        uiLang={uiLang}
        userEmail={userEmail}
        userProfile={userProfile}
        projects={userProjects}
        activeProjectId={activeProjectId}
        currentMap={map}
        themeNameById={Object.fromEntries(
          Object.entries(allThemesMap).map(([id, th]) => [id, th.name])
        )}
        initialResetToken={resetToken}
        onResetTokenConsumed={() => {
          setResetToken(null);
          const u = new URL(window.location.href);
          u.searchParams.delete('reset_token');
          window.history.replaceState({}, '', u.toString());
        }}
        onClose={() => setAccountModalOpen(false)}
        onAuthSuccess={(email) => {
          handleSignInEmail(email);
          setUserProfile(loadUserProfile(email));
        }}
        onSignOut={handleSignOutEmail}
        onUpdateProfile={handleUpdateProfile}
        onSaveNewProject={handleSaveNewAccountProject}
        onSaveNewVersion={handleSaveAccountVersion}
        onOpenProject={handleOpenAccountProject}
        onRestoreVersion={handleRestoreAccountVersion}
        onDeleteProject={handleDeleteAccountProject}
        onExportProject={(proj) => exportMapJson(proj.currentData)}
        onImportProjectFile={handleImportAccountProjectFile}
      />

      {/* SVG Library Modal (Community + Auth-gated My SVGs) */}
      <SvgBucketModal
        open={svgBucketOpen}
        uiLang={uiLang}
        userEmail={userEmail}
        authorLabel={authorLabel}
        builtinAssets={builtinSvgAssets}
        userAssets={userSvgAssets}
        onClose={() => setSvgBucketOpen(false)}
        onRequestAuth={() => setAccountModalOpen(true)}
        onAddUserSvg={handleAddUserSvg}
        onDeleteUserAsset={handleDeleteSvgAsset}
        onInsertToMap={handleInsertSvgToMap}
      />

      {/* Custom Style Builder Modal (Auth-gated) */}
      <CustomStyleModal
        open={customStyleModalOpen}
        uiLang={uiLang}
        initialTheme={editingCustomTheme}
        allCustomThemes={customThemes}
        onClose={() => {
          setCustomStyleModalOpen(false);
          setEditingCustomTheme(null);
        }}
        onSaveTheme={handleSaveCustomTheme}
        onDeleteTheme={handleDeleteCustomTheme}
      />

      {/* From the author modal */}
      {authorModalOpen && (
        <div
          onClick={() => setAuthorModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(4px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 440,
              background: 'var(--ui-panel)',
              borderRadius: 16,
              border: '1px solid var(--ui-border)',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.22)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 18px',
                borderBottom: '1px solid var(--ui-border)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    background: '#E42313',
                    color: '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MessageCircle size={15} />
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ui-text)' }}>
                  {t.aboutProject}
                </div>
              </div>
              <button
                className="btn btn-icon"
                onClick={() => setAuthorModalOpen(false)}
                title={t.close}
              >
                <X size={15} />
              </button>
            </div>
            <div style={{ padding: '18px 20px', fontSize: 13, lineHeight: 1.6, color: 'var(--ui-text)' }}>
              <p style={{ margin: '0 0 12px' }}>
                {uiLang === 'ru'
                  ? 'Metro Studio — конструктор и векторный редактор схем метрополитенов мира на базе реальных официальных данных.'
                  : uiLang === 'fr'
                  ? 'Metro Studio est un éditeur vectoriel de plans de métro basé sur des données officielles réelles.'
                  : 'Metro Studio is a vector transit map constructor built on real official transit data.'}
              </p>
              <p style={{ margin: '0 0 16px', color: 'var(--ui-text-muted)', fontSize: 12 }}>
                {uiLang === 'ru'
                  ? 'Создавайте собственные дизайн-системы, рисуйте схемы с кривыми Безье, экспортируйте в SVG/PNG и следите за обновлениями в нашем Telegram-канале.'
                  : uiLang === 'fr'
                  ? 'Créez vos propres systèmes de design, dessinez avec des courbes de Bézier, exportez en SVG/PNG et suivez les nouveautés sur notre chaîne Telegram.'
                  : 'Create custom design systems, draw with Bezier curves, export to SVG/PNG, and follow updates on our Telegram channel.'}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a
                  href="https://t.me/productorial"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                  style={{ textDecoration: 'none' }}
                >
                  <Send size={13} /> Telegram
                </a>
                <a
                  href={
                    typeof window !== 'undefined' &&
                    window.location.hostname === 'khachatur.ru'
                      ? 'https://khachatur.ru/metro/storybook/'
                      : 'http://localhost:6006'
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                  style={{ textDecoration: 'none' }}
                >
                  <BookOpen size={13} /> Storybook
                </a>
                <a
                  href="https://github.com/Khachaturog/metro-studio"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                  style={{ textDecoration: 'none' }}
                >
                  <Github size={13} /> GitHub
                </a>
              </div>
            </div>
            <div
              style={{
                padding: '10px 20px',
                borderTop: '1px solid #F1F5F9',
                background: 'var(--ui-panel-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 12,
                color: 'var(--ui-text-muted)',
              }}
            >
              <span>Metro Studio</span>
              <button
                type="button"
                onClick={() => {
                  setAuthorModalOpen(false);
                  setChangelogOpen(true);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  fontSize: 12,
                  color: '#E42313',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                {t.version} {APP_VERSION}
              </button>
            </div>
          </div>
        </div>
      )}

      <ChangelogModal
        open={changelogOpen}
        uiLang={uiLang}
        onClose={() => setChangelogOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(confirmDialog)}
        title={confirmDialog?.title || ''}
        message={confirmDialog?.message}
        confirmLabel={uiLang === 'en' ? 'Delete' : 'Удалить'}
        cancelLabel={uiLang === 'en' ? 'Cancel' : 'Отмена'}
        onConfirm={() => confirmDialog?.onConfirm()}
        onCancel={() => setConfirmDialog(null)}
      />
    </div>
  );
}

export default App;
