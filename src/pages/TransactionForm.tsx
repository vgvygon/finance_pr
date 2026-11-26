import { Link, useNavigate, useParams } from 'react-router-dom';
import { TransactionEditor } from '../components/TransactionEditor';
import { Card } from '../components/Card';
import { EmptyState } from '../components/StatePanel';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { selectCategories, selectTransactions } from '../store/selectors';
import { addTransaction, updateTransaction } from '../store/transactionsSlice';
import type { TransactionDraft } from '../types';
export function TransactionForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const transactions = useAppSelector(selectTransactions);
  const categories = useAppSelector(selectCategories);
  const transaction = transactions.find((t) => t.id === id);
  if (id && !transaction)
    return (
      <Card>
        <EmptyState title="Операция не найдена" description="Возможно, запись была удалена.">
          <Link className="btn btn-secondary" to="/transactions">
            К списку операций
          </Link>
        </EmptyState>
      </Card>
    );
  async function submit(draft: TransactionDraft) {
    if (transaction) await dispatch(updateTransaction({ ...draft, id: transaction.id })).unwrap();
    else await dispatch(addTransaction(draft)).unwrap();
    navigate('/transactions', {
      state: {
        message: transaction
          ? 'Изменения сохранены. Показатели пересчитаны.'
          : 'Операция добавлена. Показатели пересчитаны.',
      },
    });
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">ЛИЧНЫЙ БЮДЖЕТ НАЧИНАЕТСЯ С ЗАПИСИ</p>
          <h1>{id ? 'Редактирование операции' : 'Новая операция'}</h1>
          <p className="muted">Заполните детали — остальное посчитает FinTrack</p>
        </div>
      </div>
      <div className="form-page">
        <Card>
          <h2>{id ? 'Детали операции' : 'Добавить доход или расход'}</h2>
          <TransactionEditor
            key={id ?? 'new'}
            transaction={transaction}
            categories={categories}
            onSubmit={submit}
            onCancel={() => navigate('/transactions')}
          />
        </Card>
        <aside className="form-note">
          <span className="note-symbol" aria-hidden="true">
            ₽
          </span>
          <h2>
            Больше ясности.
            <br />
            Меньше догадок.
          </h2>
          <p className="muted">
            Выбирайте подходящую категорию, чтобы видеть структуру расходов и следить за лимитами.
          </p>
          <p className="muted">
            Каждая сохранённая операция сразу появляется в обзоре и аналитике.
          </p>
        </aside>
      </div>
    </>
  );
}
