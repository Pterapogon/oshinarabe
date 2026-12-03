import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LoginScreen } from './auth/LoginScreen';
import { PasswordResetScreen } from './auth/PasswordResetScreen';
import { SignupScreen } from './auth/SignupScreen';
import { TierBoard } from './tier-board/TierBoard';
import './style.css';

const root = document.getElementById('root');

if (!root) {
  throw new Error('Root element is missing.');
}

const screens = new Map([
  ['/login', LoginScreen],
  ['/signup', SignupScreen],
  ['/reset-password', PasswordResetScreen],
]);
const route = window.location.pathname.replace(/\/+$/, '');
const Screen = screens.get(route) ?? TierBoard;

createRoot(root).render(
  <StrictMode>
    <Screen />
  </StrictMode>,
);
