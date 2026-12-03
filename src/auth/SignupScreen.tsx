import { AuthScreen, EmailField, PasswordField } from './AuthScreen';

export function SignupScreen() {
  return (
    <AuthScreen
      title="新規登録"
      action="登録する"
      unavailableMessage="現在、新規登録機能は利用できません。"
      links={<a href="/login">ログインへ戻る</a>}
    >
      <EmailField />
      <PasswordField autoComplete="new-password" />
    </AuthScreen>
  );
}
