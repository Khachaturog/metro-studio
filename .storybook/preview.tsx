import React from 'react';
import type { Preview } from '@storybook/react-vite';
import '../src/index.css';

// Override full-viewport overflow lock from app's index.css so Storybook Canvas & Docs scroll naturally
if (typeof document !== 'undefined') {
  const styleId = 'storybook-metro-overrides';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      html, body, #storybook-root {
        height: auto !important;
        min-height: 100%;
        overflow: auto !important;
        background: transparent;
      }
    `;
    document.head.appendChild(style);
  }
}

const preview: Preview = {
  globalTypes: {
    uiLang: {
      description: 'Язык интерфейса / UI Language',
      toolbar: {
        title: 'Lang',
        icon: 'globe',
        items: [
          { value: 'ru', title: 'Русский (RU)' },
          { value: 'en', title: 'English (EN)' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    uiLang: 'ru',
  },
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    backgrounds: {
      default: 'ui-bg',
      values: [
        { name: 'ui-bg', value: '#f4f5f7' },
        { name: 'white', value: '#ffffff' },
        { name: 'dark', value: '#14181f' },
      ],
    },
    options: {
      storySort: {
        order: ['Design System', 'Controls', 'Workspace', 'Modals'],
      },
    },
  },
  decorators: [
    (Story, context) => {
      const lang = context.globals.uiLang || 'ru';
      return (
        <div data-ui-lang={lang} style={{ fontFamily: 'inherit' }}>
          <Story />
        </div>
      );
    },
  ],
};

export default preview;
