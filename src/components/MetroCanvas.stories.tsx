import React, { useRef, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { MetroCanvas } from './MetroCanvas';
import { createMoscowDemoPreset } from '../data/presets';
import { METRO_THEMES } from '../themes/themes';
import { MetroMapData, Selection } from '../types/metro';

const meta: Meta<typeof MetroCanvas> = {
  title: 'Workspace/MetroCanvas',
  component: MetroCanvas,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
  args: {
    tool: 'select',
    activeLineId: null,
    transferSourceId: null,
    readOnly: false,
    uiLang: 'ru',
    onSelect: fn(),
    onMoveStation: fn(),
    onCanvasDrawClick: fn(),
    onStationClick: fn(),
    onLineClick: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof MetroCanvas>;

const InteractiveCanvas: React.FC<{
  themeId: keyof typeof METRO_THEMES;
  readOnly?: boolean;
}> = ({ themeId, readOnly = false }) => {
  const [map, setMap] = useState<MetroMapData>(() => ({
    ...createMoscowDemoPreset(),
    themeId,
  }));
  const [selection, setSelection] = useState<Selection>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  return (
    <div style={{ width: '100vw', height: '100vh', minHeight: 620, display: 'flex' }}>
      <MetroCanvas
        map={map}
        theme={METRO_THEMES[themeId]}
        readOnly={readOnly}
        tool="select"
        activeLineId={map.lines[0]?.id ?? null}
        selection={selection}
        transferSourceId={null}
        svgRef={svgRef}
        onSelect={setSelection}
        onMoveStation={(stationId, x, y) => {
          setMap((prev) => ({
            ...prev,
            stations: {
              ...prev.stations,
              [stationId]: { ...prev.stations[stationId], x, y },
            },
          }));
        }}
        onCanvasDrawClick={fn()}
        onStationClick={(id) => setSelection({ type: 'station', id })}
        onLineClick={(id) => setSelection({ type: 'line', id })}
        onResizeLegend={(scale) =>
          setMap((prev) => ({
            ...prev,
            settings: { ...prev.settings, legendScale: scale },
          }))
        }
      />
    </div>
  );
};

export const Moscow2026: Story = {
  render: () => <InteractiveCanvas themeId="moscow-2026" />,
};

export const MinimalDark: Story = {
  render: () => <InteractiveCanvas themeId="minimal-dark" />,
};

export const LondonTheme: Story = {
  render: () => <InteractiveCanvas themeId="london" />,
};

export const ReadOnlyPreview: Story = {
  render: () => <InteractiveCanvas themeId="moscow-2026" readOnly />,
};
