export const tiers = ['S', 'A', 'B', 'C'] as const;
export const optionalRanks = ['SSS', 'SS', 'D'] as const;
export const rankNameLimit = 24;
export type Lane = (typeof tiers)[number] | 'pool' | `rank:${string}`;

function customLane(name: string): `rank:${string}` {
  return `rank:${name}`;
}

export function laneLabel(lane: Lane): string {
  return lane === 'pool' ? '候補' : lane.replace(/^rank:/, '');
}

export function boardRanks(board: Board): Lane[] {
  const names = board.customRanks ?? [];
  const leading = optionalRanks.slice(0, 2).filter((name) => names.includes(name));
  const trailing = names.filter((name) => !leading.some((preset) => preset === name) && name !== 'D');
  return [
    ...leading.map(customLane),
    ...tiers,
    ...(names.includes('D') ? [customLane('D')] : []),
    ...trailing.map(customLane),
  ];
}

function readRankName(value: unknown): string | undefined {
  if (typeof value !== 'string') return;
  const name = value.trim();
  if (!name || name.length > rankNameLimit || /[\u0000-\u001f\u007f]/.test(name)) return;
  const uppercase = name.toUpperCase();
  return optionalRanks.find((preset) => preset === uppercase) ?? name;
}

export function addRank(board: Board, value: string): Board {
  const name = readRankName(value);
  if (!name || boardRanks(board).some((lane) => laneLabel(lane).toUpperCase() === name.toUpperCase())) return board;
  return {
    ...board,
    customRanks: [...(board.customRanks ?? []), name],
    lanes: { ...board.lanes, [customLane(name)]: [] },
  };
}

interface Card {
  id: string;
  label: string;
}

export const cardNoteLimit = 48;

interface CardNote {
  cardId: string;
  text: string;
}

export interface Board {
  cards: Record<string, Card>;
  lanes: Record<Lane, string[]>;
  customRanks?: string[];
  note?: CardNote;
}

export const emptyBoard: Board = {
  cards: {},
  lanes: { S: [], A: [], B: [], C: [], pool: [] },
};

export function addCard(board: Board, card: Card): Board {
  return {
    ...board,
    cards: { ...board.cards, [card.id]: card },
    lanes: { ...board.lanes, pool: [...board.lanes.pool, card.id] },
  };
}

export function moveCard(board: Board, id: string, lane: Lane, before?: string): Board {
  if (!Object.hasOwn(board.cards, id) || !Object.hasOwn(board.lanes, lane) || id === before) return board;

  const lanes = { ...board.lanes };
  for (const key of [...boardRanks(board), 'pool'] as const) {
    lanes[key] = lanes[key].filter((cardId) => cardId !== id);
  }

  const target = lanes[lane];
  const index = before === undefined ? -1 : target.indexOf(before);
  target.splice(index === -1 ? target.length : index, 0, id);
  return { ...board, lanes };
}

export function setCardNote(board: Board, cardId: string, value: string): Board {
  const text = value.trim();
  if (!Object.hasOwn(board.cards, cardId) || text.length > cardNoteLimit || /[\u0000-\u001f\u007f]/.test(text)) return board;
  if (text) return { ...board, note: { cardId, text } };
  if (board.note?.cardId !== cardId) return board;
  const { note: _removed, ...remaining } = board;
  return remaining;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readBoard(input: unknown): Board | undefined {
  if (!isRecord(input) || !isRecord(input.cards) || !isRecord(input.lanes)) return;

  const cards: Board['cards'] = {};
  let structure = emptyBoard;
  if (input.customRanks !== undefined) {
    if (!Array.isArray(input.customRanks)) return;
    const names = new Set<string>(tiers);
    const customRanks: string[] = [];
    for (const value of input.customRanks) {
      const name = readRankName(value);
      if (!name || name !== value || names.has(name.toUpperCase())) return;
      names.add(name.toUpperCase());
      customRanks.push(name);
    }
    if (customRanks.length) structure = { ...emptyBoard, customRanks };
  }

  const lanes = { ...emptyBoard.lanes };
  for (const [id, card] of Object.entries(input.cards)) {
    if (!/^[a-f0-9-]{36}$/.test(id) || !isRecord(card) || card.id !== id
      || typeof card.label !== 'string' || !card.label.trim() || card.label.length > 80) return;
    cards[id] = { id, label: card.label };
  }

  const seen = new Set<string>();
  for (const lane of [...boardRanks(structure), 'pool'] as const) {
    const ids = input.lanes[lane];
    if (!Array.isArray(ids)) return;
    lanes[lane] = [];
    for (const id of ids) {
      if (typeof id !== 'string' || !Object.hasOwn(cards, id) || seen.has(id)) return;
      seen.add(id);
      lanes[lane].push(id);
    }
  }

  if (seen.size !== Object.keys(cards).length) return;
  const board = { ...structure, cards, lanes };
  if (input.note === undefined) return board;
  if (!isRecord(input.note) || typeof input.note.cardId !== 'string'
    || typeof input.note.text !== 'string' || !input.note.text.trim()) return;
  const withNote = setCardNote(board, input.note.cardId, input.note.text);
  return withNote === board ? undefined : withNote;
}

export const savedBoardLimit = 10;

export const boardTitleLimit = 80;

export function readBoardTitle(input: unknown): string | undefined {
  if (typeof input !== 'string') return;
  const title = input.trim();
  return title.length > 0 && title.length <= boardTitleLimit ? title : undefined;
}
