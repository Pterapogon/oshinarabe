import { readCredentials, readEmail, resetLifetimeMinutes, resetRequestIntervalMs, sessionLifetimeSeconds, validPassword, validToken } from './domain';
import type { Credentials } from './domain';

export interface PasswordHash {
  salt: string;
  hash: string;
}

export interface Account extends PasswordHash {
  id: string;
}

export interface AccountRepository {
  findByEmail(email: string): Promise<Account | undefined>;
  create(id: string, email: string, password: PasswordHash): Promise<boolean>;
  findSession(tokenHash: string, now: number): Promise<string | undefined>;
  removeSession(tokenHash: string): Promise<void>;
  issueSession(account: Account, tokenHash: string, oldTokenHash: string, now: number, expiresAt: number): Promise<boolean>;
  issueReset(accountId: string, tokenHash: string, now: number, expiresAt: number, allowBefore: number): Promise<boolean>;
  cancelReset(accountId: string, tokenHash: string): Promise<void>;
  resetPassword(tokenHash: string, password: PasswordHash, now: number): Promise<boolean>;
}

export interface AccountSecrets {
  newAccountId(): string;
  newToken(): string;
  digestToken(token: string): string;
  hashPassword(password: string): Promise<PasswordHash>;
  verifyPassword(password: string, stored?: PasswordHash): Promise<boolean>;
}

export interface ResetMailer {
  available(): Promise<boolean>;
  send(email: string, token: string): Promise<void>;
}

export class AccountError extends Error {
  constructor(readonly code: 'invalid_credentials' | 'login_failed' | 'email_in_use' | 'busy' | 'invalid_reset' | 'mail_unavailable') {
    super(code);
  }
}

export function createAccountService(repository: AccountRepository, secrets: AccountSecrets, resetMailer?: ResetMailer) {
  let hashesInProgress = 0;

  async function withHashSlot<T>(work: () => Promise<T>) {
    if (hashesInProgress >= 4) throw new AccountError('busy');
    hashesInProgress++;
    try {
      return await work();
    } finally {
      hashesInProgress--;
    }
  }

  function withCredentials(input: unknown, work: (credentials: Credentials) => Promise<Account>) {
    const credentials = readCredentials(input);
    if (!credentials) throw new AccountError('invalid_credentials');
    return withHashSlot(() => work(credentials));
  }

  async function issueSession(account: Account, oldToken: string) {
    const token = secrets.newToken();
    const now = Date.now();
    if (!await repository.issueSession(
      account, secrets.digestToken(token), secrets.digestToken(oldToken),
      now, now + sessionLifetimeSeconds * 1000,
    )) throw new AccountError('login_failed');
    return token;
  }

  return {
    async signup(input: unknown, oldToken: string) {
      const account = await withCredentials(input, async ({ email, password }) => {
        const id = secrets.newAccountId();
        const hash = await secrets.hashPassword(password);
        if (!await repository.create(id, email, hash)) throw new AccountError('email_in_use');
        return { id, ...hash };
      });
      return issueSession(account, oldToken);
    },
    async login(input: unknown, oldToken: string) {
      const account = await withCredentials(input, async ({ email, password }) => {
        const account = await repository.findByEmail(email);
        if (!await secrets.verifyPassword(password, account) || !account) throw new AccountError('login_failed');
        return account;
      });
      return issueSession(account, oldToken);
    },
    async accountId(token: string) {
      if (!validToken(token)) return undefined;
      return repository.findSession(secrets.digestToken(token), Date.now());
    },
    async requestReset(input: unknown) {
      const email = readEmail((input as { email?: unknown } | null)?.email);
      if (!email) throw new AccountError('invalid_credentials');
      if (!resetMailer || !await resetMailer.available()) throw new AccountError('mail_unavailable');
      const account = await repository.findByEmail(email);
      if (!account) return;

      const token = secrets.newToken();
      const tokenHash = secrets.digestToken(token);
      const now = Date.now();
      if (!await repository.issueReset(
        account.id, tokenHash, now, now + resetLifetimeMinutes * 60_000, now - resetRequestIntervalMs,
      )) return;

      try {
        await resetMailer.send(email, token);
      } catch {
        await repository.cancelReset(account.id, tokenHash);
        console.error('Password reset email delivery failed.');
      }
    },
    async completeReset(input: unknown) {
      const { token, password } = (input ?? {}) as { token?: unknown; password?: unknown };
      if (!validToken(token)) throw new AccountError('invalid_reset');
      if (!validPassword(password)) throw new AccountError('invalid_credentials');

      const hash = await withHashSlot(() => secrets.hashPassword(password));
      if (!await repository.resetPassword(secrets.digestToken(token), hash, Date.now())) {
        throw new AccountError('invalid_reset');
      }
    },
    async logout(token: string) {
      await repository.removeSession(secrets.digestToken(token));
    },
  };
}
