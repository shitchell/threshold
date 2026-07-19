import type { AnyPlaceDef } from './place';
import { trivia } from './games/trivia';
import { sidescroller } from './games/sidescroller';
import { coinrain } from './games/coinrain';

// The Place registry. Add new Games/Apps here — the hub renders them from their Manifests.
export const PLACES: AnyPlaceDef[] = [trivia, sidescroller, coinrain];

export const placeById = (id: string): AnyPlaceDef | undefined =>
  PLACES.find((p) => p.manifest.id === id);
