import type { StorybookConfig } from '@storybook/react-vite';
const config: StorybookConfig = {
  stories: ['../src/**/*.stories.tsx'],
  framework: '@storybook/react-vite',
  core: { disableTelemetry: true },
  async viteFinal(config) {
    // The application has two HTML entrypoints; Storybook supplies its own.
    return { ...config, build: { ...config.build, rollupOptions: {} } };
  },
};
export default config;
