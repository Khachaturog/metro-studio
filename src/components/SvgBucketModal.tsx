import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Globe,
  Layers,
  Lock,
  Minus,
  Plus,
  Trash2,
  Upload,
  User,
  X,
  ZoomIn,
} from 'lucide-react';
import { SvgBucketAsset } from '../types/metro';
import { UiLang } from '../utils/i18n';

interface SvgBucketModalProps {
  open: boolean;
  uiLang: UiLang;
  userEmail: string | null;
  authorLabel?: string;
  builtinAssets: SvgBucketAsset[];
  userAssets: SvgBucketAsset[];
  onClose: () => void;
  onRequestAuth: () => void;
  onAddUserSvg: (data: {
    name: string;
    category: string;
    svg: string;
    publishToCommunity: boolean;
  }) => void;
  onDeleteUserAsset: (assetId: string) => void;
  onInsertToMap: (asset: SvgBucketAsset) => void;
}

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect x="8" y="18" width="48" height="36" rx="6" fill="#E2E8F0" stroke="#475569" stroke-width="3"/>
  <path d="M16 18 L32 8 L48 18" fill="#CBD5E1" stroke="#475569" stroke-width="3" stroke-linejoin="round"/>
  <rect x="26" y="34" width="12" height="20" rx="2" fill="#475569"/>
</svg>`;

export const SvgBucketModal: React.FC<SvgBucketModalProps> = ({
  open,
  uiLang,
  userEmail,
  authorLabel,
  builtinAssets,
  userAssets,
  onClose,
  onRequestAuth,
  onAddUserSvg,
  onDeleteUserAsset,
  onInsertToMap,
}) => {
  const isRu = uiLang === 'ru';
  const [tab, setTab] = useState<'community' | 'mine'>('community');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [previewAsset, setPreviewAsset] = useState<SvgBucketAsset | null>(null);
  const [previewZoom, setPreviewZoom] = useState(1.5);
  const [previewPan, setPreviewPan] = useState({ x: 0, y: 0 });
  const [panDrag, setPanDrag] = useState<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Clean unified right-drawer creation form (same pattern as CustomStyleModal)
  const [draftName, setDraftName] = useState('');
  const [draftCategory, setDraftCategory] = useState(isRu ? 'Объект' : 'Landmark');
  const [draftSvg, setDraftSvg] = useState(SAMPLE_SVG);
  const [publishCommunity, setPublishCommunity] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const communityAll = useMemo(() => {
    const built = builtinAssets.map((a) => ({
      ...a,
      city: a.city || 'Москва',
      authorName: a.authorName || 'Metro Studio',
      community: true,
    }));
    const userComm = userAssets.filter((a) => a.community);
    return [...userComm, ...built];
  }, [builtinAssets, userAssets]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const a of communityAll) {
      set.add(a.city || a.category || (isRu ? 'Другое' : 'Other'));
    }
    return Array.from(set);
  }, [communityAll, isRu]);

  if (!open) return null;

  const myAssets = userEmail ? userAssets.filter((a) => a.ownerEmail === userEmail) : [];

  const shownList =
    tab === 'community'
      ? categoryFilter === 'all'
        ? communityAll
        : communityAll.filter((a) => (a.city || a.category) === categoryFilter)
      : myAssets;

  const handleFilePick = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      if (text.includes('<svg')) {
        setDraftSvg(text);
        if (!draftName.trim()) {
          setDraftName(file.name.replace(/\.svg$/i, ''));
        }
      }
    };
    reader.readAsText(file);
  };

  const handleSaveDraft = () => {
    if (!draftSvg.trim().includes('<svg')) return;
    onAddUserSvg({
      name: draftName.trim() || (isRu ? 'Мой SVG' : 'My SVG'),
      category: draftCategory.trim() || (isRu ? 'Объект' : 'Object'),
      svg: draftSvg.trim(),
      publishToCommunity: publishCommunity,
    });
    setDraftName('');
    setDraftSvg(SAMPLE_SVG);
    setPublishCommunity(false);
    setDrawerOpen(false);
    setTab(publishCommunity ? 'community' : 'mine');
  };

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
        zIndex: 120,
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--ui-panel)',
          borderRadius: 14,
          width: 'min(1080px, 94vw)',
          height: 'min(760px, 90vh)',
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
            borderBottom: '1px solid var(--ui-border)',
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
              <Layers size={15} />
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ui-text)' }}>
                {isRu ? 'Библиотека SVG' : 'SVG Library'}
              </div>
              <div style={{ fontSize: 12, color: 'var(--ui-text-muted)' }}>
                {isRu
                  ? 'Объекты комьюнити и ваши сохранённые SVG'
                  : 'Community landmarks & your personal SVG library'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {userEmail ? (
              <button
                className="btn btn-primary"
                style={{ height: 36, fontSize: 12, padding: '0 14px' }}
                onClick={() => setDrawerOpen((v) => !v)}
              >
                <Plus size={14} /> {isRu ? 'Добавить' : 'Add'}
              </button>
            ) : (
              <button
                className="btn btn-primary"
                style={{ height: 36, fontSize: 12, padding: '0 14px' }}
                onClick={() => {
                  onClose();
                  onRequestAuth();
                }}
              >
                <Lock size={14} /> {isRu ? 'Войти, чтобы добавить' : 'Sign in to add'}
              </button>
            )}
            <button className="btn btn-icon" style={{ width: 36, height: 36 }} onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Tabs Row: Community & My SVGs, with Category Tags on a clean second row below */}
        <div
          style={{
            padding: '10px 20px',
            borderBottom: '1px solid var(--ui-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            background: 'var(--ui-panel-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              className={`chip ${tab === 'community' ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              onClick={() => setTab('community')}
            >
              <Globe size={12} />{' '}
              {isRu ? `Комьюнити (${communityAll.length})` : `Community (${communityAll.length})`}
            </button>
            <button
              className={`chip ${tab === 'mine' ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              onClick={() => setTab('mine')}
            >
              <User size={12} />{' '}
              {isRu ? `Мои SVG (${myAssets.length})` : `My SVGs (${myAssets.length})`}
            </button>
          </div>

          {tab === 'community' && categories.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <button
                className={`chip ${categoryFilter === 'all' ? 'active' : ''}`}
                style={{ fontSize: 12, padding: '3px 9px' }}
                onClick={() => setCategoryFilter('all')}
              >
                {isRu ? 'Все' : 'All'}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  className={`chip ${categoryFilter === cat ? 'active' : ''}`}
                  style={{ fontSize: 12, padding: '3px 9px' }}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Main 2-column Body: Grid + Optional Right Add Drawer */}
        <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          <div style={{ flex: 1, padding: 18, overflowY: 'auto' }}>
            {tab === 'mine' && !userEmail ? (
              <div style={{ textAlign: 'center', padding: '56px 20px', color: 'var(--ui-text-muted)', fontSize: 13 }}>
                <p style={{ marginBottom: 12 }}>
                  {isRu
                    ? 'Войдите в личный кабинет, чтобы загружать и хранить свои SVG.'
                    : 'Sign in to upload and manage your own SVGs.'}
                </p>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    onClose();
                    onRequestAuth();
                  }}
                >
                  <Lock size={13} /> {isRu ? 'Войти' : 'Sign in'}
                </button>
              </div>
            ) : shownList.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '56px 20px', color: 'var(--ui-text-muted)', fontSize: 13 }}>
                {isRu ? 'Пока нет сохранённых SVG' : 'No SVGs yet'}
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
                  gap: 12,
                }}
              >
                {shownList.map((asset) => {
                  const canDelete = !asset.builtin && Boolean(userEmail) && asset.ownerEmail === userEmail;
                  const isHov = hoveredCardId === asset.id;
                  return (
                    <div
                      key={asset.id}
                      style={{
                        border: '1px solid var(--ui-border)',
                        borderRadius: 10,
                        padding: 10,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        background: 'var(--ui-panel)',
                      }}
                      onMouseEnter={() => setHoveredCardId(asset.id)}
                      onMouseLeave={() => setHoveredCardId((id) => (id === asset.id ? null : id))}
                    >
                      <div
                        style={{
                          height: 84,
                          borderRadius: 8,
                          background: 'var(--ui-panel-subtle)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: 8,
                          position: 'relative',
                          cursor: 'zoom-in',
                        }}
                        onClick={() => {
                          setPreviewAsset(asset);
                          setPreviewZoom(1.5);
                          setPreviewPan({ x: 0, y: 0 });
                        }}
                      >
                        <img
                          src={`data:image/svg+xml;utf8,${encodeURIComponent(asset.svg)}`}
                          alt={asset.name}
                          style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                        />
                        {isHov && (
                          <div
                            style={{
                              position: 'absolute',
                              inset: 0,
                              borderRadius: 8,
                              background: 'rgba(15, 23, 42, 0.22)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              pointerEvents: 'none',
                            }}
                          >
                            <span
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: 999,
                                background: 'var(--ui-panel)',
                                color: 'var(--ui-text)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: '0 4px 12px rgba(0,0,0,0.18)',
                              }}
                            >
                              <ZoomIn size={15} />
                            </span>
                          </div>
                        )}
                        {canDelete && (
                          <button
                            className="icon-mini-btn"
                            title={isRu ? 'Удалить' : 'Delete'}
                            style={{
                              position: 'absolute',
                              top: 4,
                              right: 4,
                              background: 'var(--ui-panel)',
                              color: '#DC2626',
                              zIndex: 2,
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteUserAsset(asset.id);
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>

                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: 'var(--ui-text)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={asset.name}
                      >
                        {asset.name}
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
                        {isRu ? 'Автор' : 'Author'}:{' '}
                        <strong style={{ color: 'var(--ui-text)', fontWeight: 600 }}>
                          {asset.authorName || (asset.builtin ? 'Metro Studio' : asset.ownerEmail?.split('@')[0] || 'User')}
                        </strong>
                      </div>

                      {(asset.city || asset.category) && (
                        <div>
                          <span
                            style={{
                              display: 'inline-block',
                              background: 'var(--ui-panel-subtle)',
                              color: 'var(--ui-text-muted)',
                              borderRadius: 5,
                              padding: '2px 7px',
                              fontSize: 12,
                              fontWeight: 600,
                            }}
                          >
                            {asset.city || asset.category}
                          </span>
                        </div>
                      )}

                      <button
                        className="btn btn-primary"
                        style={{ height: 28, fontSize: 12, justifyContent: 'center', marginTop: 'auto' }}
                        onClick={() => {
                          onInsertToMap(asset);
                          onClose();
                        }}
                      >
                        <Plus size={12} /> {isRu ? 'На карту' : 'Add to map'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Unified Right Creation Drawer (matches CustomStyleModal pattern!) */}
          {drawerOpen && userEmail && (
            <div
              style={{
                width: 330,
                borderLeft: '1px solid var(--ui-border)',
                background: 'var(--ui-panel-subtle)',
                padding: 18,
                display: 'flex',
                flexDirection: 'column',
                gap: 11,
                flexShrink: 0,
                overflowY: 'auto',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <strong style={{ fontSize: 13, color: 'var(--ui-text)' }}>
                  {isRu ? 'Добавить SVG' : 'Add SVG'}
                </strong>
                <button className="icon-mini-btn" onClick={() => setDrawerOpen(false)}>
                  <X size={14} />
                </button>
              </div>

              <div
                style={{
                  height: 84,
                  borderRadius: 8,
                  background: 'var(--ui-panel)',
                  border: '1px solid var(--ui-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 8,
                }}
              >
                {draftSvg.trim().includes('<svg') ? (
                  <img
                    src={`data:image/svg+xml;utf8,${encodeURIComponent(draftSvg)}`}
                    alt="Preview"
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                  />
                ) : (
                  <span style={{ fontSize: 12, color: '#94A3B8' }}>SVG preview</span>
                )}
              </div>

              <input
                ref={fileRef}
                type="file"
                accept=".svg,image/svg+xml"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFilePick(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                className="btn full-width"
                style={{ justifyContent: 'center', height: 30, fontSize: 12 }}
                onClick={() => fileRef.current?.click()}
              >
                <Upload size={13} /> {isRu ? 'Загрузить .svg файл' : 'Upload .svg file'}
              </button>

              <div className="field" style={{ marginBottom: 0 }}>
                <label className="field-label">{isRu ? 'Название' : 'Name'}</label>
                <input
                  className="text-input full-width"
                  value={draftName}
                  placeholder={isRu ? 'Например: Вокзал / Мост' : 'e.g. Station / Bridge'}
                  onChange={(e) => setDraftName(e.target.value)}
                />
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label className="field-label">{isRu ? 'Категория / Город' : 'Category / City'}</label>
                <input
                  className="text-input full-width"
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value)}
                />
              </div>

              <div className="field" style={{ flex: 1, display: 'flex', flexDirection: 'column', marginBottom: 0 }}>
                <label className="field-label">SVG</label>
                <textarea
                  className="code-textarea"
                  style={{ flex: 1, minHeight: 110 }}
                  value={draftSvg}
                  onChange={(e) => setDraftSvg(e.target.value)}
                />
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  fontSize: 12,
                  color: 'var(--ui-text)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={publishCommunity}
                  onChange={(e) => setPublishCommunity(e.target.checked)}
                />
                <span>{isRu ? 'Опубликовать в комьюнити' : 'Publish to community'}</span>
              </label>

              {publishCommunity && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 6,
                    fontSize: 12,
                    color: '#B45309',
                    background: '#FFFBEB',
                    border: '1px solid #FDE68A',
                    borderRadius: 8,
                    padding: '6px 8px',
                    lineHeight: 1.35,
                  }}
                >
                  <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>
                    {isRu
                      ? `Автор: ${authorLabel || userEmail.split('@')[0]}. Изображение не должно нарушать правила сайта, иначе аккаунт будет заблокирован.`
                      : `Author: ${authorLabel || userEmail.split('@')[0]}. Must follow site rules or account will be banned.`}
                  </span>
                </div>
              )}

              <button
                type="button"
                className="btn btn-primary full-width"
                style={{ justifyContent: 'center' }}
                disabled={!draftSvg.trim().includes('<svg')}
                onClick={handleSaveDraft}
              >
                {isRu ? 'Сохранить' : 'Save'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Detailed SVG Lightbox Preview with Zoom Controls */}
      {previewAsset && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setPreviewAsset(null);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.72)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 160,
            padding: 24,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--ui-panel)',
              borderRadius: 14,
              width: 'min(1080px, 94vw)',
              height: 'min(760px, 90vh)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 24px 64px rgba(0,0,0,0.38)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 20px',
                borderBottom: '1px solid var(--ui-border)',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ui-text)' }}>
                  {previewAsset.name}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ui-text-muted)' }}>
                  {previewAsset.authorName || (previewAsset.builtin ? 'Metro Studio' : 'User')}
                  {previewAsset.city || previewAsset.category
                    ? ` · ${previewAsset.city || previewAsset.category}`
                    : ''}
                </div>
              </div>
              <button
                className="btn btn-icon"
                style={{ width: 36, height: 36 }}
                onClick={() => setPreviewAsset(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div
              onWheel={(e) => {
                e.preventDefault();
                const rect = e.currentTarget.getBoundingClientRect();
                const mx = e.clientX - (rect.left + rect.width / 2);
                const my = e.clientY - (rect.top + rect.height / 2);
                const factor = e.deltaY < 0 ? 1.2 : 1 / 1.2;
                const nextZoom = Math.min(20, Math.max(0.5, +(previewZoom * factor).toFixed(3)));
                const ratio = nextZoom / previewZoom;
                setPreviewPan((p) => ({
                  x: mx - (mx - p.x) * ratio,
                  y: my - (my - p.y) * ratio,
                }));
                setPreviewZoom(nextZoom);
              }}
              onMouseDown={(e) => {
                if (e.button !== 0 && e.button !== 1) return;
                e.preventDefault();
                setPanDrag({
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: previewPan.x,
                  origY: previewPan.y,
                });
              }}
              onMouseMove={(e) => {
                if (!panDrag) return;
                setPreviewPan({
                  x: panDrag.origX + (e.clientX - panDrag.startX),
                  y: panDrag.origY + (e.clientY - panDrag.startY),
                });
              }}
              onMouseUp={() => setPanDrag(null)}
              onMouseLeave={() => setPanDrag(null)}
              style={{
                flex: 1,
                overflow: 'hidden',
                background:
                  'radial-gradient(#CBD5E1 1px, transparent 1px) 0 0 / 16px 16px, #F8FAFC',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: panDrag ? 'grabbing' : 'grab',
                userSelect: 'none',
                position: 'relative',
              }}
            >
              <img
                draggable={false}
                src={`data:image/svg+xml;utf8,${encodeURIComponent(previewAsset.svg)}`}
                alt={previewAsset.name}
                style={{
                  width: 180,
                  height: 180,
                  objectFit: 'contain',
                  transform: `translate(${previewPan.x}px, ${previewPan.y}px) scale(${previewZoom})`,
                  transformOrigin: 'center center',
                  transition: panDrag ? 'none' : 'transform 0.1s ease-out',
                  pointerEvents: 'none',
                }}
              />
            </div>

            <div
              style={{
                padding: '12px 20px',
                borderTop: '1px solid var(--ui-border)',
                background: 'var(--ui-panel)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-icon"
                  style={{ width: 36, height: 36 }}
                  onClick={() => {
                    const steps = [0.5, 0.75, 1, 1.5, 2, 3, 5, 8, 12, 16, 20];
                    const prev = [...steps].reverse().find((s) => s < previewZoom - 0.01);
                    setPreviewZoom(prev ?? 0.5);
                  }}
                >
                  <Minus size={15} />
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ height: 36, fontSize: 12.5, minWidth: 74, justifyContent: 'center' }}
                  onClick={() => {
                    setPreviewZoom(1);
                    setPreviewPan({ x: 0, y: 0 });
                  }}
                >
                  {Math.round(previewZoom * 100)}%
                </button>
                <button
                  type="button"
                  className="btn btn-icon"
                  style={{ width: 36, height: 36 }}
                  onClick={() => {
                    const steps = [0.5, 0.75, 1, 1.5, 2, 3, 5, 8, 12, 16, 20];
                    const next = steps.find((s) => s > previewZoom + 0.01);
                    setPreviewZoom(next ?? 20);
                  }}
                >
                  <Plus size={15} />
                </button>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                style={{ height: 36, fontSize: 12.5, padding: '0 16px' }}
                onClick={() => {
                  onInsertToMap(previewAsset);
                  setPreviewAsset(null);
                  onClose();
                }}
              >
                <Plus size={14} /> {isRu ? 'Добавить на карту' : 'Add to map'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
