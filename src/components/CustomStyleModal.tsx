import React, { useEffect, useState } from 'react';
import { Palette, Plus, Trash2, X } from 'lucide-react';
import { BadgeStyle, LineType } from '../types/metro';
import {
  CustomBadgeDef,
  CustomLineTypeDef,
  CustomMarkerDef,
  MetroTheme,
  PaletteSwatch,
} from '../themes/themes';
import { UiLang } from '../utils/i18n';
import { DropdownSelect } from './DropdownSelect';
import {
  badgeToDropdownValue,
  lineTypeToDropdownValue,
  NATIVE_BADGE_PRESETS,
  NATIVE_LINE_TYPE_PRESETS,
  NATIVE_MARKER_PRESETS,
  presetIdToBadgeStyle,
} from '../data/stylePresets';
import { parseLineCss } from '../utils/cssStyle';
import { EntityModalRequest, EntityStyleModal, MarkerCssPreview } from './EntityStyleModal';
import { ConfirmDialog } from './ConfirmDialog';

interface CustomStyleModalProps {
  open: boolean;
  uiLang: UiLang;
  initialTheme?: MetroTheme | null;
  allCustomThemes?: MetroTheme[];
  onClose: () => void;
  onSaveTheme: (theme: MetroTheme) => void;
  onDeleteTheme?: (themeId: string) => void;
}

const normCode = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

const FONT_OPTIONS = [
  { value: '"Moscow Sans", -apple-system, BlinkMacSystemFont, "Inter", sans-serif', label: 'Moscow Sans' },
  { value: '-apple-system, BlinkMacSystemFont, "Inter", sans-serif', label: 'System / Inter' },
  { value: '"Helvetica Neue", Arial, sans-serif', label: 'Helvetica Neue' },
  { value: '"Gill Sans", "Helvetica Neue", sans-serif', label: 'Gill Sans' },
  { value: '"DIN Alternate", "Helvetica Neue", sans-serif', label: 'DIN Alternate' },
];

function normalizeFontValue(raw?: string): string {
  const low = (raw || '').toLowerCase();
  if (low.includes('moscow sans')) return FONT_OPTIONS[0].value;
  if (low.includes('helvetica')) return FONT_OPTIONS[2].value;
  if (low.includes('gill sans')) return FONT_OPTIONS[3].value;
  if (low.includes('din')) return FONT_OPTIONS[4].value;
  return FONT_OPTIONS[1].value;
}

function markerStyleToPresetKey(st: MetroTheme['stationMarkerStyle']): string {
  if (st === 'tokyo-pill') return 'preset:marker-pill';
  if (st === 'moscow-tick') return 'preset:marker-moscow-tick';
  if (st === 'london-tick') return 'preset:marker-london-tick';
  return 'preset:marker-dot';
}

const DEFAULT_SWATCHES: PaletteSwatch[] = [
  { code: '1', name: 'Line 1', nameEn: 'Line 1', color: '#E42313', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: '2', name: 'Line 2', nameEn: 'Line 2', color: '#0078C9', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: '3', name: 'Line 3', nameEn: 'Line 3', color: '#009A49', textColor: '#FFFFFF', lineType: 'metro', badgeStyle: 'circle' },
  { code: 'D1', name: 'Rail 1', nameEn: 'Rail 1', color: '#F7A600', textColor: '#FFFFFF', lineType: 'mcd', badgeStyle: 'parallelogram' },
];

const MarkerPreview: React.FC<{ kind: MetroTheme['stationMarkerStyle'] }> = ({ kind }) => (
  <svg width="26" height="16" viewBox="0 0 26 16">
    <line x1="1" y1="8" x2="25" y2="8" stroke="#14181F" strokeWidth="3.2" strokeLinecap="round" />
    {kind === 'minimal-dot' && <circle cx="13" cy="8" r="3.5" fill="#FFFFFF" stroke="#14181F" strokeWidth="1.8" />}
    {kind === 'tokyo-pill' && <rect x="9.5" y="4.5" width="7" height="7" rx="2" fill="#FFFFFF" stroke="#14181F" strokeWidth="1.8" />}
    {kind === 'moscow-tick' && <line x1="13" y1="8" x2="13" y2="2" stroke="#14181F" strokeWidth="3" />}
    {kind === 'london-tick' && <line x1="13" y1="8" x2="13" y2="1.5" stroke="#14181F" strokeWidth="2.6" />}
  </svg>
);

const TransferPreview: React.FC<{ kind: MetroTheme['transferStyle'] }> = ({ kind }) => (
  <svg width="30" height="16" viewBox="0 0 30 16">
    {kind === 'moscow-2026' && (
      <>
        <circle cx="8" cy="8" r="4.5" fill="#FFFFFF" stroke="#E42313" strokeWidth="2.2" />
        <line x1="14" y1="8" x2="19" y2="8" stroke="#94A3B8" strokeWidth="2.2" strokeDasharray="0.1 3.2" strokeLinecap="round" />
        <circle cx="23" cy="8" r="4.5" fill="#FFFFFF" stroke="#0078C9" strokeWidth="2.2" />
      </>
    )}
    {kind === 'moscow-rings' && (
      <>
        <line x1="8" y1="8" x2="22" y2="8" stroke="#943E90" strokeWidth="4" />
        <circle cx="8" cy="8" r="4.5" fill="#FFFFFF" stroke="#E42313" strokeWidth="2.2" />
        <circle cx="22" cy="8" r="4.5" fill="#FFFFFF" stroke="#0078C9" strokeWidth="2.2" />
      </>
    )}
    {kind === 'london-roundel' && (
      <>
        <line x1="8" y1="8" x2="22" y2="8" stroke="#1E293B" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="8" cy="8" r="4.2" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
        <circle cx="22" cy="8" r="4.2" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
      </>
    )}
    {(kind === 'tokyo-capsule' || kind === 'minimal-capsule') && (
      <rect x="4" y="3.5" width="22" height="9" rx="4.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
    )}
  </svg>
);

export const LineTypePreview: React.FC<{
  kind: LineType;
  color: string;
  customCss?: string;
}> = ({ kind, color, customCss }) => {
  if (customCss) {
    const parsed = parseLineCss(customCss);
    const hasInner = kind === 'mck' || kind === 'mcd' || Boolean(parsed.innerStripeStroke);
    return (
      <svg width="28" height="14" viewBox="0 0 28 14">
        <line
          x1="2"
          y1="7"
          x2="26"
          y2="7"
          stroke={color}
          strokeWidth={4.5}
          strokeLinecap="round"
          style={{ ...parsed.style, strokeWidth: undefined }}
        />
        {hasInner && (
          <line
            x1="2"
            y1="7"
            x2="26"
            y2="7"
            stroke={parsed.innerStripeStroke || '#FFFFFF'}
            strokeWidth={2}
            strokeLinecap="round"
          />
        )}
      </svg>
    );
  }
  return (
    <svg width="28" height="14" viewBox="0 0 28 14">
      {kind === 'mck' || kind === 'mcd' ? (
        <>
          <line x1="2" y1="7" x2="26" y2="7" stroke={color} strokeWidth="5" strokeLinecap="round" />
          <line x1="2" y1="7" x2="26" y2="7" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : kind === 'circle' ? (
        <circle cx="14" cy="7" r="4.8" fill="none" stroke={color} strokeWidth="2.4" />
      ) : kind === 'tram' ? (
        <line x1="2" y1="7" x2="26" y2="7" stroke={color} strokeWidth="2.5" strokeDasharray="4 2" />
      ) : (
        <line x1="2" y1="7" x2="26" y2="7" stroke={color} strokeWidth="4" strokeLinecap="round" />
      )}
    </svg>
  );
};

export const BadgePreview: React.FC<{ kind: BadgeStyle; color: string; customSvg?: string }> = ({
  kind,
  color,
  customSvg,
}) => {
  if (customSvg && customSvg.trim().includes('<svg')) {
    const tinted = customSvg.replace(/currentColor/gi, color);
    return (
      <img
        src={`data:image/svg+xml;utf8,${encodeURIComponent(tinted)}`}
        alt=""
        style={{ width: 16, height: 16, objectFit: 'contain' }}
      />
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16">
      {kind === 'ring' ? (
        <circle cx="8" cy="8" r="6" fill="#FFFFFF" stroke={color} strokeWidth="2.2" />
      ) : kind === 'parallelogram' ? (
        <polygon points="4,2 15,2 12,14 1,14" fill={color} />
      ) : kind === 'rounded' ? (
        <rect x="1.5" y="2.5" width="13" height="11" rx="3.5" fill={color} />
      ) : (
        <circle cx="8" cy="8" r="6.5" fill={color} />
      )}
    </svg>
  );
};

export const CustomStyleModal: React.FC<CustomStyleModalProps> = ({
  open,
  uiLang,
  initialTheme,
  allCustomThemes = [],
  onClose,
  onSaveTheme,
  onDeleteTheme,
}) => {
  const isRu = uiLang === 'ru';
  const [name, setName] = useState(initialTheme?.name || (isRu ? 'Мой стиль' : 'My Style'));
  const [background, setBackground] = useState(initialTheme?.background || '#FFFFFF');
  const [labelColor, setLabelColor] = useState(initialTheme?.labelColor || '#14181F');
  const [fontFamily, setFontFamily] = useState(
    normalizeFontValue(initialTheme?.fontFamily)
  );
  const [lineWidth, setLineWidth] = useState(initialTheme?.lineWidth ?? 7);
  const [markerStyle, setMarkerStyle] = useState<MetroTheme['stationMarkerStyle']>(
    initialTheme?.stationMarkerStyle || 'minimal-dot'
  );
  const [transferStyle, setTransferStyle] = useState<MetroTheme['transferStyle']>(
    initialTheme?.transferStyle || 'moscow-2026'
  );
  const [palette, setPalette] = useState<PaletteSwatch[]>(
    initialTheme?.palette?.length ? initialTheme.palette : DEFAULT_SWATCHES
  );
  const [customLineTypes, setCustomLineTypes] = useState<CustomLineTypeDef[]>(
    initialTheme?.customLineTypes || []
  );
  const [customBadges, setCustomBadges] = useState<CustomBadgeDef[]>(
    initialTheme?.customBadges || []
  );
  const [customMarkers, setCustomMarkers] = useState<CustomMarkerDef[]>(
    initialTheme?.customMarkers || []
  );
  const [activeCustomMarkerId, setActiveCustomMarkerId] = useState<string | undefined>(
    initialTheme?.activeCustomMarkerId
  );
  const [markerModalReq, setMarkerModalReq] = useState<{
    req: EntityModalRequest;
    swatchIdx?: number;
  } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message?: string;
    onConfirm: () => void;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Right-side entity creator / editor drawer (+ Новый стиль линии / + Новый значок / ✎ Edit)
  const [creator, setCreator] = useState<
    | null
    | {
        mode: 'line-type';
        editingId?: string;
        swatchIdx?: number;
        name: string;
        baseType: LineType;
        css: string;
      }
    | {
        mode: 'badge';
        editingId?: string;
        swatchIdx?: number;
        name: string;
        svg: string;
      }
  >(null);

  useEffect(() => {
    if (!open) return;
    setName(initialTheme?.name || (isRu ? 'Мой стиль' : 'My Style'));
    setBackground(initialTheme?.background || '#FFFFFF');
    setLabelColor(initialTheme?.labelColor || '#14181F');
    setFontFamily(normalizeFontValue(initialTheme?.fontFamily));
    setLineWidth(initialTheme?.lineWidth ?? 7);
    setMarkerStyle(initialTheme?.stationMarkerStyle || 'minimal-dot');
    setTransferStyle(initialTheme?.transferStyle || 'moscow-2026');
    setPalette(initialTheme?.palette?.length ? initialTheme.palette : DEFAULT_SWATCHES);
    setCustomLineTypes(initialTheme?.customLineTypes || []);
    setCustomBadges(initialTheme?.customBadges || []);
    setCustomMarkers(initialTheme?.customMarkers || []);
    setActiveCustomMarkerId(initialTheme?.activeCustomMarkerId);
    setMarkerModalReq(null);
    setCreator(null);
    setConfirmDelete(false);
  }, [open, initialTheme, isRu]);

  if (!open) return null;

  const isDark = (() => {
    const hex = background.replace('#', '');
    if (hex.length !== 6) return false;
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return r * 0.299 + g * 0.587 + b * 0.114 < 120;
  })();

  const handleSave = () => {
    const id = initialTheme?.id || `custom-style-${Date.now()}`;
    const theme: MetroTheme = {
      id,
      name: name.trim() || 'Custom Style',
      cityLabel: name.trim() || 'Custom Style',
      description: isRu ? 'Пользовательский стиль' : 'Custom user style',
      isDark,
      background,
      canvasSurface: isDark ? '#0A0E14' : '#F5F6F8',
      gridColor: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.05)',
      gridMajorColor: isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.10)',
      riverColor: isDark ? '#172A3F' : '#CFEBF9',
      riverWidth: 24,
      fontFamily,
      labelColor,
      labelEnColor: isDark ? '#94A3B8' : '#64748B',
      closedLabelColor: '#94A3B8',
      labelSize: 12,
      labelEnSize: 8.5,
      lineWidth,
      cornerRadius: 20,
      stationMarkerStyle: markerStyle,
      transferStyle,
      legendBg: isDark ? 'rgba(15,20,28,0.92)' : 'rgba(255,255,255,0.96)',
      legendBorder: isDark ? '#243041' : '#E2E8F0',
      palette,
      customLineTypes,
      customBadges,
      customMarkers,
      activeCustomMarkerId,
    };
    onSaveTheme(theme);
    onClose();
  };

  const activePreviewColor =
    (creator && creator.swatchIdx !== undefined ? palette[creator.swatchIdx]?.color : undefined) ||
    '#E42313';

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.58)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 125,
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#FFFFFF',
          borderRadius: 14,
          width: 'min(1080px, 95vw)',
          height: 'min(780px, 90vh)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.28)',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 20px',
            borderBottom: '1px solid #E2E8F0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                background: '#E42313',
                color: '#FFFFFF',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Palette size={15} />
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#0F172A' }}>
              {initialTheme
                ? isRu ? 'Редактировать свой стиль' : 'Edit Custom Style'
                : isRu ? 'Создать свой стиль' : 'Create Custom Style'}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {initialTheme && onDeleteTheme && (
              confirmDelete ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12, color: '#DC2626', fontWeight: 600 }}>
                    {isRu ? 'Удалить стиль?' : 'Delete style?'}
                  </span>
                  <button
                    className="btn btn-primary"
                    style={{ height: 28, fontSize: 12, padding: '0 10px' }}
                    onClick={() => {
                      onDeleteTheme(initialTheme.id);
                      onClose();
                    }}
                  >
                    {isRu ? 'Да, удалить' : 'Yes, delete'}
                  </button>
                  <button
                    className="btn"
                    style={{ height: 28, fontSize: 12, padding: '0 8px' }}
                    onClick={() => setConfirmDelete(false)}
                  >
                    {isRu ? 'Отмена' : 'Cancel'}
                  </button>
                </div>
              ) : (
                <button
                  className="btn btn-danger"
                  style={{ height: 28, fontSize: 12 }}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={13} /> {isRu ? 'Удалить' : 'Delete'}
                </button>
              )
            )}
            <button className="btn btn-icon" onClick={onClose}>
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Main 2-column body (Left: Style Editor | Right: Local Design System Creator/Editor) */}
        <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          <div
            style={{
              flex: 1,
              padding: 20,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div className="field-row">
              <div className="field" style={{ flex: 2 }}>
                <label className="field-label">{isRu ? 'Название стиля' : 'Style name'}</label>
                <input
                  className="text-input full-width"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label className="field-label">
                  {isRu ? 'Толщина линий' : 'Line width'} ({Math.round((lineWidth / 7) * 100)}%)
                </label>
                <input
                  type="range"
                  min={50}
                  max={200}
                  step={5}
                  value={Math.round((lineWidth / 7) * 100)}
                  onChange={(e) => setLineWidth(+(7 * (Number(e.target.value) / 100)).toFixed(2))}
                  className="full-width"
                />
              </div>
            </div>

            <div className="field-row">
              <div className="field" style={{ flex: 1 }}>
                <label className="field-label">{isRu ? 'Фон схемы' : 'Background'}</label>
                <div className="color-input-row">
                  <div className="color-picker-swatch" style={{ background }}>
                    <input type="color" value={background} onChange={(e) => setBackground(e.target.value)} />
                  </div>
                  <input className="text-input full-width" value={background} onChange={(e) => setBackground(e.target.value)} />
                </div>
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label className="field-label">{isRu ? 'Цвет текста' : 'Text color'}</label>
                <div className="color-input-row">
                  <div className="color-picker-swatch" style={{ background: labelColor }}>
                    <input type="color" value={labelColor} onChange={(e) => setLabelColor(e.target.value)} />
                  </div>
                  <input className="text-input full-width" value={labelColor} onChange={(e) => setLabelColor(e.target.value)} />
                </div>
              </div>
            </div>

            {/* Marker Style & Transfer Style Dropdowns WITH LIVE PREVIEWS */}
            <div className="field-row">
              <div className="field" style={{ flex: 1, minWidth: 0 }}>
                <label className="field-label">
                  {isRu ? 'Маркеры станций (для всех)' : 'Station markers (all lines)'}
                </label>
                {(() => {
                  const defaultKey =
                    activeCustomMarkerId?.startsWith('preset:')
                      ? activeCustomMarkerId
                      : activeCustomMarkerId && customMarkers.some((m) => m.id === activeCustomMarkerId)
                      ? `custom:${activeCustomMarkerId}`
                      : markerStyleToPresetKey(markerStyle);
                  const rowKeys = palette.map((sw) => {
                    if (sw.customMarkerId?.startsWith('preset:')) return sw.customMarkerId;
                    if (sw.customMarkerId && customMarkers.some((m) => m.id === sw.customMarkerId)) {
                      return `custom:${sw.customMarkerId}`;
                    }
                    return sw.markerStyle ? markerStyleToPresetKey(sw.markerStyle) : defaultKey;
                  });
                  const uniqueKeys = Array.from(new Set(rowKeys));
                  const isMixed = uniqueKeys.length > 1;
                  const topVal = isMixed ? '__mixed__' : uniqueKeys[0] || defaultKey;

                  return (
                    <DropdownSelect
                      fullWidth
                      value={topVal}
                      displayLabel={isMixed ? (isRu ? 'Разное' : 'Mixed') : undefined}
                      groups={[
                        {
                          label: isRu ? 'Мои' : 'My',
                          options: [
                            ...customMarkers.map((m) => ({
                              value: `custom:${m.id}`,
                              label: m.name,
                              preview: <MarkerCssPreview kind={m.baseStyle} color="#14181F" customCss={m.css} />,
                              onEdit: () =>
                                setMarkerModalReq({
                                  req: {
                                    mode: 'marker',
                                    editingId: m.id,
                                    name: m.name,
                                    baseStyle: m.baseStyle,
                                    css: m.css,
                                    previewColor: '#14181F',
                                  },
                                }),
                              onDelete: () => {
                                setConfirmDialog({
                                  title: isRu ? 'Удалить маркер?' : 'Delete marker?',
                                  message: isRu
                                    ? `Маркер «${m.name}» будет удалён из этого стиля.`
                                    : `Marker "${m.name}" will be removed from this style.`,
                                  onConfirm: () => {
                                    setCustomMarkers((prev) => prev.filter((x) => x.id !== m.id));
                                    if (activeCustomMarkerId === m.id) setActiveCustomMarkerId(undefined);
                                    setPalette((prev) =>
                                      prev.map((p) =>
                                        p.customMarkerId === m.id ? { ...p, customMarkerId: undefined } : p
                                      )
                                    );
                                    setConfirmDialog(null);
                                  },
                                });
                              },
                            })),
                            { value: '__new_marker__', label: isRu ? '＋ Добавить' : '＋ Add' },
                          ],
                        },
                        ...allCustomThemes
                          .filter((ct) => ct.id !== initialTheme?.id && (ct.customMarkers?.length || 0) > 0)
                          .map((ct) => ({
                            label: `★ ${ct.name}`,
                            options: (ct.customMarkers || []).map((m) => ({
                              value: `other:${ct.id}:${m.id}`,
                              label: m.name,
                              preview: <MarkerCssPreview kind={m.baseStyle} color="#14181F" customCss={m.css} />,
                            })),
                          })),
                        {
                          label: isRu ? 'Пресеты' : 'Presets',
                          options: NATIVE_MARKER_PRESETS.map((pr) => ({
                            value: `preset:${pr.id}`,
                            label: pr.name,
                            preview: (
                              <MarkerCssPreview
                                kind={pr.baseStyle}
                                color="#14181F"
                                customCss={pr.makeCss()}
                              />
                            ),
                          })),
                        },
                      ]}
                      onChange={(val) => {
                        if (val === '__new_marker__') {
                          setMarkerModalReq({
                            req: {
                              mode: 'marker',
                              name: isRu ? `Маркер ${customMarkers.length + 1}` : `Marker ${customMarkers.length + 1}`,
                              baseStyle: markerStyle,
                              css: NATIVE_MARKER_PRESETS[0].makeCss(),
                              previewColor: '#14181F',
                            },
                          });
                          return;
                        }
                        if (val.startsWith('preset:')) {
                          const prId = val.slice(7);
                          const pr = NATIVE_MARKER_PRESETS.find((x) => x.id === prId);
                          if (pr) {
                            setMarkerStyle(pr.baseStyle);
                            setActiveCustomMarkerId(val);
                            // Apply to ALL lines at once WITHOUT adding preset to My!
                            setPalette((prev) =>
                              prev.map((p) => ({
                                ...p,
                                markerStyle: pr.baseStyle,
                                customMarkerId: val,
                              }))
                            );
                          }
                          return;
                        }
                        if (val.startsWith('other:')) {
                          const [, tId, mId] = val.split(':');
                          const src = allCustomThemes.find((ct) => ct.id === tId)?.customMarkers?.find((x) => x.id === mId);
                          if (src) {
                            const clonedId = `cm-${Date.now()}`;
                            setCustomMarkers((prev) => [...prev, { ...src, id: clonedId }]);
                            setMarkerStyle(src.baseStyle);
                            setActiveCustomMarkerId(clonedId);
                            setPalette((prev) => prev.map((p) => ({ ...p, markerStyle: src.baseStyle, customMarkerId: clonedId })));
                          }
                          return;
                        }
                        if (val.startsWith('custom:')) {
                          const mId = val.slice(7);
                          const found = customMarkers.find((m) => m.id === mId);
                          if (found) {
                            setMarkerStyle(found.baseStyle);
                            setActiveCustomMarkerId(mId);
                            setPalette((prev) =>
                              prev.map((p) => ({
                                ...p,
                                markerStyle: found.baseStyle,
                                customMarkerId: mId,
                              }))
                            );
                          }
                        }
                      }}
                    />
                  );
                })()}
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label className="field-label">{isRu ? 'Стиль пересадок' : 'Transfer style'}</label>
                <DropdownSelect
                  fullWidth
                  value={transferStyle}
                  options={[
                    { value: 'moscow-2026', label: 'Rings + Dots', preview: <TransferPreview kind="moscow-2026" /> },
                    { value: 'moscow-rings', label: 'Gradient Bridges', preview: <TransferPreview kind="moscow-rings" /> },
                    { value: 'london-roundel', label: 'Roundels', preview: <TransferPreview kind="london-roundel" /> },
                    { value: 'tokyo-capsule', label: 'Capsules', preview: <TransferPreview kind="tokyo-capsule" /> },
                    { value: 'minimal-capsule', label: 'Minimal Capsule', preview: <TransferPreview kind="minimal-capsule" /> },
                  ]}
                  onChange={(val) => setTransferStyle(val as MetroTheme['transferStyle'])}
                  menuMinWidth={210}
                />
              </div>
              <div className="field" style={{ flex: 1, minWidth: 0 }}>
                <label className="field-label">{isRu ? 'Шрифт' : 'Font'}</label>
                <DropdownSelect
                  fullWidth
                  value={fontFamily}
                  options={FONT_OPTIONS}
                  onChange={setFontFamily}
                />
              </div>
            </div>

            {/* Palette Builder with Local Design System Dropdowns (entry points live inside dropdowns!) */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <label className="field-label" style={{ marginBottom: 0 }}>
                  {isRu ? 'Палитра линий' : 'Lines palette'} ({palette.length})
                </label>
                <button
                  type="button"
                  className="btn"
                  style={{ height: 26, fontSize: 12, padding: '0 10px' }}
                  onClick={() =>
                    setPalette((prev) => [
                      ...prev,
                      {
                        code: String(prev.length + 1),
                        name: `Line ${prev.length + 1}`,
                        nameEn: `Line ${prev.length + 1}`,
                        color: '#3B82F6',
                        textColor: '#FFFFFF',
                        lineType: 'metro',
                        badgeStyle: 'circle',
                      },
                    ])
                  }
                >
                  <Plus size={12} /> {isRu ? 'Добавить линию' : 'Add line'}
                </button>
              </div>

              {/* Column Headers for Palette Table */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '28px 42px 1fr 116px 108px 116px 24px',
                  gap: 6,
                  alignItems: 'center',
                  paddingBottom: 4,
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#64748B',
                }}
              >
                <span style={{ textAlign: 'center' }}>{isRu ? 'Цв.' : 'Clr'}</span>
                <span>№</span>
                <span>{isRu ? 'Название' : 'Name'}</span>
                <span>{isRu ? 'Тип' : 'Type'}</span>
                <span>{isRu ? 'Значок' : 'Badge'}</span>
                <span>{isRu ? 'Маркер' : 'Marker'}</span>
                <span />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {palette.map((sw, idx) => {
                  const activeCustomLt = sw.customLineTypeId
                    ? customLineTypes.find((lt) => lt.id === sw.customLineTypeId)
                    : undefined;
                  const activeCustomBadge = sw.customBadgeId
                    ? customBadges.find((b) => b.id === sw.customBadgeId)
                    : undefined;
                  const activeSwMarker = sw.customMarkerId
                    ? customMarkers.find((m) => m.id === sw.customMarkerId)
                    : undefined;

                  return (
                    <div
                      key={idx}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '28px 42px 1fr 116px 108px 116px 24px',
                        gap: 6,
                        alignItems: 'center',
                      }}
                    >
                      <div className="color-picker-swatch" style={{ width: 28, height: 26, background: sw.color }}>
                        <input
                          type="color"
                          value={sw.color}
                          onChange={(e) =>
                            setPalette((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, color: e.target.value } : p))
                            )
                          }
                        />
                      </div>
                      <input
                        className="text-input"
                        style={{ height: 26, padding: '0 6px', fontSize: 12 }}
                        value={sw.code}
                        onChange={(e) =>
                          setPalette((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, code: e.target.value } : p))
                          )
                        }
                      />
                      <input
                        className="text-input"
                        style={{ height: 26, padding: '0 6px', fontSize: 12 }}
                        value={sw.name}
                        onChange={(e) =>
                          setPalette((prev) =>
                            prev.map((p, i) =>
                              i === idx ? { ...p, name: e.target.value, nameEn: e.target.value } : p
                            )
                          )
                        }
                      />
                      {/* Line Type Dropdown grouped: Мои (+ Добавить) / Пресеты */}
                      <DropdownSelect
                        compact
                        fullWidth
                        value={lineTypeToDropdownValue(
                          sw.lineType,
                          sw.customLineTypeId,
                          customLineTypes
                        )}
                        groups={[
                          {
                            label: isRu ? 'Мои' : 'My',
                            options: [
                              ...customLineTypes.map((lt) => ({
                                value: `custom:${lt.id}`,
                                label: lt.name,
                                preview: <LineTypePreview kind={lt.baseType} color={sw.color} customCss={lt.css} />,
                                onEdit: () =>
                                  setCreator({
                                    mode: 'line-type',
                                    editingId: lt.id,
                                    swatchIdx: idx,
                                    name: lt.name,
                                    baseType: lt.baseType,
                                    css: lt.css,
                                  }),
                                onDelete: () => {
                                  setConfirmDialog({
                                    title: isRu ? 'Удалить тип линии?' : 'Delete line type?',
                                    message: isRu
                                      ? `Тип линии «${lt.name}» будет удалён из этого стиля.`
                                      : `Line type "${lt.name}" will be removed from this style.`,
                                    onConfirm: () => {
                                      setCustomLineTypes((prev) => prev.filter((x) => x.id !== lt.id));
                                      setPalette((prev) =>
                                        prev.map((p) =>
                                          p.customLineTypeId === lt.id
                                            ? { ...p, customLineTypeId: undefined, lineCss: undefined }
                                            : p
                                        )
                                      );
                                      setConfirmDialog(null);
                                    },
                                  });
                                },
                              })),
                              { value: '__new_line_type__', label: isRu ? '＋ Добавить' : '＋ Add' },
                            ],
                          },
                          ...allCustomThemes
                            .filter((ct) => ct.id !== initialTheme?.id && (ct.customLineTypes?.length || 0) > 0)
                            .map((ct) => ({
                              label: `★ ${ct.name}`,
                              options: (ct.customLineTypes || []).map((lt) => ({
                                value: `other:${ct.id}:${lt.id}`,
                                label: lt.name,
                                preview: <LineTypePreview kind={lt.baseType} color={sw.color} customCss={lt.css} />,
                              })),
                            })),
                          {
                            label: isRu ? 'Пресеты' : 'Presets',
                            options: NATIVE_LINE_TYPE_PRESETS.map((pr) => ({
                              value: `preset:${pr.id}`,
                              label: pr.name,
                              preview: (
                                <LineTypePreview
                                  kind={pr.baseType}
                                  color={sw.color}
                                  customCss={pr.makeCss(sw.color, lineWidth)}
                                />
                              ),
                            })),
                          },
                        ]}
                        onChange={(val) => {
                          if (val === '__new_line_type__') {
                            setCreator({
                              mode: 'line-type',
                              swatchIdx: idx,
                              name: isRu ? `Тип ${customLineTypes.length + 1}` : `Type ${customLineTypes.length + 1}`,
                              baseType: sw.lineType,
                              css:
                                activeCustomLt?.css ||
                                sw.lineCss ||
                                NATIVE_LINE_TYPE_PRESETS[0].makeCss(sw.color, lineWidth),
                            });
                            return;
                          }
                          if (val.startsWith('preset:')) {
                            const prId = val.slice(7);
                            const pr = NATIVE_LINE_TYPE_PRESETS.find((x) => x.id === prId);
                            if (pr) {
                              setPalette((prev) =>
                                prev.map((p, i) =>
                                  i === idx
                                    ? {
                                        ...p,
                                        lineType: pr.baseType,
                                        customLineTypeId: val,
                                        lineCss: undefined,
                                      }
                                    : p
                                )
                              );
                            }
                            return;
                          }
                          if (val.startsWith('other:')) {
                            const [, tId, ltId] = val.split(':');
                            const src = allCustomThemes.find((ct) => ct.id === tId)?.customLineTypes?.find((x) => x.id === ltId);
                            if (src) {
                              const clonedId = `clt-${Date.now()}`;
                              setCustomLineTypes((prev) => [...prev, { ...src, id: clonedId }]);
                              setPalette((prev) => prev.map((p, i) => i === idx ? { ...p, lineType: src.baseType, customLineTypeId: clonedId, lineCss: src.css } : p));
                            }
                            return;
                          }
                          if (val.startsWith('custom:')) {
                            const ltId = val.slice(7);
                            const found = customLineTypes.find((lt) => lt.id === ltId);
                            setPalette((prev) =>
                              prev.map((p, i) =>
                                i === idx
                                  ? {
                                      ...p,
                                      lineType: found?.baseType || p.lineType,
                                      customLineTypeId: ltId,
                                      lineCss: found?.css,
                                    }
                                  : p
                              )
                            );
                            return;
                          }
                          setPalette((prev) =>
                            prev.map((p, i) =>
                              i === idx
                                ? {
                                    ...p,
                                    lineType: val as LineType,
                                    customLineTypeId: undefined,
                                    lineCss: undefined,
                                  }
                                : p
                            )
                          );
                        }}
                        menuMinWidth={200}
                      />
                      {/* Badge Dropdown grouped: Мои (+ Добавить) / Пресеты */}
                      <DropdownSelect
                        compact
                        fullWidth
                        value={badgeToDropdownValue(
                          sw.badgeStyle,
                          sw.customBadgeId,
                          customBadges
                        )}
                        groups={[
                          {
                            label: isRu ? 'Мои' : 'My',
                            options: [
                              ...customBadges.map((b) => ({
                                value: `custom:${b.id}`,
                                label: b.name,
                                preview: <BadgePreview kind="circle" color={sw.color} customSvg={b.svg} />,
                                onEdit: () =>
                                  setCreator({
                                    mode: 'badge',
                                    editingId: b.id,
                                    swatchIdx: idx,
                                    name: b.name,
                                    svg: b.svg,
                                  }),
                                onDelete: () => {
                                  setConfirmDialog({
                                    title: isRu ? 'Удалить значок?' : 'Delete badge?',
                                    message: isRu
                                      ? `Значок «${b.name}» будет удалён из этого стиля.`
                                      : `Badge "${b.name}" will be removed from this style.`,
                                    onConfirm: () => {
                                      setCustomBadges((prev) => prev.filter((x) => x.id !== b.id));
                                      setPalette((prev) =>
                                        prev.map((p) =>
                                          p.customBadgeId === b.id
                                            ? { ...p, customBadgeId: undefined, badgeSvg: undefined }
                                            : p
                                        )
                                      );
                                      setConfirmDialog(null);
                                    },
                                  });
                                },
                              })),
                              { value: '__new_badge__', label: isRu ? '＋ Добавить' : '＋ Add' },
                            ],
                          },
                          ...allCustomThemes
                            .filter((ct) => ct.id !== initialTheme?.id && (ct.customBadges?.length || 0) > 0)
                            .map((ct) => ({
                              label: `★ ${ct.name}`,
                              options: (ct.customBadges || []).map((b) => ({
                                value: `other:${ct.id}:${b.id}`,
                                label: b.name,
                                preview: <BadgePreview kind="circle" color={sw.color} customSvg={b.svg} />,
                              })),
                            })),
                          {
                            label: isRu ? 'Пресеты' : 'Presets',
                            options: NATIVE_BADGE_PRESETS.map((pr) => ({
                              value: `preset:${pr.id}`,
                              label: pr.name,
                              preview: (
                                <BadgePreview
                                  kind="circle"
                                  color={sw.color}
                                  customSvg={pr.makeSvg()}
                                />
                              ),
                            })),
                          },
                        ]}
                        onChange={(val) => {
                          if (val === '__new_badge__') {
                            setCreator({
                              mode: 'badge',
                              swatchIdx: idx,
                              name: isRu ? `Значок ${customBadges.length + 1}` : `Badge ${customBadges.length + 1}`,
                              svg: activeCustomBadge?.svg || sw.badgeSvg || NATIVE_BADGE_PRESETS[5].makeSvg(sw.color),
                            });
                            return;
                          }
                          if (val.startsWith('preset:')) {
                            const prId = val.slice(7);
                            const pr = NATIVE_BADGE_PRESETS.find((x) => x.id === prId);
                            if (pr) {
                              setPalette((prev) =>
                                prev.map((p, i) =>
                                  i === idx
                                    ? {
                                        ...p,
                                        badgeStyle: presetIdToBadgeStyle(prId),
                                        customBadgeId: val,
                                        badgeSvg: undefined,
                                      }
                                    : p
                                )
                              );
                            }
                            return;
                          }
                          if (val.startsWith('other:')) {
                            const [, tId, bId] = val.split(':');
                            const src = allCustomThemes.find((ct) => ct.id === tId)?.customBadges?.find((x) => x.id === bId);
                            if (src) {
                              const clonedId = `cb-${Date.now()}`;
                              setCustomBadges((prev) => [...prev, { ...src, id: clonedId }]);
                              setPalette((prev) => prev.map((p, i) => i === idx ? { ...p, customBadgeId: clonedId, badgeSvg: src.svg } : p));
                            }
                            return;
                          }
                          if (val.startsWith('custom:')) {
                            const bId = val.slice(7);
                            const found = customBadges.find((b) => b.id === bId);
                            setPalette((prev) =>
                              prev.map((p, i) =>
                                i === idx
                                  ? { ...p, customBadgeId: bId, badgeSvg: found?.svg }
                                  : p
                              )
                            );
                            return;
                          }
                          setPalette((prev) =>
                            prev.map((p, i) =>
                              i === idx
                                ? {
                                    ...p,
                                    badgeStyle: val as BadgeStyle,
                                    customBadgeId: undefined,
                                    badgeSvg: undefined,
                                  }
                                : p
                            )
                          );
                        }}
                        menuMinWidth={190}
                      />
                      {/* Per-line Station Marker Dropdown (tinted with line color, presets stay in Presets!) */}
                      <DropdownSelect
                        compact
                        fullWidth
                        value={
                          sw.customMarkerId?.startsWith('preset:')
                            ? sw.customMarkerId
                            : activeSwMarker
                            ? `custom:${activeSwMarker.id}`
                            : markerStyleToPresetKey(sw.markerStyle || markerStyle)
                        }
                        groups={[
                          {
                            label: isRu ? 'Мои' : 'My',
                            options: [
                              ...customMarkers.map((m) => ({
                                value: `custom:${m.id}`,
                                label: m.name,
                                preview: <MarkerCssPreview kind={m.baseStyle} color={sw.color} customCss={m.css} />,
                                onEdit: () =>
                                  setMarkerModalReq({
                                    swatchIdx: idx,
                                    req: {
                                      mode: 'marker',
                                      editingId: m.id,
                                      name: m.name,
                                      baseStyle: m.baseStyle,
                                      css: m.css,
                                      previewColor: sw.color,
                                    },
                                  }),
                              })),
                              { value: '__new_marker__', label: isRu ? '＋ Добавить' : '＋ Add' },
                            ],
                          },
                          ...allCustomThemes
                            .filter((ct) => ct.id !== initialTheme?.id && (ct.customMarkers?.length || 0) > 0)
                            .map((ct) => ({
                              label: `★ ${ct.name}`,
                              options: (ct.customMarkers || []).map((m) => ({
                                value: `other:${ct.id}:${m.id}`,
                                label: m.name,
                                preview: <MarkerCssPreview kind={m.baseStyle} color={sw.color} customCss={m.css} />,
                              })),
                            })),
                          {
                            label: isRu ? 'Пресеты' : 'Presets',
                            options: NATIVE_MARKER_PRESETS.map((pr) => ({
                              value: `preset:${pr.id}`,
                              label: pr.name,
                              preview: (
                                <MarkerCssPreview
                                  kind={pr.baseStyle}
                                  color={sw.color}
                                  customCss={pr.makeCss()}
                                />
                              ),
                            })),
                          },
                        ]}
                        onChange={(val) => {
                          if (val === '__new_marker__') {
                            setMarkerModalReq({
                              swatchIdx: idx,
                              req: {
                                mode: 'marker',
                                name: isRu ? `Маркер ${customMarkers.length + 1}` : `Marker ${customMarkers.length + 1}`,
                                baseStyle: sw.markerStyle || markerStyle,
                                css: NATIVE_MARKER_PRESETS[0].makeCss(),
                                previewColor: sw.color,
                              },
                            });
                            return;
                          }
                          if (val.startsWith('preset:')) {
                            const prId = val.slice(7);
                            const pr = NATIVE_MARKER_PRESETS.find((x) => x.id === prId);
                            if (pr) {
                              setPalette((prev) =>
                                prev.map((p, i) =>
                                  i === idx ? { ...p, markerStyle: pr.baseStyle, customMarkerId: val } : p
                                )
                              );
                            }
                            return;
                          }
                          if (val.startsWith('other:')) {
                            const [, tId, mId] = val.split(':');
                            const src = allCustomThemes.find((ct) => ct.id === tId)?.customMarkers?.find((x) => x.id === mId);
                            if (src) {
                              const clonedId = `cm-${Date.now()}`;
                              setCustomMarkers((prev) => [...prev, { ...src, id: clonedId }]);
                              setPalette((prev) => prev.map((p, i) => i === idx ? { ...p, markerStyle: src.baseStyle, customMarkerId: clonedId } : p));
                            }
                            return;
                          }
                          if (val.startsWith('custom:')) {
                            const mId = val.slice(7);
                            const found = customMarkers.find((m) => m.id === mId);
                            setPalette((prev) =>
                              prev.map((p, i) =>
                                i === idx
                                  ? { ...p, markerStyle: found?.baseStyle || p.markerStyle, customMarkerId: mId }
                                  : p
                              )
                            );
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="icon-mini-btn"
                        style={{ color: '#DC2626' }}
                        onClick={() => setPalette((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right-side Local Design System Creator / Editor Panel */}
          <div
            style={{
              width: 360,
              borderLeft: '1px solid #E2E8F0',
              background: '#F8FAFC',
              padding: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              flexShrink: 0,
              overflowY: 'auto',
            }}
          >
            {!creator ? (
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: 12,
                  color: '#64748B',
                  padding: '0 12px',
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>
                  {isRu ? 'Библиотека типов и значков' : 'Line Types & Badges Library'}
                </div>
                <div style={{ fontSize: 12, lineHeight: 1.5 }}>
                  {isRu
                    ? 'Создайте свой тип линии или значок на базе пресетов или через CSS/SVG — он сразу появится в выпадающем списке для всех линий стиля.'
                    : 'Create a custom line type or badge from presets or CSS/SVG — it will be reusable across all lines in this style.'}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() =>
                      setCreator({
                        mode: 'line-type',
                        name: isRu ? `Тип ${customLineTypes.length + 1}` : `Type ${customLineTypes.length + 1}`,
                        baseType: 'metro',
                        css: NATIVE_LINE_TYPE_PRESETS[0].makeCss('#E42313', lineWidth),
                      })
                    }
                  >
                    <Plus size={13} /> {isRu ? 'Тип линии' : 'Line type'}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      setCreator({
                        mode: 'badge',
                        name: isRu ? `Значок ${customBadges.length + 1}` : `Badge ${customBadges.length + 1}`,
                        svg: NATIVE_BADGE_PRESETS[5].makeSvg('#E42313'),
                      })
                    }
                  >
                    <Plus size={13} /> {isRu ? 'Значок' : 'Badge'}
                  </button>
                </div>
              </div>
            ) : creator.mode === 'line-type' ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <strong style={{ fontSize: 13, color: '#0F172A' }}>
                    {creator.editingId
                      ? isRu ? 'Редактировать тип линии' : 'Edit Line Type'
                      : isRu ? 'Новый тип линии (CSS)' : 'New Line Type (CSS)'}
                  </strong>
                  <button className="icon-mini-btn" onClick={() => setCreator(null)}>
                    <X size={14} />
                  </button>
                </div>

                {/* Live Line Preview */}
                {(() => {
                  const parsed = parseLineCss(creator.css);
                  const hasInner =
                    creator.baseType === 'mck' ||
                    creator.baseType === 'mcd' ||
                    Boolean(parsed.innerStripeStroke);
                  return (
                    <div
                      style={{
                        height: 58,
                        borderRadius: 8,
                        background: '#FFFFFF',
                        border: '1px solid #E2E8F0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <svg width="260" height="28" viewBox="0 0 260 28">
                        <line
                          x1="14"
                          y1="14"
                          x2="246"
                          y2="14"
                          stroke={activePreviewColor}
                          strokeWidth={lineWidth}
                          strokeLinecap="round"
                          style={parsed.style}
                        />
                        {hasInner && (
                          <line
                            x1="14"
                            y1="14"
                            x2="246"
                            y2="14"
                            stroke={parsed.innerStripeStroke || '#FFFFFF'}
                            strokeWidth={parsed.innerStripeWidth ?? Math.max(2, lineWidth * 0.34)}
                            strokeLinecap="round"
                          />
                        )}
                      </svg>
                    </div>
                  );
                })()}

                <div className="field" style={{ marginBottom: 0 }}>
                  <label className="field-label">{isRu ? 'Название типа' : 'Type name'}</label>
                  <input
                    className="text-input full-width"
                    value={creator.name}
                    onChange={(e) => setCreator({ ...creator, name: e.target.value })}
                  />
                </div>

                {/* Preset & Cross-Style Library Select (auto-detects "Custom" when CSS differs!) */}
                {(() => {
                  const curNorm = normCode(creator.css);
                  const presetEntries = NATIVE_LINE_TYPE_PRESETS.map((pr) => ({
                    value: `preset:${pr.id}`,
                    label: pr.name,
                    baseType: pr.baseType,
                    css: pr.makeCss(activePreviewColor, lineWidth),
                  }));
                  const crossThemeGroups = allCustomThemes
                    .filter((ct) => ct.id !== initialTheme?.id && (ct.customLineTypes?.length || 0) > 0)
                    .map((ct) => ({
                      label: `★ ${ct.name}`,
                      items: (ct.customLineTypes || []).map((lt) => ({
                        value: `theme:${ct.id}:${lt.id}`,
                        label: lt.name,
                        baseType: lt.baseType,
                        css: lt.css,
                      })),
                    }));
                  const allItems = [
                    ...presetEntries,
                    ...crossThemeGroups.flatMap((g) => g.items),
                  ];
                  const matched = allItems.find((it) => normCode(it.css) === curNorm);

                  return (
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label className="field-label">{isRu ? 'Пресет' : 'Preset'}</label>
                      <DropdownSelect
                        fullWidth
                        value={matched ? matched.value : '__custom__'}
                        displayLabel={matched ? matched.label : isRu ? 'Свой (индивидуальный)' : 'Custom'}
                        groups={[
                          {
                            label: isRu ? 'Пресеты' : 'Presets',
                            options: presetEntries.map((pr) => ({
                              value: pr.value,
                              label: pr.label,
                              preview: (
                                <LineTypePreview
                                  kind={pr.baseType}
                                  color={activePreviewColor}
                                  customCss={pr.css}
                                />
                              ),
                            })),
                          },
                          ...crossThemeGroups.map((g) => ({
                            label: g.label,
                            options: g.items.map((it) => ({
                              value: it.value,
                              label: it.label,
                              preview: (
                                <LineTypePreview
                                  kind={it.baseType}
                                  color={activePreviewColor}
                                  customCss={it.css}
                                />
                              ),
                            })),
                          })),
                        ]}
                        onChange={(val) => {
                          const found = allItems.find((it) => it.value === val);
                          if (found) {
                            setCreator({
                              ...creator,
                              name: creator.editingId ? creator.name : found.label,
                              baseType: found.baseType,
                              css: found.css,
                            });
                          }
                        }}
                      />
                    </div>
                  );
                })()}

                <div className="field" style={{ flex: 1, display: 'flex', flexDirection: 'column', marginBottom: 0 }}>
                  <label className="field-label">CSS</label>
                  <textarea
                    className="code-textarea"
                    style={{ flex: 1, minHeight: 150 }}
                    value={creator.css}
                    onChange={(e) => setCreator({ ...creator, css: e.target.value })}
                  />
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => {
                      const id = creator.editingId || `clt-${Date.now()}`;
                      const def: CustomLineTypeDef = {
                        id,
                        name: creator.name.trim() || 'Custom Line',
                        baseType: creator.baseType,
                        css: creator.css,
                      };
                      setCustomLineTypes((prev) =>
                        prev.some((x) => x.id === id)
                          ? prev.map((x) => (x.id === id ? def : x))
                          : [...prev, def]
                      );
                      if (creator.swatchIdx !== undefined) {
                        const sIdx = creator.swatchIdx;
                        setPalette((prev) =>
                          prev.map((p, i) =>
                            i === sIdx
                              ? { ...p, lineType: def.baseType, customLineTypeId: id, lineCss: def.css }
                              : p
                          )
                        );
                      }
                      setCreator(null);
                    }}
                  >
                    {isRu ? 'Сохранить' : 'Save'}
                  </button>
                  {creator.editingId && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => {
                        const delId = creator.editingId!;
                        setCustomLineTypes((prev) => prev.filter((x) => x.id !== delId));
                        setPalette((prev) =>
                          prev.map((p) =>
                            p.customLineTypeId === delId
                              ? { ...p, customLineTypeId: undefined, lineCss: undefined }
                              : p
                          )
                        );
                        setCreator(null);
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <strong style={{ fontSize: 13, color: '#0F172A' }}>
                    {creator.editingId
                      ? isRu ? 'Редактировать значок' : 'Edit Badge'
                      : isRu ? 'Новый значок (SVG)' : 'New Badge (SVG)'}
                  </strong>
                  <button className="icon-mini-btn" onClick={() => setCreator(null)}>
                    <X size={14} />
                  </button>
                </div>

                <div
                  style={{
                    height: 68,
                    borderRadius: 8,
                    background: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <img
                    src={`data:image/svg+xml;utf8,${encodeURIComponent(
                      creator.svg.replace(/currentColor/gi, activePreviewColor)
                    )}`}
                    alt="Badge preview"
                    style={{ width: 42, height: 42, objectFit: 'contain' }}
                  />
                </div>

                <div className="field" style={{ marginBottom: 0 }}>
                  <label className="field-label">{isRu ? 'Название значка' : 'Badge name'}</label>
                  <input
                    className="text-input full-width"
                    value={creator.name}
                    onChange={(e) => setCreator({ ...creator, name: e.target.value })}
                  />
                </div>

                {/* Badge Preset & Cross-Style Library Select */}
                {(() => {
                  const curNorm = normCode(creator.svg);
                  const presetEntries = NATIVE_BADGE_PRESETS.map((pr) => ({
                    value: `preset:${pr.id}`,
                    label: pr.name,
                    svg: pr.makeSvg(activePreviewColor),
                  }));
                  const crossThemeGroups = allCustomThemes
                    .filter((ct) => ct.id !== initialTheme?.id && (ct.customBadges?.length || 0) > 0)
                    .map((ct) => ({
                      label: `★ ${ct.name}`,
                      items: (ct.customBadges || []).map((b) => ({
                        value: `theme:${ct.id}:${b.id}`,
                        label: b.name,
                        svg: b.svg,
                      })),
                    }));
                  const allItems = [
                    ...presetEntries,
                    ...crossThemeGroups.flatMap((g) => g.items),
                  ];
                  const matched = allItems.find((it) => normCode(it.svg) === curNorm);

                  return (
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label className="field-label">{isRu ? 'Пресет' : 'Preset'}</label>
                      <DropdownSelect
                        fullWidth
                        value={matched ? matched.value : '__custom__'}
                        displayLabel={matched ? matched.label : isRu ? 'Свой (индивидуальный)' : 'Custom'}
                        groups={[
                          {
                            label: isRu ? 'Пресеты' : 'Presets',
                            options: presetEntries.map((pr) => ({
                              value: pr.value,
                              label: pr.label,
                              preview: (
                                <BadgePreview
                                  kind="circle"
                                  color={activePreviewColor}
                                  customSvg={pr.svg}
                                />
                              ),
                            })),
                          },
                          ...crossThemeGroups.map((g) => ({
                            label: g.label,
                            options: g.items.map((it) => ({
                              value: it.value,
                              label: it.label,
                              preview: (
                                <BadgePreview
                                  kind="circle"
                                  color={activePreviewColor}
                                  customSvg={it.svg}
                                />
                              ),
                            })),
                          })),
                        ]}
                        onChange={(val) => {
                          const found = allItems.find((it) => it.value === val);
                          if (found) {
                            setCreator({
                              ...creator,
                              name: creator.editingId ? creator.name : found.label,
                              svg: found.svg,
                            });
                          }
                        }}
                      />
                    </div>
                  );
                })()}

                <div className="field" style={{ flex: 1, display: 'flex', flexDirection: 'column', marginBottom: 0 }}>
                  <label className="field-label">SVG</label>
                  <textarea
                    className="code-textarea"
                    style={{ flex: 1, minHeight: 140 }}
                    value={creator.svg}
                    onChange={(e) => setCreator({ ...creator, svg: e.target.value })}
                  />
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => {
                      const id = creator.editingId || `cb-${Date.now()}`;
                      const def: CustomBadgeDef = {
                        id,
                        name: creator.name.trim() || 'Custom Badge',
                        svg: creator.svg,
                      };
                      setCustomBadges((prev) =>
                        prev.some((x) => x.id === id)
                          ? prev.map((x) => (x.id === id ? def : x))
                          : [...prev, def]
                      );
                      if (creator.swatchIdx !== undefined) {
                        const sIdx = creator.swatchIdx;
                        setPalette((prev) =>
                          prev.map((p, i) =>
                            i === sIdx ? { ...p, customBadgeId: id, badgeSvg: def.svg } : p
                          )
                        );
                      }
                      setCreator(null);
                    }}
                  >
                    {isRu ? 'Сохранить' : 'Save'}
                  </button>
                  {creator.editingId && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => {
                        const delId = creator.editingId!;
                        setCustomBadges((prev) => prev.filter((x) => x.id !== delId));
                        setPalette((prev) =>
                          prev.map((p) =>
                            p.customBadgeId === delId
                              ? { ...p, customBadgeId: undefined, badgeSvg: undefined }
                              : p
                          )
                        );
                        setCreator(null);
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid #E2E8F0',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 8,
            background: '#F8FAFC',
          }}
        >
          <button className="btn" onClick={onClose}>
            {isRu ? 'Отмена' : 'Cancel'}
          </button>
          <button className="btn btn-primary" onClick={handleSave}>
            {isRu ? 'Сохранить стиль' : 'Save Style'}
          </button>
        </div>
      </div>

      <EntityStyleModal
        request={markerModalReq?.req ?? null}
        uiLang={uiLang}
        currentThemeId={initialTheme?.id || ''}
        allCustomThemes={allCustomThemes}
        onClose={() => setMarkerModalReq(null)}
        onSaveMarker={(def) => {
          setCustomMarkers((prev) =>
            prev.some((x) => x.id === def.id) ? prev.map((x) => (x.id === def.id ? def : x)) : [...prev, def]
          );
          if (markerModalReq?.swatchIdx !== undefined) {
            const sIdx = markerModalReq.swatchIdx;
            setPalette((prev) =>
              prev.map((p, i) =>
                i === sIdx ? { ...p, markerStyle: def.baseStyle, customMarkerId: def.id } : p
              )
            );
          } else {
            setMarkerStyle(def.baseStyle);
            setActiveCustomMarkerId(def.id);
            setPalette((prev) =>
              prev.map((p) => ({ ...p, markerStyle: def.baseStyle, customMarkerId: def.id }))
            );
          }
        }}
        onDeleteMarker={(delId) => {
          setCustomMarkers((prev) => prev.filter((x) => x.id !== delId));
          if (activeCustomMarkerId === delId) setActiveCustomMarkerId(undefined);
          setPalette((prev) =>
            prev.map((p) => (p.customMarkerId === delId ? { ...p, customMarkerId: undefined } : p))
          );
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDialog)}
        title={confirmDialog?.title || ''}
        message={confirmDialog?.message}
        confirmLabel={isRu ? 'Удалить' : 'Delete'}
        cancelLabel={isRu ? 'Отмена' : 'Cancel'}
        onConfirm={() => confirmDialog?.onConfirm()}
        onCancel={() => setConfirmDialog(null)}
      />
    </div>
  );
};
