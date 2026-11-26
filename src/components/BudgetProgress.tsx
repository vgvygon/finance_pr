import type { Budget } from '../types';
import { money } from '../utils/finance';
type Props = {
  budget: Budget & { spent: number; remaining: number; percent: number };
  name: string;
};
export function BudgetProgress({ budget, name }: Props) {
  return (
    <div className="budget-item">
      <div className="split">
        <strong>{name}</strong>
        <span className={budget.percent >= 100 ? 'expense' : 'muted'}>{budget.percent}%</span>
      </div>
      <progress
        aria-label={'Использование бюджета: ' + name}
        value={Math.min(budget.spent, budget.limit)}
        max={budget.limit}
        className={budget.percent >= 100 ? 'over-budget' : ''}
      />
      <div className="split small">
        <span>
          {money(budget.spent)} <span className="muted">из {money(budget.limit)}</span>
        </span>
      </div>
      {budget.remaining < 0 && (
        <p className="expense small">Превышение на {money(-budget.remaining)}</p>
      )}
    </div>
  );
}
