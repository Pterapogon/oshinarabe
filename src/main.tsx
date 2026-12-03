import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { TierBoard } from './tier-board/TierBoard';
import './style.css';

const root = document.getElementById('root');

if (!root) {
  throw new Error('Root element is missing.');
}

createRoot(root).render(
  <StrictMode>
    <TierBoard />
  </StrictMode>,
);
