import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';
const meta = {
  title: 'UI/Button',
  component: Button,
  args: { children: 'Добавить операцию' },
} satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Primary: Story = {};
export const Secondary: Story = { args: { variant: 'secondary', children: 'Отмена' } };
export const Danger: Story = { args: { variant: 'danger', children: 'Удалить' } };
export const Disabled: Story = { args: { disabled: true } };
export const Saving: Story = { args: { disabled: true, children: 'Сохраняем…' } };
