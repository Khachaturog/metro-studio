import React, { useEffect, useRef, useState } from 'react';
import EmojiPicker, { Theme as EmojiTheme } from 'emoji-picker-react';
import {
  BadgeStyle,
  LabelLanguagePref,
  LineType,
  MapPolygonShape,
  MapSettings,
  MapSvgOverlay,
  MetroLine,
  MetroMapData,
  MetroStation,
  MultiSelectItem,
  Selection,
  StationBadge,
  StationStatus,
  ZoneTypeStyle,
} from '../types/metro';
import { STATION_PICTOGRAMS } from '../data/stationPictograms';
import { AlignMode, getZoneTypes, resolveShapeStyle } from '../utils/zoneTypes';
import {
  CustomBadgeDef,
  CustomLineTypeDef,
  CustomMarkerDef,
  CustomStationStatusDef,
  MetroTheme,
} from '../themes/themes';
import { getCitySources } from '../data/citySources';
import { buildBezierPolygonPath, getStationLabelAngle } from '../utils/geometry';
import { LineBadge } from './LineBadge';
import { AngleDial } from './AngleDial';
import { assetUrl } from '../utils/assetUrl';
import { DropdownSelect } from './DropdownSelect';
import { BadgePreview, LineTypePreview } from './CustomStyleModal';
import {
  badgeToDropdownValue,
  lineTypeToDropdownValue,
  NATIVE_BADGE_PRESETS,
  NATIVE_LINE_TYPE_PRESETS,
  NATIVE_MARKER_PRESETS,
  NATIVE_STATUS_PRESETS,
  presetIdToBadgeStyle,
  statusToDropdownValue,
} from '../data/stylePresets';
import {
  EntityModalRequest,
  EntityStyleModal,
  MarkerCssPreview,
  StatusCssPreview,
} from './EntityStyleModal';
import { ConfirmDialog } from './ConfirmDialog';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ExternalLink,
  GripVertical,
  Image as ImageIcon,
  MapPin,
  Plus,
  RotateCcw,
  Shrink,
  Sparkles,
  Trash2,
  Unlink,
  Upload,
} from 'lucide-react';
import { getThemeDescription, getThemeName, UI_TEXT, UiLang } from '../utils/i18n';

export interface DeletedStationItem {
  station: MetroStation;
  lineIds: string[];
}

interface InspectorPanelProps {
  map: MetroMapData;
  theme: MetroTheme;
  uiLang?: UiLang;
  readOnly?: boolean;
  selection: Selection;
  multiSelection?: MultiSelectItem[];
  onClearMultiSelection?: () => void;
  onAlignMulti?: (mode: AlignMode) => void;
  selectedVertices?: { shapeId: string; indices: number[] } | null;
  onAlignVertices?: (mode: 'left' | 'center-x' | 'right' | 'top' | 'center-y' | 'bottom') => void;
  deletedStations?: DeletedStationItem[];
  onRestoreStation?: (stationId: string) => void;
  onPermanentDeleteStation?: (stationId: string) => void;
  onForkCopy?: () => void;
  onUpdateStation: (id: string, patch: Partial<MetroStation>) => void;
  onDeleteStation: (id: string) => void;
  onUpdateLine: (id: string, patch: Partial<MetroLine>) => void;
  onDeleteLine: (id: string) => void;
  onRemoveStationFromLine: (lineId: string, stationId: string) => void;
  onDeleteTransfer: (transferId: string) => void;
  onUpdateMapMeta: (
    patch: Partial<Pick<MetroMapData, 'title' | 'subtitle' | 'city' | 'referenceImage' | 'emoji' | 'gridSize'>>
  ) => void;
  onUpdateSettings: (patch: Partial<MapSettings>) => void;
  onSelect: (sel: Selection) => void;
  onOpenReferenceModal?: () => void;
  onOpenSourcesModal?: () => void;
  onSetLayoutMode?: (mode: 'classic' | 'geo' | 'octolinear' | 'concentric' | 'organic') => void;
  onAutoLayoutLine?: (lineId: string) => void;
  onResizeArtboard?: (width: number, height: number) => void;
  onResizeArtboardToFit?: () => void;
  onUpdateSvgOverlay?: (id: string, patch: Partial<MapSvgOverlay>) => void;
  onDeleteSvgOverlay?: (id: string) => void;
  onUpdateShape?: (id: string, patch: Partial<MapPolygonShape>) => void;
  onDeleteShape?: (id: string) => void;
  onUpdateZoneType?: (zoneTypeId: string, patch: Partial<ZoneTypeStyle>) => void;
  onCreateZoneType?: (name: string, fill: string, stroke?: string) => string;
  isCustomTheme?: boolean;
  allCustomThemes?: MetroTheme[];
  onUpsertCustomLineType?: (def: CustomLineTypeDef) => void;
  onDeleteCustomLineType?: (id: string) => void;
  onUpsertCustomBadge?: (def: CustomBadgeDef) => void;
  onDeleteCustomBadge?: (id: string) => void;
  onUpsertCustomMarker?: (def: CustomMarkerDef) => void;
  onDeleteCustomMarker?: (id: string) => void;
  onUpsertCustomStatus?: (def: CustomStationStatusDef) => void;
  onDeleteCustomStatus?: (id: string) => void;
  onAddPaletteSwatch?: (lineId: string) => void;
  isUserSavedMap?: boolean;
  onDeleteSavedMap?: () => void;
}

function upsertCssProp(css: string | undefined, prop: string, val: string): string | undefined {
  if (css === undefined) return undefined;
  const re = new RegExp(`(^|\\n|;)\\s*${prop}\\s*:[^;\\n]*;?`, 'i');
  if (re.test(css)) {
    return css.replace(re, `$1${prop}: ${val};`);
  }
  const trimmed = css.trim();
  return trimmed ? `${trimmed}${trimmed.endsWith(';') ? '\n' : ';\n'}${prop}: ${val};` : `${prop}: ${val};`;
}

function extractCssVisualProps(css: string): {
  fill?: string;
  stroke?: string;
  opacity?: number;
} {
  const out: { fill?: string; stroke?: string; opacity?: number } = {};
  for (const part of css.split(/[;\n]/)) {
    const idx = part.indexOf(':');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim().toLowerCase();
    const val = part.slice(idx + 1).trim();
    if (!val) continue;
    if (key === 'fill' && /^#[0-9a-f]{3,8}$/i.test(val)) out.fill = val.toUpperCase();
    if (key === 'stroke') {
      if (val.toLowerCase() === 'none') out.stroke = '';
      else if (/^#[0-9a-f]{3,8}$/i.test(val)) out.stroke = val.toUpperCase();
    }
    if (key === 'fill-opacity' || key === 'opacity') {
      const n = parseFloat(val);
      if (Number.isFinite(n) && n >= 0 && n <= 1) out.opacity = n;
    }
  }
  return out;
}

const DEFAULT_LANGS: LabelLanguagePref[] = [
  { lang: 'ru', enabled: true },
  { lang: 'en', enabled: true },
  { lang: 'local', enabled: false },
];

const LOCAL_LANG_CODE_BY_CITY: Record<string, string> = {
  minsk: 'BE',
  yerevan: 'HY',
  almaty: 'KK',
  tashkent: 'UZ',
  tbilisi: 'KA',
  baku: 'AZ',
  paris: 'FR',
  berlin: 'DE',
  madrid: 'ES',
  tokyo: 'JA',
  seoul: 'KO',
};

function getLocalLangCode(sourcePresetId?: string, city?: string): string | null {
  if (sourcePresetId && LOCAL_LANG_CODE_BY_CITY[sourcePresetId]) {
    return LOCAL_LANG_CODE_BY_CITY[sourcePresetId];
  }
  const low = (city || '').toLowerCase();
  if (low.includes('ереван')) return 'HY';
  if (low.includes('минск')) return 'BE';
  if (low.includes('алмат')) return 'KK';
  if (low.includes('ташкент')) return 'UZ';
  if (low.includes('тбилис')) return 'KA';
  if (low.includes('баку')) return 'AZ';
  if (low.includes('париж') || low.includes('paris')) return 'FR';
  if (low.includes('берлин') || low.includes('berlin')) return 'DE';
  if (low.includes('мадрид') || low.includes('madrid')) return 'ES';
  if (low.includes('токио') || low.includes('tokyo')) return 'JA';
  if (low.includes('сеул') || low.includes('seoul')) return 'KO';
  return null;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  map,
  theme,
  uiLang = 'ru',
  readOnly = false,
  selection,
  multiSelection = [],
  onClearMultiSelection,
  onAlignMulti,
  selectedVertices = null,
  onAlignVertices,
  deletedStations = [],
  onRestoreStation,
  onPermanentDeleteStation,
  onForkCopy,
  onUpdateStation,
  onDeleteStation,
  onUpdateLine,
  onDeleteLine,
  onRemoveStationFromLine,
  onDeleteTransfer,
  onUpdateMapMeta,
  onUpdateSettings,
  onSelect,
  onOpenReferenceModal,
  onOpenSourcesModal,
  onSetLayoutMode,
  onAutoLayoutLine,
  onResizeArtboard,
  onResizeArtboardToFit,
  onUpdateSvgOverlay,
  onDeleteSvgOverlay,
  onUpdateShape,
  onDeleteShape,
  onUpdateZoneType,
  onCreateZoneType,
  isCustomTheme = false,
  allCustomThemes = [],
  onUpsertCustomLineType,
  onDeleteCustomLineType,
  onUpsertCustomBadge,
  onDeleteCustomBadge,
  onUpsertCustomMarker,
  onDeleteCustomMarker,
  onUpsertCustomStatus,
  onDeleteCustomStatus,
  onAddPaletteSwatch,
  isUserSavedMap = false,
  onDeleteSavedMap,
}) => {
  const refUploadInput = useRef<HTMLInputElement>(null);
  const emojiPopoverRef = useRef<HTMLDivElement>(null);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [dragLangIdx, setDragLangIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!emojiPickerOpen) return;
    const onDown = (e: MouseEvent) => {
      if (emojiPopoverRef.current && !emojiPopoverRef.current.contains(e.target as Node)) {
        setEmojiPickerOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEmojiPickerOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [emojiPickerOpen]);
  const [entityModal, setEntityModal] = useState<{
    req: EntityModalRequest;
    lineId?: string;
    stationId?: string;
  } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message?: string;
    onConfirm: () => void;
  } | null>(null);
  const t = UI_TEXT[uiLang];

  const isMoscowCity =
    map.rivers.length > 0 ||
    Boolean(map.sourcePresetId?.startsWith('moscow')) ||
    map.city.toLowerCase().includes('москв');
  if (selection?.type === 'station') {
    const station = map.stations[selection.id];
    if (!station) return null;

    const connectedLines = map.lines.filter((l) => l.stationIds.includes(station.id));
    const connectedTransfers = map.transfers.filter((t) => t.stationIds.includes(station.id));

    const toggleBadge = (badge: StationBadge) => {
      const current = station.badges || [];
      const next = current.includes(badge)
        ? current.filter((b) => b !== badge)
        : [...current, badge];
      onUpdateStation(station.id, { badges: next });
    };

    return (
      <aside className="sidebar sidebar-right">
        {readOnly && (
          <div
            style={{
              padding: '9px 14px',
              background: '#FFF7ED',
              borderBottom: '1px solid #FED7AA',
              fontSize: 12,
              color: '#9A3412',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <span>Оригинал (только просмотр)</span>
            {onForkCopy && (
              <button
                className="btn btn-active"
                style={{ height: 24, padding: '0 8px', fontSize: 12 }}
                onClick={onForkCopy}
              >
                Своя копия
              </button>
            )}
          </div>
        )}
        <div className="panel-section">
          <div className="panel-heading">
            {connectedLines[0] ? (
              <button
                type="button"
                className="panel-back-btn"
                title={t.backToLine}
                onClick={() => onSelect({ type: 'line', id: connectedLines[0].id })}
              >
                <ArrowLeft size={14} />
                <span>{t.station}</span>
              </button>
            ) : (
              <span>{t.station}</span>
            )}
            {!readOnly && (
              <button
                className="btn btn-danger btn-icon"
                style={{ width: 26, height: 26 }}
                title={t.delete}
                onClick={() => onDeleteStation(station.id)}
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
          <fieldset
            disabled={readOnly}
            style={{
              border: 'none',
              padding: 0,
              margin: 0,
              minWidth: 0,
              width: '100%',
              maxWidth: '100%',
              opacity: readOnly ? 0.78 : 1,
            }}
          >

          <div className="field">
            <label className="field-label">{t.namePrimary}</label>
            <input
              className="text-input full-width"
              value={station.name}
              onChange={(e) => onUpdateStation(station.id, { name: e.target.value })}
            />
          </div>

          <div className="field">
            <label className="field-label">{t.nameEn}</label>
            <input
              className="text-input full-width"
              value={station.nameEn}
              onChange={(e) => onUpdateStation(station.id, { nameEn: e.target.value })}
            />
          </div>

          <div className="field">
            <label className="field-label">{t.nameLocal}</label>
            <input
              className="text-input full-width"
              placeholder="Շենգավիթ / 池袋 / 강남"
              value={station.nameLocal || ''}
              onChange={(e) => onUpdateStation(station.id, { nameLocal: e.target.value })}
            />
          </div>

          <div className="field">
            <label className="field-label">{t.stationStatus}</label>
            <DropdownSelect
              compact
              fullWidth
              value={statusToDropdownValue(
                station.status,
                station.customStatusId,
                theme.customStationStatuses
              )}
              groups={[
                ...(isCustomTheme || (theme.customStationStatuses && theme.customStationStatuses.length > 0)
                  ? [
                      {
                        label: uiLang === "en" ? "My" : "Мои",
                        options: [
                          ...(theme.customStationStatuses || []).map((cs) => ({
                            value: `custom:${cs.id}`,
                            label: cs.name,
                            preview: (
                              <StatusCssPreview
                                baseStatus={cs.baseStatus}
                                color={connectedLines[0]?.color || "#14181F"}
                                customCss={cs.css}
                              />
                            ),
                            onEdit: isCustomTheme
                              ? () =>
                                  setEntityModal({
                                    stationId: station.id,
                                    req: {
                                      mode: "status",
                                      editingId: cs.id,
                                      name: cs.name,
                                      baseStatus: cs.baseStatus,
                                      css: cs.css || NATIVE_STATUS_PRESETS[0].makeCss(),
                                      previewColor: connectedLines[0]?.color || "#14181F",
                                    },
                                  })
                              : undefined,
                            onDelete: isCustomTheme
                              ? () => {
                                  setConfirmDialog({
                                    title: uiLang === "en" ? "Delete status?" : "Удалить статус?",
                                    message:
                                      uiLang === "en"
                                        ? `Status "${cs.name}" will be removed.`
                                        : `Статус «${cs.name}» будет удалён.`,
                                    onConfirm: () => {
                                      onDeleteCustomStatus?.(cs.id);
                                      if (station.customStatusId === cs.id) {
                                        onUpdateStation(station.id, { customStatusId: undefined });
                                      }
                                      setConfirmDialog(null);
                                    },
                                  });
                                }
                              : undefined,
                          })),
                          ...(isCustomTheme
                            ? [{ value: "__new_status__", label: uiLang === "en" ? "＋ Add" : "＋ Добавить" }]
                            : []),
                        ],
                      },
                    ]
                  : []),
                ...allCustomThemes
                  .filter((ct) => ct.id !== theme.id && (ct.customStationStatuses?.length || 0) > 0)
                  .map((ct) => ({
                    label: `★ ${ct.name}`,
                    options: (ct.customStationStatuses || []).map((cs) => ({
                      value: `other:${ct.id}:${cs.id}`,
                      label: cs.name,
                      preview: (
                        <StatusCssPreview
                          baseStatus={cs.baseStatus}
                          color={connectedLines[0]?.color || "#14181F"}
                          customCss={cs.css}
                        />
                      ),
                    })),
                  })),
                {
                  label: uiLang === "en" ? "Presets" : "Пресеты",
                  options: NATIVE_STATUS_PRESETS.map((pr) => ({
                    value: `preset:${pr.id}`,
                    label: pr.name,
                    preview: (
                      <StatusCssPreview
                        baseStatus={pr.baseStatus}
                        color={connectedLines[0]?.color || "#14181F"}
                        customCss={pr.makeCss()}
                      />
                    ),
                  })),
                },
              ]}
              onChange={(val) => {
                if (val === "__new_status__") {
                  setEntityModal({
                    stationId: station.id,
                    req: {
                      mode: "status",
                      name: uiLang === "en" ? "Planned" : "Проектируется",
                      baseStatus: "construction",
                      css: NATIVE_STATUS_PRESETS[3].makeCss(),
                      previewColor: connectedLines[0]?.color || "#14181F",
                    },
                  });
                  return;
                }
                if (val.startsWith("preset:")) {
                  const prId = val.slice(7);
                  const pr = NATIVE_STATUS_PRESETS.find((x) => x.id === prId);
                  if (pr) {
                    onUpdateStation(station.id, { status: pr.baseStatus, customStatusId: val });
                  }
                  return;
                }
                if (val.startsWith("other:")) {
                  const [, tId, csId] = val.split(":");
                  const src = allCustomThemes.find((ct) => ct.id === tId)?.customStationStatuses?.find((x) => x.id === csId);
                  if (src) {
                    const clonedId = `cs-${Date.now()}`;
                    onUpsertCustomStatus?.({ ...src, id: clonedId });
                    onUpdateStation(station.id, { status: src.baseStatus, customStatusId: clonedId });
                  }
                  return;
                }
                if (val.startsWith("custom:")) {
                  const csId = val.slice(7);
                  const found = theme.customStationStatuses?.find((cs) => cs.id === csId);
                  onUpdateStation(station.id, { status: found?.baseStatus || station.status, customStatusId: csId });
                  return;
                }
                onUpdateStation(station.id, { status: val as StationStatus, customStatusId: undefined });
              }}
            />
            <EntityStyleModal
              request={entityModal?.stationId ? entityModal.req : null}
              uiLang={uiLang}
              currentThemeId={theme.id}
              allCustomThemes={allCustomThemes}
              onClose={() => setEntityModal(null)}
              onSaveStatus={(def) => {
                onUpsertCustomStatus?.(def);
                if (entityModal?.stationId) {
                  onUpdateStation(entityModal.stationId, { status: def.baseStatus, customStatusId: def.id });
                }
              }}
              onDeleteStatus={(delId) => {
                onDeleteCustomStatus?.(delId);
                if (entityModal?.stationId && station.customStatusId === delId) {
                  onUpdateStation(entityModal.stationId, { customStatusId: undefined });
                }
              }}
            />
            <ConfirmDialog
              open={Boolean(confirmDialog)}
              title={confirmDialog?.title || ""}
              message={confirmDialog?.message}
              confirmLabel={uiLang === "en" ? "Delete" : "Удалить"}
              cancelLabel={uiLang === "en" ? "Cancel" : "Отмена"}
              onConfirm={() => confirmDialog?.onConfirm()}
              onCancel={() => setConfirmDialog(null)}
            />
          </div>

          <div className="field">
            <label className="field-label">{t.labelAngle}</label>
            <AngleDial
              angle={getStationLabelAngle(station)}
              onChange={(deg) => onUpdateStation(station.id, { labelAngle: deg })}
            />
          </div>

          <div className="field">
            <label className="field-label">
              {t.labelDistance} ({station.labelDistance ?? 12}px)
            </label>
            <input
              type="range"
              min={4}
              max={48}
              step={1}
              value={station.labelDistance ?? 12}
              onChange={(e) => onUpdateStation(station.id, { labelDistance: Number(e.target.value) })}
              className="full-width"
            />
          </div>

          <div className="field">
            <label className="field-label">{t.canvasCoords}</label>
            <div className="field-row">
              <input
                type="number"
                step="1"
                placeholder="X"
                className="text-input"
                style={{ width: '50%' }}
                value={Math.round(station.x)}
                onChange={(e) => {
                  const x = parseInt(e.target.value, 10);
                  if (!Number.isNaN(x)) onUpdateStation(station.id, { x });
                }}
              />
              <input
                type="number"
                step="1"
                placeholder="Y"
                className="text-input"
                style={{ width: '50%' }}
                value={Math.round(station.y)}
                onChange={(e) => {
                  const y = parseInt(e.target.value, 10);
                  if (!Number.isNaN(y)) onUpdateStation(station.id, { y });
                }}
              />
            </div>
          </div>

          <div className="field">
            <label className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <MapPin size={12} /> {t.geoCoords}
            </label>
            <div className="field-row">
              <input
                type="number"
                step="0.0001"
                placeholder="Широта (lat)"
                className="text-input"
                style={{ width: '50%' }}
                value={station.geo?.lat ?? ''}
                onChange={(e) => {
                  const lat = parseFloat(e.target.value);
                  if (!Number.isNaN(lat)) {
                    onUpdateStation(station.id, {
                      geo: { lat, lng: station.geo?.lng ?? 0 },
                    });
                  }
                }}
              />
              <input
                type="number"
                step="0.0001"
                placeholder="Долгота (lng)"
                className="text-input"
                style={{ width: '50%' }}
                value={station.geo?.lng ?? ''}
                onChange={(e) => {
                  const lng = parseFloat(e.target.value);
                  if (!Number.isNaN(lng)) {
                    onUpdateStation(station.id, {
                      geo: { lat: station.geo?.lat ?? 0, lng },
                    });
                  }
                }}
              />
            </div>
          </div>

          <label className="toggle-row">
            <span>{t.terminalTBar}</span>
            <input
              type="checkbox"
              checked={Boolean(station.isTerminal)}
              onChange={(e) => onUpdateStation(station.id, { isTerminal: e.target.checked })}
            />
          </label>

          <div className="field" style={{ marginTop: 8 }}>
            <label className="field-label">{t.badges}</label>
            <div className="chip-group">
              {(
                [
                  ['rail', uiLang === 'ru' ? 'Вокзал Ж/Д' : 'Rail'],
                  ['airport', uiLang === 'ru' ? 'Аэропорт' : 'Airport'],
                  ['bus', uiLang === 'ru' ? 'Автовокзал' : 'Bus'],
                  ['river', uiLang === 'ru' ? 'Речной вокзал' : 'River'],
                ] as const
              ).map(([bKey, bLabel]) => {
                const active = Boolean(station.badges?.includes(bKey));
                return (
                  <button
                    key={bKey}
                    className={`chip ${active ? 'active' : ''}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                    onClick={() => toggleBadge(bKey)}
                  >
                    <img
                      src={`data:image/svg+xml;utf8,${encodeURIComponent(STATION_PICTOGRAMS[bKey])}`}
                      alt=""
                      style={{
                        width: 13,
                        height: 13,
                        objectFit: 'contain',
                        filter: active ? 'brightness(0) invert(1)' : undefined,
                      }}
                    />
                    <span>{bLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
          </fieldset>
        </div>

        <div className="panel-section-scroll">
          <div className="panel-heading">
            {t.lines} ({connectedLines.length})
          </div>
          {connectedLines.map((line) => (
            <div
              key={line.id}
              className="station-mini-row"
              onClick={() => onSelect({ type: 'line', id: line.id })}
            >
              <LineBadge
                code={line.code}
                color={line.color}
                textColor={line.textColor}
                badgeStyle={line.badgeStyle}
                size={20}
              />
              <span style={{ flex: 1 }}>{line.name}</span>
            </div>
          ))}

          {connectedTransfers.length > 0 && (
            <>
              <div className="panel-heading" style={{ marginTop: 14 }}>
                {t.transfers} ({connectedTransfers.length})
              </div>
              {connectedTransfers.map((tr) => (
                <div key={tr.id} className="station-mini-row">
                  <span style={{ flex: 1 }}>
                    {tr.stationIds
                      .map((id) => map.stations[id]?.name || id)
                      .join(' ↔ ')}
                  </span>
                  <button
                    className="icon-mini-btn"
                    data-tooltip={uiLang === 'en' ? 'Delete transfer' : 'Удалить пересадку'}
                    onClick={() => onDeleteTransfer(tr.id)}
                  >
                    <Unlink size={13} />
                  </button>
                </div>
              ))}
            </>
          )}

          {(station.dailyRidership !== undefined || station.openedYear !== undefined) && (
            <div className="inspector-group" style={{ marginTop: 18 }}>
              <div className="panel-heading">
                {uiLang === 'ru' ? 'Статистика' : 'Statistics'}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {station.openedYear && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '6px 0',
                      borderBottom: '1px solid var(--ui-border)',
                      fontSize: 12,
                    }}
                  >
                    <span style={{ color: 'var(--ui-text-muted)' }}>{t.openedYear}</span>
                    <span
                      style={{
                        color: 'var(--ui-text)',
                        fontWeight: 600,
                        fontVariantNumeric: 'tabular-nums',
                        textAlign: 'right',
                      }}
                    >
                      {station.openedYear}
                    </span>
                  </div>
                )}
                {station.dailyRidership !== undefined && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '6px 0',
                      borderBottom: '1px solid var(--ui-border)',
                      fontSize: 12,
                    }}
                  >
                    <span style={{ color: 'var(--ui-text-muted)' }}>
                      {t.ridership}
                      {station.ridershipYear ? ` (${station.ridershipYear})` : ''}
                    </span>
                    <span
                      style={{
                        color: 'var(--ui-text)',
                        fontWeight: 600,
                        fontVariantNumeric: 'tabular-nums',
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {station.dailyRidership.toLocaleString(uiLang === 'ru' ? 'ru-RU' : 'en-US')}{' '}
                      {uiLang === 'ru' ? '/ сут.' : '/ day'}
                    </span>
                  </div>
                )}
                {station.dailyIncoming !== undefined && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '6px 0',
                      borderBottom: '1px solid var(--ui-border)',
                      fontSize: 12,
                    }}
                  >
                    <span style={{ color: 'var(--ui-text-muted)' }}>{uiLang === 'en' ? 'Incoming' : 'Вход'}</span>
                    <span
                      style={{
                        color: 'var(--ui-text)',
                        fontWeight: 600,
                        fontVariantNumeric: 'tabular-nums',
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {station.dailyIncoming.toLocaleString(uiLang === 'en' ? 'en-US' : 'ru-RU')}{' '}
                      {uiLang === 'en' ? '/ day' : '/ сут.'}
                    </span>
                  </div>
                )}
                {station.dailyOutgoing !== undefined && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '6px 0',
                      borderBottom: '1px solid var(--ui-border)',
                      fontSize: 12,
                    }}
                  >
                    <span style={{ color: 'var(--ui-text-muted)' }}>{uiLang === 'en' ? 'Outgoing' : 'Выход'}</span>
                    <span
                      style={{
                        color: 'var(--ui-text)',
                        fontWeight: 600,
                        fontVariantNumeric: 'tabular-nums',
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {station.dailyOutgoing.toLocaleString(uiLang === 'en' ? 'en-US' : 'ru-RU')}{' '}
                      {uiLang === 'en' ? '/ day' : '/ сут.'}
                    </span>
                  </div>
                )}
                {station.annualRidership !== undefined && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '6px 0',
                      borderBottom: station.ridershipSource ? '1px solid var(--ui-border)' : undefined,
                      fontSize: 12,
                    }}
                  >
                    <span style={{ color: 'var(--ui-text-muted)' }}>{uiLang === 'en' ? 'Annual' : 'За год'}</span>
                    <span
                      style={{
                        color: 'var(--ui-text)',
                        fontWeight: 600,
                        fontVariantNumeric: 'tabular-nums',
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {(station.annualRidership / 1_000_000).toFixed(2)}{' '}
                      {uiLang === 'en' ? 'M' : 'млн'}
                    </span>
                  </div>
                )}
                {station.ridershipSource && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '6px 0',
                      fontSize: 12,
                    }}
                  >
                    <span style={{ color: 'var(--ui-text-muted)', flexShrink: 0 }}>
                      {uiLang === 'en' ? 'Source' : 'Источник'}
                    </span>
                    <span style={{ color: '#475569', textAlign: 'right' }}>
                      {station.ridershipSource}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    );
  }

  if (selection?.type === 'line') {
    const line = map.lines.find((l) => l.id === selection.id);
    if (!line) return null;

    return (
      <aside className="sidebar sidebar-right">
        {readOnly && (
          <div
            style={{
              padding: '9px 14px',
              background: '#FFF7ED',
              borderBottom: '1px solid #FED7AA',
              fontSize: 12,
              color: '#9A3412',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <span>Оригинал (только просмотр)</span>
            {onForkCopy && (
              <button
                className="btn btn-active"
                style={{ height: 24, padding: '0 8px', fontSize: 12 }}
                onClick={onForkCopy}
              >
                Своя копия
              </button>
            )}
          </div>
        )}
        <div className="panel-section">
          <div className="panel-heading">
            <button
              type="button"
              className="panel-back-btn"
              title={t.backToMap}
              onClick={() => onSelect(null)}
            >
              <ArrowLeft size={14} />
              <span>{t.lineSettings}</span>
            </button>
          </div>
          <fieldset
            disabled={readOnly}
            style={{
              border: 'none',
              padding: 0,
              margin: 0,
              minWidth: 0,
              width: '100%',
              maxWidth: '100%',
              opacity: readOnly ? 0.78 : 1,
            }}
          >

          <div className="field">
            <label className="field-label">
              {uiLang === 'en' ? 'Palette' : 'Палитра'}
            </label>
            <div className="swatches-grid" style={{ marginTop: 0 }}>
              {theme.palette.map((sw, swIdx) => {
                const isSwatchActive =
                  line.code.trim().toLowerCase() === sw.code.trim().toLowerCase() ||
                  (line.color.toLowerCase() === sw.color.toLowerCase() &&
                    !theme.palette.some(
                      (p) => p.code.trim().toLowerCase() === line.code.trim().toLowerCase()
                    ));
                return (
                  <button
                    key={`${sw.code}-${swIdx}`}
                    type="button"
                    className={`swatch-btn ${isSwatchActive ? 'active' : ''}`}
                    style={{ background: sw.color, color: sw.textColor }}
                    title={`${sw.code} — ${sw.name}`}
                    onClick={() =>
                      onUpdateLine(line.id, {
                        code: sw.code,
                        color: sw.color,
                        textColor: sw.textColor,
                        badgeStyle: sw.badgeStyle,
                        lineType: sw.lineType,
                        customLineTypeId: sw.customLineTypeId,
                        customBadgeId: sw.customBadgeId,
                        badgeSvg: sw.badgeSvg,
                        customCss: sw.lineCss,
                      })
                    }
                  >
                    {sw.code}
                  </button>
                );
              })}
              {onAddPaletteSwatch && (
                <button
                  type="button"
                  className="swatch-btn"
                  style={{
                    background: 'var(--ui-panel-subtle)',
                    color: 'var(--ui-text-muted)',
                    border: '1.5px dashed var(--ui-border)',
                  }}
                  title={uiLang === 'en' ? 'Add new line style to palette' : 'Добавить новый стиль линии в палитру'}
                  onClick={() => onAddPaletteSwatch(line.id)}
                >
                  <Plus size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="field-row" style={{ marginBottom: 12, alignItems: 'flex-end' }}>
            <div style={{ width: 64, flexShrink: 0 }}>
              <label className="field-label">{t.code}</label>
              <input
                className="text-input full-width"
                value={line.code}
                onChange={(e) => onUpdateLine(line.id, { code: e.target.value })}
              />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <label className="field-label">{t.name}</label>
              <input
                data-line-name-input="true"
                className="text-input full-width"
                value={line.name}
                onChange={(e) => onUpdateLine(line.id, { name: e.target.value })}
              />
            </div>
            {!readOnly && (
              <button
                type="button"
                className="btn btn-danger btn-icon"
                style={{ width: 32, height: 32, flexShrink: 0 }}
                title={t.delete}
                onClick={() =>
                  setConfirmDialog({
                    title: uiLang === 'en' ? 'Delete line?' : 'Удалить линию?',
                    message:
                      uiLang === 'en'
                        ? `Line "${line.name}" will be moved to deleted lines.`
                        : `Линия «${line.name}» будет перенесена в удалённые.`,
                    onConfirm: () => {
                      setConfirmDialog(null);
                      onDeleteLine(line.id);
                    },
                  })
                }
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>

          <div className="field">
            <label className="field-label">{t.color}</label>
            <div className="field-row" style={{ alignItems: 'center' }}>
              <label
                className="color-picker-swatch"
                style={{ background: line.color }}
                title={t.color}
              >
                <input
                  type="color"
                  value={line.color}
                  onChange={(e) => {
                    const color = e.target.value.toUpperCase();
                    onUpdateLine(line.id, {
                      color,
                      ...(line.customCss !== undefined
                        ? { customCss: upsertCssProp(line.customCss, 'stroke', color) }
                        : {}),
                    });
                  }}
                />
              </label>
              <input
                className="text-input"
                style={{ flex: 1, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }}
                value={line.color}
                onChange={(e) => {
                  const color = e.target.value;
                  onUpdateLine(line.id, {
                    color,
                    ...(line.customCss !== undefined && /^#[0-9a-f]{3,8}$/i.test(color.trim())
                      ? { customCss: upsertCssProp(line.customCss, 'stroke', color.trim().toUpperCase()) }
                      : {}),
                  });
                }}
              />
            </div>
          </div>

          <div className="field-row" style={{ marginBottom: 12 }}>
            {(isMoscowCity || isCustomTheme) && (
                <div style={{ flex: 1, minWidth: 0 }}>
                  <label className="field-label">{uiLang === 'en' ? 'Type' : 'Тип'}</label>
                  <DropdownSelect
                    compact
                    fullWidth
                    value={lineTypeToDropdownValue(
                      line.lineType,
                      line.customLineTypeId,
                      theme.customLineTypes
                    )}
                    groups={[
                      ...(isCustomTheme || (theme.customLineTypes && theme.customLineTypes.length > 0)
                        ? [
                            {
                              label: uiLang === 'en' ? 'My' : 'Мои',
                              options: [
                                ...(theme.customLineTypes || []).map((lt) => ({
                                  value: `custom:${lt.id}`,
                                  label: lt.name,
                                  preview: (
                                    <LineTypePreview
                                      kind={lt.baseType}
                                      color={line.color}
                                      customCss={lt.css}
                                    />
                                  ),
                                  onEdit: isCustomTheme
                                    ? () =>
                                        setEntityModal({
                                          lineId: line.id,
                                          req: {
                                            mode: 'line-type',
                                            editingId: lt.id,
                                            name: lt.name,
                                            baseType: lt.baseType,
                                            css: lt.css,
                                            previewColor: line.color,
                                            lineWidth: theme.lineWidth,
                                          },
                                        })
                                    : undefined,
                                  onDelete: isCustomTheme
                                    ? () => {
                                        setConfirmDialog({
                                          title: uiLang === 'en' ? 'Delete line type?' : 'Удалить тип линии?',
                                          message:
                                            uiLang === 'en'
                                              ? `Line type "${lt.name}" will be removed from this style.`
                                              : `Тип линии «${lt.name}» будет удалён из этого стиля.`,
                                          onConfirm: () => {
                                            onDeleteCustomLineType?.(lt.id);
                                            if (line.customLineTypeId === lt.id) {
                                              onUpdateLine(line.id, { customLineTypeId: undefined });
                                            }
                                            setConfirmDialog(null);
                                          },
                                        });
                                      }
                                    : undefined,
                                })),
                                ...(isCustomTheme
                                  ? [
                                      {
                                        value: '__new_line_type__',
                                        label: uiLang === 'en' ? '＋ Add' : '＋ Добавить',
                                      },
                                    ]
                                  : []),
                              ],
                            },
                          ]
                        : []),
                      ...allCustomThemes
                        .filter((ct) => ct.id !== theme.id && (ct.customLineTypes?.length || 0) > 0)
                        .map((ct) => ({
                          label: `★ ${ct.name}`,
                          options: (ct.customLineTypes || []).map((lt) => ({
                            value: `other:${ct.id}:${lt.id}`,
                            label: lt.name,
                            preview: <LineTypePreview kind={lt.baseType} color={line.color} customCss={lt.css} />,
                          })),
                        })),
                      {
                        label: uiLang === 'en' ? 'Presets' : 'Пресеты',
                        options: NATIVE_LINE_TYPE_PRESETS.map((pr) => ({
                          value: `preset:${pr.id}`,
                          label: pr.name,
                          preview: (
                            <LineTypePreview
                              kind={pr.baseType}
                              color={line.color}
                              customCss={pr.makeCss(line.color, theme.lineWidth)}
                            />
                          ),
                        })),
                      },
                    ]}
                    onChange={(val) => {
                      if (val === '__new_line_type__') {
                        setEntityModal({
                          lineId: line.id,
                          req: {
                            mode: 'line-type',
                            name:
                              uiLang === 'en'
                                ? `Type ${(theme.customLineTypes?.length || 0) + 1}`
                                : `Тип ${(theme.customLineTypes?.length || 0) + 1}`,
                            baseType: line.lineType,
                            css: NATIVE_LINE_TYPE_PRESETS[0].makeCss(
                              line.color,
                              theme.lineWidth
                            ),
                            previewColor: line.color,
                            lineWidth: theme.lineWidth,
                          },
                        });
                        return;
                      }
                      if (val.startsWith('preset:')) {
                        const prId = val.slice(7);
                        const pr = NATIVE_LINE_TYPE_PRESETS.find((x) => x.id === prId);
                        if (pr) {
                          onUpdateLine(line.id, {
                            lineType: pr.baseType,
                            customLineTypeId: val,
                            customCss: undefined,
                          });
                        }
                        return;
                      }
                      if (val.startsWith('other:')) {
                        const [, tId, ltId] = val.split(':');
                        const src = allCustomThemes.find((ct) => ct.id === tId)?.customLineTypes?.find((x) => x.id === ltId);
                        if (src) {
                          const clonedId = `clt-${Date.now()}`;
                          onUpsertCustomLineType?.({ ...src, id: clonedId });
                          onUpdateLine(line.id, { lineType: src.baseType, customLineTypeId: clonedId, customCss: undefined });
                        }
                        return;
                      }
                      if (val.startsWith('custom:')) {
                        const ltId = val.slice(7);
                        const found = theme.customLineTypes?.find((lt) => lt.id === ltId);
                        onUpdateLine(line.id, {
                          lineType: found?.baseType || line.lineType,
                          customLineTypeId: ltId,
                          customCss: undefined,
                        });
                        return;
                      }
                      onUpdateLine(line.id, {
                        lineType: val as LineType,
                        customLineTypeId: undefined,
                      });
                    }}
                    menuMinWidth={200}
                  />
                </div>
            )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <label className="field-label">{t.badge}</label>
                  <DropdownSelect
                    compact
                    fullWidth
                    alignRight
                    value={badgeToDropdownValue(
                      line.badgeStyle,
                      line.customBadgeId,
                      theme.customBadges,
                      theme.transferStyle === 'spb-split' ? 'badge-spb' : undefined
                    )}
                    groups={[
                      ...(isCustomTheme || (theme.customBadges && theme.customBadges.length > 0)
                        ? [
                            {
                              label: uiLang === 'en' ? 'My' : 'Мои',
                              options: [
                                ...(theme.customBadges || []).map((b) => ({
                                  value: `custom:${b.id}`,
                                  label: b.name,
                                  preview: (
                                    <BadgePreview kind="circle" color={line.color} customSvg={b.svg} />
                                  ),
                                  onEdit: isCustomTheme
                                    ? () =>
                                        setEntityModal({
                                          lineId: line.id,
                                          req: {
                                            mode: 'badge',
                                            editingId: b.id,
                                            name: b.name,
                                            svg: b.svg,
                                            previewColor: line.color,
                                          },
                                        })
                                    : undefined,
                                  onDelete: isCustomTheme
                                    ? () => {
                                        setConfirmDialog({
                                          title: uiLang === 'en' ? 'Delete badge?' : 'Удалить значок?',
                                          message:
                                            uiLang === 'en'
                                              ? `Badge "${b.name}" will be removed from this style.`
                                              : `Значок «${b.name}» будет удалён из этого стиля.`,
                                          onConfirm: () => {
                                            onDeleteCustomBadge?.(b.id);
                                            if (line.customBadgeId === b.id) {
                                              onUpdateLine(line.id, {
                                                customBadgeId: undefined,
                                                badgeSvg: undefined,
                                              });
                                            }
                                            setConfirmDialog(null);
                                          },
                                        });
                                      }
                                    : undefined,
                                })),
                                ...(isCustomTheme
                                  ? [
                                      {
                                        value: '__new_badge__',
                                        label: uiLang === 'en' ? '＋ Add' : '＋ Добавить',
                                      },
                                    ]
                                  : []),
                              ],
                            },
                          ]
                        : []),
                      ...allCustomThemes
                        .filter((ct) => ct.id !== theme.id && (ct.customBadges?.length || 0) > 0)
                        .map((ct) => ({
                          label: `★ ${ct.name}`,
                          options: (ct.customBadges || []).map((b) => ({
                            value: `other:${ct.id}:${b.id}`,
                            label: b.name,
                            preview: <BadgePreview kind="circle" color={line.color} customSvg={b.svg} />,
                          })),
                        })),
                      {
                        label: uiLang === 'en' ? 'Presets' : 'Пресеты',
                        options: NATIVE_BADGE_PRESETS.map((pr) => ({
                          value: `preset:${pr.id}`,
                          label: pr.name,
                          preview: (
                            <BadgePreview
                              kind="circle"
                              color={line.color}
                              customSvg={pr.makeSvg()}
                            />
                          ),
                        })),
                      },
                    ]}
                    onChange={(val) => {
                      if (val === '__new_badge__') {
                        setEntityModal({
                          lineId: line.id,
                          req: {
                            mode: 'badge',
                            name:
                              uiLang === 'en'
                                ? `Badge ${(theme.customBadges?.length || 0) + 1}`
                                : `Значок ${(theme.customBadges?.length || 0) + 1}`,
                            svg: NATIVE_BADGE_PRESETS[5].makeSvg(line.color),
                            previewColor: line.color,
                          },
                        });
                        return;
                      }
                      if (val.startsWith('preset:')) {
                        const prId = val.slice(7);
                        const pr = NATIVE_BADGE_PRESETS.find((x) => x.id === prId);
                        if (pr) {
                          onUpdateLine(line.id, {
                            badgeStyle: presetIdToBadgeStyle(prId),
                            customBadgeId: val,
                            badgeSvg: undefined,
                          });
                        }
                        return;
                      }
                      if (val.startsWith('other:')) {
                        const [, tId, bId] = val.split(':');
                        const src = allCustomThemes.find((ct) => ct.id === tId)?.customBadges?.find((x) => x.id === bId);
                        if (src) {
                          const clonedId = `cb-${Date.now()}`;
                          onUpsertCustomBadge?.({ ...src, id: clonedId });
                          onUpdateLine(line.id, { customBadgeId: clonedId, badgeSvg: src.svg });
                        }
                        return;
                      }
                      if (val.startsWith('custom:')) {
                        const bId = val.slice(7);
                        const found = theme.customBadges?.find((b) => b.id === bId);
                        onUpdateLine(line.id, {
                          customBadgeId: bId,
                          badgeSvg: found?.svg,
                        });
                        return;
                      }
                      onUpdateLine(line.id, {
                        badgeStyle: val as BadgeStyle,
                        customBadgeId: undefined,
                        badgeSvg: undefined,
                      });
                    }}
                    menuMinWidth={200}
                  />
                </div>
          </div>

          {/* Station Marker dropdown (available on all themes; "+ Add" only on custom themes) */}
          <div className="field" style={{ marginBottom: 12 }}>
                  <label className="field-label">
                    {uiLang === "en" ? "Marker" : "Маркер"}
                  </label>
                  <DropdownSelect
                    compact
                    fullWidth
                    value={
                      line.customMarkerId?.startsWith('preset:')
                        ? line.customMarkerId
                        : line.customMarkerId &&
                          theme.customMarkers?.some((m) => m.id === line.customMarkerId)
                        ? `custom:${line.customMarkerId}`
                        : `preset:${
                            theme.stationMarkerStyle === 'spb-glossy'
                              ? 'marker-spb-glossy'
                              : theme.stationMarkerStyle === 'tokyo-pill'
                              ? 'marker-pill'
                              : theme.stationMarkerStyle === 'moscow-tick'
                              ? 'marker-moscow-tick'
                              : theme.stationMarkerStyle === 'london-tick'
                              ? 'marker-london-tick'
                              : 'marker-dot'
                          }`
                    }
                    groups={[
                      ...(isCustomTheme || (theme.customMarkers && theme.customMarkers.length > 0)
                        ? [
                            {
                              label: uiLang === "en" ? "My" : "Мои",
                              options: [
                                ...(theme.customMarkers || []).map((m) => ({
                                  value: `custom:${m.id}`,
                                  label: m.name,
                                  preview: (
                                    <MarkerCssPreview
                                      kind={m.baseStyle}
                                      color={line.color}
                                      customCss={m.css}
                                    />
                                  ),
                                  onEdit: isCustomTheme
                                    ? () =>
                                        setEntityModal({
                                          lineId: line.id,
                                          req: {
                                            mode: "marker",
                                            editingId: m.id,
                                            name: m.name,
                                            baseStyle: m.baseStyle,
                                            css: m.css,
                                            previewColor: line.color,
                                          },
                                        })
                                    : undefined,
                                  onDelete: isCustomTheme
                                    ? () => {
                                        setConfirmDialog({
                                          title: uiLang === 'en' ? 'Delete marker?' : 'Удалить маркер?',
                                          message:
                                            uiLang === 'en'
                                              ? `Marker "${m.name}" will be removed from this style.`
                                              : `Маркер «${m.name}» будет удалён из этого стиля.`,
                                          onConfirm: () => {
                                            onDeleteCustomMarker?.(m.id);
                                            if (line.customMarkerId === m.id) {
                                              onUpdateLine(line.id, { customMarkerId: undefined });
                                            }
                                            setConfirmDialog(null);
                                          },
                                        });
                                      }
                                    : undefined,
                                })),
                                ...(isCustomTheme
                                  ? [
                                      {
                                        value: "__new_marker__",
                                        label: uiLang === "en" ? "＋ Add" : "＋ Добавить",
                                      },
                                    ]
                                  : []),
                              ],
                            },
                          ]
                        : []),
                      ...allCustomThemes
                        .filter((ct) => ct.id !== theme.id && (ct.customMarkers?.length || 0) > 0)
                        .map((ct) => ({
                          label: `★ ${ct.name}`,
                          options: (ct.customMarkers || []).map((m) => ({
                            value: `other:${ct.id}:${m.id}`,
                            label: m.name,
                            preview: <MarkerCssPreview kind={m.baseStyle} color={line.color} customCss={m.css} />,
                          })),
                        })),
                      {
                        label: uiLang === "en" ? "Presets" : "Пресеты",
                        options: NATIVE_MARKER_PRESETS.map((pr) => ({
                          value: `preset:${pr.id}`,
                          label: pr.name,
                          preview: (
                            <MarkerCssPreview
                              kind={pr.baseStyle}
                              color={line.color}
                              customCss={pr.makeCss()}
                            />
                          ),
                        })),
                      },
                    ]}
                    onChange={(val) => {
                      if (val === "__new_marker__") {
                        setEntityModal({
                          lineId: line.id,
                          req: {
                            mode: "marker",
                            name:
                              uiLang === "en"
                                ? `Marker ${(theme.customMarkers?.length || 0) + 1}`
                                : `Маркер ${(theme.customMarkers?.length || 0) + 1}`,
                            baseStyle: theme.stationMarkerStyle,
                            css: NATIVE_MARKER_PRESETS[0].makeCss(),
                            previewColor: line.color,
                          },
                        });
                        return;
                      }
                      if (val.startsWith("preset:")) {
                        // Store preset reference directly — NEVER pollute "My" with built-in presets!
                        onUpdateLine(line.id, { customMarkerId: val });
                        return;
                      }
                      if (val.startsWith("other:")) {
                        const [, tId, mId] = val.split(":");
                        const src = allCustomThemes.find((ct) => ct.id === tId)?.customMarkers?.find((x) => x.id === mId);
                        if (src) {
                          const clonedId = `cm-${Date.now()}`;
                          onUpsertCustomMarker?.({ ...src, id: clonedId });
                          onUpdateLine(line.id, { customMarkerId: clonedId });
                        }
                        return;
                      }
                      if (val.startsWith("custom:")) {
                        onUpdateLine(line.id, { customMarkerId: val.slice(7) });
                        return;
                      }
                      onUpdateLine(line.id, { customMarkerId: undefined });
                    }}
                  />
                </div>

              <EntityStyleModal
                request={entityModal?.lineId ? entityModal.req : null}
                uiLang={uiLang}
                currentThemeId={theme.id}
                allCustomThemes={allCustomThemes}
                onClose={() => setEntityModal(null)}
                onSaveLineType={(def) => {
                  onUpsertCustomLineType?.(def);
                  if (entityModal?.lineId) {
                    onUpdateLine(entityModal.lineId, {
                      lineType: def.baseType,
                      customLineTypeId: def.id,
                      customCss: undefined,
                    });
                  }
                }}
                onDeleteLineType={(delId) => {
                  onDeleteCustomLineType?.(delId);
                  if (entityModal?.lineId && line.customLineTypeId === delId) {
                    onUpdateLine(entityModal.lineId, { customLineTypeId: undefined });
                  }
                }}
                onSaveBadge={(def) => {
                  onUpsertCustomBadge?.(def);
                  if (entityModal?.lineId) {
                    onUpdateLine(entityModal.lineId, {
                      customBadgeId: def.id,
                      badgeSvg: def.svg,
                    });
                  }
                }}
                onDeleteBadge={(delId) => {
                  onDeleteCustomBadge?.(delId);
                  if (entityModal?.lineId && line.customBadgeId === delId) {
                    onUpdateLine(entityModal.lineId, {
                      customBadgeId: undefined,
                      badgeSvg: undefined,
                    });
                  }
                }}
                onSaveMarker={(def) => {
                  onUpsertCustomMarker?.(def);
                  if (entityModal?.lineId) {
                    onUpdateLine(entityModal.lineId, { customMarkerId: def.id });
                  }
                }}
                onDeleteMarker={(delId) => {
                  onDeleteCustomMarker?.(delId);
                  if (entityModal?.lineId && line.customMarkerId === delId) {
                    onUpdateLine(entityModal.lineId, { customMarkerId: undefined });
                  }
                }}
                onSaveStatus={(def) => {
                  onUpsertCustomStatus?.(def);
                  if (entityModal?.lineId) {
                    onUpdateLine(entityModal.lineId, { status: def.baseStatus, customStatusId: def.id });
                  }
                }}
                onDeleteStatus={(delId) => {
                  onDeleteCustomStatus?.(delId);
                  if (entityModal?.lineId && line.customStatusId === delId) {
                    onUpdateLine(entityModal.lineId, { customStatusId: undefined });
                  }
                }}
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

          <div className="field">
            <label className="field-label">CSS</label>
            <textarea
              className="code-textarea"
              rows={5}
              style={{ minHeight: 112, resize: 'vertical' }}
              value={
                line.customCss !== undefined
                  ? line.customCss
                  : (() => {
                      const lw = +(theme.lineWidth * map.settings.lineWidthScale).toFixed(1);
                      const isDouble = line.lineType === 'mck' || line.lineType === 'mcd';
                      if (isDouble) {
                        const outer = +Math.max(4.6, lw * 0.8).toFixed(1);
                        const edge = Math.max(1.35, lw * 0.21);
                        const inner = +Math.max(1.8, outer - edge * 2).toFixed(1);
                        return `stroke: ${line.color};\nstroke-width: ${outer}px;\n--inner-stripe-stroke: ${theme.background};\n--inner-stripe-width: ${inner}px;\nstroke-linecap: round;\nopacity: ${line.status === 'closed' ? 0.55 : 1};`;
                      }
                      return `stroke: ${line.color};\nstroke-width: ${lw}px;\nstroke-linecap: round;\nopacity: ${line.status === 'closed' ? 0.55 : 1};`;
                    })()
              }
              onChange={(e) => {
                const customCss = e.target.value;
                const parsed = extractCssVisualProps(customCss);
                onUpdateLine(line.id, {
                  customCss,
                  ...(parsed.stroke ? { color: parsed.stroke } : {}),
                });
              }}
            />
          </div>

          <div className="field">
            <label className="field-label">{uiLang === "en" ? "Status" : "Статус"}</label>
            <DropdownSelect
              compact
              fullWidth
              value={statusToDropdownValue(
                line.status,
                line.customStatusId,
                theme.customStationStatuses
              )}
              groups={[
                ...(isCustomTheme || (theme.customStationStatuses && theme.customStationStatuses.length > 0)
                  ? [
                      {
                        label: uiLang === "en" ? "My" : "Мои",
                        options: [
                          ...(theme.customStationStatuses || []).map((cs) => ({
                            value: `custom:${cs.id}`,
                            label: cs.name,
                            preview: (
                              <StatusCssPreview
                                baseStatus={cs.baseStatus}
                                color={line.color}
                                customCss={cs.css}
                              />
                            ),
                            onEdit: isCustomTheme
                              ? () =>
                                  setEntityModal({
                                    lineId: line.id,
                                    req: {
                                      mode: "status",
                                      editingId: cs.id,
                                      name: cs.name,
                                      baseStatus: cs.baseStatus,
                                      css: cs.css || NATIVE_STATUS_PRESETS[0].makeCss(),
                                      previewColor: line.color,
                                    },
                                  })
                              : undefined,
                            onDelete: isCustomTheme
                              ? () => {
                                  setConfirmDialog({
                                    title: uiLang === "en" ? "Delete status?" : "Удалить статус?",
                                    message:
                                      uiLang === "en"
                                        ? `Status "${cs.name}" will be removed.`
                                        : `Статус «${cs.name}» будет удалён.`,
                                    onConfirm: () => {
                                      onDeleteCustomStatus?.(cs.id);
                                      if (line.customStatusId === cs.id) {
                                        onUpdateLine(line.id, { customStatusId: undefined });
                                      }
                                      setConfirmDialog(null);
                                    },
                                  });
                                }
                              : undefined,
                          })),
                          ...(isCustomTheme
                            ? [{ value: "__new_status__", label: uiLang === "en" ? "＋ Add" : "＋ Добавить" }]
                            : []),
                        ],
                      },
                    ]
                  : []),
                ...allCustomThemes
                  .filter((ct) => ct.id !== theme.id && (ct.customStationStatuses?.length || 0) > 0)
                  .map((ct) => ({
                    label: `★ ${ct.name}`,
                    options: (ct.customStationStatuses || []).map((cs) => ({
                      value: `other:${ct.id}:${cs.id}`,
                      label: cs.name,
                      preview: (
                        <StatusCssPreview
                          baseStatus={cs.baseStatus}
                          color={line.color}
                          customCss={cs.css}
                        />
                      ),
                    })),
                  })),
                {
                  label: uiLang === "en" ? "Presets" : "Пресеты",
                  options: NATIVE_STATUS_PRESETS.map((pr) => ({
                    value: `preset:${pr.id}`,
                    label: pr.name,
                    preview: (
                      <StatusCssPreview
                        baseStatus={pr.baseStatus}
                        color={line.color}
                        customCss={pr.makeCss()}
                      />
                    ),
                  })),
                },
              ]}
              onChange={(val) => {
                if (val === "__new_status__") {
                  setEntityModal({
                    lineId: line.id,
                    req: {
                      mode: "status",
                      name: uiLang === "en" ? "Planned" : "Проектируется",
                      baseStatus: "construction",
                      css: NATIVE_STATUS_PRESETS[3].makeCss(),
                      previewColor: line.color,
                    },
                  });
                  return;
                }
                if (val.startsWith("preset:")) {
                  const prId = val.slice(7);
                  const pr = NATIVE_STATUS_PRESETS.find((x) => x.id === prId);
                  if (pr) {
                    onUpdateLine(line.id, { status: pr.baseStatus, customStatusId: val });
                  }
                  return;
                }
                if (val.startsWith("other:")) {
                  const [, tId, csId] = val.split(":");
                  const src = allCustomThemes.find((ct) => ct.id === tId)?.customStationStatuses?.find((x) => x.id === csId);
                  if (src) {
                    const clonedId = `cs-${Date.now()}`;
                    onUpsertCustomStatus?.({ ...src, id: clonedId });
                    onUpdateLine(line.id, { status: src.baseStatus, customStatusId: clonedId });
                  }
                  return;
                }
                if (val.startsWith("custom:")) {
                  const csId = val.slice(7);
                  const found = theme.customStationStatuses?.find((cs) => cs.id === csId);
                  onUpdateLine(line.id, { status: found?.baseStatus || line.status, customStatusId: csId });
                  return;
                }
                onUpdateLine(line.id, { status: val as StationStatus, customStatusId: undefined });
              }}
            />
          </div>

          <label className="toggle-row">
            <span>{t.closedLoop}</span>
            <input
              type="checkbox"
              checked={Boolean(line.isLoop)}
              onChange={(e) =>
                onUpdateLine(line.id, {
                  isLoop: e.target.checked,
                  loopShape: e.target.checked ? line.loopShape || 'circle' : undefined,
                })
              }
            />
          </label>

          {line.isLoop && (
            <div className="field" style={{ marginTop: 4 }}>
              <div className="chip-group">
                <button
                  className={`chip ${line.loopShape !== 'octolinear' ? 'active' : ''}`}
                  onClick={() => onUpdateLine(line.id, { loopShape: 'circle' })}
                >
                  {t.smoothRing}
                </button>
                <button
                  className={`chip ${line.loopShape === 'octolinear' ? 'active' : ''}`}
                  onClick={() => onUpdateLine(line.id, { loopShape: 'octolinear' })}
                >
                  {t.octolinearRing}
                </button>
              </div>
            </div>
          )}

          <button
            className="btn btn-active full-width"
            style={{ marginTop: 10, fontSize: 12 }}
            onClick={() => onAutoLayoutLine?.(line.id)}
          >
            <Sparkles size={13} /> {uiLang === 'en' ? 'Align' : 'Выровнять'}
          </button>

          {!line.isLoop && line.stationIds.length >= 2 && (
            <div
              style={{
                marginTop: 10,
                padding: '8px 10px',
                borderRadius: 8,
                background: 'var(--ui-panel-subtle)',
                border: '1px solid var(--ui-border)',
              }}
            >
              <div className="field-label" style={{ marginBottom: 6 }}>
                {t.terminalBadges}
              </div>

              <div className="field" style={{ marginBottom: 8 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    height: 22,
                  }}
                >
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      color: 'var(--ui-text-muted)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={line.showStartBadge !== false}
                      onChange={(e) =>
                        onUpdateLine(line.id, { showStartBadge: e.target.checked })
                      }
                    />
                    <span>{t.lineStart}</span>
                  </label>
                  <button
                    className="btn"
                    style={{
                      height: 20,
                      padding: '0 6px',
                      fontSize: 12,
                      visibility:
                        line.showStartBadge !== false &&
                        (line.startBadgeAngle !== undefined || line.startBadgeDistance !== undefined)
                          ? 'visible'
                          : 'hidden',
                    }}
                    onClick={() =>
                      onUpdateLine(line.id, {
                        startBadgeAngle: undefined,
                        startBadgeDistance: undefined,
                      })
                    }
                  >
                    {t.auto}
                  </button>
                </div>
                {line.showStartBadge !== false && (
                  <>
                    <div style={{ marginTop: 4 }}>
                      <AngleDial
                        angle={line.startBadgeAngle ?? 0}
                        onChange={(deg) => onUpdateLine(line.id, { startBadgeAngle: deg })}
                      />
                    </div>
                    <label className="field-label" style={{ marginTop: 4, fontSize: 12 }}>
                      {t.distance}: {line.startBadgeDistance ?? 24}px
                    </label>
                    <input
                      type="range"
                      min={10}
                      max={64}
                      step={1}
                      value={line.startBadgeDistance ?? 24}
                      onChange={(e) =>
                        onUpdateLine(line.id, { startBadgeDistance: Number(e.target.value) })
                      }
                      className="full-width"
                    />
                  </>
                )}
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    height: 22,
                  }}
                >
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      color: 'var(--ui-text-muted)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={line.showEndBadge !== false}
                      onChange={(e) =>
                        onUpdateLine(line.id, { showEndBadge: e.target.checked })
                      }
                    />
                    <span>{t.lineEnd}</span>
                  </label>
                  <button
                    className="btn"
                    style={{
                      height: 20,
                      padding: '0 6px',
                      fontSize: 12,
                      visibility:
                        line.showEndBadge !== false &&
                        (line.endBadgeAngle !== undefined || line.endBadgeDistance !== undefined)
                          ? 'visible'
                          : 'hidden',
                    }}
                    onClick={() =>
                      onUpdateLine(line.id, {
                        endBadgeAngle: undefined,
                        endBadgeDistance: undefined,
                      })
                    }
                  >
                    {t.auto}
                  </button>
                </div>
                {line.showEndBadge !== false && (
                  <>
                    <div style={{ marginTop: 4 }}>
                      <AngleDial
                        angle={line.endBadgeAngle ?? 180}
                        onChange={(deg) => onUpdateLine(line.id, { endBadgeAngle: deg })}
                      />
                    </div>
                    <label className="field-label" style={{ marginTop: 4, fontSize: 12 }}>
                      {t.distance}: {line.endBadgeDistance ?? 24}px
                    </label>
                    <input
                      type="range"
                      min={10}
                      max={64}
                      step={1}
                      value={line.endBadgeDistance ?? 24}
                      onChange={(e) =>
                        onUpdateLine(line.id, { endBadgeDistance: Number(e.target.value) })
                      }
                      className="full-width"
                    />
                  </>
                )}
              </div>
            </div>
          )}
          </fieldset>
        </div>

        <div className="panel-section-scroll">
          <div className="panel-heading">
            {uiLang === 'en' ? 'Stations' : 'Станции'} ({line.stationIds.length})
          </div>
          <div className="station-mini-list">
            {line.stationIds.map((sid, idx) => {
              const st = map.stations[sid];
              if (!st) return null;
              return (
                <div
                  key={`${sid}-${idx}`}
                  className="station-mini-row"
                  onClick={() => onSelect({ type: 'station', id: sid })}
                >
                  <span style={{ color: 'var(--ui-text-muted)', fontSize: 12, width: 18 }}>
                    {idx + 1}.
                  </span>
                  <span style={{ flex: 1 }}>{st.name}</span>
                  <button
                    className="icon-mini-btn"
                    data-tooltip={uiLang === 'en' ? 'Remove from line' : 'Убрать с линии'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveStationFromLine(line.id, sid);
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              );
            })}
            {deletedStations
              .filter((d) => d.lineIds.includes(line.id))
              .map((d) => (
                <div
                  key={`del-${d.station.id}`}
                  className="station-mini-row"
                  style={{
                    opacity: 0.72,
                    borderStyle: 'dashed',
                    background: '#FEF2F2',
                    borderColor: '#FECACA',
                    cursor: 'default',
                  }}
                >
                  <span
                    style={{
                      flex: 1,
                      textDecoration: 'line-through',
                      color: '#991B1B',
                      fontSize: 12,
                    }}
                  >
                    {d.station.name}
                  </span>
                  <button
                    className="icon-mini-btn"
                    title={t.restore}
                    onClick={() => onRestoreStation?.(d.station.id)}
                  >
                    <RotateCcw size={12} />
                  </button>
                  <button
                    className="icon-mini-btn"
                    title={t.deleteForever}
                    onClick={() => onPermanentDeleteStation?.(d.station.id)}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
          </div>
        </div>
      </aside>
    );
  }

  // --- SVG OBJECT INSPECTOR ---
  if (selection?.type === 'svg') {
    const ov = map.svgOverlays?.find((o) => o.id === selection.id);
    if (ov) {
      const aspect = ov.width / Math.max(1, ov.height);
      return (
        <aside className="sidebar sidebar-right">
          <div className="panel-section">
            <div className="panel-heading">
              <button
                type="button"
                className="panel-back-btn"
                title={t.backToMap}
                onClick={() => onSelect(null)}
              >
                <ArrowLeft size={14} />
                <span>{uiLang === 'ru' ? 'SVG-объект' : 'SVG Object'}</span>
              </button>
              <button
                className="btn btn-icon btn-danger"
                style={{ width: 26, height: 26 }}
                title={t.delete}
                onClick={() => {
                  onDeleteSvgOverlay?.(ov.id);
                  onSelect(null);
                }}
              >
                <Trash2 size={13} />
              </button>
            </div>

            <div
              style={{
                height: 76,
                borderRadius: 8,
                background: 'var(--ui-panel-subtle)',
                border: '1px solid var(--ui-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 8,
                marginBottom: 12,
              }}
            >
              <img
                src={`data:image/svg+xml;utf8,${encodeURIComponent(ov.svg)}`}
                alt={ov.name}
                style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
              />
            </div>

            <div className="field">
              <label className="field-label">{t.name}</label>
              <input
                className="text-input full-width"
                value={ov.name}
                onChange={(e) => onUpdateSvgOverlay?.(ov.id, { name: e.target.value })}
              />
            </div>

            <div className="field-row">
              <div className="field" style={{ flex: 1 }}>
                <label className="field-label">X</label>
                <input
                  type="number"
                  className="text-input full-width"
                  value={Math.round(ov.x)}
                  onChange={(e) => onUpdateSvgOverlay?.(ov.id, { x: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label className="field-label">Y</label>
                <input
                  type="number"
                  className="text-input full-width"
                  value={Math.round(ov.y)}
                  onChange={(e) => onUpdateSvgOverlay?.(ov.id, { y: Number(e.target.value) || 0 })}
                />
              </div>
            </div>

            <div className="field-row">
              <div className="field" style={{ flex: 1 }}>
                <label className="field-label">{uiLang === 'ru' ? 'Ширина' : 'Width'}</label>
                <input
                  type="number"
                  min={16}
                  max={600}
                  className="text-input full-width"
                  value={Math.round(ov.width)}
                  onChange={(e) => {
                    const w = Math.max(16, Math.min(600, Number(e.target.value) || 16));
                    onUpdateSvgOverlay?.(ov.id, { width: w, height: Math.max(12, Math.round(w / aspect)) });
                  }}
                />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label className="field-label">{uiLang === 'ru' ? 'Высота' : 'Height'}</label>
                <input
                  type="number"
                  min={12}
                  max={600}
                  className="text-input full-width"
                  value={Math.round(ov.height)}
                  onChange={(e) => {
                    const h = Math.max(12, Math.min(600, Number(e.target.value) || 12));
                    onUpdateSvgOverlay?.(ov.id, { height: h, width: Math.max(16, Math.round(h * aspect)) });
                  }}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label">
                {uiLang === 'ru' ? 'Размер' : 'Size'}: {Math.round(ov.width)}px
              </label>
              <input
                type="range"
                min={20}
                max={320}
                step={2}
                value={Math.round(ov.width)}
                onChange={(e) => {
                  const w = Number(e.target.value);
                  onUpdateSvgOverlay?.(ov.id, { width: w, height: Math.max(12, Math.round(w / aspect)) });
                }}
                className="full-width"
              />
            </div>

            <div className="field">
              <label className="field-label">
                {uiLang === 'ru' ? 'Поворот' : 'Rotation'}: {ov.rotation ?? 0}°
              </label>
              <input
                type="range"
                min={0}
                max={360}
                step={5}
                value={ov.rotation ?? 0}
                onChange={(e) => onUpdateSvgOverlay?.(ov.id, { rotation: Number(e.target.value) })}
                className="full-width"
              />
            </div>

            <div className="field">
              <label className="field-label">
                {t.opacity}: {Math.round((ov.opacity ?? 1) * 100)}%
              </label>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={ov.opacity ?? 1}
                onChange={(e) => onUpdateSvgOverlay?.(ov.id, { opacity: Number(e.target.value) })}
                className="full-width"
              />
            </div>
          </div>
        </aside>
      );
    }
  }

  // --- MULTI-SELECTION ALIGNMENT PANEL (Figma-style) ---
  if (multiSelection.length >= 2) {
    const canDistribute = multiSelection.length >= 3;
    return (
      <aside className="sidebar sidebar-right">
        <div className="panel-section">
          <div className="panel-heading">
            <button
              type="button"
              className="panel-back-btn"
              title={t.backToMap}
              onClick={() => onClearMultiSelection?.()}
            >
              <ArrowLeft size={14} />
              <span>
                {uiLang === 'ru'
                  ? `Выбрано: ${multiSelection.length}`
                  : `Selected: ${multiSelection.length}`}
              </span>
            </button>
          </div>

          <div className="field">
            <label className="field-label">
              {uiLang === 'ru' ? 'Выравнивание' : 'Align'}
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              <button
                className="btn"
                style={{ justifyContent: 'center', height: 30 }}
                title={uiLang === 'ru' ? 'По левому краю' : 'Align left'}
                onClick={() => onAlignMulti?.('left')}
              >
                <AlignStartVertical size={15} />
              </button>
              <button
                className="btn"
                style={{ justifyContent: 'center', height: 30 }}
                title={uiLang === 'ru' ? 'По центру по горизонтали' : 'Align horizontal centers'}
                onClick={() => onAlignMulti?.('center-x')}
              >
                <AlignCenterVertical size={15} />
              </button>
              <button
                className="btn"
                style={{ justifyContent: 'center', height: 30 }}
                title={uiLang === 'ru' ? 'По правому краю' : 'Align right'}
                onClick={() => onAlignMulti?.('right')}
              >
                <AlignEndVertical size={15} />
              </button>
              <button
                className="btn"
                style={{ justifyContent: 'center', height: 30 }}
                title={uiLang === 'ru' ? 'По верхнему краю' : 'Align top'}
                onClick={() => onAlignMulti?.('top')}
              >
                <AlignStartHorizontal size={15} />
              </button>
              <button
                className="btn"
                style={{ justifyContent: 'center', height: 30 }}
                title={uiLang === 'ru' ? 'По центру по вертикали' : 'Align vertical centers'}
                onClick={() => onAlignMulti?.('center-y')}
              >
                <AlignCenterHorizontal size={15} />
              </button>
              <button
                className="btn"
                style={{ justifyContent: 'center', height: 30 }}
                title={uiLang === 'ru' ? 'По нижнему краю' : 'Align bottom'}
                onClick={() => onAlignMulti?.('bottom')}
              >
                <AlignEndHorizontal size={15} />
              </button>
            </div>
          </div>

          {canDistribute && (
            <div className="field">
              <label className="field-label">
                {uiLang === 'ru' ? 'Распределение' : 'Distribute'}
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button
                  className="btn"
                  style={{ justifyContent: 'center', height: 30, fontSize: 12 }}
                  onClick={() => onAlignMulti?.('distribute-h')}
                >
                  <AlignHorizontalSpaceAround size={14} />{' '}
                  {uiLang === 'ru' ? 'Гориз.' : 'Horiz.'}
                </button>
                <button
                  className="btn"
                  style={{ justifyContent: 'center', height: 30, fontSize: 12 }}
                  onClick={() => onAlignMulti?.('distribute-v')}
                >
                  <AlignVerticalSpaceAround size={14} />{' '}
                  {uiLang === 'ru' ? 'Верт.' : 'Vert.'}
                </button>
              </div>
            </div>
          )}

          <div style={{ fontSize: 12, color: 'var(--ui-text-muted)', lineHeight: 1.4, marginTop: 8 }}>
            {uiLang === 'ru'
              ? 'Совет: тяните любой выделенный объект, чтобы двигать всю группу вместе. Shift+клик добавляет или убирает объекты.'
              : 'Tip: drag any selected object to move the whole group. Shift+click toggles objects.'}
          </div>
        </div>
      </aside>
    );
  }

  // --- PEN POLYGON SHAPE INSPECTOR ---
  if (selection?.type === 'shape') {
    const shape = map.underlayShapes?.find((s) => s.id === selection.id);
    if (shape) {
      const zoneTypes = getZoneTypes(map);
      const activeZone = shape.zoneTypeId
        ? zoneTypes.find((z) => z.id === shape.zoneTypeId)
        : undefined;
      const eff = resolveShapeStyle(shape, zoneTypes);

      const hasMultiVertices =
        selectedVertices?.shapeId === shape.id && selectedVertices.indices.length >= 2;

      return (
        <aside
          className="sidebar sidebar-right"
          style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
        >
          <div
            className="panel-section"
            style={{ flex: 1, display: 'flex', flexDirection: 'column', borderBottom: 'none', minHeight: 0 }}
          >
            <div className="panel-heading">
              <button
                type="button"
                className="panel-back-btn"
                title={t.backToMap}
                onClick={() => onSelect(null)}
              >
                <ArrowLeft size={14} />
                <span>{uiLang === 'ru' ? 'Контур (Перо)' : 'Shape (Pen)'}</span>
              </button>
              <button
                className="btn btn-icon btn-danger"
                style={{ width: 26, height: 26 }}
                title={t.delete}
                onClick={() => {
                  onDeleteShape?.(shape.id);
                  onSelect(null);
                }}
              >
                <Trash2 size={13} />
              </button>
            </div>

            {hasMultiVertices && (
              <div
                className="field"
                style={{
                  padding: '8px 9px',
                  borderRadius: 8,
                  background: 'var(--ui-panel-subtle)',
                  border: '1px solid var(--ui-border)',
                  marginBottom: 10,
                }}
              >
                <label className="field-label" style={{ marginBottom: 6 }}>
                  {uiLang === 'ru'
                    ? `Выравнивание точек (${selectedVertices!.indices.length})`
                    : `Align vertices (${selectedVertices!.indices.length})`}
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4 }}>
                  <button className="btn" style={{ justifyContent: 'center', height: 26, padding: 0 }} title="Left" onClick={() => onAlignVertices?.('left')}>
                    <AlignStartVertical size={13} />
                  </button>
                  <button className="btn" style={{ justifyContent: 'center', height: 26, padding: 0 }} title="Center X" onClick={() => onAlignVertices?.('center-x')}>
                    <AlignCenterVertical size={13} />
                  </button>
                  <button className="btn" style={{ justifyContent: 'center', height: 26, padding: 0 }} title="Right" onClick={() => onAlignVertices?.('right')}>
                    <AlignEndVertical size={13} />
                  </button>
                  <button className="btn" style={{ justifyContent: 'center', height: 26, padding: 0 }} title="Top" onClick={() => onAlignVertices?.('top')}>
                    <AlignStartHorizontal size={13} />
                  </button>
                  <button className="btn" style={{ justifyContent: 'center', height: 26, padding: 0 }} title="Center Y" onClick={() => onAlignVertices?.('center-y')}>
                    <AlignCenterHorizontal size={13} />
                  </button>
                  <button className="btn" style={{ justifyContent: 'center', height: 26, padding: 0 }} title="Bottom" onClick={() => onAlignVertices?.('bottom')}>
                    <AlignEndHorizontal size={13} />
                  </button>
                </div>
              </div>
            )}

            <div className="field">
              <label className="field-label">{t.name}</label>
              <input
                className="text-input full-width"
                value={shape.name}
                onChange={(e) => onUpdateShape?.(shape.id, { name: e.target.value })}
              />
            </div>

            {/* Clean Zone Type Selector */}
            <div className="field">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 6,
                }}
              >
                <label className="field-label" style={{ marginBottom: 0 }}>
                  {uiLang === 'ru' ? 'Тип зоны' : 'Zone type'}
                </label>
                {onCreateZoneType && (
                  <button
                    className="btn"
                    style={{ height: 22, padding: '0 7px', fontSize: 12 }}
                    onClick={() => {
                      const zName = window.prompt(
                        uiLang === 'ru' ? 'Название нового типа зоны:' : 'New zone type name:',
                        uiLang === 'ru' ? 'Промзона' : 'Custom Zone'
                      );
                      if (!zName || !zName.trim()) return;
                      const newId = onCreateZoneType(zName.trim(), eff.fill, eff.stroke);
                      onUpdateShape?.(shape.id, { zoneTypeId: newId, name: zName.trim() });
                    }}
                  >
                    <Plus size={11} /> {uiLang === 'ru' ? 'Новый' : 'New'}
                  </button>
                )}
              </div>
              <div className="chip-group">
                {zoneTypes.map((zt) => (
                  <button
                    key={zt.id}
                    className={`chip ${shape.zoneTypeId === zt.id ? 'active' : ''}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                    onClick={() =>
                      onUpdateShape?.(shape.id, {
                        zoneTypeId: zt.id,
                        fill: zt.fill,
                        stroke: zt.stroke,
                        opacity: zt.opacity,
                        name: zt.name,
                      })
                    }
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 3,
                        background: zt.fill,
                        border: `1px solid ${zt.stroke || 'rgba(0,0,0,0.2)'}`,
                      }}
                    />
                    <span>{zt.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label className="field-label">
                {uiLang === 'ru' ? 'Заливка' : 'Fill'}
              </label>
              <div className="color-input-row">
                <div className="color-picker-swatch" style={{ background: eff.fill }}>
                  <input
                    type="color"
                    value={eff.fill}
                    onChange={(e) => {
                      const fill = e.target.value.toUpperCase();
                      if (activeZone && onUpdateZoneType) {
                        onUpdateZoneType(activeZone.id, {
                          fill,
                          customCss: upsertCssProp(activeZone.customCss, 'fill', fill),
                        });
                      } else {
                        onUpdateShape?.(shape.id, {
                          fill,
                          customCss: upsertCssProp(shape.customCss, 'fill', fill),
                        });
                      }
                    }}
                  />
                </div>
                <input
                  className="text-input full-width"
                  style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }}
                  value={eff.fill}
                  onChange={(e) => {
                    const fill = e.target.value;
                    if (activeZone && onUpdateZoneType) {
                      onUpdateZoneType(activeZone.id, {
                        fill,
                        customCss: upsertCssProp(activeZone.customCss, 'fill', fill),
                      });
                    } else {
                      onUpdateShape?.(shape.id, {
                        fill,
                        customCss: upsertCssProp(shape.customCss, 'fill', fill),
                      });
                    }
                  }}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label">
                {uiLang === 'ru' ? 'Контур' : 'Stroke'}
              </label>
              <div className="color-input-row">
                <div
                  className="color-picker-swatch"
                  style={{ background: eff.stroke || '#CBD5E1' }}
                >
                  <input
                    type="color"
                    value={eff.stroke || '#CBD5E1'}
                    onChange={(e) => {
                      const stroke = e.target.value.toUpperCase();
                      if (activeZone && onUpdateZoneType) {
                        onUpdateZoneType(activeZone.id, {
                          stroke,
                          strokeWidth: 1.5,
                          customCss: upsertCssProp(activeZone.customCss, 'stroke', stroke),
                        });
                      } else {
                        onUpdateShape?.(shape.id, {
                          stroke,
                          customCss: upsertCssProp(shape.customCss, 'stroke', stroke),
                        });
                      }
                    }}
                  />
                </div>
                <input
                  className="text-input full-width"
                  style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }}
                  value={eff.stroke || ''}
                  placeholder="none"
                  onChange={(e) => {
                    const stroke = e.target.value.trim() || undefined;
                    const cssVal = stroke || 'none';
                    if (activeZone && onUpdateZoneType) {
                      onUpdateZoneType(activeZone.id, {
                        stroke,
                        strokeWidth: stroke ? 1.5 : 0,
                        customCss: upsertCssProp(activeZone.customCss, 'stroke', cssVal),
                      });
                    } else {
                      onUpdateShape?.(shape.id, {
                        stroke,
                        customCss: upsertCssProp(shape.customCss, 'stroke', cssVal),
                      });
                    }
                  }}
                />
              </div>
            </div>

            <div className="field" style={{ marginTop: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label className="field-label" style={{ marginBottom: 0 }}>
                  {uiLang === 'ru' ? 'Скругление углов' : 'Corner radius'}
                </label>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    height: 28,
                    padding: '0 8px',
                    borderRadius: 8,
                    border: '1px solid var(--ui-border)',
                    background: 'var(--ui-panel-subtle)',
                    gap: 4,
                  }}
                >
                  <input
                    type="number"
                    min={0}
                    max={99}
                    style={{
                      width: 34,
                      border: 'none',
                      outline: 'none',
                      background: 'transparent',
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--ui-text)',
                      textAlign: 'right',
                      padding: 0,
                    }}
                    value={shape.cornerRadius ?? (shape.smooth ? 16 : 0)}
                    onChange={(e) =>
                      onUpdateShape?.(shape.id, {
                        smooth: false,
                        cornerRadius: Math.max(0, Math.min(99, Number(e.target.value) || 0)),
                      })
                    }
                  />
                  <span style={{ fontSize: 12, color: '#94A3B8', fontWeight: 500 }}>px</span>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={99}
                step={1}
                value={shape.cornerRadius ?? (shape.smooth ? 16 : 0)}
                onChange={(e) =>
                  onUpdateShape?.(shape.id, {
                    smooth: false,
                    cornerRadius: Number(e.target.value),
                  })
                }
                className="full-width"
              />
            </div>

            <div className="field" style={{ marginTop: 8 }}>
              <label className="field-label">
                {t.opacity}: {Math.round(eff.opacity * 100)}%
              </label>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={eff.opacity}
                onChange={(e) => {
                  const opacity = Number(e.target.value);
                  if (activeZone && onUpdateZoneType) {
                    onUpdateZoneType(activeZone.id, {
                      opacity,
                      customCss: upsertCssProp(activeZone.customCss, 'fill-opacity', String(opacity)),
                    });
                  } else {
                    onUpdateShape?.(shape.id, {
                      opacity,
                      customCss: upsertCssProp(shape.customCss, 'fill-opacity', String(opacity)),
                    });
                  }
                }}
                className="full-width"
              />
            </div>

            <div className="field" style={{ marginTop: 10, flex: 1, display: 'flex', flexDirection: 'column', minHeight: 110 }}>
              <label className="field-label">CSS</label>
              <textarea
                className="code-textarea"
                style={{ flex: 1, minHeight: 90 }}
                value={
                  (activeZone ? activeZone.customCss : shape.customCss) !== undefined
                    ? (activeZone ? activeZone.customCss : shape.customCss) || ''
                    : `fill: ${eff.fill};\nstroke: ${eff.stroke || 'none'};\nstroke-width: ${eff.strokeWidth}px;\nfill-opacity: ${eff.opacity};`
                }
                onChange={(e) => {
                  const customCss = e.target.value;
                  const parsed = extractCssVisualProps(customCss);
                  if (activeZone && onUpdateZoneType) {
                    onUpdateZoneType(activeZone.id, {
                      customCss,
                      ...(parsed.fill !== undefined ? { fill: parsed.fill } : {}),
                      ...(parsed.stroke !== undefined
                        ? { stroke: parsed.stroke || undefined, strokeWidth: parsed.stroke ? 1.5 : 0 }
                        : {}),
                      ...(parsed.opacity !== undefined ? { opacity: parsed.opacity } : {}),
                    });
                  } else {
                    onUpdateShape?.(shape.id, {
                      customCss,
                      ...(parsed.fill !== undefined ? { fill: parsed.fill } : {}),
                      ...(parsed.stroke !== undefined ? { stroke: parsed.stroke || undefined } : {}),
                      ...(parsed.opacity !== undefined ? { opacity: parsed.opacity } : {}),
                    });
                  }
                }}
              />
            </div>

            <div className="field" style={{ marginTop: 8, marginBottom: 0, flex: 1, display: 'flex', flexDirection: 'column', minHeight: 120 }}>
              <label className="field-label">SVG</label>
              <textarea
                className="code-textarea"
                style={{ flex: 1, minHeight: 100 }}
                value={
                  shape.customSvg !== undefined
                    ? shape.customSvg
                    : (() => {
                        const xs = shape.points.map((p) => p.x);
                        const ys = shape.points.map((p) => p.y);
                        const minX = xs.length ? Math.min(...xs) : 0;
                        const minY = ys.length ? Math.min(...ys) : 0;
                        const w = Math.max(10, (xs.length ? Math.max(...xs) : 100) - minX);
                        const h = Math.max(10, (ys.length ? Math.max(...ys) : 100) - minY);
                        const d =
                          shape.points.length >= 3
                            ? buildBezierPolygonPath(
                                shape.points,
                                shape.bezierHandles,
                                shape.cornerRadius ?? (shape.smooth ? 16 : 0)
                              )
                            : '';
                        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${w} ${h}">\n  <path d="${d}" fill="${eff.fill}" fill-opacity="${eff.opacity}" stroke="${eff.stroke || 'none'}" stroke-width="${eff.strokeWidth}" />\n</svg>`;
                      })()
                }
                onChange={(e) => onUpdateShape?.(shape.id, { customSvg: e.target.value })}
              />
            </div>
          </div>
        </aside>
      );
    }
  }

  // Default: Map Settings Inspector
  const citySources = getCitySources(map.sourcePresetId, map.city);
  const localLangCode = getLocalLangCode(map.sourcePresetId, map.city);

  const rawLabelLanguages: LabelLanguagePref[] =
    map.settings.labelLanguages && map.settings.labelLanguages.length > 0
      ? map.settings.labelLanguages
      : DEFAULT_LANGS.map((l) =>
          l.lang === 'en' ? { ...l, enabled: Boolean(map.settings.showBilingual) } : l
        );
  // Hide local language row for English- or Russian-speaking cities
  const labelLanguages = localLangCode
    ? rawLabelLanguages
    : rawLabelLanguages.filter((l) => l.lang !== 'local');

  const updateLangList = (next: LabelLanguagePref[]) => {
    const enEnabled = next.some((l) => l.lang === 'en' && l.enabled);
    onUpdateSettings({ labelLanguages: next, showBilingual: enEnabled });
  };

  const moveLang = (from: number, to: number) => {
    if (to < 0 || to >= labelLanguages.length || from === to) return;
    const next = [...labelLanguages];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    updateLangList(next);
  };

  return (
    <aside className="sidebar sidebar-right">
      <div className="panel-section">
        <div className="panel-heading">{t.mapSettings}</div>
        <div className="field">
          <label className="field-label">{t.title}</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }}>
            {isUserSavedMap && (
              <div ref={emojiPopoverRef} style={{ position: 'relative', flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn btn-icon"
                  style={{ width: 32, height: 32, fontSize: 16, padding: 0 }}
                  title={uiLang === 'ru' ? 'Выбрать эмодзи карты' : 'Choose map emoji'}
                  onClick={() => setEmojiPickerOpen((v) => !v)}
                >
                  {map.emoji || '🚇'}
                </button>
                {emojiPickerOpen && (
                  <div
                    style={{
                      position: 'fixed',
                      top: 96,
                      right: 316,
                      zIndex: 1200,
                      boxShadow: '0 18px 48px rgba(15, 23, 42, 0.28)',
                      borderRadius: 12,
                      overflow: 'hidden',
                    }}
                  >
                    <EmojiPicker
                      theme={
                        typeof document !== 'undefined' &&
                        document.documentElement.dataset.uiTheme === 'dark'
                          ? EmojiTheme.DARK
                          : EmojiTheme.LIGHT
                      }
                      width={320}
                      height={380}
                      lazyLoadEmojis
                      onEmojiClick={(emojiData) => {
                        onUpdateMapMeta({ emoji: emojiData.emoji });
                        setEmojiPickerOpen(false);
                      }}
                    />
                  </div>
                )}
              </div>
            )}
            <input
              className="text-input full-width"
              value={map.title}
              onChange={(e) => onUpdateMapMeta({ title: e.target.value })}
            />
          </div>
        </div>
        <div className="field">
          <label className="field-label">{t.description}</label>
          <input
            className="text-input full-width"
            value={map.subtitle}
            onChange={(e) => onUpdateMapMeta({ subtitle: e.target.value })}
          />
        </div>
        <div className="field">
          <label className="field-label">{t.city}</label>
          <input
            className="text-input full-width"
            value={map.city}
            onChange={(e) => onUpdateMapMeta({ city: e.target.value })}
          />
        </div>
      </div>

      <div className="panel-section-scroll">
        {/* 5 Layout Modes (Classic original + 4 algorithmic) */}
        <div className="inspector-group">
          <div className="panel-heading">{t.layoutHeading}</div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 5,
            }}
          >
          {(
            [
              ['classic', t.layoutClassic, 'Original preset layout', true],
              ['geo', t.layoutGeo, 'Lat / Lng', false],
              ['organic', t.layoutOrganic, 'Smooth Splines', false],
              ['octolinear', t.layoutOcto, '45° / 90°', false],
              ['concentric', t.layoutConcentric, 'Radial & Rings', false],
            ] as const
          ).map(([mode, label, hint, fullRow]) => {
            const current = map.settings.layoutMode || 'classic';
            const active = current === mode;
            return (
              <button
                key={mode}
                className={`chip ${active ? 'active' : ''}`}
                style={{
                  padding: '6px 6px',
                  fontSize: 12,
                  textAlign: 'center',
                  gridColumn: fullRow ? '1 / -1' : undefined,
                }}
                title={hint}
                onClick={() => onSetLayoutMode?.(mode)}
              >
                {label}
              </button>
            );
          })}
        </div>

        </div>

        {/* Canvas Size with icon-only Resize to Fit & compact +25% / -20% inline */}
        <div className="inspector-group">
          <div className="panel-heading">
            <span>{t.canvasSize}</span>
            <button
              className="btn btn-icon"
              style={{ width: 24, height: 24, padding: 0 }}
              title={t.resizeToFit}
              onClick={() => onResizeArtboardToFit?.()}
            >
              <Shrink size={13} />
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <input
            type="number"
            min={600}
            max={6000}
            step={100}
            title="Width (px)"
            className="text-input"
            style={{ flex: 1, minWidth: 0, height: 28, padding: '0 7px', fontSize: 12 }}
            value={map.canvasWidth}
            onChange={(e) => {
              const w = parseInt(e.target.value, 10);
              if (!Number.isNaN(w) && w >= 600) onResizeArtboard?.(w, map.canvasHeight);
            }}
          />
          <input
            type="number"
            min={400}
            max={6000}
            step={100}
            title="Height (px)"
            className="text-input"
            style={{ flex: 1, minWidth: 0, height: 28, padding: '0 7px', fontSize: 12 }}
            value={map.canvasHeight}
            onChange={(e) => {
              const h = parseInt(e.target.value, 10);
              if (!Number.isNaN(h) && h >= 400) onResizeArtboard?.(map.canvasWidth, h);
            }}
          />
          <div
            style={{
              width: 1,
              height: 20,
              background: 'var(--ui-border)',
              margin: '0 2px',
              flexShrink: 0,
            }}
          />
          <button
            className="btn"
            style={{ height: 28, padding: '0 6px', fontSize: 12 }}
            title="+25%"
            onClick={() =>
              onResizeArtboard?.(
                Math.round(map.canvasWidth * 1.25),
                Math.round(map.canvasHeight * 1.25)
              )
            }
          >
            +25%
          </button>
          <button
            className="btn"
            style={{ height: 28, padding: '0 6px', fontSize: 12 }}
            title="−20%"
            onClick={() =>
              onResizeArtboard?.(
                Math.round(map.canvasWidth * 0.8),
                Math.round(map.canvasHeight * 0.8)
              )
            }
          >
            −20%
          </button>
        </div>

        </div>

        {/* Station Labels & Drag-and-Drop Language Order */}
        <div className="inspector-group">
          <div className="panel-heading">{t.stationNames}</div>
          <label className="toggle-row">
            <span>{t.showNames}</span>
            <input
              type="checkbox"
              checked={map.settings.showStationLabels !== false}
              onChange={(e) => onUpdateSettings({ showStationLabels: e.target.checked })}
            />
          </label>

          {theme.id === 'moscow-2026' && map.settings.showStationLabels !== false && (
            <div className="field" style={{ marginTop: 8, marginBottom: 8 }}>
              <label className="field-label">
                {uiLang === 'ru' ? 'Шрифт схемы (Moscow)' : 'Moscow font style'}
              </label>
              <div className="chip-group">
                {(
                  [
                    ['moscow-sans', 'Moscow Sans'],
                    ['moscow-light', 'Moscow Sans Light'],
                  ] as const
                ).map(([preset, label]) => (
                  <button
                    key={preset}
                    className={`chip ${(map.settings.moscowFontPreset || 'moscow-sans') === preset ? 'active' : ''}`}
                    style={{ fontSize: 12, padding: '4px 8px' }}
                    onClick={() => onUpdateSettings({ moscowFontPreset: preset })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {map.settings.showStationLabels !== false && (
            <div style={{ marginTop: 8 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {labelLanguages.map((item, idx) => {
                const code =
                  item.lang === 'ru'
                    ? 'RU'
                    : item.lang === 'en'
                    ? 'EN'
                    : localLangCode || 'LOC';
                const langLabel =
                  item.lang === 'ru' ? t.langRu : item.lang === 'en' ? t.langEn : t.langLocal;
                return (
                  <div
                    key={item.lang}
                    draggable
                    onDragStart={(e) => {
                      setDragLangIdx(idx);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragLangIdx !== null && dragLangIdx !== idx) {
                        moveLang(dragLangIdx, idx);
                        setDragLangIdx(idx);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragLangIdx(null);
                    }}
                    onDragEnd={() => setDragLangIdx(null)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 8px',
                      borderRadius: 7,
                      border:
                        dragLangIdx === idx
                          ? '1px solid #E42313'
                          : '1px solid var(--ui-border)',
                      background:
                        dragLangIdx === idx
                          ? '#FEF2F2'
                          : item.enabled
                          ? 'var(--ui-panel)'
                          : 'var(--ui-panel-subtle)',
                      fontSize: 12,
                      cursor: dragLangIdx === idx ? 'grabbing' : 'grab',
                      boxShadow:
                        dragLangIdx === idx
                          ? '0 6px 16px rgba(15, 23, 42, 0.14)'
                          : 'none',
                      transform: dragLangIdx === idx ? 'scale(1.02)' : 'scale(1)',
                      transition:
                        'transform 160ms ease, box-shadow 160ms ease, background 140ms ease, border-color 140ms ease',
                    }}
                  >
                    <GripVertical size={12} style={{ opacity: 0.45, flexShrink: 0 }} />
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={(e) => {
                        const next = labelLanguages.map((l, i) =>
                          i === idx ? { ...l, enabled: e.target.checked } : l
                        );
                        updateLangList(next);
                      }}
                    />
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        minWidth: 22,
                        height: 16,
                        padding: '0 4px',
                        borderRadius: 4,
                        fontSize: 12,
                        fontWeight: 700,
                        letterSpacing: 0.4,
                        background: item.enabled ? 'var(--ui-hover)' : 'var(--ui-panel-subtle)',
                        color: 'var(--ui-text)',
                        flexShrink: 0,
                      }}
                    >
                      {code}
                    </span>
                    <span style={{ flex: 1, fontWeight: idx === 0 && item.enabled ? 600 : 400 }}>
                      {langLabel}
                    </span>
                    <button
                      className="icon-mini-btn"
                      title="↑"
                      disabled={idx === 0}
                      onClick={() => moveLang(idx, idx - 1)}
                    >
                      <ArrowUp size={11} />
                    </button>
                    <button
                      className="icon-mini-btn"
                      title="↓"
                      disabled={idx === labelLanguages.length - 1}
                      onClick={() => moveLang(idx, idx + 1)}
                    >
                      <ArrowDown size={11} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        </div>

        <div className="inspector-group">
          <div className="panel-heading">{t.display}</div>

        <label className="toggle-row">
          <span>{t.showGrid}</span>
          <input
            type="checkbox"
            checked={map.settings.showGrid}
            onChange={(e) => onUpdateSettings({ showGrid: e.target.checked })}
          />
        </label>
        {map.settings.layoutMode === 'geo' && (
          <>
            <label className="toggle-row">
              <span>{t.showGeoCoords}</span>
              <input
                type="checkbox"
                checked={map.settings.showGeoCoords !== false}
                onChange={(e) => onUpdateSettings({ showGeoCoords: e.target.checked })}
              />
            </label>
            <div className="field" style={{ marginTop: 4, marginBottom: 8 }}>
              <label className="field-label">
                {t.geoGridDensity} ({map.settings.geoGridDensity ?? 6})
              </label>
              <input
                type="range"
                min={3}
                max={14}
                step={1}
                value={map.settings.geoGridDensity ?? 6}
                onChange={(e) => onUpdateSettings({ geoGridDensity: Number(e.target.value) })}
                className="full-width"
              />
            </div>
          </>
        )}
        <label className="toggle-row">
          <span>
            {t.snapGrid} ({map.gridSize}px)
          </span>
          <input
            type="checkbox"
            checked={map.settings.snapToGrid}
            onChange={(e) => onUpdateSettings({ snapToGrid: e.target.checked })}
          />
        </label>
        <div className="field" style={{ marginTop: 6, marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <label className="field-label" style={{ marginBottom: 0 }}>
              {uiLang === 'ru' ? 'Размер клетки' : 'Grid cell size'} ({map.gridSize}px)
            </label>
            <div style={{ display: 'inline-flex', gap: 3 }}>
              {[4, 8, 12, 20].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`chip ${map.gridSize === sz ? 'active' : ''}`}
                  style={{ padding: '1px 6px', fontSize: 12, lineHeight: 1.4 }}
                  onClick={() => onUpdateMapMeta({ gridSize: sz })}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
          <input
            type="range"
            min={4}
            max={40}
            step={2}
            value={map.gridSize}
            onChange={(e) => onUpdateMapMeta({ gridSize: Number(e.target.value) })}
            className="full-width"
          />
        </div>
        {isMoscowCity && (
          <label className="toggle-row">
            <span>{t.showRiver}</span>
            <input
              type="checkbox"
              checked={map.settings.showRiver}
              onChange={(e) => onUpdateSettings({ showRiver: e.target.checked })}
            />
          </label>
        )}
        <label className="toggle-row">
          <span>{t.showLegend}</span>
          <input
            type="checkbox"
            checked={map.settings.showLegend}
            onChange={(e) => onUpdateSettings({ showLegend: e.target.checked })}
          />
        </label>
        <label className="toggle-row">
          <span>{t.showLineBadges}</span>
          <input
            type="checkbox"
            checked={map.settings.showLineBadges}
            onChange={(e) => onUpdateSettings({ showLineBadges: e.target.checked })}
          />
        </label>

        <div className="field" style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <label className="field-label" style={{ marginBottom: 0 }}>
              {uiLang === 'ru' ? 'Цвет фона холста' : 'Canvas background'}
            </label>
            {map.settings.canvasBg && (
              <button
                type="button"
                className="icon-mini-btn"
                title={uiLang === 'ru' ? 'Сбросить к цвету стиля' : 'Reset to theme background'}
                onClick={() => onUpdateSettings({ canvasBg: undefined })}
              >
                <RotateCcw size={12} />
              </button>
            )}
          </div>
          <div className="color-input-row">
            <div
              className="color-picker-swatch"
              style={{ background: map.settings.canvasBg || theme.background }}
            >
              <input
                type="color"
                value={map.settings.canvasBg || theme.background}
                onChange={(e) => onUpdateSettings({ canvasBg: e.target.value.toUpperCase() })}
              />
            </div>
            <input
              className="text-input full-width"
              style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }}
              value={map.settings.canvasBg || theme.background}
              onChange={(e) => onUpdateSettings({ canvasBg: e.target.value })}
            />
          </div>
        </div>

        <div className="field" style={{ marginTop: 14 }}>
          <label className="field-label">
            {t.lineWidth} ({Math.round(map.settings.lineWidthScale * 100)}%)
          </label>
          <input
            type="range"
            min={0.5}
            max={2}
            step={0.05}
            value={map.settings.lineWidthScale}
            onChange={(e) => onUpdateSettings({ lineWidthScale: Number(e.target.value) })}
            className="full-width"
          />
        </div>

        <div className="field" style={{ marginTop: 10 }}>
          <label className="field-label">
            {t.cornerRadius} ({Math.round((map.settings.cornerRadiusScale ?? 1) * 100)}%)
          </label>
          <input
            type="range"
            min={0}
            max={2.5}
            step={0.1}
            value={map.settings.cornerRadiusScale ?? 1}
            onChange={(e) => onUpdateSettings({ cornerRadiusScale: Number(e.target.value) })}
            className="full-width"
          />
        </div>

        </div>

        {/* Reference Map Preview & Underlay */}
        <div
          className="inspector-group"
          style={{
            padding: 10,
            borderRadius: 8,
            border: '1px solid var(--ui-border)',
            background: 'var(--ui-panel-subtle)',
          }}
        >
          <div className="panel-heading" style={{ marginBottom: 8 }}>
            <span>{t.referenceMap}</span>
          </div>

          {map.referenceImage ? (
            <>
              <div
                style={{
                  borderRadius: 6,
                  overflow: 'hidden',
                  border: '1px solid var(--ui-border)',
                  marginBottom: 8,
                  cursor: 'pointer',
                  background: '#FFFFFF',
                }}
                title={t.open}
                onClick={() => onOpenReferenceModal?.()}
              >
                <img
                  src={assetUrl(map.referenceImage)}
                  alt={map.city}
                  style={{ width: '100%', maxHeight: 130, objectFit: 'contain', display: 'block' }}
                />
              </div>
              <label className="toggle-row">
                <span>{t.underlay}</span>
                <input
                  type="checkbox"
                  checked={Boolean(map.settings.showReferenceOverlay)}
                  onChange={(e) =>
                    onUpdateSettings({ showReferenceOverlay: e.target.checked })
                  }
                />
              </label>
              {map.settings.showReferenceOverlay && (
                <div className="field" style={{ marginTop: 4, marginBottom: 6 }}>
                  <label className="field-label">
                    {t.opacity} ({Math.round((map.settings.referenceOpacity ?? 0.35) * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.05}
                    max={0.9}
                    step={0.05}
                    value={map.settings.referenceOpacity ?? 0.35}
                    onChange={(e) =>
                      onUpdateSettings({ referenceOpacity: Number(e.target.value) })
                    }
                    className="full-width"
                  />
                </div>
              )}
              <div className="field-row" style={{ marginTop: 6 }}>
                <button
                  className="btn"
                  style={{ flex: 1, fontSize: 12 }}
                  onClick={() => onOpenReferenceModal?.()}
                >
                  <ImageIcon size={13} /> {t.open}
                </button>
                <button
                  className="btn"
                  style={{ fontSize: 12 }}
                  onClick={() => refUploadInput.current?.click()}
                >
                  <Upload size={13} /> {t.custom}
                </button>
              </div>
            </>
          ) : (
            <button
              className="btn full-width"
              style={{ fontSize: 12 }}
              onClick={() => refUploadInput.current?.click()}
            >
              <Upload size={13} /> {t.uploadRef}
            </button>
          )}

          <input
            ref={refUploadInput}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                onUpdateMapMeta({ referenceImage: String(reader.result) });
              };
              reader.readAsDataURL(file);
              e.target.value = '';
            }}
          />
        </div>

        <div
          style={{
            marginTop: 16,
            padding: 10,
            borderRadius: 8,
            background: 'var(--ui-panel-subtle)',
            fontSize: 12,
            lineHeight: 1.45,
            color: 'var(--ui-text-muted)',
          }}
        >
          <strong style={{ color: 'var(--ui-text)' }}>
            {t.theme}: {getThemeName(theme.id, theme.name, uiLang)}
          </strong>
          <div style={{ marginTop: 4 }}>{getThemeDescription(theme.id, theme.description, uiLang)}</div>
        </div>

        {citySources && !isUserSavedMap && (
          <div style={{ marginTop: 14 }}>
            <button
              className="btn full-width"
              style={{ justifyContent: 'space-between', fontSize: 12 }}
              onClick={() => onOpenSourcesModal?.()}
            >
              <span>
                {t.sources} · {citySources.city}
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 12,
                  color: 'var(--ui-text-muted)',
                }}
              >
                {citySources.links.length} <ExternalLink size={12} />
              </span>
            </button>
          </div>
        )}

        {isUserSavedMap && onDeleteSavedMap && (
          <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--ui-border)' }}>
            <button
              type="button"
              className="btn btn-danger full-width"
              style={{ justifyContent: 'center', height: 34, fontSize: 12.5 }}
              onClick={onDeleteSavedMap}
            >
              <Trash2 size={14} /> {uiLang === 'ru' ? 'Удалить карту' : 'Delete map'}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
