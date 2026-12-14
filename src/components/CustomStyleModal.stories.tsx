import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { CustomStyleModal } from './CustomStyleModal';
import { METRO_THEMES } from '../themes/themes';

const meta: Meta<typeof CustomStyleModal> = {
  title: 'Modals/CustomStyleModal',
  component: CustomStyleModal,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      story: {
        inline: false,
        iframeHeight: 680,
      },
    },
  },
  args: {
    open: true,
    uiLang: 'ru',
    allCustomThemes: [],
    onClose: fn(),
    onSaveTheme: fn(),
    onDeleteTheme: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof CustomStyleModal>;

export const CreateNewTheme: Story = {
  args: {
    initialTheme: null,
  },
};

export const EditMoscowTheme: Story = {
  args: {
    initialTheme: {
      ...METRO_THEMES['moscow-2026'],
      id: 'custom-moscow-2030',
      name: 'Москва 2030 (Кастом)',
    },
    allCustomThemes: [
      {
        ...METRO_THEMES['moscow-2026'],
        id: 'custom-moscow-2030',
        name: 'Москва 2030 (Кастом)',
      },
    ],
  },
};

export const EnglishUI: Story = {
  args: {
    uiLang: 'en',
    initialTheme: {
      ...METRO_THEMES.london,
      id: 'custom-london-plus',
      name: 'London Extended',
    },
  },
};
