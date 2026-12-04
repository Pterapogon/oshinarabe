import { readCredentials, sessionLifetimeSeconds } from './domain';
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
  issueSession(accountId: string, tokenHash: string, oldTokenHash: string, now: number, expiresAt: number): Promise<void>;
}

export interface AccountSecrets {
  newAccountId(): string;
  newToken(): string;
  digestToken(token: string): string;
  hashPassword(password: string): Promise<PasswordHash>;
  verifyPassword(password: string, stored?: PasswordHash): Promise<boolean>;
}

export class AccountError extends Error {
  constructor(readonly code: 'invalid_credentials' | 'login_failed' | 'email_in_use' | 'busy') {
    super(code);
  }
}

export function createAccountService(repository: AccountRepository, secrets: AccountSecrets) {
  let hashesInProgress = 0;

  async function withPassword(input: unknown, work: (credentials: Credentials) => Promise<string>) {
    const credentials = readCredentials(input);
    if (!credentials) throw new AccountError('invalid_credentials');
    if (hashesInProgress >= 4) throw new AccountError('busy');
    hashesInProgress++;
    try {
      return await work(credentials);
    } finally {
      hashesInProgress--;
    }
  }

  async function issueSession(accountId: string, oldToken: string) {
    const token = secrets.newToken();
    const now = Date.now();
    await repository.issueSession(
      accountId, secrets.digestToken(token), secrets.digestToken(oldToken),
      now, now + sessionLifetimeSeconds * 1000,
    );
    return token;
  }

  return {
    async signup(input: unknown, oldToken: string) {
      const id = await withPassword(input, async ({ email, password }) => {
        const id = secrets.newAccountId();
        const hash = await secrets.hashPassword(password);
        if (!await repository.create(id, email, hash)) throw new AccountError('email_in_use');
        return id;
      });
      return issueSession(id, oldToken);
    },
    async login(input: unknown, oldToken: string) {
      const id = await withPassword(input, async ({ email, password }) => {
        const account = await repository.findByEmail(email);
        if (!await secrets.verifyPassword(password, account) || !account) throw new AccountError('login_failed');
        return account.id;
      });
      return issueSession(id, oldToken);
    },
    async accountId(token: string) {
      if (!/^[a-f0-9]{64}$/.test(token)) return undefined;
      return repository.findSession(secrets.digestToken(token), Date.now());
    },
    async logout(token: string) {
      await repository.removeSession(secrets.digestToken(token));
    },
  };
}
