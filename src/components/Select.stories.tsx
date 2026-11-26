import type { Meta, StoryObj } from '@storybook/react-vite';
import { Select } from './Select';
const meta = {
  title: 'UI/Select',
  component: Select,
  args: {
    label: 'Категория',
    children: (
      <>
        <option value="">Выберите категорию</option>
        <option value="food">Продукты</option>
        <option value="home">Дом</option>
      </>
    ),
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 360 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Select>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Selected: Story = { args: { defaultValue: 'food' } };
export const ValidationError: Story = { args: { error: 'Выберите категорию расходов.' } };
export const Disabled: Story = { args: { disabled: true } };
