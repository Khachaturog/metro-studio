import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { EntityStyleModal } from './EntityStyleModal';
import { METRO_THEMES } from '../themes/themes';

const meta: Meta<typeof EntityStyleModal> = {
  title: 'Modals/EntityStyleModal',
  component: EntityStyleModal,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      story: {
        inline: false,
        iframeHeight: 560,
      },
    },
  },
  args: {
    uiLang: 'ru',
    currentThemeId: 'moscow-2026',
    allCustomThemes: [METRO_THEMES['moscow-2026']],
    onClose: fn(),
    onSaveLineType: fn(),
    onDeleteLineType: fn(),
    onSaveBadge: fn(),
    onDeleteBadge: fn(),
    onSaveMarker: fn(),
    onDeleteMarker: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof EntityStyleModal>;

export const LineTypeEditor: Story = {
  args: {
    request: {
      mode: 'line-type',
      name: 'Экспресс-диаметр',
      baseType: 'mcd',
      css: '--inner-stripe-stroke: #FFFFFF;\n--inner-stripe-width: 3px;',
      previewColor: '#F7A600',
      lineWidth: 8,
    },
  },
};

export const BadgeSvgEditor: Story = {
  args: {
    request: {
      mode: 'badge',
      name: 'Ромб МЦД',
      svg: '<svg viewBox="0 0 32 24" xmlns="http://www.w3.org/2000/svg"><polygon points="6,2 30,2 26,22 2,22" fill="currentColor"/></svg>',
      previewColor: '#E94282',
    },
  },
};

export const MarkerCssEditor: Story = {
  args: {
    request: {
      mode: 'marker',
      name: 'Акцентная точка',
      baseStyle: 'minimal-dot',
      css: 'stroke-width: 2.6px;\nfilter: drop-shadow(0 0 4px currentColor);',
      previewColor: '#4AAF50',
    },
  },
};
