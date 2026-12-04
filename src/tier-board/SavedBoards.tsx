import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { emptyBoard, savedBoardLimit } from './board';
import type { Board } from './board';

interface Summary {
  id: string;
  title: string;
}

interface SavedBoardsProps {
  board: Board;
  images: Record<string, string>;
  replaceBoard: (board: Board) => void;
}

async function request<T>(path: string, options?: { method: string; body: unknown }, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/boards' + path, {
    signal,
    ...options && {
      method: options.method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options.body),
    },
  });

  if (response.status === 409) throw new Error('保存できる表は10件までです。保存済みの表を削除すると枠が空きます。');
  if (response.status === 401) throw new Error('ログインし直してください。');
  if (!response.ok) throw new Error('操作を完了できませんでした。もう一度お試しください。');
  return response.json() as Promise<T>;
}

export function SavedBoards({ board, images, replaceBoard }: SavedBoardsProps) {
  const [boards, setBoards] = useState<Summary[]>([]);
  const [current, setCurrent] = useState<string>();
  const [title, setTitle] = useState('');
  const [savedBoard, setSavedBoard] = useState<Board>(emptyBoard);
  const [savedTitle, setSavedTitle] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void request<{ boards: Summary[] }>('', undefined, controller.signal)
      .then((data) => setBoards(data.boards))
      .catch(() => {
        if (!controller.signal.aborted) setNotice('保存済みの表を読み込めませんでした。');
      });
    return () => controller.abort();
  }, []);

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setNotice('');
    try {
      await operation();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '操作を完了できませんでした。');
    } finally {
      setBusy(false);
    }
  }

  function canReplace() {
    return (board === savedBoard && title === savedTitle) || window.confirm('編集中の内容を破棄しますか？');
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;
    void run(async () => {
      const cards = Object.fromEntries(Object.entries(board.cards).map(([id, card]) => [
        id, images[id] ? { id, label: '画像カード' } : card,
      ]));
      const data = await request<Summary & { boards: Summary[] }>(current ? '/' + current : '', {
        method: current ? 'PUT' : 'POST',
        body: { title, board: { cards, lanes: board.lanes } },
      });
      setCurrent(data.id);
      setTitle(data.title);
      setSavedTitle(data.title);
      setSavedBoard(board);
      setBoards(data.boards);
      setNotice('ティア表を保存しました。');
    });
  }

  function open(id: string) {
    if (!canReplace()) return;
    void run(async () => {
      const data = await request<Summary & { board: Board }>('/' + id);
      replaceBoard(data.board);
      setCurrent(data.id);
      setTitle(data.title);
      setSavedTitle(data.title);
      setSavedBoard(data.board);
      setNotice('保存済みの表を開きました。');
    });
  }

  function startNew() {
    if (!canReplace()) return;
    replaceBoard(emptyBoard);
    setCurrent(undefined);
    setTitle('');
    setSavedTitle('');
    setSavedBoard(emptyBoard);
    setNotice('');
  }

  function remove(item: Summary) {
    if (!window.confirm(`「${item.title}」を削除しますか？`)) return;
    void run(async () => {
      const data = await request<{ boards: Summary[] }>('/' + item.id, { method: 'DELETE', body: {} });
      setBoards(data.boards);
      if (current === item.id) setCurrent(undefined);
      setNotice('保存済みの表を削除しました。');
    });
  }

  return (
    <section className="saved-boards" aria-labelledby="saved-boards-heading">
      <h2 id="saved-boards-heading">マイティア表</h2>
      <form onSubmit={save}>
        <label>
          表の名前
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} required disabled={busy} />
        </label>
        <button type="submit" disabled={busy || !title.trim() || (!current && boards.length >= savedBoardLimit)}>
          {current ? '上書き保存' : '新規保存'}
        </button>
        <button type="button" onClick={startNew} disabled={busy}>新しい表</button>
      </form>
      <p>{boards.length} / {savedBoardLimit} 件</p>
      {Object.keys(images).length > 0 && <p>画像を入れたカードは「画像カード」として保存されます。</p>}
      {boards.length >= savedBoardLimit && <p>新しい表を保存するには、保存済みの表を削除してください。</p>}
      <ul>
        {boards.map((item) => (
          <li key={item.id}>
            <span>{item.title}</span>
            <button type="button" disabled={busy} onClick={() => open(item.id)} aria-label={item.title + 'を開く'}>開く</button>
            <button type="button" disabled={busy} onClick={() => remove(item)} aria-label={item.title + 'を削除'}>削除</button>
          </li>
        ))}
      </ul>
      <p role="status">{notice}</p>
    </section>
  );
}
