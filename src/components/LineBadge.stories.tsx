import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { LineBadge } from './LineBadge';
import { LONDON_PALETTE, MOSCOW_PALETTE, TOKYO_PALETTE } from '../themes/themes';

const meta: Meta<typeof LineBadge> = {
  title: 'Controls/LineBadge',
  component: LineBadge,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    badgeStyle: {
      control: 'select',
      options: ['circle', 'ring', 'parallelogram', 'rounded'],
    },
    color: { control: 'color' },
    textColor: { control: 'color' },
    size: { control: { type: 'range', min: 16, max: 48, step: 2 } },
  },
  args: {
    code: '1',
    color: '#D41317',
    textColor: '#FFFFFF',
    badgeStyle: 'circle',
    size: 28,
  },
};

export default meta;
type Story = StoryObj<typeof LineBadge>;

export const Playground: Story = {};

export const AllStyles: Story = {
  render: () => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <div style={{ textAlign: 'center' }}>
        <LineBadge code="1" color="#D41317" badgeStyle="circle" size={30} />
        <div style={{ fontSize: 11, color: '#647082', marginTop: 6 }}>circle</div>
      </div>
      <div style={{ textAlign: 'center' }}>
        <LineBadge code="14" color="#D41317" textColor="#111111" badgeStyle="ring" size={30} />
        <div style={{ fontSize: 11, color: '#647082', marginTop: 6 }}>ring (МЦК)</div>
      </div>
      <div style={{ textAlign: 'center' }}>
        <LineBadge code="D1" color="#F7A600" badgeStyle="parallelogram" size={30} />
        <div style={{ fontSize: 11, color: '#647082', marginTop: 6 }}>parallelogram</div>
      </div>
      <div style={{ textAlign: 'center' }}>
        <LineBadge code="JY" color="#80C241" badgeStyle="rounded" size={30} />
        <div style={{ fontSize: 11, color: '#647082', marginTop: 6 }}>rounded</div>
      </div>
    </div>
  ),
};

export const MoscowPalette: Story = {
  render: () => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, maxWidth: 520 }}>
      {MOSCOW_PALETTE.map((swatch) => (
        <div
          key={swatch.code}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 10px 5px 6px',
            borderRadius: 8,
            background: '#fff',
            border: '1px solid var(--ui-border)',
          }}
        >
          <LineBadge
            code={swatch.code}
            color={swatch.color}
            textColor={swatch.textColor}
            badgeStyle={swatch.badgeStyle}
            size={24}
          />
          <span style={{ fontSize: 12, fontWeight: 500 }}>{swatch.name}</span>
        </div>
      ))}
    </div>
  ),
};

export const LondonAndTokyo: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 520 }}>
      <div>
        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8, color: '#647082' }}>
          LONDON UNDERGROUND
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {LONDON_PALETTE.map((s) => (
            <LineBadge
              key={s.code}
              code={s.code}
              color={s.color}
              textColor={s.textColor}
              badgeStyle={s.badgeStyle}
              size={28}
            />
          ))}
        </div>
      </div>
      <div>
        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8, color: '#647082' }}>
          TOKYO METRO & JR
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {TOKYO_PALETTE.map((s) => (
            <LineBadge
              key={s.code}
              code={s.code}
              color={s.color}
              textColor={s.textColor}
              badgeStyle={s.badgeStyle}
              size={28}
            />
          ))}
        </div>
      </div>
    </div>
  ),
};
