import { WebSocketServer, WebSocket } from 'ws';
import { asRoomId, asInstanceId, itemType, makeItemHandle } from '@threshold/core';
import type {
  ClientMsg,
  ServerMsg,
  SessionId,
  PlaceId,
  RoomId,
  RealmSummary,
  RoomView,
  PlaceCard,
  ItemInstance,
} from '@threshold/core';
import { PLACES, placeById } from './places';
import type { AnyPlaceDef } from './place';

// POC: a single implicit Realm (server locked to one Realm — design §4).
const REALM: RealmSummary = { id: 'default', name: 'Home Realm' };

interface Room {
  roomId: RoomId;
  placeId: PlaceId;
  def: AnyPlaceDef;
  state: unknown;
  participants: Set<SessionId>;
  /** Real-time tick loop (netcode tier 2); undefined for turn-based Places. Reaped with the Room. */
  tickTimer?: ReturnType<typeof setInterval>;
}

interface Conn {
  ws: WebSocket;
  sessionId: SessionId;
  username: string;
  roomId?: RoomId;
}

// All mutable server state lives per-instance (not module globals) so tests can spin up
// isolated servers. Only the server mutates any of this.
interface ServerState {
  conns: Map<WebSocket, Conn>;
  sessionWs: Map<SessionId, WebSocket>;
  roomsByPlace: Map<PlaceId, Room>; // POC: one Room per Place, auto-created on first entry.
  roomsById: Map<RoomId, Room>;
  roomSeq: number;
  // Realm-scoped backpacks, keyed by session (design §9: Inventory persists across Places). Not
  // tied to any Room, so an item carried in Coin Dash is still there in Trivia.
  backpacks: Map<SessionId, ItemInstance[]>;
  instanceSeq: number;
}

function send(ws: WebSocket, msg: ServerMsg): void {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function placeCards(s: ServerState): PlaceCard[] {
  return PLACES.map((p) => ({
    id: p.manifest.id,
    type: p.manifest.type,
    name: p.manifest.name,
    description: p.manifest.description,
    tags: p.manifest.tags,
    minPlayers: p.manifest.minPlayers,
    maxPlayers: p.manifest.maxPlayers,
    activeRooms: s.roomsByPlace.has(p.manifest.id) ? 1 : 0,
  }));
}

function roomView(s: ServerState, room: Room): RoomView {
  const participants = [...room.participants].map((sid) => {
    const ws = s.sessionWs.get(sid);
    const conn = ws ? s.conns.get(ws) : undefined;
    return { sessionId: sid, username: conn?.username ?? 'guest' };
  });
  return { roomId: room.roomId, placeId: room.placeId, participants, state: room.def.view(room.state) };
}

function broadcastRoom(s: ServerState, room: Room): void {
  const view = roomView(s, room);
  for (const sid of room.participants) {
    const ws = s.sessionWs.get(sid);
    if (ws) send(ws, { t: 'roomState', room: view });
  }
}

function sendBackpack(s: ServerState, sid: SessionId): void {
  const ws = s.sessionWs.get(sid);
  if (ws) send(ws, { t: 'backpack', items: s.backpacks.get(sid) ?? [] });
}

function getOrCreateRoom(s: ServerState, placeId: PlaceId): Room | undefined {
  const existing = s.roomsByPlace.get(placeId);
  if (existing) return existing;
  const def = placeById(placeId);
  if (!def) return undefined;
  const room: Room = {
    roomId: asRoomId(`room-${++s.roomSeq}`),
    placeId,
    def,
    state: def.createInitialState(),
    participants: new Set<SessionId>(),
  };
  s.roomsByPlace.set(placeId, room);
  s.roomsById.set(room.roomId, room);
  startTick(s, room);
  return room;
}

// If the Place declares a real-time tier (design §13 tier 2), run an authoritative tick loop:
// step the server-owned RoomState each tick and broadcast the snapshot. This is the ONLY place
// the world advances without an input; turn-based Places declare no tickRate and get no loop.
function startTick(s: ServerState, room: Room): void {
  const { def } = room;
  if (def.tickRateHz === undefined || !def.tick) return;
  const dtSeconds = 1 / def.tickRateHz;
  room.tickTimer = setInterval(() => {
    room.state = def.tick!(room.state, dtSeconds, { participants: [...room.participants] });
    broadcastRoom(s, room);
  }, dtSeconds * 1000);
}

function reapRoom(s: ServerState, room: Room): void {
  if (room.tickTimer) clearInterval(room.tickTimer);
  s.roomsByPlace.delete(room.placeId);
  s.roomsById.delete(room.roomId);
}

function leaveRoom(s: ServerState, conn: Conn): void {
  if (!conn.roomId) return;
  const room = s.roomsById.get(conn.roomId);
  conn.roomId = undefined;
  if (!room) return;
  room.participants.delete(conn.sessionId);
  if (room.participants.size === 0) {
    // POC reap policy: empty Room removed immediately (also stops any tick loop).
    reapRoom(s, room);
  } else {
    broadcastRoom(s, room);
  }
}

function handle(s: ServerState, ws: WebSocket, msg: ClientMsg): void {
  if (msg.t === 'hello') {
    const conn: Conn = { ws, sessionId: msg.sessionId, username: msg.username };
    s.conns.set(ws, conn);
    s.sessionWs.set(msg.sessionId, ws);
    // Grant a starter coin on first sight of this session (POC). The backpack persists across
    // Places and reconnects within the server, so this only happens once per session.
    if (!s.backpacks.has(msg.sessionId)) {
      s.backpacks.set(msg.sessionId, [
        { instanceId: asInstanceId(`inst-${++s.instanceSeq}`), typeId: 'coin', state: {} },
      ]);
    }
    send(ws, {
      t: 'welcome',
      you: { sessionId: msg.sessionId, username: msg.username },
      realm: REALM,
      places: placeCards(s),
    });
    sendBackpack(s, msg.sessionId);
    return;
  }

  const conn = s.conns.get(ws);
  if (!conn) {
    send(ws, { t: 'error', message: 'say hello first' });
    return;
  }

  switch (msg.t) {
    case 'enterPlace': {
      leaveRoom(s, conn);
      const room = getOrCreateRoom(s, msg.placeId);
      if (!room) {
        send(ws, { t: 'error', message: `no such place: ${msg.placeId}` });
        return;
      }
      room.participants.add(conn.sessionId);
      conn.roomId = room.roomId;
      broadcastRoom(s, room);
      return;
    }
    case 'leaveRoom': {
      leaveRoom(s, conn);
      send(ws, { t: 'leftRoom' });
      return;
    }
    case 'action': {
      if (!conn.roomId) {
        send(ws, { t: 'error', message: 'not in a room' });
        return;
      }
      const room = s.roomsById.get(conn.roomId);
      if (!room) return;
      // Provenance: only a participant of THIS room may mutate its state.
      if (!room.participants.has(conn.sessionId)) return;
      room.state = room.def.reduce(
        room.state,
        { verb: msg.verb, payload: msg.payload },
        { actor: conn.sessionId, participants: [...room.participants] },
      );
      broadcastRoom(s, room);
      return;
    }
    case 'useItem': {
      // Crossover pipeline (design §10): trigger → guard → interpret → apply → consume.
      if (!conn.roomId) {
        send(ws, { t: 'error', message: 'not in a room' });
        return;
      }
      const room = s.roomsById.get(conn.roomId);
      if (!room || !room.participants.has(conn.sessionId)) return; // provenance
      const bag = s.backpacks.get(conn.sessionId) ?? [];
      const inst = bag.find((i) => i.instanceId === msg.instanceId);
      if (!inst) {
        send(ws, { t: 'error', message: 'no such item in backpack' });
        return;
      }
      const type = itemType(inst.typeId);
      if (!type) {
        send(ws, { t: 'error', message: `unknown item type: ${inst.typeId}` });
        return;
      }
      // Interpret the item's abstract affordance INTO this Game's effects. The Game reads the item
      // only via the opaque ItemHandle and returns effects (or [] to decline).
      const effects = room.def.interpretItem
        ? room.def.interpretItem({
            item: makeItemHandle(type, inst),
            actor: conn.sessionId,
            participants: [...room.participants],
            matchState: room.state,
          })
        : [];
      if (effects.length === 0) {
        // Tolerant-reader degradation: this Game declines the item — it stays inert AND unconsumed.
        send(ws, { t: 'error', message: `can't use ${type.id} here` });
        return;
      }
      // Apply each effect by re-entering the Game's reducer, then consume the item.
      for (const effect of effects) {
        room.state = room.def.reduce(room.state, { verb: 'applyEffect', payload: effect }, {
          actor: conn.sessionId,
          participants: [...room.participants],
        });
      }
      s.backpacks.set(
        conn.sessionId,
        bag.filter((i) => i.instanceId !== inst.instanceId),
      );
      broadcastRoom(s, room);
      sendBackpack(s, conn.sessionId);
      return;
    }
  }
}

export interface RunningServer {
  port: number;
  close: () => Promise<void>;
}

// Create + start an authoritative server. Resolves once it is listening. `port: 0` picks a free
// port (used by tests for isolation); the resolved `port` is the actual bound port.
export function createServer(port = 8787): Promise<RunningServer> {
  const s: ServerState = {
    conns: new Map(),
    sessionWs: new Map(),
    roomsByPlace: new Map(),
    roomsById: new Map(),
    roomSeq: 0,
    backpacks: new Map(),
    instanceSeq: 0,
  };

  return new Promise((resolve) => {
    const wss = new WebSocketServer({ port }, () => {
      const addr = wss.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : port;
      resolve({
        port: actualPort,
        close: () =>
          new Promise<void>((res) => {
            // Stop every live tick loop so a closed server leaks no intervals (test isolation).
            for (const room of s.roomsById.values()) {
              if (room.tickTimer) clearInterval(room.tickTimer);
            }
            wss.close(() => res());
          }),
      });
    });

    wss.on('connection', (ws) => {
      ws.on('message', (data) => {
        let msg: ClientMsg;
        try {
          msg = JSON.parse(String(data)) as ClientMsg;
        } catch {
          return;
        }
        handle(s, ws, msg);
      });
      ws.on('close', () => {
        const conn = s.conns.get(ws);
        if (!conn) return;
        leaveRoom(s, conn);
        s.sessionWs.delete(conn.sessionId);
        s.conns.delete(ws);
      });
    });
  });
}
