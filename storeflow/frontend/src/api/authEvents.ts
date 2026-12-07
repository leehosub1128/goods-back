const listeners = new Set<(token: string) => void>();

export function onSessionExpired(listener: (token: string) => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function sessionExpired(token: string): void {
  listeners.forEach(listener => listener(token));
}
