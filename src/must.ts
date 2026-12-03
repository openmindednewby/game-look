export function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) {
    throw new Error('game-look: expected a value that is not there');
  }
  return value;
}
