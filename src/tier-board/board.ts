export const tiers = ['S', 'A', 'B', 'C'] as const;
export type Lane = (typeof tiers)[number] | 'pool';

interface Card {
  id: string;
  label: string;
}

export interface Board {
  cards: Record<string, Card>;
  lanes: Record<Lane, string[]>;
}

export const emptyBoard: Board = {
  cards: {},
  lanes: { S: [], A: [], B: [], C: [], pool: [] },
};

export function addCard(board: Board, card: Card): Board {
  return {
    cards: { ...board.cards, [card.id]: card },
    lanes: { ...board.lanes, pool: [...board.lanes.pool, card.id] },
  };
}

export function moveCard(board: Board, id: string, lane: Lane, before?: string): Board {
  if (!Object.hasOwn(board.cards, id) || id === before) return board;

  const lanes = { ...board.lanes };
  for (const key of [...tiers, 'pool'] as const) {
    lanes[key] = lanes[key].filter((cardId) => cardId !== id);
  }

  const target = lanes[lane];
  const index = before === undefined ? -1 : target.indexOf(before);
  target.splice(index === -1 ? target.length : index, 0, id);
  return { ...board, lanes };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readBoard(input: unknown): Board | undefined {
  if (!isRecord(input) || !isRecord(input.cards) || !isRecord(input.lanes)) return;

  const cards: Board['cards'] = {};
  const lanes: Board['lanes'] = { S: [], A: [], B: [], C: [], pool: [] };
  for (const [id, card] of Object.entries(input.cards)) {
    if (!/^[a-f0-9-]{36}$/.test(id) || !isRecord(card) || card.id !== id
      || typeof card.label !== 'string' || !card.label.trim() || card.label.length > 80) return;
    cards[id] = { id, label: card.label };
  }

  const seen = new Set<string>();
  for (const lane of [...tiers, 'pool'] as const) {
    const ids = input.lanes[lane];
    if (!Array.isArray(ids)) return;
    for (const id of ids) {
      if (typeof id !== 'string' || !Object.hasOwn(cards, id) || seen.has(id)) return;
      seen.add(id);
      lanes[lane].push(id);
    }
  }

  if (seen.size !== Object.keys(cards).length) return;
  return { cards, lanes };
}

export const savedBoardLimit = 10;

export const boardTitleLimit = 80;

export function readBoardTitle(input: unknown): string | undefined {
  if (typeof input !== 'string') return;
  const title = input.trim();
  return title.length > 0 && title.length <= boardTitleLimit ? title : undefined;
}
