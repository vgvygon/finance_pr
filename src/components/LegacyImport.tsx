import { useState } from 'react';
import { httpApi } from '../api/httpApi';
import { STORAGE_KEY } from '../api/mockApi';
import { useAppDispatch } from '../store/hooks';
import { fetchTransactions } from '../store/transactionsSlice';
import { fetchBudgets } from '../store/budgetsSlice';
import { errorMessage } from '../utils/errors';
import { Button } from './Button';
export function LegacyImport() {
  const dispatch = useAppDispatch();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  async function importData() {
    if (
      !window.confirm(
        'Добавить локальные операции и лимиты в текущий аккаунт? Совпадающие записи не будут перезаписаны.',
      )
    )
      return;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) throw new Error('В этом браузере нет локальных данных третьего этапа.');
      let data: unknown;
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error('Локальные данные повреждены. Исходная запись оставлена без изменений.');
      }
      const result = await httpApi.importLegacy(data);
      setMessage(
        'Импортировано операций: ' +
          result.addedTransactions +
          ', лимитов: ' +
          result.addedBudgets +
          '. Пропущено совпадений: ' +
          result.skipped +
          '.',
      );
      await Promise.all([
        dispatch(fetchTransactions()).unwrap(),
        dispatch(fetchBudgets()).unwrap(),
      ]);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>Перенести локальные данные</summary>
      <p>
        Добавьте операции и лимиты из этого браузера в текущий аккаунт. Локальная копия останется на
        месте.
      </p>
      <Button
        variant="secondary"
        disabled={busy}
        onClick={() => {
          void importData();
        }}
      >
        {busy ? 'Импортируем…' : 'Импортировать данные'}
      </Button>
      {message && (
        <p className="income" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="expense" role="alert">
          {error}
        </p>
      )}
    </details>
  );
}
