import type { SpineAnswers } from './index';

/** `rounds`: a lobby, a score, and nothing to gain or lose. Over a world it answers enter, eliminate and resolve. */
const rounds: SpineAnswers = {
  alone: { enter: 'lobby', exit: 'leave', eliminate: 'na', acquire: 'na', vitality: 'na', resolve: 'by-score' },
  keep: 'until-empty',
  many: true,
  late: true,
  overWorld: { enter: 'lobby', eliminate: 'out-until-next-round', resolve: 'by-score' },
  withVitality: { eliminate: 'spectate' },
};

export default rounds;
