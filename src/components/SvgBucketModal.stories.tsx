import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { SvgBucketModal } from './SvgBucketModal';
import mosmetroSvgAssets from '../data/mosmetroSvgAssets.json';
import { SvgBucketAsset } from '../types/metro';

const builtinAssets: SvgBucketAsset[] = (mosmetroSvgAssets as Array<Record<string, unknown>>).map(
  (item) => ({
    id: String(item.id),
    name: String(item.name),
    category: String(item.category),
    width: Number(item.width) || 48,
    height: Number(item.height) || 32,
    svg: String(item.svg),
    source: item.source ? String(item.source) : 'mosmetro.ru',
    builtin: true,
    community: true,
    city: 'Москва',
    authorName: 'Metro Studio',
  })
);

const sampleUserAssets: SvgBucketAsset[] = [
  {
    id: 'user-asset-1',
    name: 'Парк Зарядье',
    category: 'Парки',
    city: 'Москва',
    width: 64,
    height: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <circle cx="32" cy="28" r="18" fill="#BBF7D0" stroke="#15803D" stroke-width="3"/>
      <rect x="29" y="40" width="6" height="16" rx="2" fill="#78350F"/>
    </svg>`,
    community: false,
    ownerEmail: 'designer@metro.ru',
    authorName: '@metro_designer',
  },
];

const meta: Meta<typeof SvgBucketModal> = {
  title: 'Modals/SvgBucketModal',
  component: SvgBucketModal,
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
    builtinAssets,
    userAssets: sampleUserAssets,
    onClose: fn(),
    onRequestAuth: fn(),
    onAddUserSvg: fn(),
    onDeleteUserAsset: fn(),
    onInsertToMap: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof SvgBucketModal>;

export const AuthenticatedUser: Story = {
  args: {
    userEmail: 'designer@metro.ru',
    authorLabel: '@metro_designer',
  },
};

export const GuestUser: Story = {
  args: {
    userEmail: null,
    userAssets: [],
  },
};
