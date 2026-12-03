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
