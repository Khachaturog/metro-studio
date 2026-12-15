import React from 'react';
import { History, X } from 'lucide-react';
import { UiLang } from '../utils/i18n';

export const APP_VERSION = '0.9.0';

interface ChangelogEntry {
  version: string;
  date: string;
  titleRu: string;
  titleEn: string;
  itemsRu: string[];
  itemsEn: string[];
}

const CHANGELOG: ChangelogEntry[] = [
  {
    version: '0.9.0',
    date: '2026-12-15',
    titleRu: 'Публикация, шаринг ссылок и полировка редактора',
    titleEn: 'Public launch, shareable links & editor polish',
    itemsRu: [
      'Публикация на khachatur.ru/metro/ и Storybook на khachatur.ru/metro/storybook/ с полным SEO (Open Graph, JSON-LD, sitemap).',
      'Шаринг схем по короткой ссылке (?share=...) с сохранением кастомных стилей через собственный API.',
      'Сброс пароля по ссылке, подтверждение пароля при регистрации и страница истории версий (Changelog).',
      'Увеличенные тач-зоны дропдаунов (36px), портальный рендер без обрезания, улучшенный автолейаут прямых участков линии.',
    ],
    itemsEn: [
      'Published to khachatur.ru/metro/ and Storybook at khachatur.ru/metro/storybook/ with full SEO (Open Graph, JSON-LD, sitemap).',
      'Shareable short links (?share=...) preserving custom styles via dedicated API.',
      'Password reset link flow, password confirmation on sign up, and Changelog view.',
      '36px dropdown touch targets, portal rendering without clipping, and straight-segment line auto-layout.',
    ],
  },
  {
    version: '0.8.0',
    date: '2026-12-14',
    titleRu: 'Локальные и кросс-стилевые дизайн-системы',
    titleEn: 'Local & cross-style design systems',
    itemsRu: [
      'Единый редактор сущностей: типы линий, SVG-значки, маркеры станций и статусы с живым CSS-превью и пресетами.',
      'Кросс-стилевой доступ к «Моим» сущностям из других пользовательских стилей прямо в дропдаунах.',
      'Толщина линий в процентах (50%–200%), 13 языков интерфейса и минимальный кегль 12px.',
    ],
    itemsEn: [
      'Unified entity editor for line types, SVG badges, station markers, and statuses with live CSS preview.',
      'Cross-style access to custom entities created in other styles directly in dropdowns.',
      'Percentage line width (50%–200%), 13 UI languages, and 12px minimum UI typography.',
    ],
  },
  {
    version: '0.7.0',
    date: '2026-12-13',
    titleRu: 'Векторный редактор кривых Безье и библиотека SVG',
    titleEn: 'Bezier vector editor & SVG landmark library',
    itemsRu: [
      'Полноценное перо с кривыми Безье (гантели, Alt для асимметрии, corner radius 0–99px, выравнивание точек).',
      'Библиотека SVG-объектов (Комьюнити + Мои SVG) с зумом до 2000% к курсору и панорамированием.',
      'Мультивыделение, выравнивание как в Figma, сдвиг стрелками (Shift ×10) и двусторонняя синхронизация CSS.',
    ],
    itemsEn: [
      'Full cubic Bezier pen tool (handles, Alt break symmetry, 0–99px corner radius, multi-vertex alignment).',
      'Community & personal SVG landmark library with up to 2000% cursor-centered zoom and drag-pan.',
      'Multi-selection alignment, arrow-key nudging (Shift ×10), and two-way live CSS sync.',
    ],
  },
  {
    version: '0.5.0',
    date: '2026-12-11',
    titleRu: 'Личный кабинет, история версий и стиль Moscow (2026)',
    titleEn: 'Personal account, version history & Moscow (2026) style',
    itemsRu: [
      'Авторизация, автосохранение, до 5 снимков версий на проект и привязка стиля к сохранённой карте.',
      'Актуальный стиль Moscow (2026) с градиентными и пунктирными пересадками, МЦК и МЦД D1–D4 (441 станция).',
      '5 раскладок: Классическая, Топографическая (с координатной сеткой), Криволинейная, Октолинейная и Концентрическая.',
    ],
    itemsEn: [
      'Account storage, autosave, up to 5 version snapshots per project, and style binding.',
      'Authentic Moscow (2026) style with gradient/dashed interchanges, MCC, and MCD D1–D4 (441 stations).',
      '5 layouts: Classic, Topographic (geo grid), Organic, Octolinear, and Concentric.',
    ],
  },
  {
    version: '0.1.0',
    date: '2026-12-08',
    titleRu: 'Базовый конструктор и база 20+ городов мира',
    titleEn: 'Core map constructor & 20+ world cities dataset',
    itemsRu: [
      'Официальные данные по метрополитенам России, СНГ и мира (координаты, годы открытия, пассажиропоток, источники).',
      'Интерактивный SVG-холст с компасом поворота подписей 360°, пересадками и экспортом в SVG / PNG 2× / JSON.',
    ],
    itemsEn: [
      'Official transit datasets for 20+ cities across Russia, CIS, and the world.',
      'Interactive SVG canvas with 360° label dial, transfers, and SVG / PNG 2× / JSON export.',
    ],
  },
];

interface ChangelogModalProps {
  open: boolean;
  uiLang: UiLang;
  onClose: () => void;
}

export const ChangelogModal: React.FC<ChangelogModalProps> = ({ open, uiLang, onClose }) => {
  if (!open) return null;
  const isRu = uiLang === 'ru';

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.52)',
        backdropFilter: 'blur(4px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(640px, 94vw)',
          maxHeight: '84vh',
          background: 'var(--ui-panel)',
          borderRadius: 16,
          border: '1px solid var(--ui-border)',
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.24)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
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
              <History size={15} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--ui-text)' }}>
                {isRu ? 'История изменений' : 'Changelog'}
              </div>
            </div>
          </div>
          <button
            className="btn btn-icon"
            style={{ width: 36, height: 36 }}
            onClick={onClose}
            title={isRu ? 'Закрыть' : 'Close'}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '20px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
          {CHANGELOG.map((entry, idx) => (
            <div
              key={entry.version}
              style={{
                paddingBottom: idx < CHANGELOG.length - 1 ? 20 : 0,
                borderBottom: idx < CHANGELOG.length - 1 ? '1px solid #F1F5F9' : undefined,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    padding: '2px 9px',
                    borderRadius: 999,
                    background: idx === 0 ? 'var(--ui-accent-soft)' : 'var(--ui-panel-subtle)',
                    color: idx === 0 ? '#E42313' : '#334155',
                  }}
                >
                  v{entry.version}
                </span>
                <span style={{ fontSize: 12, color: '#94A3B8' }}>{entry.date}</span>
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ui-text)' }}>
                {isRu ? entry.titleRu : entry.titleEn}
              </div>
              <ul
                style={{
                  margin: 0,
                  padding: 0,
                  listStyle: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                {(isRu ? entry.itemsRu : entry.itemsEn).map((line, li) => (
                  <li
                    key={li}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 8,
                      fontSize: 12,
                      lineHeight: 1.5,
                      color: 'var(--ui-text-muted)',
                    }}
                  >
                    <span
                      style={{
                        width: 4,
                        height: 4,
                        borderRadius: 999,
                        background: '#94A3B8',
                        flexShrink: 0,
                        marginTop: 7,
                      }}
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
