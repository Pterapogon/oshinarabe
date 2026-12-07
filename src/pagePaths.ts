export const pagePaths = {
  home: '/',
  login: '/login',
  signup: '/signup',
  resetPassword: '/reset-password',
} as const;

export function normalizePagePath(path: string): string {
  return path.replace(/\/+$/, '') || '/';
}

export function isPagePath(path: string): boolean {
  return path === '/index.html' || Object.values(pagePaths).some((pagePath) => pagePath === path);
}
