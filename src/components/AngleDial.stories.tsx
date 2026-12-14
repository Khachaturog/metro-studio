import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { AngleDial } from './AngleDial';

const meta: Meta<typeof AngleDial> = {
  title: 'Controls/AngleDial',
  component: AngleDial,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    angle: {
      control: { type: 'range', min: 0, max: 360, step: 15 },
    },
  },
};

export default meta;
type Story = StoryObj<typeof AngleDial>;

export const Interactive: Story = {
  args: {
    angle: 45,
  },
  render: (args) => {
    const [angle, setAngle] = useState(args.angle);
    return (
      <div
        style={{
          width: 280,
          padding: 16,
          background: '#fff',
          border: '1px solid var(--ui-border)',
          borderRadius: 12,
        }}
      >
        <div className="panel-heading" style={{ marginBottom: 8 }}>
          Угол подписи станции (Shift — шаг 15°)
        </div>
        <AngleDial angle={angle} onChange={setAngle} />
      </div>
    );
  },
};

export const Presets: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
      {[0, 90, 180, 270].map((deg) => (
        <div
          key={deg}
          style={{
            width: 240,
            padding: 12,
            background: '#fff',
            border: '1px solid var(--ui-border)',
            borderRadius: 12,
          }}
        >
          <AngleDial angle={deg} onChange={() => {}} />
        </div>
      ))}
    </div>
  ),
};
