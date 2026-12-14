import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { ConfirmDialog } from './ConfirmDialog';

const meta: Meta<typeof ConfirmDialog> = {
  title: 'Modals/ConfirmDialog',
  component: ConfirmDialog,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      story: {
        inline: false,
        iframeHeight: 320,
      },
    },
  },
  args: {
    onConfirm: fn(),
    onCancel: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof ConfirmDialog>;

export const DeleteLine: Story = {
  args: {
    open: true,
    title: 'Удалить линию «Сокольническая»?',
    message:
      'Линия будет удалена со схемы. Станции, не принадлежащие другим линиям, переместятся в корзину.',
    confirmLabel: 'Удалить',
    cancelLabel: 'Отмена',
  },
};

export const ClearMap: Story = {
  args: {
    open: true,
    title: 'Очистить текущую схему?',
    message: 'Все несохранённые изменения будут потеряны.',
    confirmLabel: 'Очистить',
    cancelLabel: 'Оставить',
  },
};

export const InteractiveTrigger: Story = {
  render: (args) => {
    const [open, setOpen] = useState(false);
    const [result, setResult] = useState<string>('Ожидание действия...');
    return (
      <div style={{ padding: 24, display: 'flex', alignItems: 'center', gap: 12 }}>
        <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}>
          Открыть диалог подтверждения
        </button>
        <span style={{ fontSize: 12.5, color: 'var(--ui-text-muted)' }}>{result}</span>
        <ConfirmDialog
          {...args}
          open={open}
          title="Удалить выбранную станцию?"
          message="Станция «Охотный Ряд» будет удалена с линии и из пересадочного узла."
          onCancel={() => {
            setOpen(false);
            setResult('Отменено пользователем');
          }}
          onConfirm={() => {
            setOpen(false);
            setResult('Подтверждено (удалено)');
          }}
        />
      </div>
    );
  },
};
