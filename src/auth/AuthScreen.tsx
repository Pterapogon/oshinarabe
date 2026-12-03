import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';

interface AuthScreenProps {
  title: string;
  action: string;
  unavailableMessage: string;
  children: ReactNode;
  links?: ReactNode;
}

export function AuthScreen({ title, action, unavailableMessage, children, links }: AuthScreenProps) {
  const [notice, setNotice] = useState('');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(unavailableMessage);
  }

  return (
    <main className="auth-screen">
      <a className="auth-home" href="/">推し並べ</a>
      <section className="auth-panel">
        <h1>{title}</h1>
        <form onSubmit={submit} onInput={() => setNotice('')}>
          {children}
          <button type="submit">{action}</button>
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
      <input type="email" autoComplete="email" required />
    </label>
  );
}

export function PasswordField({ autoComplete }: { autoComplete: 'current-password' | 'new-password' }) {
  return (
    <label>
      パスワード
      <input type="password" autoComplete={autoComplete} required />
    </label>
  );
}
