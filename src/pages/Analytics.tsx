import { useState } from 'react';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { EmptyState } from '../components/StatePanel';
import { BudgetEditor } from '../components/BudgetEditor';
import { BudgetProgress } from '../components/BudgetProgress';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { useAppSelector } from '../store/hooks';
import {
  selectCategories,
  selectCategoryStats,
  selectMonthlyBudgets,
  selectMonthlyTotals,
} from '../store/selectors';
import { currentMonth, money, monthLabel } from '../utils/finance';
const colors = ['#7de2c2', '#8aaff0', '#d7bd85', '#ba9eec', '#f2a691'];
export function Analytics() {
  const [month, setMonth] = useState(currentMonth());
  const [isEditing, setIsEditing] = useState(false);
  const saving = useAppSelector((s) => s.budgets.saving);
  const categories = useAppSelector(selectCategories).filter((c) => c.type === 'expense');
  const stats = useAppSelector((s) => selectCategoryStats(s, month));
  const totals = useAppSelector((s) => selectMonthlyTotals(s, month));
  const budgets = useAppSelector((s) => selectMonthlyBudgets(s, month));
  const segments = stats
    .map((c, index) => {
      const start = stats.slice(0, index).reduce((sum, item) => sum + item.percent, 0);
      return colors[index % colors.length] + ' ' + start + '% ' + (start + c.percent) + '%';
    })
    .join(', ');
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">ОСОЗНАННЫЙ ПОДХОД К БЮДЖЕТУ</p>
          <h1>Аналитика</h1>
          <p className="muted">Понимайте расходы. Планируйте следующий шаг.</p>
        </div>
        <Input
          label="Месяц"
          type="month"
          min="0001-01"
          max="9999-12"
          value={month}
          onChange={(e) => {
            if (
              /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(e.target.value) &&
              !e.target.value.startsWith('0000')
            )
              setMonth(e.target.value);
          }}
        />
      </div>
      <div className="analytics-grid">
        <Card>
          <div className="section-title">
            <h2>Структура расходов</h2>
            <span className="muted small capitalize">{monthLabel(month)}</span>
          </div>
          {totals.expense > 0 ? (
            <div className="chart-layout">
              <div
                className="expense-chart"
                style={{ background: 'conic-gradient(' + segments + ')' }}
                role="img"
                aria-label={
                  'Расходы за ' +
                  monthLabel(month) +
                  ': ' +
                  money(totals.expense) +
                  '. ' +
                  stats
                    .filter((c) => c.amount)
                    .map((c) => c.name + ': ' + c.percent.toFixed(1) + '%')
                    .join(', ')
                }
              >
                <div>
                  <span className="muted small">Всего расходов</span>
                  <strong>{money(totals.expense)}</strong>
                </div>
              </div>
              <ul className="chart-legend">
                {stats
                  .filter((c) => c.amount > 0)
                  .map((c) => (
                    <li key={c.id}>
                      <i
                        aria-hidden="true"
                        style={{ background: colors[stats.indexOf(c) % colors.length] }}
                      />
                      <span>{c.name}</span>
                      <strong>{c.percent.toFixed(1)}%</strong>
                    </li>
                  ))}
              </ul>
            </div>
          ) : (
            <EmptyState
              title="Нет расходов за этот месяц"
              description="Выберите другой месяц или добавьте расход."
            />
          )}
        </Card>
        <Card className="monthly-result">
          <p className="eyebrow">ИТОГИ МЕСЯЦА</p>
          <h2 className="capitalize">{monthLabel(month)}</h2>
          <div className="result-row">
            <span className="muted">Доходы</span>
            <strong className="income">{money(totals.income)}</strong>
          </div>
          <div className="result-row">
            <span className="muted">Расходы</span>
            <strong>{money(totals.expense)}</strong>
          </div>
          <div className="result-row result-total">
            <span>Остаток</span>
            <strong>{money(totals.balance)}</strong>
          </div>
        </Card>
      </div>
      <Card aria-labelledby="monthly-budgets-title">
        <div className="section-title panel-toolbar">
          <div>
            <h2 id="monthly-budgets-title">Категории и месячные лимиты</h2>
            <p className="muted small">
              Лимиты действуют только для выбранного месяца. Операции без лимитов тоже учтены в
              диаграмме.
            </p>
          </div>
          <Button
            variant="secondary"
            className={isEditing ? '' : 'icon-button'}
            aria-label={isEditing ? undefined : 'Редактировать месячные лимиты'}
            aria-pressed={isEditing}
            title={isEditing ? undefined : 'Редактировать месячные лимиты'}
            disabled={saving}
            onClick={() => setIsEditing((editing) => !editing)}
          >
            {isEditing ? 'Готово' : <Icon name="pencil" />}
          </Button>
        </div>
        <div className="category-grid">
          {categories.map((category) => {
            const stat = stats.find((s) => s.id === category.id);
            const budget = budgets.find((b) => b.categoryId === category.id);
            return (
              <section
                className="category-card"
                key={category.id}
                aria-labelledby={'category-title-' + category.id}
              >
                <div className="section-title">
                  <h3 id={'category-title-' + category.id}>{category.name}</h3>
                  <span className="muted small">{stat?.percent.toFixed(1)}% расходов</span>
                </div>
                {budget ? (
                  <>
                    <BudgetProgress budget={budget} name={category.name} />
                    {budget.remaining >= 0 && (
                      <p className="muted small budget-remaining">
                        Осталось: {money(budget.remaining)}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <strong className="category-amount">{money(stat?.amount ?? 0)}</strong>
                    <p className="muted small">Лимит не установлен</p>
                  </>
                )}
                {(isEditing || !budget) && (
                  <BudgetEditor
                    key={month + category.id}
                    category={category}
                    month={month}
                    budget={budget}
                  />
                )}
              </section>
            );
          })}
        </div>
      </Card>
    </>
  );
}
