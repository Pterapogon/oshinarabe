import { savedBoardLimit } from './board';

export interface Summary {
  id: string;
  title: string;
}

export async function requestSavedBoards<T>(path: string, options?: { method: string; body: unknown }, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/boards' + path, {
    signal,
    ...options && {
      method: options.method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options.body),
    },
  });

  if (response.status === 409) throw new Error(`保存できる表は${savedBoardLimit}件までです。保存済みの表を削除すると枠が空きます。`);
  if (response.status === 401) throw new Error('ログインし直してください。');
  if (!response.ok) throw new Error('操作を完了できませんでした。もう一度お試しください。');
  return response.json() as Promise<T>;
}
