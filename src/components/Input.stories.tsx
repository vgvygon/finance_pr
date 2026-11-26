import type { Meta, StoryObj } from '@storybook/react-vite';
import { Input } from './Input';
const meta = {
  title: 'UI/Input',
  component: Input,
  args: { label: 'Сумма, ₽', placeholder: '0,00', inputMode: 'decimal' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 360 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Input>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const WithHint: Story = { args: { hint: 'До двух знаков после запятой' } };
export const ValidationError: Story = {
  args: { defaultValue: '-10', error: 'Введите положительную сумму.' },
};
export const Disabled: Story = { args: { defaultValue: '1500,00', disabled: true } };
