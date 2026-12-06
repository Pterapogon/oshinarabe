export const sessionLifetimeSeconds = 7 * 24 * 60 * 60;

export interface Credentials {
  email: string;
  password: string;
}

export function readCredentials(input: unknown): Credentials | undefined {
  if (typeof input !== 'object' || input === null) return;
  const { email: rawEmail, password } = input as { email?: unknown; password?: unknown };
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254
    || typeof password !== 'string' || password.length < 8 || password.length > 128) return;
  return { email, password };
}
