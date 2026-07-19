import type { SessionId, PlaceId, RoomId } from './ids';
import type { PlaceCard } from './manifest';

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
  | { t: 'action'; verb: string; payload?: unknown };

// Server → Client.
export type ServerMsg =
  | { t: 'welcome'; you: { sessionId: SessionId; username: string }; realm: RealmSummary; places: PlaceCard[] }
  | { t: 'roomState'; room: RoomView }
  | { t: 'leftRoom' }
  | { t: 'error'; message: string };
