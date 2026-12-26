import type * as contract from 'threshold';
import * as implementation from './index';

/** Every value the contract declares is in the implementation, with the contract's type. */
export const conforms: typeof contract = implementation;

/** The implementation exports no value that the contract does not declare. */
export const nothingMore: Record<Exclude<keyof typeof implementation, keyof typeof contract>, never> = {};
