import { useState } from 'react';
import { optionalRanks, rankNameLimit } from './board';

interface RankControlsProps {
  activeRanks: readonly string[];
  onAdd: (name: string) => boolean;
}

export function RankControls({ activeRanks, onAdd }: RankControlsProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  return (
    <section className="rank-controls" aria-labelledby="rank-controls-heading">
      <h2 id="rank-controls-heading">ランクを追加</h2>
      <div className="rank-presets">
        {optionalRanks.map((rank) => (
          <button key={rank} type="button" disabled={activeRanks.includes(rank)}
            aria-label={rank + 'ランクを追加'}
            onClick={() => { onAdd(rank); setError(''); }}>
            + {rank}
          </button>
        ))}
      </div>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (onAdd(name)) {
          setName('');
          setError('');
        } else {
          setError('別のランク名を入力してください。');
        }
      }}>
        <label className="sr-only" htmlFor="rank-name">ランク名</label>
        <input id="rank-name" placeholder="好きなランク名" value={name} maxLength={rankNameLimit}
          onChange={(event) => { setName(event.target.value); setError(''); }} />
        <button type="submit" disabled={!name.trim()}>追加</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
