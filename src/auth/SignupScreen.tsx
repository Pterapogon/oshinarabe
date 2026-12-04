import { AuthScreen, EmailField, PasswordField } from './AuthScreen';

export function SignupScreen() {
  return (
    <AuthScreen
      endpoint="/api/signup"
      title="新規登録"
      action="登録する"
      unavailableMessage="登録できませんでした。入力内容を確認してください。"
      links={<a href="/login">ログインへ戻る</a>}
    >
      <EmailField />
      <PasswordField autoComplete="new-password" />
    </AuthScreen>
  );
}
