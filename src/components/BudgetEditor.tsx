import { useState, type FormEvent } from 'react';
import type { Budget, Category } from '../types';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { deleteBudget, saveBudget } from '../store/budgetsSlice';
import { errorMessage } from '../utils/errors';
import { rubleInput, toKopecks } from '../utils/finance';
import { Button } from './Button';
import { Input } from './Input';
import { ErrorState } from './StatePanel';

export function BudgetEditor({
  category,
  month,
  budget,
}: {
  category: Category;
  month: string;
  budget?: Budget;
}) {
  const dispatch = useAppDispatch();
  const saving = useAppSelector((s) => s.budgets.saving);
  const [limit, setLimit] = useState(budget ? rubleInput(budget.limit) : '');
  const [error, setError] = useState('');
  const [requestError, setRequestError] = useState('');
  const [success, setSuccess] = useState(false);
  const [failedAction, setFailedAction] = useState<'save' | 'delete'>('save');
  async function save(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (saving) return;
    const amount = toKopecks(limit);
    setSuccess(false);
    if (amount === null || amount <= 0) {
      setError('Введите положительный лимит с точностью до копеек.');
      return;
    }
    setError('');
    setRequestError('');
    setFailedAction('save');
    const [year, number] = month.split('-').map(Number);
    try {
      await dispatch(
        saveBudget({ categoryId: category.id, month: number, year, limit: amount }),
      ).unwrap();
      setSuccess(true);
    } catch (cause) {
      setRequestError(errorMessage(cause));
    }
  }
  async function remove(confirmed = false) {
    if (
      !budget ||
      saving ||
      (!confirmed &&
        !window.confirm('Удалить лимит категории «' + category.name + '»? Операции сохранятся.'))
    )
      return;
    setRequestError('');
    setSuccess(false);
    setFailedAction('delete');
    try {
      await dispatch(deleteBudget(budget.id)).unwrap();
      setLimit('');
    } catch (cause) {
      setRequestError(errorMessage(cause));
    }
  }
  return (
    <form
      className="budget-editor"
      noValidate
      onSubmit={(e) => {
        void save(e);
      }}
    >
      <Input
        label={'Лимит: ' + category.name + ', ₽'}
        value={limit}
        inputMode="decimal"
        placeholder="Установить лимит"
        disabled={saving}
        onChange={(e) => {
          setLimit(e.target.value);
          setSuccess(false);
        }}
        error={error}
      />
      <div className="budget-actions">
        <Button type="submit" variant="secondary" disabled={saving}>
          {saving ? 'Сохраняем…' : budget ? 'Изменить лимит' : 'Установить лимит'}
        </Button>
        {budget && (
          <Button
            variant="danger"
            disabled={saving}
            onClick={() => {
              void remove();
            }}
          >
            Убрать лимит
          </Button>
        )}
      </div>
      {requestError && (
        <ErrorState
          message={requestError}
          onRetry={() => {
            if (failedAction === 'save') void save();
            else void remove(true);
          }}
        />
      )}
      {success && (
        <p role="status" className="income small">
          Лимит сохранён
        </p>
      )}
    </form>
  );
}
