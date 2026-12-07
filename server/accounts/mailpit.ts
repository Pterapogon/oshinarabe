import type { ResetMailer } from './application';
import { resetLifetimeMinutes } from './domain';

export function mailpitPasswordReset(env: Record<string, string>): ResetMailer | undefined {
  if (!env.RESET_MAILPIT_URL || !env.RESET_ORIGIN) return;

  const sendUrl = new URL('/api/v1/send', env.RESET_MAILPIT_URL);
  const readinessUrl = new URL('/readyz', env.RESET_MAILPIT_URL);
  const resetUrl = new URL('/reset-password', env.RESET_ORIGIN);
  return {
    async available() {
      try {
        return (await fetch(readinessUrl, { signal: AbortSignal.timeout(3000) })).ok;
      } catch {
        return false;
      }
    },
    async send(email, token) {
      const link = new URL(resetUrl);
      link.hash = new URLSearchParams({ token }).toString();
      const response = await fetch(sendUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          From: { Email: 'accounts@oshinarabe.test', Name: 'oshinarabe' },
          To: [{ Email: email }],
          Subject: 'oshinarabe パスワード再設定',
          Text: `次のリンクから新しいパスワードを設定してください。リンクは${resetLifetimeMinutes}分間有効です。\n\n${link.href}\n\n心当たりがなければ、このメールを破棄してください。`,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error('Mailpit rejected the message');
    },
  };
}
