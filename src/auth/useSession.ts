import { useEffect, useState } from 'react';

export function useSession() {
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/session', { signal: controller.signal })
      .then((response) => response.ok && response.json())
      .then((session) => setAuthenticated(session?.authenticated === true))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  async function logout() {
    const response = await fetch('/api/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!response.ok) throw new Error('Logout failed');
    window.location.replace('/');
  }

  return { authenticated, logout };
}
