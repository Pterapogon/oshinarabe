import { boardRanks, laneLabel } from './board';
import type { Board } from './board';

const width = 1120;
const margin = 32;
const headingHeight = 104;
const footerHeight = 48;
const rankWidth = 140;
const cardWidth = 122;
const cardHeight = 100;
const gap = 12;
const columns = Math.floor((width - margin * 2 - rankWidth - gap) / (cardWidth + gap));
const colors: Record<string, string> = {
  SSS: '#efa0b9', SS: '#f1a69b', S: '#f0ab98', A: '#f3cb94',
  B: '#eadc9b', C: '#c3d7b4', D: '#b7d5df',
};

function wrapLabel(ctx: CanvasRenderingContext2D, label: string, space: number) {
  const lines: string[] = [];
  let line = '';
  for (const character of label) {
    if (line && ctx.measureText(line + character).width > space) {
      lines.push(line);
      line = character;
    } else {
      line += character;
    }
  }
  lines.push(line);
  return lines;
}

function writeLabel(ctx: CanvasRenderingContext2D, label: string, x: number, y: number, space: number, height: number, fontSize: number) {
  let lines: string[];
  let lineHeight: number;
  do {
    ctx.font = `650 ${fontSize}px system-ui, sans-serif`;
    lineHeight = fontSize * 1.2;
    lines = wrapLabel(ctx, label, space);
    fontSize--;
  } while (lines.length * lineHeight > height && fontSize >= 10);

  const maxLines = Math.floor(height / lineHeight);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
  }
  lines.forEach((text, index) => {
    ctx.fillText(text, x, y + (index - (lines.length - 1) / 2) * lineHeight);
  });
}

async function loadImage(url: string) {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    return undefined;
  }
}

export async function exportBoardPng(board: Board, images: Readonly<Record<string, string>>): Promise<File> {
  const ranks = boardRanks(board);
  const heights = ranks.map((rank) => Math.max(1, Math.ceil(board.lanes[rank].length / columns)) * (cardHeight + gap) + gap);
  const height = headingHeight + heights.reduce((total, row) => total + row + gap, 0) + footerHeight;
  if (height > 8000) throw new Error('表が大きすぎて、1枚の画像にできません。段やカードを減らしてください。');

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('画像を作成できませんでした。');

  const decoded = new Map(await Promise.all(ranks.flatMap((rank) =>
    board.lanes[rank].filter((id) => images[id]).map(async (id) => [id, await loadImage(images[id])] as const),
  )));
  const ink = '#272821';
  ctx.fillStyle = '#f6f4ed';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = ink;
  ctx.font = '700 42px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('oshinarabe', margin, 52);
  ctx.textAlign = 'center';

  let y = headingHeight;
  ranks.forEach((rank, rankIndex) => {
    const label = laneLabel(rank);
    const rowHeight = heights[rankIndex];
    ctx.fillStyle = '#fffefa';
    ctx.fillRect(margin, y, width - margin * 2, rowHeight);
    ctx.fillStyle = Object.hasOwn(colors, label) ? colors[label] : '#e7e7dd';
    ctx.fillRect(margin, y, rankWidth, rowHeight);
    ctx.fillStyle = ink;
    writeLabel(ctx, label, margin + rankWidth / 2, y + rowHeight / 2, rankWidth - 18, rowHeight - 16, 22);

    board.lanes[rank].forEach((id, index) => {
      const x = margin + rankWidth + gap + (index % columns) * (cardWidth + gap);
      const top = y + gap + Math.floor(index / columns) * (cardHeight + gap);
      ctx.fillStyle = '#edf0e7';
      ctx.fillRect(x, top, cardWidth, cardHeight);
      const image = decoded.get(id);
      if (image) {
        const scale = Math.min(cardWidth / image.naturalWidth, cardHeight / image.naturalHeight);
        const w = image.naturalWidth * scale;
        const h = image.naturalHeight * scale;
        ctx.drawImage(image, x + (cardWidth - w) / 2, top + (cardHeight - h) / 2, w, h);
      } else {
        ctx.fillStyle = ink;
        writeLabel(
          ctx, images[id] ? '画像カード' : board.cards[id].label,
          x + cardWidth / 2, top + cardHeight / 2, cardWidth - 16, cardHeight - 12, 17,
        );
      }
    });
    y += rowHeight + gap;
  });

  ctx.textAlign = 'right';
  ctx.fillStyle = '#55564d';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('oshinarabe.jp', width - margin, height - footerHeight / 2);

  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!png) throw new Error('画像を作成できませんでした。');
  return new File([png], 'oshinarabe.png', { type: 'image/png' });
}
