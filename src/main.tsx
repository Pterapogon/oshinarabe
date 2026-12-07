import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LoginScreen } from './auth/LoginScreen';
import { PasswordResetScreen } from './auth/PasswordResetScreen';
import { SignupScreen } from './auth/SignupScreen';
import { NotFoundScreen } from './NotFoundScreen';
import { normalizePagePath, pagePaths } from './pagePaths';
import { TierBoard } from './tier-board/TierBoard';
import './style.css';

const root = document.getElementById('root');

if (!root) {
  throw new Error('Root element is missing.');
}

const screens = new Map<string, typeof TierBoard>([
  [pagePaths.home, TierBoard],
  ['/index.html', TierBoard],
  [pagePaths.login, LoginScreen],
  [pagePaths.signup, SignupScreen],
  [pagePaths.resetPassword, PasswordResetScreen],
]);
const route = normalizePagePath(window.location.pathname);
const Screen = screens.get(route) ?? NotFoundScreen;

if (Screen === NotFoundScreen) document.title = 'ページが見つかりません | oshinarabe';

createRoot(root).render(
  <StrictMode>
    <Screen />
  </StrictMode>,
);
