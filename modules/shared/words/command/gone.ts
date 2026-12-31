import type { Refusal } from '../../commands';
import type { Words } from '..';

/** A word that names what a blow took out of a slot: said where the line was not sent for the server to say it. */
const gone: Words<Extract<Refusal, { kind: 'gone' }>> = ({ option }) => [`There is no ${option.name ?? option.id} any more.`];

export default gone;
