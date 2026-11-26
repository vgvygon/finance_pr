import type { Preview } from '@storybook/react-vite';
import '../src/styles.css';
const preview: Preview = {
  parameters: {
    layout: 'padded',
    backgrounds: { default: 'dark', values: [{ name: 'dark', value: '#121617' }] },
  },
};
export default preview;
