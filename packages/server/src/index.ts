import { WebSocketServer, WebSocket } from 'ws';
import { asRoomId } from '@threshold/core';
import type {
  ClientMsg,
  ServerMsg,
  SessionId,
  PlaceId,
  RoomId,
  RealmSummary,
  RoomView,
  PlaceCard,
} from '@threshold/core';
import { PLACES, placeById } from './places';
import type { AnyPlaceDef } from './place';

const PORT = 8787;
// POC: a single implicit Realm (server locked to one Realm — design §4).
const REALM: RealmSummary = { id: 'default', name: 'Home Realm' };

interface Room {
  roomId: RoomId;
  placeId: PlaceId;
  def: AnyPlaceDef;
  state: unknown;
  participants: Set<SessionId>;
}

interface Conn {
  ws: WebSocket;
  sessionId: SessionId;
  username: string;
  roomId?: RoomId;
}

const conns = new Map<WebSocket, Conn>();
const sessionWs = new Map<SessionId, WebSocket>();
// POC: a single Room per Place, auto-created on first entry.
const roomsByPlace = new Map<PlaceId, Room>();
const roomsById = new Map<RoomId, Room>();
let roomSeq = 0;

function send(ws: WebSocket, msg: ServerMsg): void {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function placeCards(): PlaceCard[] {
  return PLACES.map((p) => ({
    id: p.manifest.id,
    type: p.manifest.type,
    name: p.manifest.name,
    description: p.manifest.description,
    tags: p.manifest.tags,
    minPlayers: p.manifest.minPlayers,
    maxPlayers: p.manifest.maxPlayers,
    activeRooms: roomsByPlace.has(p.manifest.id) ? 1 : 0,
  }));
}

function roomView(room: Room): RoomView {
  const participants = [...room.participants].map((sid) => {
    const ws = sessionWs.get(sid);
    const conn = ws ? conns.get(ws) : undefined;
    return { sessionId: sid, username: conn?.username ?? 'guest' };
  });
  return { roomId: room.roomId, placeId: room.placeId, participants, state: room.def.view(room.state) };
}

function broadcastRoom(room: Room): void {
  const view = roomView(room);
  for (const sid of room.participants) {
    const ws = sessionWs.get(sid);
    if (ws) send(ws, { t: 'roomState', room: view });
  }
}

function getOrCreateRoom(placeId: PlaceId): Room | undefined {
  const existing = roomsByPlace.get(placeId);
  if (existing) return existing;
  const def = placeById(placeId);
  if (!def) return undefined;
  const room: Room = {
    roomId: asRoomId(`room-${++roomSeq}`),
    placeId,
    def,
    state: def.createInitialState(),
    participants: new Set<SessionId>(),
  };
  roomsByPlace.set(placeId, room);
  roomsById.set(room.roomId, room);
  return room;
}

function leaveRoom(conn: Conn): void {
  if (!conn.roomId) return;
  const room = roomsById.get(conn.roomId);
  conn.roomId = undefined;
  if (!room) return;
  room.participants.delete(conn.sessionId);
  if (room.participants.size === 0) {
    // POC reap policy: empty Room removed immediately.
    roomsByPlace.delete(room.placeId);
    roomsById.delete(room.roomId);
  } else {
    broadcastRoom(room);
  }
}

function handle(ws: WebSocket, msg: ClientMsg): void {
  if (msg.t === 'hello') {
    const conn: Conn = { ws, sessionId: msg.sessionId, username: msg.username };
    conns.set(ws, conn);
    sessionWs.set(msg.sessionId, ws);
    send(ws, {
      t: 'welcome',
      you: { sessionId: msg.sessionId, username: msg.username },
      realm: REALM,
      places: placeCards(),
    });
    return;
  }

  const conn = conns.get(ws);
  if (!conn) {
    send(ws, { t: 'error', message: 'say hello first' });
    return;
  }

  switch (msg.t) {
    case 'enterPlace': {
      leaveRoom(conn);
      const room = getOrCreateRoom(msg.placeId);
      if (!room) {
        send(ws, { t: 'error', message: `no such place: ${msg.placeId}` });
        return;
      }
      room.participants.add(conn.sessionId);
      conn.roomId = room.roomId;
      broadcastRoom(room);
      return;
    }
    case 'leaveRoom': {
      leaveRoom(conn);
      send(ws, { t: 'leftRoom' });
      return;
    }
    case 'action': {
      if (!conn.roomId) {
        send(ws, { t: 'error', message: 'not in a room' });
        return;
      }
      const room = roomsById.get(conn.roomId);
      if (!room) return;
      // Authority: only the server mutates state, only from a participant of this Room.
      if (!room.participants.has(conn.sessionId)) return;
      room.state = room.def.reduce(
        room.state,
        { verb: msg.verb, payload: msg.payload },
        { actor: conn.sessionId, participants: [...room.participants] },
      );
      broadcastRoom(room);
      return;
    }
  }
}

const wss = new WebSocketServer({ port: PORT });
wss.on('connection', (ws) => {
  ws.on('message', (data) => {
    let msg: ClientMsg;
    try {
      msg = JSON.parse(String(data)) as ClientMsg;
    } catch {
      return;
    }
    handle(ws, msg);
  });
  ws.on('close', () => {
    const conn = conns.get(ws);
    if (!conn) return;
    leaveRoom(conn);
    sessionWs.delete(conn.sessionId);
    conns.delete(ws);
  });
});

console.log(`threshold server (authority) listening on ws://localhost:${PORT}`);
