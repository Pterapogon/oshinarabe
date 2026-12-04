import { AuthScreen, EmailField, PasswordField } from './AuthScreen';

export function LoginScreen() {
  return (
    <AuthScreen
      endpoint="/api/login"
      title="ログイン"
      action="ログイン"
      unavailableMessage="ログインできませんでした。時間をおいてお試しください。"
      links={
        <>
          <a href="/signup">新規登録</a>
          <a href="/reset-password">パスワード再設定</a>
        </>
      }
    >
      <EmailField />
      <PasswordField autoComplete="current-password" />
    </AuthScreen>
  );
}
