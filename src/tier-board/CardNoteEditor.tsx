import { useEffect, useRef, useState } from 'react';
import { cardNoteLimit } from './board';

interface CardNoteEditorProps {
  label: string;
  note: string;
  replacesNote: boolean;
  save: (text: string) => void;
  close: () => void;
}

export function CardNoteEditor({ label, note, replacesNote, save, close }: CardNoteEditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(note);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  return (
    <dialog className="share-board card-note-editor" ref={dialog} onClose={close} aria-labelledby="card-note-title">
      <h2 id="card-note-title">「{label}」にひとこと</h2>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) save(text);
      }}>
        <label htmlFor="card-note-text">ひとこと</label>
        <input id="card-note-text" value={text} maxLength={cardNoteLimit} autoFocus
          placeholder="例：結局、週３で買ってる" onChange={(event) => setText(event.target.value)} />
        {replacesNote && <p>表に添えられるひとことは１つです。追加すると、今のひとことを置き換えます。</p>}
        <div className="share-actions">
          <button type="submit" className="share-primary" disabled={!text.trim()}>反映する</button>
          {note && <button type="button" onClick={() => save('')}>削除</button>}
          <button type="button" onClick={() => dialog.current?.close()}>閉じる</button>
        </div>
      </form>
    </dialog>
  );
}
