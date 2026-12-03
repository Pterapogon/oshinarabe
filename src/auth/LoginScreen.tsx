import { AuthScreen, EmailField, PasswordField } from './AuthScreen';

export function LoginScreen() {
  return (
    <AuthScreen
      title="ログイン"
      action="ログイン"
      unavailableMessage="現在、ログイン機能は利用できません。"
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
