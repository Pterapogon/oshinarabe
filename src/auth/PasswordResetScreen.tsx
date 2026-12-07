import { useEffect, useState } from 'react';
import { AuthScreen, EmailField, PasswordField } from './AuthScreen';

async function send(path: 'request' | 'complete', data: Record<string, string>) {
  return fetch('/api/password-reset/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

function readResetToken() {
  return new URLSearchParams(window.location.hash.slice(1)).get('token');
}

export function PasswordResetScreen() {
  const [token, setToken] = useState(readResetToken);
  const [completed, setCompleted] = useState(false);
  useEffect(() => {
    function updateToken() {
      setToken(readResetToken());
      setCompleted(false);
    }
    window.addEventListener('hashchange', updateToken);
    return () => window.removeEventListener('hashchange', updateToken);
  }, []);

  const inboxUrl = import.meta.env.VITE_RESET_INBOX_URL;
  const login = <a href="/login">ログインへ戻る</a>;

  if (token !== null) {
    return (
      <AuthScreen
        key="complete"
        title="新しいパスワードを設定"
        action="パスワードを更新"
        unavailableMessage="パスワードを更新できませんでした。時間をおいてお試しください。"
        links={<>{login}{!completed && <a href="/reset-password" onClick={() => { setToken(null); setCompleted(false); }}>メールを再送する</a>}</>}
        completedMessage={completed ? 'パスワードを更新しました。新しいパスワードでログインしてください。' : undefined}
        submitFields={async (fields) => {
          const password = String(fields.get('password') ?? '');
          if (password !== fields.get('confirmation')) return 'パスワードが一致しません。';

          const response = await send('complete', { token, password });
          if (response.ok) {
            window.history.replaceState(null, '', '/reset-password');
            setCompleted(true);
            return '';
          }
          if (response.status === 400) return 'リンクが無効か、有効期限が切れています。再設定メールをもう一度送ってください。';
          throw new Error('Password reset unavailable');
        }}
      >
        <PasswordField autoComplete="new-password" label="新しいパスワード" />
        <PasswordField autoComplete="new-password" name="confirmation" label="新しいパスワード（確認）" />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      key="request"
      title="パスワード再設定"
      action="再設定メールを送る"
      unavailableMessage="現在、再設定メールは送信できません。"
      links={
        <>
          {login}
          {inboxUrl && <a href={inboxUrl} target="_blank" rel="noopener noreferrer">開発用受信箱を開く</a>}
        </>
      }
      submitFields={async (fields) => {
        const response = await send('request', { email: String(fields.get('email') ?? '') });
        if (response.status === 400) return 'メールアドレスを確認してください。';
        if (response.status === 503 || response.status === 404) {
          return '開発用受信箱に接続できません。起動スクリプトでDockerを起動し直してください。';
        }
        if (response.status !== 202) return '再設定の受付中にサーバーでエラーが発生しました。';
        return '登録済みのアドレスなら、開発用受信箱に再設定メールが届きます。';
      }}
    >
      <EmailField />
    </AuthScreen>
  );
}
