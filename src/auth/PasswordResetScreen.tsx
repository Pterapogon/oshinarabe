import { AuthScreen, EmailField } from './AuthScreen';

export function PasswordResetScreen() {
  return (
    <AuthScreen
      title="パスワード再設定"
      action="再設定メールを送る"
      unavailableMessage="現在、再設定メールは送信できません。"
      links={<a href="/login">ログインへ戻る</a>}
    >
      <EmailField />
    </AuthScreen>
  );
}
