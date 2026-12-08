import { useEffect, useRef, useState } from 'react';
import type { DragEvent, FormEvent } from 'react';
import { useSession } from '../auth/useSession';
import { addCard, addRank, boardRanks, emptyBoard, laneLabel, moveCard, setCardNote } from './board';
import type { Board, Lane } from './board';
import { CardNoteEditor } from './CardNoteEditor';
import { RankControls } from './RankControls';
import { SavedBoards } from './SavedBoards';
import { ShareBoard } from './ShareBoard';
import { BrandLogo } from '../BrandLogo';

const cardFormat = 'application/x-oshinarabe-card';

export function TierBoard() {
  const { authenticated, logout } = useSession();
  const [board, setBoard] = useState(emptyBoard);
  const [label, setLabel] = useState('');
  const [selected, setSelected] = useState<string>();
  const [dragging, setDragging] = useState<string>();
  const [notice, setNotice] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [noteCardId, setNoteCardId] = useState<string>();
  const [images, setImages] = useState<Record<string, string>>({});
  const imageUrls = useRef<string[]>([]);

  useEffect(() => () => imageUrls.current.splice(0).forEach((url) => URL.revokeObjectURL(url)), []);

  function replaceBoard(next: Board) {
    setNoteCardId(undefined);
    imageUrls.current.splice(0).forEach((url) => URL.revokeObjectURL(url));
    setImages({});
    setSelected(undefined);
    setDragging(undefined);
    setBoard(next);
  }

  function addText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = label.trim();
    if (!name) return;
    const id = crypto.randomUUID();
    setBoard((current) => addCard(current, { id, label: name }));
    setLabel('');
    setNotice(`${name}を候補に追加しました。`);
  }

  function addImages(files: FileList | null) {
    if (!files) return;
    const cards = Array.from(files)
      .filter((file) => /^image\/(png|jpeg|webp|gif|avif)$/.test(file.type))
      .map((file) => {
        const url = URL.createObjectURL(file);
        imageUrls.current.push(url);
        return { id: crypto.randomUUID(), label: file.name, url };
      });
    if (cards.length === 0) {
      setNotice('PNG、JPEG、WebP、GIF、AVIFの画像を選んでください。');
      return;
    }
    setImages((current) => ({ ...current, ...Object.fromEntries(cards.map(({ id, url }) => [id, url])) }));
    setBoard((current) => cards.reduce(addCard, current));
    setNotice(`画像を${cards.length}枚追加しました。`);
  }

  function addBoardRank(name: string) {
    const next = addRank(board, name);
    if (next === board) return false;
    setBoard(next);
    setNotice('ランクを追加しました。');
    return true;
  }

  function move(id: string, lane: Lane, before?: string) {
    const card = board.cards[id];
    if (!card || !Object.hasOwn(board.cards, id) || id === before) return;

    setBoard((current) => moveCard(current, id, lane, before));
    setSelected(undefined);
    setNotice(`${card.label}を${lane === 'pool' ? '候補' : laneLabel(lane) + '段'}に移動しました。`);
  }

  function allowDrop(event: DragEvent) {
    if (!event.dataTransfer.types.includes(cardFormat)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }

  function drop(event: DragEvent, lane: Lane, before?: string) {
    if (!event.dataTransfer.types.includes(cardFormat)) return;
    event.preventDefault();
    event.stopPropagation();
    const id = event.dataTransfer.getData(cardFormat);
    move(id, lane, before);
    setDragging(undefined);
  }

  function renderLane(lane: Lane) {
    const name = laneLabel(lane);
    const accessibleName = lane === 'pool' ? name : `${name}段`;
    return (
      <section
        key={lane}
        className="lane"
        data-lane={lane}
        aria-label={accessibleName}
        onDragOver={allowDrop}
        onDrop={(event) => drop(event, lane)}
      >
        <button
          className="lane-label"
          type="button"
          aria-label={selected ? `${accessibleName}の末尾に移動` : accessibleName}
          disabled={!selected}
          onClick={() => selected && move(selected, lane)}
        >
          {name}
        </button>
        <div className="lane-cards">
          {board.lanes[lane].map((id) => {
            const card = board.cards[id];
            return (
              <div className="tier-card" key={id}>
                <button
                  type="button"
                  className="card"
                  draggable
                  aria-describedby={board.note?.cardId === id ? "tier-card-note" : undefined}
                  aria-pressed={selected === id}
                  data-dragging={dragging === id}
                  onClick={() => {
                    if (selected && selected !== id) move(selected, lane, id);
                    else setSelected(selected === id ? undefined : id);
                  }}
                  onDragStart={(event) => {
                    event.dataTransfer.setData(cardFormat, id);
                    event.dataTransfer.effectAllowed = 'move';
                    setDragging(id);
                  }}
                  onDragEnd={() => setDragging(undefined)}
                  onDrop={(event) => drop(event, lane, id)}
                >
                  {images[id] ? <img src={images[id]} alt={card.label} draggable={false} /> : card.label}
                </button>
                {board.note?.cardId === id && <p id="tier-card-note" className="card-note">{board.note.text}</p>}
                {selected === id && (
                  <button className="card-note-action" type="button" onClick={() => setNoteCardId(id)}>
                    {board.note?.cardId === id ? 'ひとことを編集' : 'ひとことを添える'}
                    <span className="sr-only">（{card.label}）</span>
                  </button>
                )}
              </div>
            );
          })}
          {board.lanes[lane].length === 0 && <span className="empty">{lane === 'pool' ? 'ここに候補が並びます' : 'カードをここへ'}</span>}
        </div>
      </section>
    );
  }

  const tiers = boardRanks(board);

  return (
    <main className="workspace" onKeyDown={(event) => event.key === 'Escape' && setSelected(undefined)}>
      <header>
        <div className="workspace-heading">
          <h1><BrandLogo /></h1>
          <div className="workspace-heading-actions">
            <button type="button" className="board-share" onClick={() => setShareOpen(true)}
              disabled={!tiers.some((tier) => board.lanes[tier].length)}>共有する</button>
            {authenticated ? (
              <button type="button" onClick={() => {
                void logout().catch(() => setNotice('ログアウトできませんでした。'));
              }}>ログアウト</button>
            ) : <a href="/login">ログイン</a>}
          </div>
        </div>
        <p>カードをドラッグ、またはカードを選んで移動先の段を押してください。カードを選ぶと、ひとことも添えられます。</p>
        {authenticated && <RankControls activeRanks={board.customRanks ?? []} onAdd={addBoardRank} />}
      </header>
      <div className="editor-layout">
        <aside className="pool" aria-labelledby="pool-heading">
          <h2 id="pool-heading">候補カード</h2>
          <div className="controls">
            <form onSubmit={addText}>
              <label className="sr-only" htmlFor="card-label">カードの名前</label>
              <input id="card-label" placeholder="カードの名前" value={label} maxLength={80} onChange={(event) => setLabel(event.target.value)} />
              <button type="submit" disabled={!label.trim()}>追加</button>
            </form>
            <label className="image-picker">
              <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" multiple onChange={(event) => {
                addImages(event.currentTarget.files);
                event.currentTarget.value = '';
              }} />
              画像を追加
            </label>
          </div>
          {renderLane('pool')}
        </aside>
        <div className="tier-board" role="region" aria-label="Tier表">{tiers.map(renderLane)}</div>
      </div>
      {noteCardId && board.cards[noteCardId] && (
        <CardNoteEditor
          label={board.cards[noteCardId].label}
          note={board.note?.cardId === noteCardId ? board.note.text : ''}
          replacesNote={Boolean(board.note && board.note.cardId !== noteCardId)}
          save={(text) => {
            setBoard((current) => setCardNote(current, noteCardId, text));
            setNoteCardId(undefined);
            setNotice(text ? 'ひとことを添えました。' : 'ひとことを削除しました。');
          }}
          close={() => setNoteCardId(undefined)}
        />
      )}
      {shareOpen && <ShareBoard board={board} images={images} onClose={() => setShareOpen(false)} />}
      {authenticated && <SavedBoards board={board} images={images} replaceBoard={replaceBoard} />}
      <p className="sr-only" role="status">{notice}</p>
    </main>
  );
}
