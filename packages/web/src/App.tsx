import { useCallback, useState } from 'react';
import type { PlaceCard, PlaceId, RealmSummary, RoomView, ServerMsg } from '@threshold/core';
import { useServer } from './net';
import { getSessionId, getUsername, setUsername } from './identity';
import { Hub } from './views/Hub';
import { Room } from './views/Room';

export function App() {
  const [name, setName] = useState(getUsername());
  const [joined, setJoined] = useState(false);
  const [realm, setRealm] = useState<RealmSummary | null>(null);
  const [places, setPlaces] = useState<PlaceCard[]>([]);
  const [room, setRoom] = useState<RoomView | null>(null);

  const onMsg = useCallback((m: ServerMsg) => {
    switch (m.t) {
      case 'welcome':
        setRealm(m.realm);
        setPlaces(m.places);
        break;
      case 'roomState':
        setRoom(m.room);
        break;
      case 'leftRoom':
        setRoom(null);
        break;
      case 'error':
        console.warn('server error:', m.message);
        break;
    }
  }, []);

  const { connected, send } = useServer(onMsg);

  const join = () => {
    const username = name.trim() || 'guest';
    setUsername(username);
    send({ t: 'hello', sessionId: getSessionId(), username });
    setJoined(true);
  };

  if (!joined || !realm) {
    return (
      <main className="center">
        <h1>threshold 🚪</h1>
        <p className="muted">{connected ? 'connected' : 'connecting…'}</p>
        <input
          placeholder="your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && connected && join()}
        />
        <button disabled={!connected} onClick={join}>
          Enter the Realm
        </button>
      </main>
    );
  }

  if (room) {
    return (
      <Room
        room={room}
        me={getSessionId()}
        onAction={(verb, payload) => send({ t: 'action', verb, payload })}
        onLeave={() => send({ t: 'leaveRoom' })}
      />
    );
  }

  return <Hub realm={realm} places={places} onEnter={(placeId: PlaceId) => send({ t: 'enterPlace', placeId })} />;
}
