export const sessionLifetimeSeconds = 7 * 24 * 60 * 60;
export const resetLifetimeMinutes = 30;
export const resetRequestIntervalMs = 60_000;

export interface Credentials {
  email: string;
  password: string;
}

export function readEmail(value: unknown): string | undefined {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return email;
}

export function validPassword(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 8 && value.length <= 128;
}

export function validToken(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

export function readCredentials(input: unknown): Credentials | undefined {
  if (typeof input !== 'object' || input === null) return;
  const { email: rawEmail, password } = input as { email?: unknown; password?: unknown };
  const email = readEmail(rawEmail);
  if (email && validPassword(password)) return { email, password };
}
