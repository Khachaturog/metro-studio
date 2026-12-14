import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { AccountModal } from './AccountModal';
import { createMoscowDemoPreset } from '../data/presets';
import { UserProject } from '../utils/accountStore';

const demoMap = createMoscowDemoPreset();

const mockProjects: UserProject[] = [
  {
    id: 'proj-moscow-2026',
    name: 'Москва 2026 — Рабочая версия',
    city: 'Москва',
    themeId: 'moscow-2026',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-13T21:30:00.000Z',
    linesCount: demoMap.lines.length,
    stationsCount: Object.keys(demoMap.stations).length,
    currentData: demoMap,
    versions: [
      {
        id: 'ver-2',
        savedAt: '2026-12-13T21:30:00.000Z',
        note: 'Обновлены пересадки на БКЛ и МЦК',
        linesCount: demoMap.lines.length,
        stationsCount: Object.keys(demoMap.stations).length,
        data: demoMap,
      },
      {
        id: 'ver-1',
        savedAt: '2026-12-10T14:15:00.000Z',
        note: 'Базовый каркас схемы',
        linesCount: demoMap.lines.length,
        stationsCount: Object.keys(demoMap.stations).length,
        data: demoMap,
      },
    ],
  },
];

const meta: Meta<typeof AccountModal> = {
  title: 'Modals/AccountModal',
  component: AccountModal,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      story: {
        inline: false,
        iframeHeight: 640,
      },
    },
  },
  args: {
    open: true,
    uiLang: 'ru',
    currentMap: demoMap,
    themeNameById: {
      'moscow-2026': 'Moscow (2026)',
      london: 'London Underground',
      tokyo: 'Tokyo Metro',
    },
    onClose: fn(),
    onAuthSuccess: fn(),
    onSignOut: fn(),
    onUpdateProfile: fn(),
    onSaveNewProject: fn(),
    onSaveNewVersion: fn(),
    onOpenProject: fn(),
    onRestoreVersion: fn(),
    onDeleteProject: fn(),
    onExportProject: fn(),
    onImportProjectFile: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof AccountModal>;

export const SignedInWithProjects: Story = {
  args: {
    userEmail: 'designer@metro.ru',
    userProfile: {
      displayName: 'Хачатур',
      nickname: 'metro_architect',
    },
    projects: mockProjects,
    activeProjectId: 'proj-moscow-2026',
  },
};

export const GuestSignIn: Story = {
  args: {
    userEmail: null,
    projects: [],
    activeProjectId: null,
  },
};
