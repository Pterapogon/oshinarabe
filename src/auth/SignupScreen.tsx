import { AuthScreen, EmailField, PasswordField } from './AuthScreen';

export function SignupScreen() {
  return (
    <AuthScreen
      endpoint="/api/signup"
      title="新規登録"
      action="登録する"
      unavailableMessage="登録処理に接続できませんでした。アプリとデータベースの起動状態を確認してください。"
      links={
        <>
          <a href="/login">ログインへ戻る</a>
          <a href="/reset-password">パスワード再設定</a>
        </>
      }
    >
      <EmailField />
      <PasswordField autoComplete="new-password" />
    </AuthScreen>
  );
}
