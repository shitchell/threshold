import type { AnyPlaceDef } from './place';
import { trivia } from './games/trivia';

// The Place registry. Add new Games/Apps here — the hub renders them from their Manifests.
export const PLACES: AnyPlaceDef[] = [trivia];

export const placeById = (id: string): AnyPlaceDef | undefined =>
  PLACES.find((p) => p.manifest.id === id);
