import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LoginScreen } from './auth/LoginScreen';
import { TierBoard } from './tier-board/TierBoard';
import './style.css';

const root = document.getElementById('root');

if (!root) {
  throw new Error('Root element is missing.');
}

const route = window.location.pathname.replace(/\/+$/, '');

createRoot(root).render(
  <StrictMode>
    {route === '/login' ? <LoginScreen /> : <TierBoard />}
  </StrictMode>,
);
