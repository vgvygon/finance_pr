import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card } from './Card';
import { EmptyState, ErrorState, LoadingState } from './StatePanel';
const meta = {
  title: 'UI/Card',
  component: Card,
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 600 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Card>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {
  args: {
    children: (
      <>
        <h2>Обзор финансов</h2>
        <p className="muted">Все показатели в одном месте.</p>
      </>
    ),
  },
};
export const Empty: Story = {
  args: {
    children: (
      <EmptyState title="Операций пока нет" description="Добавьте первый доход или расход." />
    ),
  },
};
export const Loading: Story = { args: { children: <LoadingState /> } };
export const Error: Story = {
  args: { children: <ErrorState message="Демонстрационная ошибка mock API." onRetry={() => {}} /> },
};
