import { useState, type FormEvent } from 'react';
import type { Category, Transaction, TransactionDraft, TransactionType } from '../types';
import { localDateTime, rubleInput, toKopecks, validateTransaction } from '../utils/finance';
import { errorMessage } from '../utils/errors';
import { Input } from './Input';
import { Select } from './Select';
import { Button } from './Button';
import { ErrorState } from './StatePanel';
import { isMockMode } from '../api/api';

export function TransactionEditor({
  transaction,
  categories,
  onSubmit,
  onCancel,
}: {
  transaction?: Transaction;
  categories: Category[];
  onSubmit: (draft: TransactionDraft) => Promise<void>;
  onCancel: () => void;
}) {
  const [description, setDescription] = useState(transaction?.description ?? '');
  const [amount, setAmount] = useState(transaction ? rubleInput(transaction.amount) : '');
  const [type, setType] = useState<TransactionType>(transaction?.type ?? 'expense');
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? '');
  const [dateTime, setDateTime] = useState(() =>
    transaction ? { date: transaction.date, time: transaction.time ?? '' } : localDateTime(),
  );
  const [errors, setErrors] = useState<Partial<Record<keyof TransactionDraft, string>>>({});
  const [requestError, setRequestError] = useState('');
  const [saving, setSaving] = useState(false);
  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (saving) return;
    const draft: TransactionDraft = {
      description: description.trim(),
      amount: toKopecks(amount) ?? 0,
      type,
      categoryId,
      date: dateTime.date,
      time: dateTime.time || null,
    };
    const nextErrors = validateTransaction(draft, categories, transaction?.time === null);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setSaving(true);
    setRequestError('');
    try {
      await onSubmit(draft);
    } catch (error) {
      setRequestError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }
  return (
    <form
      noValidate
      onSubmit={(event) => {
        void submit(event);
      }}
      className="editor"
    >
      <fieldset disabled={saving}>
        <legend className="sr-only">Данные операции</legend>
        <Select
          label="Тип операции"
          value={type}
          onChange={(e) => {
            setType(e.target.value as TransactionType);
            setCategoryId('');
            setErrors({});
          }}
        >
          <option value="expense">Расход</option>
          <option value="income">Доход</option>
        </Select>
        <Input
          label="Описание"
          value={description}
          maxLength={200}
          onChange={(e) => setDescription(e.target.value)}
          error={errors.description}
          placeholder="Например, продукты на неделю"
          required
        />
        <Input
          label="Сумма, ₽"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={errors.amount}
          placeholder="0,00"
          hint="До двух знаков после запятой"
          required
        />
        <div className="form-grid date-time-grid">
          <Input
            label="Дата"
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            value={dateTime.date}
            onChange={(e) => setDateTime((previous) => ({ ...previous, date: e.target.value }))}
            error={errors.date}
            required
          />
          <Input
            label="Время"
            type="text"
            placeholder="ЧЧ:ММ"
            maxLength={5}
            value={dateTime.time}
            onChange={(e) => setDateTime((previous) => ({ ...previous, time: e.target.value }))}
            error={errors.time}
            required={transaction?.time !== null}
          />
        </div>
        {transaction?.time === null && (
          <p className="muted small">
            Время этой операции неизвестно. Можно указать его вручную или оставить поле пустым.
          </p>
        )}
        <Select
          label="Категория"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          error={errors.categoryId}
          required
        >
          <option value="">Выберите категорию</option>
          {categories
            .filter((c) => c.type === type)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </Select>
      </fieldset>
      {requestError && (
        <ErrorState
          message={requestError}
          onRetry={() => {
            void submit();
          }}
        />
      )}
      <div className="form-actions">
        <Button type="submit" disabled={saving}>
          {saving ? 'Сохраняем…' : transaction ? 'Сохранить изменения' : 'Добавить операцию'}
        </Button>
        <Button variant="secondary" disabled={saving} onClick={onCancel}>
          Отмена
        </Button>
      </div>
      <p className="muted small">
        {isMockMode
          ? 'Суммы вводятся в рублях. Данные сохраняются в этом браузере.'
          : 'Суммы вводятся в рублях. Данные сохраняются в вашем аккаунте.'}
      </p>
    </form>
  );
}
