import { useState, type FormEvent } from 'react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { login, register } from '../store/authSlice';
import { errorMessage } from '../utils/errors';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
export function AuthPage() {
  const dispatch = useAppDispatch();
  const busy = useAppSelector((s) => s.auth.busy);
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [requestError, setRequestError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    const fields: typeof errors = {};
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      fields.email = 'Укажите электронную почту.';
    if (password.length < 10 || password.length > 128)
      fields.password = 'Пароль должен содержать от 10 до 128 символов.';
    setErrors(fields);
    if (Object.keys(fields).length) return;
    setRequestError('');
    try {
      await dispatch((creating ? register : login)({ email: email.trim(), password })).unwrap();
    } catch (error) {
      setRequestError(errorMessage(error));
    }
  }
  return (
    <main className="auth-page">
      <div className="auth-intro">
        <span className="brand-icon" aria-hidden="true">
          ₽
        </span>
        <p className="eyebrow">FINTRACK</p>
        <h1>
          Ваши финансы.
          <br />
          Ваша ясная картина.
        </h1>
        <p className="muted">
          Операции и бюджеты сохраняются в вашем аккаунте. Войдите, чтобы продолжить с любого
          устройства.
        </p>
        <a className="text-link" href="../">
          О проекте
        </a>
      </div>
      <Card>
        <h2>{creating ? 'Создать аккаунт' : 'Вход в FinTrack'}</h2>
        <form
          className="editor"
          noValidate
          onSubmit={(event) => {
            void submit(event);
          }}
        >
          <fieldset disabled={busy}>
            <legend className="sr-only">Данные аккаунта</legend>
            <Input
              label="Электронная почта"
              type="email"
              autoComplete="username"
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              required
            />
            <Input
              label="Пароль"
              type="password"
              autoComplete={creating ? 'new-password' : 'current-password'}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              hint="От 10 до 128 символов"
              required
            />
          </fieldset>
          {requestError && (
            <p className="error-panel" role="alert">
              {requestError}
            </p>
          )}
          <div className="form-actions">
            <Button type="submit" disabled={busy}>
              {busy ? 'Подождите…' : creating ? 'Зарегистрироваться' : 'Войти'}
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setCreating((value) => !value);
                setErrors({});
                setRequestError('');
              }}
            >
              {creating ? 'Уже есть аккаунт' : 'Создать аккаунт'}
            </Button>
          </div>
        </form>
      </Card>
    </main>
  );
}
