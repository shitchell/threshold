import type { Verb } from '../verb';

/** `amplify`: the megaphone's verb. It spends nothing: the instance is kept as it is. It takes no aim. */
const amplify: Verb = { aimed: false, spend: () => ({ kept: true }) };

export default amplify;
