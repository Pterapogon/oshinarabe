import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { BrandLogo } from '../BrandLogo';

interface AuthScreenProps {
  title: string;
  action: string;
  unavailableMessage: string;
  children: ReactNode;
  links?: ReactNode;
  endpoint?: '/api/login' | '/api/signup';
  submitFields?: (fields: FormData) => Promise<string>;
  completedMessage?: string;
}

export function AuthScreen({ title, action, unavailableMessage, children, links, endpoint, submitFields, completedMessage }: AuthScreenProps) {
  const [notice, setNotice] = useState('');

  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!endpoint && !submitFields) {
      setNotice(unavailableMessage);
      return;
    }
    const fields = new FormData(event.currentTarget);
    setPending(true);
    try {
      if (submitFields) {
        setNotice(await submitFields(fields));
        return;
      }
      if (!endpoint) return;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fields.get('email'), password: fields.get('password') }),
      });
      if (response.ok) {
        window.location.assign('/');
        return;
      }
      const message = {
        400: 'メールアドレスと8〜128文字のパスワードを入力してください。',
        401: 'メールアドレスまたはパスワードが正しくありません。',
        409: 'このメールアドレスは登録済みです。ログイン画面から入るか、パスワードを再設定してください。',
        429: 'リクエストが集中しています。少し待ってからもう一度お試しください。',
      }[response.status];
      setNotice(message ?? unavailableMessage);
    } catch {
      setNotice(unavailableMessage);
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-screen">
      <a className="auth-home" href="/"><BrandLogo /></a>
      <section className="auth-panel">
        <h1>{title}</h1>
        {completedMessage ? <p role="status">{completedMessage}</p> : <form method="post" onSubmit={submit} onInput={() => setNotice('')}>
          {children}
          <button type="submit" disabled={pending}>{action}</button>
          <p role="status">{notice}</p>
        </form>}
        {links && <nav aria-label="アカウント">{links}</nav>}
      </section>
    </main>
  );
}

export function EmailField() {
  return (
    <label>
      メールアドレス
      <input name="email" type="email" maxLength={254} autoComplete="email" required />
    </label>
  );
}

export function PasswordField({ autoComplete, name = 'password', label = 'パスワード' }: {
  autoComplete: 'current-password' | 'new-password';
  name?: string;
  label?: string;
}) {
  return (
    <label>
      {label}
      <input name={name} type="password" minLength={8} maxLength={128} autoComplete={autoComplete} required />
    </label>
  );
}
