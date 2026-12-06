import { readBoard, readBoardTitle, savedBoardLimit } from '../../src/tier-board/board';
import type { Board } from '../../src/tier-board/board';

export interface BoardSummary {
  id: string;
  title: string;
}

export interface SavedBoard extends BoardSummary {
  board: Board;
}

export interface SavedBoardRepository {
  list(accountId: string): Promise<BoardSummary[]>;
  find(accountId: string, id: string): Promise<SavedBoard | undefined>;
  createWithinLimit(accountId: string, saved: SavedBoard, updatedAt: number, limit: number): Promise<boolean>;
  update(accountId: string, saved: SavedBoard, updatedAt: number): Promise<boolean>;
  remove(accountId: string, id: string): Promise<boolean>;
}

export class SavedBoardError extends Error {
  constructor(readonly code: 'invalid_board' | 'not_found' | 'limit_reached') {
    super(code);
  }
}

export function createSavedBoardService(repository: SavedBoardRepository, newId: () => string) {
  return {
    async list(accountId: string) {
      return { boards: await repository.list(accountId) };
    },
    async open(accountId: string, id: string) {
      const saved = await repository.find(accountId, id);
      if (!saved) throw new SavedBoardError('not_found');
      return saved;
    },
    async remove(accountId: string, id: string) {
      if (!await repository.remove(accountId, id)) throw new SavedBoardError('not_found');
      return { boards: await repository.list(accountId) };
    },
    async save(accountId: string, input: unknown, id?: string) {
      const data = typeof input === 'object' && input !== null
        ? input as { title?: unknown; board?: unknown } : undefined;
      const title = readBoardTitle(data?.title);
      const board = readBoard(data?.board);
      if (!title || !board) throw new SavedBoardError('invalid_board');

      const saved = { id: id ?? newId(), title, board };
      const now = Date.now();
      if (id) {
        if (!await repository.update(accountId, saved, now)) throw new SavedBoardError('not_found');
      } else if (!await repository.createWithinLimit(accountId, saved, now, savedBoardLimit)) {
        throw new SavedBoardError('limit_reached');
      }

      return { id: saved.id, title, boards: await repository.list(accountId) };
    },
  };
}
