import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Download, MousePointer2, PenTool, Plus, Trash2, Undo2 } from 'lucide-react';

const meta: Meta = {
  title: 'Design System/UI Primitives',
  parameters: {
    layout: 'padded',
  },
};

export default meta;
type Story = StoryObj;

export const Buttons: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 680 }}>
      <h3 style={{ fontSize: 15 }}>Кнопки (.btn)</h3>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <button type="button" className="btn">
          По умолчанию
        </button>
        <button type="button" className="btn btn-primary">
          <Plus size={14} /> Основная
        </button>
        <button type="button" className="btn btn-active">
          Активная
        </button>
        <button type="button" className="btn btn-danger">
          <Trash2 size={14} /> Удалить
        </button>
        <button type="button" className="btn btn-icon" title="Отменить">
          <Undo2 size={15} />
        </button>
        <button type="button" className="btn" disabled>
          <Download size={14} /> Неактивна
        </button>
      </div>
    </div>
  ),
};

export const InputsAndFields: Story = {
  name: 'Inputs & Controls',
  render: () => {
    const [color, setColor] = useState('#E42313');
    const [chip, setChip] = useState('octolinear');
    return (
      <div
        style={{
          maxWidth: 360,
          background: '#fff',
          border: '1px solid var(--ui-border)',
          borderRadius: 12,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div>
          <div className="panel-heading">Текстовое поле</div>
          <input className="text-input" style={{ width: '100%' }} defaultValue="Библиотека им. Ленина" />
        </div>

        <div>
          <div className="panel-heading">Выбор цвета (.color-picker-swatch)</div>
          <div className="color-input-row">
            <label className="color-picker-swatch" style={{ background: color }}>
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
            </label>
            <input
              className="text-input"
              style={{ flex: 1 }}
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
          </div>
        </div>

        <div>
          <div className="panel-heading">Чипы (.chip)</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['classic', 'octolinear', 'geo', 'concentric'].map((m) => (
              <button
                key={m}
                type="button"
                className={`chip ${chip === m ? 'active' : ''}`}
                onClick={() => setChip(m)}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="panel-heading">CSS / SVG редактор (.code-textarea)</div>
          <textarea
            className="code-textarea"
            defaultValue={`stroke-dasharray: 10 7;\nstroke-linecap: round;`}
          />
        </div>

        <div>
          <div className="panel-heading">Инструменты (.tools-grid)</div>
          <div className="tools-grid">
            <button type="button" className="tool-btn active">
              <MousePointer2 size={14} /> Выбор
            </button>
            <button type="button" className="tool-btn">
              <PenTool size={14} /> Линия
            </button>
          </div>
        </div>
      </div>
    );
  },
};
