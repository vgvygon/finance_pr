import { Link } from 'react-router-dom';
import { Card } from '../components/Card';
import { BudgetProgress } from '../components/BudgetProgress';
import { TransactionList } from '../components/TransactionList';
import { EmptyState } from '../components/StatePanel';
import { useAppSelector } from '../store/hooks';
import {
  selectCategories,
  selectMonthlyBudgets,
  selectMonthlyTotals,
  selectRecentTransactions,
  selectTotals,
} from '../store/selectors';
import { currentMonth, money, monthLabel } from '../utils/finance';

export function Overview() {
  const month = currentMonth();
  const overall = useAppSelector(selectTotals);
  const monthly = useAppSelector((s) => selectMonthlyTotals(s, month));
  const latest = useAppSelector((s) => selectRecentTransactions(s, month));
  const budgets = useAppSelector((s) => selectMonthlyBudgets(s, month));
  const categories = useAppSelector(selectCategories);
  const used = budgets.reduce((sum, b) => sum + b.spent, 0);
  const limit = budgets.reduce((sum, b) => sum + b.limit, 0);
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">ВАШИ ФИНАНСЫ В ПОРЯДКЕ</p>
          <h1>Обзор финансов</h1>
          <p className="muted capitalize">{monthLabel(month)} · общая картина месяца</p>
        </div>
        <Link className="btn btn-primary" to="/transactions/new">
          Добавить операцию
        </Link>
      </div>
      <div className="metrics">
        <Card className="metric-card balance-card">
          <p>Общий баланс</p>
          <strong>{money(overall.balance)}</strong>
          <span>По всем сохранённым операциям</span>
        </Card>
        <Card className="metric-card">
          <p>
            <span className="metric-symbol income">+</span> Доходы за месяц
          </p>
          <strong className="income">{money(monthly.income)}</strong>
          <span>Все поступления за {monthLabel(month)}</span>
        </Card>
        <Card className="metric-card">
          <p>
            <span className="metric-symbol expense">−</span> Расходы за месяц
          </p>
          <strong>{money(monthly.expense)}</strong>
          <span>Остаток месяца: {money(monthly.balance)}</span>
        </Card>
      </div>
      <div className="overview-grid">
        <Card>
          <div className="section-title">
            <h2>Последние операции</h2>
            <Link className="text-link" to="/transactions">
              Все операции
            </Link>
          </div>
          {latest.length ? (
            <TransactionList transactions={latest} categories={categories} />
          ) : (
            <EmptyState
              title="Начните с первой операции"
              description="Добавьте доход или расход — показатели обновятся автоматически."
            >
              <Link className="btn btn-primary" to="/transactions/new">
                Добавить операцию
              </Link>
            </EmptyState>
          )}
        </Card>
        <Card>
          <div className="section-title">
            <h2>Бюджет месяца</h2>
            <Link className="text-link" to="/analytics">
              Настроить
            </Link>
          </div>
          {budgets.length ? (
            <>
              <p className="budget-summary">
                {money(used)} <span className="muted small">из {money(limit)}</span>
              </p>
              <p className="muted small">Расходы в категориях с лимитами</p>
              {budgets.map((b) => (
                <BudgetProgress
                  key={b.id}
                  budget={b}
                  name={categories.find((c) => c.id === b.categoryId)?.name ?? 'Категория'}
                />
              ))}
            </>
          ) : (
            <EmptyState
              title="Спланируйте месяц"
              description="Установите лимиты категорий на странице аналитики."
            />
          )}
        </Card>
      </div>
      <div className="quiet-note">
        <span aria-hidden="true">◇</span>
        <p>
          Маленькие записи. Большая ясность.
          <br />
          <span className="muted">Добавляйте повседневные траты, чтобы видеть полную картину.</span>
        </p>
      </div>
    </>
  );
}
