import type { SessionId, PlaceId, RoomId, InstanceId } from './ids';
import type { PlaceCard } from './manifest';
import type { ItemInstance } from './item';

export interface RealmSummary {
  id: string;
  name: string;
}

export interface RoomView {
  roomId: RoomId;
  placeId: PlaceId;
  participants: { sessionId: SessionId; username: string }[];
  /** Game-defined RoomState snapshot; the client narrows by placeId (design §9c). */
  state: unknown;
}

// Client → Server.
export type ClientMsg =
  | { t: 'hello'; sessionId: SessionId; username: string }
  | { t: 'enterPlace'; placeId: PlaceId }
  | { t: 'leaveRoom' }
  | { t: 'action'; verb: string; payload?: unknown }
  | { t: 'useItem'; instanceId: InstanceId };

// Server → Client.
export type ServerMsg =
  | { t: 'welcome'; you: { sessionId: SessionId; username: string }; realm: RealmSummary; places: PlaceCard[] }
  | { t: 'roomState'; room: RoomView }
  | { t: 'backpack'; items: ItemInstance[] } // the session's Realm-scoped inventory (design §9)
  | { t: 'leftRoom' }
  | { t: 'error'; message: string };
