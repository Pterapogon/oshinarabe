import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';

interface AuthScreenProps {
  title: string;
  action: string;
  unavailableMessage: string;
  children: ReactNode;
  links?: ReactNode;
  endpoint?: '/api/login' | '/api/signup';
}

export function AuthScreen({ title, action, unavailableMessage, children, links, endpoint }: AuthScreenProps) {
  const [notice, setNotice] = useState('');

  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!endpoint) {
      setNotice(unavailableMessage);
      return;
    }
    const fields = new FormData(event.currentTarget);
    setPending(true);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fields.get('email'), password: fields.get('password') }),
      });
      if (response.ok) {
        window.location.assign('/');
        return;
      }
      setNotice(response.status === 401 ? 'メールアドレスまたはパスワードが正しくありません。'
        : response.status === 400 ? 'メールアドレスと8〜128文字のパスワードを入力してください。'
        : unavailableMessage);
    } catch {
      setNotice(unavailableMessage);
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-screen">
      <a className="auth-home" href="/">oshinarabe</a>
      <section className="auth-panel">
        <h1>{title}</h1>
        <form method="post" onSubmit={submit} onInput={() => setNotice('')}>
          {children}
          <button type="submit" disabled={pending}>{action}</button>
          <p role="status">{notice}</p>
        </form>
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

export function PasswordField({ autoComplete }: { autoComplete: 'current-password' | 'new-password' }) {
  return (
    <label>
      パスワード
      <input name="password" type="password" minLength={8} maxLength={128} autoComplete={autoComplete} required />
    </label>
  );
}
