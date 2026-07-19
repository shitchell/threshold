import type { PlaceCard, PlaceId, RealmSummary } from '@threshold/core';

export function Hub({
  realm,
  places,
  onEnter,
}: {
  realm: RealmSummary;
  places: PlaceCard[];
  onEnter: (placeId: PlaceId) => void;
}) {
  return (
    <main>
      <header className="hubHeader">
        <h1>{realm.name} 🚪</h1>
      </header>
      <p className="muted">Holiday Doors — pick a world to enter.</p>
      <div className="doors">
        {places.map((p) => (
          <button key={p.id} className="door" onClick={() => onEnter(p.id)}>
            <div className="doorType">{p.type}</div>
            <h2>{p.name}</h2>
            <p className="muted">{p.description}</p>
            <div className="doorMeta">
              👥 {p.minPlayers}–{p.maxPlayers} · {p.tags.map((t) => `#${t}`).join(' ')}
            </div>
            {p.activeRooms > 0 && <div className="doorLive">● {p.activeRooms} live</div>}
          </button>
        ))}
      </div>
    </main>
  );
}
