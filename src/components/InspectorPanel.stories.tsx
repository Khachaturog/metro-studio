import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { InspectorPanel } from './InspectorPanel';
import { createMoscowDemoPreset } from '../data/presets';
import { METRO_THEMES } from '../themes/themes';
import { MetroMapData, Selection } from '../types/metro';

const initialMap = createMoscowDemoPreset();
const firstLineId = initialMap.lines[0]?.id ?? 'line-1';
const firstStationId = Object.keys(initialMap.stations)[0] ?? 'l5-novoslobodskaya';
const firstTransferId = initialMap.transfers[0]?.id ?? '';

const meta: Meta<typeof InspectorPanel> = {
  title: 'Workspace/InspectorPanel',
  component: InspectorPanel,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
  },
  args: {
    map: initialMap,
    theme: METRO_THEMES['moscow-2026'],
    uiLang: 'ru',
    readOnly: false,
    selection: null,
    onUpdateStation: fn(),
    onDeleteStation: fn(),
    onUpdateLine: fn(),
    onDeleteLine: fn(),
    onRemoveStationFromLine: fn(),
    onDeleteTransfer: fn(),
    onUpdateMapMeta: fn(),
    onUpdateSettings: fn(),
    onSelect: fn(),
    onResizeArtboard: fn(),
    onResizeArtboardToFit: fn(),
    onSetLayoutMode: fn(),
  },
  decorators: [
    (Story) => (
      <div
        style={{
          height: 760,
          display: 'inline-flex',
          border: '1px solid var(--ui-border)',
          borderRadius: 12,
          overflow: 'hidden',
          boxShadow: 'var(--ui-shadow)',
        }}
      >
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof InspectorPanel>;

export const MapOverview: Story = {
  args: {
    selection: null,
  },
};

export const StationSelected: Story = {
  render: (args) => {
    const [map, setMap] = useState<MetroMapData>(() => createMoscowDemoPreset());
    const [selection, setSelection] = useState<Selection>({
      type: 'station',
      id: firstStationId,
    });
    return (
      <InspectorPanel
        {...args}
        map={map}
        selection={selection}
        onSelect={setSelection}
        onUpdateStation={(id, patch) =>
          setMap((prev) => ({
            ...prev,
            stations: {
              ...prev.stations,
              [id]: { ...prev.stations[id], ...patch },
            },
          }))
        }
      />
    );
  },
};

export const LineSelected: Story = {
  render: (args) => {
    const [map, setMap] = useState<MetroMapData>(() => createMoscowDemoPreset());
    const [selection, setSelection] = useState<Selection>({
      type: 'line',
      id: firstLineId,
    });
    return (
      <InspectorPanel
        {...args}
        map={map}
        selection={selection}
        onSelect={setSelection}
        onUpdateLine={(id, patch) =>
          setMap((prev) => ({
            ...prev,
            lines: prev.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)),
          }))
        }
      />
    );
  },
};

export const TransferSelected: Story = {
  args: {
    selection: firstTransferId ? { type: 'transfer', id: firstTransferId } : null,
  },
};

export const ReadOnlyMode: Story = {
  args: {
    readOnly: true,
    selection: { type: 'station', id: firstStationId },
    onForkCopy: fn(),
  },
};
