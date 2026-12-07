import { useEffect, useRef, useState } from 'react';
import type { Board } from './board';
import { exportBoardPng } from './exportPng';

const caption = '#oshinarabe';
const xComposer = 'https://x.com/intent/tweet?' + new URLSearchParams({ text: caption });

interface ShareBoardProps {
  board: Board;
  images: Readonly<Record<string, string>>;
  onClose: () => void;
}

export function ShareBoard({ board, images, onClose }: ShareBoardProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [image, setImage] = useState<{ file: File; url: string }>();
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    let active = true;
    let url: string | undefined;
    void exportBoardPng(board, images).then((file) => {
      if (!active) return;
      url = URL.createObjectURL(file);
      setImage({ file, url });
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : '画像を作成できませんでした。');
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [board, images]);

  const files = image ? [image.file] : [];
  const canShare = image && typeof navigator.share === 'function' && navigator.canShare?.({ files });

  async function share() {
    setSharing(true);
    setStatus('');
    try {
      await navigator.share({ files, text: caption });
    } catch (reason) {
      if (!(reason instanceof DOMException && reason.name === 'AbortError')) {
        setStatus('共有メニューを使えませんでした。PNGを保存して投稿してください。');
      }
    } finally {
      setSharing(false);
    }
  }

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(caption);
      setStatus('ハッシュタグをコピーしました。');
    } catch {
      setStatus('コピーできませんでした。表示されているハッシュタグを選択してコピーしてください。');
    }
  }

  return (
    <dialog className="share-board" ref={dialog} aria-labelledby="share-board-title" onClose={onClose}>
      <header>
        <h2 id="share-board-title">Tier表を共有</h2>
        <form method="dialog"><button type="submit" autoFocus>閉じる</button></form>
      </header>

      {error ? <p role="alert">{error}</p> : image ? (
        <>
          <img className="share-preview" src={image.url} alt="共有するTier表" />
          <div className="share-caption">
            <span>{caption}</span>
            <button type="button" onClick={() => void copyCaption()}>ハッシュタグをコピー</button>
          </div>
          <div className="share-actions">
            {canShare && <button type="button" className="share-primary" onClick={() => void share()} disabled={sharing}>共有メニューを開く</button>}
            <a className="share-primary" href={image.url} download={image.file.name}>PNGを保存</a>
            <a href={xComposer} target="_blank" rel="noopener noreferrer">Xで投稿</a>
            <a href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer">Instagramを開く</a>
          </div>
          <p>ブラウザから投稿するときは、保存したPNGを添付してください。Instagramではハッシュタグも貼り付けます。</p>
          <p role="status">{status}</p>
        </>
      ) : <p role="status">画像を作成中…</p>}
    </dialog>
  );
}
