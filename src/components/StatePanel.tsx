import { Button } from './Button';
export function LoadingState() {
  return (
    <div className="state-panel" role="status">
      <span className="loading-mark" aria-hidden="true">
        ₽
      </span>
      <h2>Загружаем финансы</h2>
      <p className="muted">Собираем операции, категории и бюджеты…</p>
    </div>
  );
}
export function EmptyState({
  title = 'Здесь пока пусто',
  description,
  children,
}: {
  title?: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="state-panel">
      <span className="empty-mark" aria-hidden="true">
        ⌕
      </span>
      <h3>{title}</h3>
      <p className="muted">{description}</p>
      {children}
    </div>
  );
}
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="error-panel" role="alert">
      <h3>Не удалось выполнить запрос</h3>
      <p>{message}</p>
      <Button variant="secondary" onClick={onRetry}>
        Повторить запрос
      </Button>
    </div>
  );
}
