import { AuthScreen, EmailField, PasswordField } from './AuthScreen';

export function LoginScreen() {
  return (
    <AuthScreen
      title="ログイン"
      action="ログイン"
      unavailableMessage="現在、ログイン機能は利用できません。"
      links={<a href="/signup">新規登録</a>}
    >
      <EmailField />
      <PasswordField autoComplete="current-password" />
    </AuthScreen>
  );
}
