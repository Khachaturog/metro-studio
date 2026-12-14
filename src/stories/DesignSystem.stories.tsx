import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { METRO_THEMES } from '../themes/themes';
import {
  NATIVE_BADGE_PRESETS,
  NATIVE_LINE_TYPE_PRESETS,
  NATIVE_MARKER_PRESETS,
} from '../data/stylePresets';
import { STATION_PICTOGRAMS } from '../data/stationPictograms';
import { LineBadge } from '../components/LineBadge';
import { BadgePreview, LineTypePreview } from '../components/CustomStyleModal';
import { MarkerCssPreview } from '../components/EntityStyleModal';

const meta: Meta = {
  title: 'Design System/Tokens & Themes',
  parameters: {
    layout: 'padded',
  },
};

export default meta;
type Story = StoryObj;

const UI_TOKENS = [
  { name: '--ui-bg', value: '#f4f5f7', desc: 'Фон рабочей области' },
  { name: '--ui-panel', value: '#ffffff', desc: 'Поверхность панелей и карточек' },
  { name: '--ui-panel-subtle', value: '#f8f9fb', desc: 'Вторичная поверхность / поля' },
  { name: '--ui-border', value: '#e2e6ec', desc: 'Линии разделителей и границ' },
  { name: '--ui-text', value: '#14181f', desc: 'Основной текст' },
  { name: '--ui-text-muted', value: '#647082', desc: 'Вторичный / вспомогательный текст' },
  { name: '--ui-accent', value: '#e42313', desc: 'Фирменный акцент (Московский транспорт)' },
  { name: '--ui-accent-soft', value: 'rgba(228, 35, 19, 0.1)', desc: 'Мягкая акцентная подложка' },
  { name: '--ui-hover', value: '#eef1f5', desc: 'Hover-состояние элементов' },
];

export const ColorTokens: Story = {
  name: 'UI Color Tokens',
  render: () => (
    <div style={{ maxWidth: 920 }}>
      <h2 style={{ fontSize: 20, marginBottom: 16 }}>Цветовые токены интерфейса</h2>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
          gap: 12,
        }}
      >
        {UI_TOKENS.map((token) => (
          <div
            key={token.name}
            style={{
              background: '#fff',
              border: '1px solid var(--ui-border)',
              borderRadius: 10,
              padding: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 8,
                background: token.value,
                border: '1px solid rgba(15, 23, 42, 0.12)',
                flexShrink: 0,
              }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: 'monospace', fontSize: 12.5, fontWeight: 700 }}>
                {token.name}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ui-text-muted)' }}>{token.value}</div>
              <div style={{ fontSize: 11.5, color: 'var(--ui-text)', marginTop: 2 }}>
                {token.desc}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  ),
};

export const Typography: Story = {
  name: 'Typography (Moscow Sans)',
  render: () => (
    <div style={{ maxWidth: 820, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <h2 style={{ fontSize: 20 }}>Типографика схемы и интерфейса</h2>
      {[
        { weight: 400, label: 'Moscow Sans Regular (400)', sample: 'Комсомольская · Komsomolskaya · 1 2 3 4 5' },
        { weight: 500, label: 'Moscow Sans Medium (500)', sample: 'Библиотека им. Ленина · Biblioteka im. Lenina' },
        { weight: 700, label: 'Moscow Sans Bold (700)', sample: 'Большая кольцевая линия · D1 D2 D3 D4' },
        { weight: 800, label: 'Moscow Sans ExtraBold (800)', sample: 'МОСКОВСКИЙ МЕТРОПОЛИТЕН 2026' },
      ].map((item) => (
        <div
          key={item.weight}
          style={{
            background: '#fff',
            border: '1px solid var(--ui-border)',
            borderRadius: 10,
            padding: '14px 16px',
          }}
        >
          <div style={{ fontSize: 11.5, color: 'var(--ui-text-muted)', marginBottom: 6 }}>
            {item.label}
          </div>
          <div
            style={{
              fontFamily: '"Moscow Sans", -apple-system, BlinkMacSystemFont, sans-serif',
              fontWeight: item.weight,
              fontSize: 22,
              color: 'var(--ui-text)',
            }}
          >
            {item.sample}
          </div>
        </div>
      ))}
    </div>
  ),
};

export const CityThemes: Story = {
  name: 'Metro City Themes (10)',
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 1040 }}>
      <h2 style={{ fontSize: 20 }}>Темы схем метрополитенов</h2>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
          gap: 14,
        }}
      >
        {Object.values(METRO_THEMES).map((theme) => (
          <div
            key={theme.id}
            style={{
              background: theme.background,
              color: theme.labelColor,
              border: '1px solid var(--ui-border)',
              borderRadius: 12,
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              boxShadow: 'var(--ui-shadow)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 15, fontFamily: theme.fontFamily }}>
                  {theme.name}
                </div>
                <div style={{ fontSize: 12, color: theme.labelEnColor }}>{theme.cityLabel}</div>
              </div>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 600,
                  padding: '2px 7px',
                  borderRadius: 6,
                  background: theme.isDark ? 'rgba(255,255,255,0.12)' : '#f1f5f9',
                  color: theme.isDark ? '#e2e8f0' : '#475569',
                }}
              >
                {theme.id}
              </span>
            </div>

            <div style={{ fontSize: 12, color: theme.labelEnColor, lineHeight: 1.4 }}>
              {theme.description}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
              {theme.palette.map((swatch) => (
                <LineBadge
                  key={`${theme.id}-${swatch.code}`}
                  code={swatch.code}
                  color={swatch.color}
                  textColor={swatch.textColor}
                  badgeStyle={swatch.badgeStyle}
                  size={24}
                />
              ))}
            </div>

            <div
              style={{
                display: 'flex',
                gap: 8,
                fontSize: 11,
                color: theme.labelEnColor,
                borderTop: `1px solid ${theme.legendBorder}`,
                paddingTop: 8,
                marginTop: 'auto',
              }}
            >
              <span>Маркер: {theme.stationMarkerStyle}</span>
              <span>·</span>
              <span>Пересадки: {theme.transferStyle}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  ),
};

export const NativeStylePresets: Story = {
  name: 'Style Presets & Pictograms',
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 960 }}>
      <section>
        <h3 style={{ fontSize: 16, marginBottom: 10 }}>Типы линий (NATIVE_LINE_TYPE_PRESETS)</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
          {NATIVE_LINE_TYPE_PRESETS.map((p) => (
            <div
              key={p.id}
              style={{
                background: '#fff',
                border: '1px solid var(--ui-border)',
                borderRadius: 10,
                padding: '10px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <LineTypePreview kind={p.baseType} color="#E42313" customCss={p.makeCss('#E42313')} />
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600 }}>{p.name}</div>
                <div style={{ fontSize: 11, color: 'var(--ui-text-muted)' }}>{p.baseType}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 style={{ fontSize: 16, marginBottom: 10 }}>Формы бейджей (NATIVE_BADGE_PRESETS)</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {NATIVE_BADGE_PRESETS.map((p) => (
            <div
              key={p.id}
              style={{
                background: '#fff',
                border: '1px solid var(--ui-border)',
                borderRadius: 10,
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <BadgePreview kind="circle" color="#0072BA" customSvg={p.makeSvg('#0072BA', '3')} />
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>{p.name}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 style={{ fontSize: 16, marginBottom: 10 }}>Маркеры станций (NATIVE_MARKER_PRESETS)</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {NATIVE_MARKER_PRESETS.map((p) => (
            <div
              key={p.id}
              style={{
                background: '#fff',
                border: '1px solid var(--ui-border)',
                borderRadius: 10,
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <MarkerCssPreview kind={p.baseStyle} color="#4AAF50" customCss={p.makeCss('#4AAF50')} />
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>{p.name}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 style={{ fontSize: 16, marginBottom: 10 }}>Транспортные пиктограммы (STATION_PICTOGRAMS)</h3>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {(Object.keys(STATION_PICTOGRAMS) as Array<keyof typeof STATION_PICTOGRAMS>).map((key) => (
            <div
              key={key}
              style={{
                background: '#fff',
                border: '1px solid var(--ui-border)',
                borderRadius: 10,
                padding: '10px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <span
                style={{ width: 22, height: 22, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                dangerouslySetInnerHTML={{ __html: STATION_PICTOGRAMS[key] }}
              />
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>{key}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  ),
};
