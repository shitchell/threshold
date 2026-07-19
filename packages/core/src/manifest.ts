import type { PlaceId } from './ids';

// The Game tier is generic over Place `type`; a Game is `type:'game'` (design §4).
export type PlaceType = 'game' | 'app';

// A Place's declarative contract, readable without running it (design §12).
export interface PlaceManifest {
  id: PlaceId;
  type: PlaceType;
  name: string;
  description: string;
  tags: string[];
  minPlayers: number;
  maxPlayers: number;
  /** Core capabilities this Place declares it handles (design §11). POC: informational. */
  capabilities: string[];
}

// The subset the hub needs to render a "door" placard.
export type PlaceCard = Pick<
  PlaceManifest,
  'id' | 'type' | 'name' | 'description' | 'tags' | 'minPlayers' | 'maxPlayers'
> & { activeRooms: number };
