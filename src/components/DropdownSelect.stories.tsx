import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { DropdownSelect } from './DropdownSelect';
import { LineBadge } from './LineBadge';

const meta: Meta<typeof DropdownSelect> = {
  title: 'Controls/DropdownSelect',
  component: DropdownSelect,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  args: {
    onChange: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof DropdownSelect>;

export const Simple: Story = {
  render: () => {
    const [val, setVal] = useState('octolinear');
    return (
      <div style={{ minHeight: 220, display: 'flex', alignItems: 'flex-start' }}>
        <DropdownSelect
          value={val}
          onChange={setVal}
          minWidth={200}
          options={[
            { value: 'classic', label: 'Классическая схема' },
            { value: 'octolinear', label: 'Октолинейная (45°)' },
            { value: 'geo', label: 'Географическая' },
            { value: 'concentric', label: 'Концентрическая' },
          ]}
        />
      </div>
    );
  },
};

export const WithPreviewsAndBadges: Story = {
  render: () => {
    const [val, setVal] = useState('l1');
    return (
      <div style={{ minHeight: 260, display: 'flex', alignItems: 'flex-start' }}>
        <DropdownSelect
          value={val}
          onChange={setVal}
          minWidth={260}
          options={[
            {
              value: 'l1',
              label: 'Сокольническая',
              badges: ['1935'],
              preview: <LineBadge code="1" color="#D41317" size={18} />,
            },
            {
              value: 'l2',
              label: 'Замоскворецкая',
              badges: ['1938'],
              preview: <LineBadge code="2" color="#4AAF50" size={18} />,
            },
            {
              value: 'l14',
              label: 'МЦК',
              badges: ['Кольцо'],
              preview: <LineBadge code="14" color="#D41317" badgeStyle="ring" size={18} />,
            },
            {
              value: 'd1',
              label: 'МЦД-1',
              badges: ['Диаметр'],
              preview: <LineBadge code="D1" color="#F7A600" badgeStyle="parallelogram" size={18} />,
            },
          ]}
        />
      </div>
    );
  },
};

export const GroupedWithActions: Story = {
  render: () => {
    const [val, setVal] = useState('custom-1');
    return (
      <div style={{ minHeight: 280, display: 'flex', alignItems: 'flex-start' }}>
        <DropdownSelect
          value={val}
          onChange={setVal}
          minWidth={250}
          groups={[
            {
              label: 'Встроенные темы',
              options: [
                { value: 'moscow-2026', label: 'Moscow (2026)', badges: ['RU'] },
                { value: 'london', label: 'London Underground', badges: ['UK'] },
                { value: 'tokyo', label: 'Tokyo Metro', badges: ['JP'] },
              ],
            },
            {
              label: 'Пользовательские',
              options: [
                {
                  value: 'custom-1',
                  label: 'Мой стиль 2030',
                  onEdit: fn(),
                  onDelete: fn(),
                },
                {
                  value: 'custom-2',
                  label: 'Ночная схема',
                  onEdit: fn(),
                  onDelete: fn(),
                },
              ],
            },
          ]}
        />
      </div>
    );
  },
};

export const CompactAndDisabled: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
      <DropdownSelect
        value="ru"
        compact
        minWidth={110}
        onChange={fn()}
        options={[
          { value: 'ru', label: 'Русский' },
          { value: 'en', label: 'English' },
        ]}
      />
      <DropdownSelect
        value="locked"
        disabled
        minWidth={160}
        onChange={fn()}
        options={[{ value: 'locked', label: 'Только чтение' }]}
      />
    </div>
  ),
};
