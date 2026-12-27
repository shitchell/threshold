import { WRITE_IT, type SpineAnswers } from './index';

/** The `text` world: drop in at `start`; whoever is eliminated leaves; a rule resolves it with `fx.resolve`. */
const text: SpineAnswers = {
  alone: { enter: 'anytime', exit: 'leave', eliminate: 'leave', acquire: 'inventory', vitality: WRITE_IT, resolve: 'by-rule' },
  keep: 'until-empty',
  many: true,
};

export default text;
