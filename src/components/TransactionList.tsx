import { Link } from 'react-router-dom';
import type { Category, Transaction } from '../types';
import { money, transactionDateTime } from '../utils/finance';
import { Button } from './Button';
export function TransactionList({
  transactions,
  categories,
  onDelete,
  disabled = false,
}: {
  transactions: Transaction[];
  categories: Category[];
  onDelete?: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <ul className="operation-list">
      {transactions.map((t) => (
        <li className="operation" key={t.id}>
          <span className={'operation-icon ' + t.type} aria-hidden="true">
            {t.type === 'income' ? '+' : '−'}
          </span>
          <div className="operation-info">
            <strong>{t.description}</strong>
            <span className="muted small">
              {categories.find((c) => c.id === t.categoryId)?.name} ·{' '}
              <time dateTime={t.date + (t.time ? 'T' + t.time : '')}>{transactionDateTime(t)}</time>
            </span>
          </div>
          <strong className={'operation-amount ' + t.type}>
            {t.type === 'income' ? '+' : '−'}
            {money(t.amount)}
          </strong>
          {onDelete && (
            <div className="operation-actions">
              <Link
                className="text-link"
                to={'/transactions/' + t.id + '/edit'}
                aria-label={'Изменить: ' + t.description}
              >
                Изменить
              </Link>
              <Button
                variant="danger"
                disabled={disabled}
                onClick={() => onDelete(t.id)}
                aria-label={'Удалить: ' + t.description}
              >
                Удалить
              </Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
