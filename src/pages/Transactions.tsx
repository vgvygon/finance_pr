import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { TransactionFilters } from '../types';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Select } from '../components/Select';
import { Icon } from '../components/Icon';
import { TransactionList } from '../components/TransactionList';
import { EmptyState, ErrorState } from '../components/StatePanel';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { selectCategories, selectTransactions } from '../store/selectors';
import { deleteTransaction } from '../store/transactionsSlice';
import { emptyFilters, filterTransactions, toKopecks } from '../utils/finance';
import { errorMessage } from '../utils/errors';

export function Transactions() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const notice: unknown = location.state;
  const message =
    typeof notice === 'object' &&
    notice !== null &&
    'message' in notice &&
    typeof notice.message === 'string'
      ? notice.message
      : '';
  const transactions = useAppSelector(selectTransactions);
  const categories = useAppSelector(selectCategories);
  const saving = useAppSelector((s) => s.transactions.saving);
  const [filters, setFilters] = useState(emptyFilters);
  const [isEditing, setIsEditing] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [failedId, setFailedId] = useState('');
  const [deleted, setDeleted] = useState(false);
  function change<K extends keyof TransactionFilters>(key: K, value: TransactionFilters[K]) {
    setFilters((previous) => ({ ...previous, [key]: value }));
  }
  async function remove(id: string, confirmed = false) {
    const item = transactions.find((t) => t.id === id);
    if (
      !item ||
      saving ||
      (!confirmed &&
        !window.confirm(
          'Удалить операцию «' + item.description + '»? Это действие нельзя отменить.',
        ))
    )
      return;
    setRequestError('');
    setFailedId(id);
    setDeleted(false);
    try {
      await dispatch(deleteTransaction(id)).unwrap();
      setDeleted(true);
    } catch (cause) {
      setRequestError(errorMessage(cause));
    }
  }
  const minimum = toKopecks(filters.minAmount);
  const maximum = toKopecks(filters.maxAmount);
  const invalidMin = !!filters.minAmount && minimum === null;
  const invalidMax = !!filters.maxAmount && maximum === null;
  const reversedAmount = minimum !== null && maximum !== null && minimum > maximum;
  const reversedDates = !!filters.dateFrom && !!filters.dateTo && filters.dateFrom > filters.dateTo;
  const invalid = invalidMin || invalidMax || reversedAmount || reversedDates;
  const result = invalid ? [] : filterTransactions(transactions, filters);
  const hasAdvancedFilters = Boolean(
    filters.categoryId ||
    filters.dateFrom ||
    filters.dateTo ||
    filters.minAmount ||
    filters.maxAmount ||
    filters.sort !== emptyFilters.sort,
  );
  const hasFilters = Boolean(filters.search || filters.type || hasAdvancedFilters);
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">КАЖДАЯ ОПЕРАЦИЯ НА СВОЁМ МЕСТЕ</p>
          <h1>Операции</h1>
          <p className="muted">Доходы и расходы за всё время</p>
        </div>
        <Link className="btn btn-primary" to="/transactions/new">
          Добавить операцию
        </Link>
      </div>
      {message && !deleted && (
        <p className="success-banner" role="status">
          {message}
        </p>
      )}
      {deleted && (
        <p className="success-banner" role="status">
          Операция удалена. Показатели пересчитаны.
        </p>
      )}
      <Card className="filters">
        <h2>Поиск и фильтры</h2>
        <div className="search-toolbar">
          <Input
            label="Поиск по описанию"
            type="search"
            value={filters.search}
            onChange={(e) => change('search', e.target.value)}
            placeholder="Например, кофе"
          />
          <Select
            label="Тип"
            value={filters.type}
            onChange={(e) => {
              change('type', e.target.value as TransactionFilters['type']);
              change('categoryId', '');
            }}
          >
            <option value="">Все типы</option>
            <option value="income">Доходы</option>
            <option value="expense">Расходы</option>
          </Select>
          <Button
            variant="secondary"
            className="icon-button"
            aria-label="Расширенные фильтры"
            aria-expanded={showAdvancedFilters}
            aria-controls="advanced-filters"
            aria-describedby={hasAdvancedFilters ? 'active-filters-description' : undefined}
            title="Расширенные фильтры"
            onClick={() => setShowAdvancedFilters((open) => !open)}
          >
            <Icon name="sliders" />
            {hasAdvancedFilters && <span className="filter-indicator" aria-hidden="true" />}
          </Button>
          {hasAdvancedFilters && (
            <span id="active-filters-description" className="sr-only">
              Применены расширенные фильтры
            </span>
          )}
        </div>
        <div id="advanced-filters" hidden={!showAdvancedFilters} className="advanced-filters">
          <div className="filter-grid">
            <Select
              label="Категория"
              value={filters.categoryId}
              onChange={(e) => change('categoryId', e.target.value)}
            >
              <option value="">Все категории</option>
              {categories
                .filter((c) => !filters.type || c.type === filters.type)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </Select>
            <Select
              label="Сортировка"
              value={filters.sort}
              onChange={(e) => change('sort', e.target.value as TransactionFilters['sort'])}
            >
              <option value="date-desc">Сначала новые</option>
              <option value="date-asc">Сначала старые</option>
              <option value="amount-desc">Сначала крупные суммы</option>
              <option value="amount-asc">Сначала небольшие суммы</option>
            </Select>
            <Input
              label="Дата от"
              type="date"
              max="9999-12-31"
              value={filters.dateFrom}
              onChange={(e) => change('dateFrom', e.target.value)}
            />
            <Input
              label="Дата до"
              type="date"
              max="9999-12-31"
              value={filters.dateTo}
              onChange={(e) => change('dateTo', e.target.value)}
              error={reversedDates ? 'Дата окончания раньше даты начала.' : undefined}
            />
            <Input
              label="Сумма от, ₽"
              inputMode="decimal"
              value={filters.minAmount}
              onChange={(e) => change('minAmount', e.target.value)}
              error={invalidMin ? 'Введите сумму от 0 с точностью до копеек.' : undefined}
              placeholder="0,00"
            />
            <Input
              label="Сумма до, ₽"
              inputMode="decimal"
              value={filters.maxAmount}
              onChange={(e) => change('maxAmount', e.target.value)}
              error={
                invalidMax
                  ? 'Введите сумму от 0 с точностью до копеек.'
                  : reversedAmount
                    ? 'Максимум меньше минимума.'
                    : undefined
              }
              placeholder="Без ограничения"
            />
          </div>
        </div>
        <div className="split">
          <span className="muted small" role="status">
            Найдено: {result.length} из {transactions.length}
          </span>
          {hasFilters && (
            <Button variant="secondary" onClick={() => setFilters(emptyFilters)}>
              Сбросить фильтры
            </Button>
          )}
        </div>
      </Card>
      {requestError && (
        <ErrorState
          message={requestError}
          onRetry={() => {
            void remove(failedId, true);
          }}
        />
      )}
      <Card aria-labelledby="transactions-history-title">
        <div className="section-title panel-toolbar">
          <h2 id="transactions-history-title">История операций</h2>
          <Button
            variant="secondary"
            className={isEditing ? '' : 'icon-button'}
            aria-label={isEditing ? undefined : 'Редактировать операции'}
            aria-pressed={isEditing}
            title={isEditing ? undefined : 'Редактировать операции'}
            disabled={saving}
            onClick={() => setIsEditing((editing) => !editing)}
          >
            {isEditing ? 'Готово' : <Icon name="pencil" />}
          </Button>
        </div>
        {result.length ? (
          <TransactionList
            transactions={result}
            categories={categories}
            disabled={saving}
            onDelete={
              isEditing
                ? (id) => {
                    void remove(id);
                  }
                : undefined
            }
          />
        ) : (
          <EmptyState
            title={
              invalid
                ? 'Проверьте фильтры'
                : transactions.length
                  ? 'Ничего не найдено'
                  : 'Операций пока нет'
            }
            description={
              invalid
                ? showAdvancedFilters
                  ? 'Исправьте значения в выделенных полях.'
                  : 'Откройте расширенные фильтры и исправьте значения.'
                : transactions.length
                  ? 'Попробуйте другое описание или сбросьте фильтры.'
                  : 'Добавьте первую операцию, чтобы начать учёт.'
            }
          />
        )}
      </Card>
    </>
  );
}
