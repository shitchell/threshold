import type { SpineAnswers } from './index';

/** The `hall`: a place to walk through, kept forever, where nothing is won. */
const hall: SpineAnswers = {
  alone: { enter: 'anytime', exit: 'leave', eliminate: 'na', acquire: 'inventory', vitality: 'na', resolve: 'na' },
  keep: 'forever',
};

export default hall;
