import { useEffect, type ReactNode } from 'react';
import { isMockMode } from '../api/api';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { restoreSession, sessionExpired } from '../store/authSlice';
import { AuthPage } from '../pages/AuthPage';
import { ErrorState, LoadingState } from './StatePanel';
export function SessionGate({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const auth = useAppSelector((s) => s.auth);
  useEffect(() => {
    if (!isMockMode) void dispatch(restoreSession());
    const expired = () => {
      dispatch(sessionExpired());
    };
    window.addEventListener('fintrack:unauthorized', expired);
    return () => window.removeEventListener('fintrack:unauthorized', expired);
  }, [dispatch]);
  if (isMockMode) return children;
  if (auth.status === 'idle' || auth.status === 'loading')
    return (
      <main className="auth-page">
        <LoadingState />
      </main>
    );
  if (auth.status === 'error')
    return (
      <main className="auth-page">
        <ErrorState
          message={auth.error ?? 'Не удалось загрузить сессию.'}
          onRetry={() => {
            void dispatch(restoreSession());
          }}
        />
      </main>
    );
  return auth.user ? children : <AuthPage />;
}
