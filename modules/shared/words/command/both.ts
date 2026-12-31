import { marked, type Option, type Refusal } from '../../commands';
import type { Words } from '..';

const forms = (options: Option[]): string => options.map(marked).join(' or ');

/** A word that names both a traveler and another thing: neither is taken, and the form that types each is printed. */
const both: Words<Extract<Refusal, { kind: 'both' }>> = ({ word, travelers, things }) => [`"${word}" is a traveler and a thing here — type ${forms(travelers)} for the traveler, ${forms(things)} for the thing.`];

export default both;
