import React, { useEffect, useState } from 'react';
import { Palette, Trash2, X } from 'lucide-react';
import { LineType, StationStatus } from '../types/metro';
import {
  CustomBadgeDef,
  CustomLineTypeDef,
  CustomMarkerDef,
  CustomStationStatusDef,
  MetroTheme,
} from '../themes/themes';
import { UiLang } from '../utils/i18n';
import { DropdownSelect } from './DropdownSelect';
import {
  NATIVE_BADGE_PRESETS,
  NATIVE_LINE_TYPE_PRESETS,
  NATIVE_MARKER_PRESETS,
  NATIVE_STATUS_PRESETS,
} from '../data/stylePresets';
import { parseCssDeclarations, parseLineCss } from '../utils/cssStyle';
import { BadgePreview, LineTypePreview } from './CustomStyleModal';

export type EntityModalRequest =
  | {
      mode: 'line-type';
      editingId?: string;
      name: string;
      baseType: LineType;
      css: string;
      previewColor: string;
      lineWidth: number;
    }
  | {
      mode: 'badge';
      editingId?: string;
      name: string;
      svg: string;
      previewColor: string;
    }
  | {
      mode: 'marker';
      editingId?: string;
      name: string;
      baseStyle: MetroTheme['stationMarkerStyle'];
      css: string;
      previewColor: string;
    }
  | {
      mode: 'status';
      editingId?: string;
      name: string;
      baseStatus: StationStatus;
      css: string;
      previewColor: string;
    };

interface EntityStyleModalProps {
  request: EntityModalRequest | null;
  uiLang: UiLang;
  currentThemeId: string;
  allCustomThemes: MetroTheme[];
  onClose: () => void;
  onSaveLineType?: (def: CustomLineTypeDef) => void;
  onDeleteLineType?: (id: string) => void;
  onSaveBadge?: (def: CustomBadgeDef) => void;
  onDeleteBadge?: (id: string) => void;
  onSaveMarker?: (def: CustomMarkerDef) => void;
  onDeleteMarker?: (id: string) => void;
  onSaveStatus?: (def: CustomStationStatusDef) => void;
  onDeleteStatus?: (id: string) => void;
}

const normCode = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

export const StatusCssPreview: React.FC<{
  baseStatus: StationStatus;
  color?: string;
  customCss?: string;
}> = ({ baseStatus, color = '#14181F', customCss }) => {
  const styleObj = parseCssDeclarations(customCss);
  const isDashed = baseStatus === 'construction';
  const isClosed = baseStatus === 'closed';
  return (
    <svg width="28" height="16" viewBox="0 0 28 16">
      <line
        x1="2"
        y1="8"
        x2="26"
        y2="8"
        stroke={color}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeDasharray={isDashed ? '4 3' : undefined}
        opacity={isClosed ? 0.45 : 1}
        style={styleObj}
      />
      <circle
        cx="14"
        cy="8"
        r="3.8"
        fill="#FFFFFF"
        stroke={color}
        strokeWidth="2"
        strokeDasharray={isDashed ? '2 1.5' : undefined}
        opacity={isClosed ? 0.45 : 1}
        style={styleObj}
      />
    </svg>
  );
};

export const MarkerCssPreview: React.FC<{
  kind: MetroTheme['stationMarkerStyle'];
  color?: string;
  customCss?: string;
}> = ({ kind, color = '#14181F', customCss }) => {
  const styleObj = parseCssDeclarations(customCss);
  return (
    <svg width="28" height="16" viewBox="0 0 28 16" style={{ color }}>
      <line x1="1" y1="8" x2="27" y2="8" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
      {kind === 'minimal-dot' && (
        <circle
          cx="14"
          cy="8"
          r="3.8"
          fill="#FFFFFF"
          stroke={color}
          strokeWidth={2}
          style={styleObj}
        />
      )}
      {kind === 'tokyo-pill' && (
        <rect
          x="10.5"
          y="4.5"
          width="7"
          height="7"
          rx="2"
          fill="#FFFFFF"
          stroke={color}
          strokeWidth={1.8}
          style={styleObj}
        />
      )}
      {kind === 'moscow-tick' && (
        <line
          x1="14"
          y1="8"
          x2="14"
          y2="2"
          stroke={color}
          strokeWidth={3.2}
          style={styleObj}
        />
      )}
      {kind === 'london-tick' && (
        <line
          x1="14"
          y1="8"
          x2="14"
          y2="1.5"
          stroke={color}
          strokeWidth={2.6}
          strokeLinecap="round"
          style={styleObj}
        />
      )}
    </svg>
  );
};

export const EntityStyleModal: React.FC<EntityStyleModalProps> = ({
  request,
  uiLang,
  currentThemeId,
  allCustomThemes,
  onClose,
  onSaveLineType,
  onDeleteLineType,
  onSaveBadge,
  onDeleteBadge,
  onSaveMarker,
  onDeleteMarker,
  onSaveStatus,
  onDeleteStatus,
}) => {
  const isRu = uiLang === 'ru';
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [baseLineType, setBaseLineType] = useState<LineType>('metro');
  const [baseMarkerStyle, setBaseMarkerStyle] =
    useState<MetroTheme['stationMarkerStyle']>('minimal-dot');
  const [baseStatus, setBaseStatus] = useState<StationStatus>('active');
  const [previewColor, setPreviewColor] = useState('#E42313');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!request) return;
    setName(request.name);
    setPreviewColor(request.previewColor || '#E42313');
    setConfirmDelete(false);
    if (request.mode === 'line-type') {
      setCode(request.css);
      setBaseLineType(request.baseType);
    } else if (request.mode === 'badge') {
      setCode(request.svg);
    } else if (request.mode === 'marker') {
      setCode(request.css);
      setBaseMarkerStyle(request.baseStyle);
    } else {
      setCode(request.css);
      setBaseStatus(request.baseStatus);
    }
  }, [request]);

  if (!request) return null;

  const title =
    request.mode === 'line-type'
      ? request.editingId
        ? isRu ? 'Редактировать тип линии' : 'Edit Line Type'
        : isRu ? 'Новый тип линии' : 'New Line Type'
      : request.mode === 'badge'
      ? request.editingId
        ? isRu ? 'Редактировать значок' : 'Edit Badge'
        : isRu ? 'Новый значок' : 'New Badge'
      : request.mode === 'marker'
      ? request.editingId
        ? isRu ? 'Редактировать маркер станций' : 'Edit Station Marker'
        : isRu ? 'Новый маркер станций' : 'New Station Marker'
      : request.editingId
      ? isRu ? 'Редактировать статус' : 'Edit Status'
      : isRu ? 'Новый статус' : 'New Status';

  const isUnchangedNativePreset = (() => {
    if (request.editingId) return false;
    const curNorm = normCode(code);
    if (request.mode === 'line-type') {
      return NATIVE_LINE_TYPE_PRESETS.some(
        (pr) => normCode(pr.makeCss(request.previewColor, request.lineWidth)) === curNorm
      );
    }
    if (request.mode === 'badge') {
      return NATIVE_BADGE_PRESETS.some(
        (pr) => normCode(pr.makeSvg(request.previewColor)) === curNorm
      );
    }
    if (request.mode === 'marker') {
      return NATIVE_MARKER_PRESETS.some((pr) => normCode(pr.makeCss()) === curNorm);
    }
    return NATIVE_STATUS_PRESETS.some((pr) => normCode(pr.makeCss()) === curNorm);
  })();

  const handleSave = () => {
    if (isUnchangedNativePreset) return;
    if (request.mode === 'line-type') {
      onSaveLineType?.({
        id: request.editingId || `clt-${Date.now()}`,
        name: name.trim() || (isRu ? 'Мой тип' : 'Custom Type'),
        baseType: baseLineType,
        css: code,
      });
    } else if (request.mode === 'badge') {
      onSaveBadge?.({
        id: request.editingId || `cb-${Date.now()}`,
        name: name.trim() || (isRu ? 'Мой значок' : 'Custom Badge'),
        svg: code,
      });
    } else if (request.mode === 'marker') {
      onSaveMarker?.({
        id: request.editingId || `cm-${Date.now()}`,
        name: name.trim() || (isRu ? 'Мой маркер' : 'Custom Marker'),
        baseStyle: baseMarkerStyle,
        css: code,
      });
    } else {
      onSaveStatus?.({
        id: request.editingId || `cs-${Date.now()}`,
        name: name.trim() || (isRu ? 'Мой статус' : 'Custom Status'),
        baseStatus,
        css: code,
      });
    }
    onClose();
  };

  const handleDelete = () => {
    if (!request.editingId) return;
    if (request.mode === 'line-type') onDeleteLineType?.(request.editingId);
    else if (request.mode === 'badge') onDeleteBadge?.(request.editingId);
    else if (request.mode === 'marker') onDeleteMarker?.(request.editingId);
    else onDeleteStatus?.(request.editingId);
    onClose();
  };

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.56)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 170,
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--ui-panel)',
          borderRadius: 14,
          width: 'min(520px, 94vw)',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.3)',
        }}
      >
        {/* Header */}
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
              <Palette size={14} />
            </div>
            <strong style={{ fontSize: 14, color: 'var(--ui-text)' }}>{title}</strong>
          </div>
          <button className="btn btn-icon" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: 18, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Live Preview with interactive preview color picker (line-type & marker inherit color from line palette!) */}
          <div
            style={{
              height: 82,
              borderRadius: 10,
              background: 'var(--ui-panel-subtle)',
              border: '1px solid var(--ui-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
            }}
          >
            {(request.mode === 'line-type' || request.mode === 'marker') && (
              <label
                title={isRu ? 'Тестовый цвет превью (в стиле не сохраняется)' : 'Preview color'}
                style={{
                  position: 'absolute',
                  top: 8,
                  right: 8,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 12,
                  color: 'var(--ui-text-muted)',
                  cursor: 'pointer',
                  background: 'var(--ui-panel)',
                  border: '1px solid var(--ui-border)',
                  borderRadius: 6,
                  padding: '2px 6px',
                }}
              >
                <span
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 3,
                    background: previewColor,
                    border: '1px solid rgba(0,0,0,0.15)',
                  }}
                />
                <span>{isRu ? 'Превью' : 'Preview'}</span>
                <input
                  type="color"
                  value={previewColor}
                  onChange={(e) => setPreviewColor(e.target.value)}
                  style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
                />
              </label>
            )}

            {request.mode === 'line-type' && (() => {
              const parsed = parseLineCss(code);
              const hasInner =
                baseLineType === 'mck' || baseLineType === 'mcd' || Boolean(parsed.innerStripeStroke);
              return (
                <svg width="280" height="32" viewBox="0 0 280 32" style={{ color: previewColor }}>
                  <line
                    x1="16"
                    y1="16"
                    x2="264"
                    y2="16"
                    stroke={previewColor}
                    strokeWidth={request.lineWidth}
                    strokeLinecap="round"
                    style={parsed.style}
                  />
                  {hasInner && (
                    <line
                      x1="16"
                      y1="16"
                      x2="264"
                      y2="16"
                      stroke={parsed.innerStripeStroke || '#FFFFFF'}
                      strokeWidth={parsed.innerStripeWidth ?? Math.max(2, request.lineWidth * 0.34)}
                      strokeLinecap="round"
                    />
                  )}
                </svg>
              );
            })()}

            {request.mode === 'badge' && (
              <img
                src={`data:image/svg+xml;utf8,${encodeURIComponent(
                  code.replace(/currentColor/gi, previewColor)
                )}`}
                alt="Badge preview"
                style={{ width: 46, height: 46, objectFit: 'contain' }}
              />
            )}

            {request.mode === 'marker' && (() => {
              const styleObj = parseCssDeclarations(code);
              return (
                <svg width="260" height="44" viewBox="0 0 260 44" style={{ color: previewColor }}>
                  <line
                    x1="20"
                    y1="22"
                    x2="240"
                    y2="22"
                    stroke={previewColor}
                    strokeWidth={7}
                    strokeLinecap="round"
                  />
                  {baseMarkerStyle === 'minimal-dot' && (
                    <circle
                      cx="130"
                      cy="22"
                      r={6}
                      fill="#FFFFFF"
                      stroke={previewColor}
                      strokeWidth={2.5}
                      style={styleObj}
                    />
                  )}
                  {baseMarkerStyle === 'tokyo-pill' && (
                    <rect
                      x="122"
                      y="14"
                      width="16"
                      height="16"
                      rx="4"
                      fill="#FFFFFF"
                      stroke={previewColor}
                      strokeWidth={2.4}
                      style={styleObj}
                    />
                  )}
                  {baseMarkerStyle === 'moscow-tick' && (
                    <line
                      x1="130"
                      y1="22"
                      x2="130"
                      y2="8"
                      stroke={previewColor}
                      strokeWidth={4}
                      style={styleObj}
                    />
                  )}
                  {baseMarkerStyle === 'london-tick' && (
                    <line
                      x1="130"
                      y1="22"
                      x2="130"
                      y2="8"
                      stroke={previewColor}
                      strokeWidth={3.5}
                      strokeLinecap="round"
                      style={styleObj}
                    />
                  )}
                </svg>
              );
            })()}
            {request.mode === 'status' && (() => {
              const styleObj = parseCssDeclarations(code);
              const isDashed = baseStatus === 'construction';
              const isClosed = baseStatus === 'closed';
              return (
                <svg width="260" height="44" viewBox="0 0 260 44">
                  <line
                    x1="20"
                    y1="22"
                    x2="240"
                    y2="22"
                    stroke={previewColor}
                    strokeWidth={7}
                    strokeLinecap="round"
                    strokeDasharray={isDashed ? '8 6' : undefined}
                    opacity={isClosed ? 0.45 : 1}
                    style={styleObj}
                  />
                  <circle
                    cx="130"
                    cy="22"
                    r={6.5}
                    fill="#FFFFFF"
                    stroke={previewColor}
                    strokeWidth={2.8}
                    strokeDasharray={isDashed ? '3 2' : undefined}
                    opacity={isClosed ? 0.45 : 1}
                    style={styleObj}
                  />
                </svg>
              );
            })()}
          </div>

          <div style={{ fontSize: 12, color: 'var(--ui-text-muted)', lineHeight: 1.4 }}>
            {isRu
              ? 'Цвет всегда берётся от линии из палитры — здесь настраивается только форма и образ.'
              : 'Color is always inherited from the line palette — define shape/style only.'}
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label className="field-label">{isRu ? 'Название' : 'Name'}</label>
            <input
              className="text-input full-width"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          {/* Preset + Cross-Style Library Selector */}
          {request.mode === 'line-type' && (() => {
            const curNorm = normCode(code);
            const presets = NATIVE_LINE_TYPE_PRESETS.map((pr) => ({
              value: `preset:${pr.id}`,
              label: pr.name,
              baseType: pr.baseType,
              css: pr.makeCss(request.previewColor, request.lineWidth),
            }));
            const crossGroups = allCustomThemes
              .filter((ct) => ct.id !== currentThemeId && (ct.customLineTypes?.length || 0) > 0)
              .map((ct) => ({
                label: `★ ${ct.name}`,
                items: (ct.customLineTypes || []).map((lt) => ({
                  value: `theme:${ct.id}:${lt.id}`,
                  label: lt.name,
                  baseType: lt.baseType,
                  css: lt.css,
                })),
              }));
            const all = [...presets, ...crossGroups.flatMap((g) => g.items)];
            const matched = all.find((it) => normCode(it.css) === curNorm);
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
                      options: presets.map((pr) => ({
                        value: pr.value,
                        label: pr.label,
                        preview: <LineTypePreview kind={pr.baseType} color={request.previewColor} customCss={pr.css} />,
                      })),
                    },
                    ...crossGroups.map((g) => ({
                      label: g.label,
                      options: g.items.map((it) => ({
                        value: it.value,
                        label: it.label,
                        preview: <LineTypePreview kind={it.baseType} color={request.previewColor} customCss={it.css} />,
                      })),
                    })),
                  ]}
                  onChange={(val) => {
                    const found = all.find((it) => it.value === val);
                    if (found) {
                      if (!request.editingId) setName(found.label);
                      setBaseLineType(found.baseType);
                      setCode(found.css);
                    }
                  }}
                />
              </div>
            );
          })()}

          {request.mode === 'badge' && (() => {
            const curNorm = normCode(code);
            const presets = NATIVE_BADGE_PRESETS.map((pr) => ({
              value: `preset:${pr.id}`,
              label: pr.name,
              svg: pr.makeSvg(request.previewColor),
            }));
            const crossGroups = allCustomThemes
              .filter((ct) => ct.id !== currentThemeId && (ct.customBadges?.length || 0) > 0)
              .map((ct) => ({
                label: `★ ${ct.name}`,
                items: (ct.customBadges || []).map((b) => ({
                  value: `theme:${ct.id}:${b.id}`,
                  label: b.name,
                  svg: b.svg,
                })),
              }));
            const all = [...presets, ...crossGroups.flatMap((g) => g.items)];
            const matched = all.find((it) => normCode(it.svg) === curNorm);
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
                      options: presets.map((pr) => ({
                        value: pr.value,
                        label: pr.label,
                        preview: <BadgePreview kind="circle" color={request.previewColor} customSvg={pr.svg} />,
                      })),
                    },
                    ...crossGroups.map((g) => ({
                      label: g.label,
                      options: g.items.map((it) => ({
                        value: it.value,
                        label: it.label,
                        preview: <BadgePreview kind="circle" color={request.previewColor} customSvg={it.svg} />,
                      })),
                    })),
                  ]}
                  onChange={(val) => {
                    const found = all.find((it) => it.value === val);
                    if (found) {
                      if (!request.editingId) setName(found.label);
                      setCode(found.svg);
                    }
                  }}
                />
              </div>
            );
          })()}

          {request.mode === 'marker' && (() => {
            const curNorm = normCode(code);
            const presets = NATIVE_MARKER_PRESETS.map((pr) => ({
              value: `preset:${pr.id}`,
              label: pr.name,
              baseStyle: pr.baseStyle,
              css: pr.makeCss(request.previewColor),
            }));
            const crossGroups = allCustomThemes
              .filter((ct) => ct.id !== currentThemeId && (ct.customMarkers?.length || 0) > 0)
              .map((ct) => ({
                label: `★ ${ct.name}`,
                items: (ct.customMarkers || []).map((m) => ({
                  value: `theme:${ct.id}:${m.id}`,
                  label: m.name,
                  baseStyle: m.baseStyle,
                  css: m.css,
                })),
              }));
            const all = [...presets, ...crossGroups.flatMap((g) => g.items)];
            const matched = all.find((it) => normCode(it.css) === curNorm);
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
                      options: presets.map((pr) => ({
                        value: pr.value,
                        label: pr.label,
                        preview: <MarkerCssPreview kind={pr.baseStyle} color={request.previewColor} customCss={pr.css} />,
                      })),
                    },
                    ...crossGroups.map((g) => ({
                      label: g.label,
                      options: g.items.map((it) => ({
                        value: it.value,
                        label: it.label,
                        preview: <MarkerCssPreview kind={it.baseStyle} color={request.previewColor} customCss={it.css} />,
                      })),
                    })),
                  ]}
                  onChange={(val) => {
                    const found = all.find((it) => it.value === val);
                    if (found) {
                      if (!request.editingId) setName(found.label);
                      setBaseMarkerStyle(found.baseStyle);
                      setCode(found.css);
                    }
                  }}
                />
              </div>
            );
          })()}

          {request.mode === 'status' && (() => {
            const curNorm = normCode(code);
            const presets = NATIVE_STATUS_PRESETS.map((pr) => ({
              value: `preset:${pr.id}`,
              label: pr.name,
              baseStatus: pr.baseStatus,
              css: pr.makeCss(),
            }));
            const crossGroups = allCustomThemes
              .filter((ct) => ct.id !== currentThemeId && (ct.customStationStatuses?.length || 0) > 0)
              .map((ct) => ({
                label: `★ ${ct.name}`,
                items: (ct.customStationStatuses || []).map((cs) => ({
                  value: `theme:${ct.id}:${cs.id}`,
                  label: cs.name,
                  baseStatus: cs.baseStatus,
                  css: cs.css || '',
                })),
              }));
            const all = [...presets, ...crossGroups.flatMap((g) => g.items)];
            const matched = all.find((it) => normCode(it.css) === curNorm);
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
                      options: presets.map((pr) => ({
                        value: pr.value,
                        label: pr.label,
                        preview: (
                          <StatusCssPreview
                            baseStatus={pr.baseStatus}
                            color={previewColor}
                            customCss={pr.css}
                          />
                        ),
                      })),
                    },
                    ...crossGroups.map((g) => ({
                      label: g.label,
                      options: g.items.map((it) => ({
                        value: it.value,
                        label: it.label,
                        preview: (
                          <StatusCssPreview
                            baseStatus={it.baseStatus}
                            color={previewColor}
                            customCss={it.css}
                          />
                        ),
                      })),
                    })),
                  ]}
                  onChange={(val) => {
                    const found = all.find((it) => it.value === val);
                    if (found) {
                      if (!request.editingId) setName(found.label);
                      setBaseStatus(found.baseStatus);
                      setCode(found.css);
                    }
                  }}
                />
              </div>
            );
          })()}

          <div className="field" style={{ marginBottom: 0 }}>
            <label className="field-label">{request.mode === 'badge' ? 'SVG' : 'CSS'}</label>
            <textarea
              className="code-textarea"
              style={{ minHeight: 150 }}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            {isUnchangedNativePreset && (
              <div style={{ fontSize: 12, color: 'var(--ui-text-muted)', marginTop: 6 }}>
                {isRu
                  ? 'Код совпадает со встроенным пресетом — измените код, чтобы создать свою сущность.'
                  : 'Code matches a built-in preset — edit the code to create a custom item.'}
              </div>
            )}
          </div>
        </div>

        {/* Footer with Delete Confirmation */}
        <div
          style={{
            padding: '12px 18px',
            borderTop: '1px solid var(--ui-border)',
            background: 'var(--ui-panel-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div>
            {request.editingId && (
              confirmDelete ? (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12, color: '#DC2626', fontWeight: 600 }}>
                    {isRu ? 'Удалить?' : 'Delete?'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ height: 28, fontSize: 12, padding: '0 10px' }}
                    onClick={handleDelete}
                  >
                    {isRu ? 'Да' : 'Yes'}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ height: 28, fontSize: 12, padding: '0 8px' }}
                    onClick={() => setConfirmDelete(false)}
                  >
                    {isRu ? 'Отмена' : 'Cancel'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ height: 30, fontSize: 12 }}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={13} /> {isRu ? 'Удалить' : 'Delete'}
                </button>
              )
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={onClose}>
              {isRu ? 'Отмена' : 'Cancel'}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={isUnchangedNativePreset}
              onClick={handleSave}
            >
              {isRu ? 'Сохранить' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
