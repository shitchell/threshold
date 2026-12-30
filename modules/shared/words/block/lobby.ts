import type { Words } from '..';

/** The lobby in one line: the Game, the join code, how many are in of how many it takes, and what it waits for. */
const lobby: Words<{ game: string; code: string; playing: number; min: number; max?: number }> = ({ game, code, playing, min, max }) => {
  const takes = max === undefined ? `${min}+` : max === min ? String(min) : `${min}–${max}`;
  const waits = playing < min ? `waiting for ${min - playing} more` : 'anyone here may start';
  return [`${game.toUpperCase()} lobby ${code} · ${playing} of ${takes} · ${waits}`];
};

export default lobby;
