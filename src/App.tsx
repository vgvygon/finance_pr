import { useEffect, useRef } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from './store/hooks';
import { fetchTransactions } from './store/transactionsSlice';
import { fetchCategories } from './store/categoriesSlice';
import { fetchBudgets } from './store/budgetsSlice';
import { mockApi } from './api/mockApi';
import { Button } from './components/Button';
import { Card } from './components/Card';
import { EmptyState, ErrorState, LoadingState } from './components/StatePanel';
import { Overview } from './pages/Overview';
import { Transactions } from './pages/Transactions';
import { TransactionForm } from './pages/TransactionForm';
import { Analytics } from './pages/Analytics';
import { isMockMode } from './api/api';
import { signOut } from './store/authSlice';
import { LegacyImport } from './components/LegacyImport';

export function App() {
  const dispatch = useAppDispatch();
  const transactions = useAppSelector((s) => s.transactions);
  const categories = useAppSelector((s) => s.categories);
  const budgets = useAppSelector((s) => s.budgets);
  const user = useAppSelector((s) => s.auth.user);
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    void dispatch(fetchTransactions());
    void dispatch(fetchCategories());
    void dispatch(fetchBudgets());
  }, [dispatch]);
  useEffect(() => {
    const titles: Record<string, string> = {
      '/': 'Обзор финансов',
      '/transactions': 'Операции',
      '/transactions/new': 'Новая операция',
      '/analytics': 'Аналитика',
    };
    document.title =
      (titles[location.pathname] ??
        (location.pathname.endsWith('/edit') ? 'Редактирование операции' : 'Страница не найдена')) +
      ' — FinTrack';
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [location.pathname]);
  const resources = [transactions, categories, budgets];
  const failed = resources.find((r) => r.status === 'error');
  const loading = resources.some((r) => r.status === 'idle' || r.status === 'loading');
  function retry() {
    if (transactions.status === 'error') void dispatch(fetchTransactions());
    if (categories.status === 'error') void dispatch(fetchCategories());
    if (budgets.status === 'error') void dispatch(fetchBudgets());
  }
  function demoError() {
    mockApi.failNextRequest();
    void dispatch(fetchTransactions());
  }
  return (
    <div className="app-layout">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus();
        }}
      >
        Перейти к содержимому
      </a>
      <aside className="sidebar">
        <Link className="app-brand" to="/">
          <span className="brand-icon" aria-hidden="true">
            ₽
          </span>
          <span>
            FinTrack<small>Личные финансы</small>
          </span>
        </Link>
        <p className="nav-caption">МОЙ БЮДЖЕТ</p>
        <nav className="app-nav" aria-label="Навигация приложения">
          <NavLink to="/" end>
            <span aria-hidden="true">▦</span>Обзор
          </NavLink>
          <NavLink to="/transactions">
            <span aria-hidden="true">↔</span>Операции
          </NavLink>
          <NavLink to="/analytics">
            <span aria-hidden="true">◷</span>Аналитика
          </NavLink>
        </nav>
        <div className="sidebar-bottom">
          <p>
            Всё начинается
            <br />с ясной картины.
          </p>
          <a href="../" className="text-link">
            О проекте
          </a>
        </div>
      </aside>
      <div className="app-workspace">
        <header className="app-topbar">
          <span className="muted">Личный кабинет</span>
          {isMockMode ? (
            <span className="local-badge">Данные в этом браузере</span>
          ) : (
            <div className="account-actions">
              <span className="muted small">{user?.email}</span>
              <Button
                variant="secondary"
                onClick={() => {
                  void dispatch(signOut());
                }}
              >
                Выйти
              </Button>
            </div>
          )}
        </header>
        <main id="main-content" className="app-main" ref={mainRef} tabIndex={-1}>
          {failed ? (
            <ErrorState message={failed.error ?? 'Не удалось загрузить данные.'} onRetry={retry} />
          ) : loading ? (
            <LoadingState />
          ) : (
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route path="/transactions/new" element={<TransactionForm />} />
              <Route path="/transactions/:id/edit" element={<TransactionForm />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route
                path="*"
                element={
                  <Card>
                    <EmptyState
                      title="Страница не найдена"
                      description="Проверьте адрес или вернитесь к обзору."
                    >
                      <Link className="btn btn-secondary" to="/">
                        К обзору
                      </Link>
                    </EmptyState>
                  </Card>
                }
              />
            </Routes>
          )}
        </main>
        <footer className="app-footer">
          <span>FinTrack 2026</span>
          {isMockMode ? (
            <details>
              <summary>Демонстрация mock API</summary>
              <p>
                Следующий запрос операций завершится контролируемой ошибкой. Нажмите «Повторить
                запрос», чтобы восстановить экран. Данные сохранятся.
              </p>
              <Button
                variant="secondary"
                disabled={loading || transactions.saving || budgets.saving}
                onClick={demoError}
              >
                Показать ошибку API
              </Button>
            </details>
          ) : (
            <LegacyImport />
          )}
        </footer>
      </div>
    </div>
  );
}
