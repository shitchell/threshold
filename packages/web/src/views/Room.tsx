import type { PlaceId, RoomView, SessionId } from '@threshold/core';
import { Sidescroller, type SidescrollerView } from './Sidescroller';
import { CoinRain, type CoinRainView } from './CoinRain';

// The client narrows the opaque RoomState by placeId (design §9c).
interface TriviaView {
  phase: 'question' | 'done';
  qIndex: number;
  total: number;
  question: string | null;
  options: string[];
  answeredBy: string[];
  scores: Record<string, number>;
}

export function Room({
  room,
  me,
  onAction,
  onLeave,
}: {
  room: RoomView;
  me: SessionId;
  onAction: (verb: string, payload?: unknown) => void;
  onLeave: () => void;
}) {
  return (
    <main>
      <header className="roomHeader">
        <button className="back" onClick={onLeave}>
          ← Doors
        </button>
        <span className="muted">{room.participants.length} in room</span>
      </header>
      {room.placeId === ('trivia' as PlaceId) ? (
        <Trivia view={room.state as TriviaView} me={me} onAnswer={(i) => onAction('answer', { option: i })} />
      ) : room.placeId === ('sidescroller' as PlaceId) ? (
        <Sidescroller
          view={room.state as SidescrollerView}
          me={me}
          onInput={(held) => onAction('input', held)}
        />
      ) : room.placeId === ('coinrain' as PlaceId) ? (
        <CoinRain
          view={room.state as CoinRainView}
          me={me}
          onInput={(held) => onAction('input', held)}
        />
      ) : (
        <pre>{JSON.stringify(room.state, null, 2)}</pre>
      )}
    </main>
  );
}

function Trivia({ view, me, onAnswer }: { view: TriviaView; me: SessionId; onAnswer: (i: number) => void }) {
  const iAnswered = view.answeredBy.includes(me);

  if (view.phase === 'done') {
    const ranked = Object.entries(view.scores).sort((a, b) => b[1] - a[1]);
    return (
      <section className="game">
        <h2>Results 🏆</h2>
        {ranked.length === 0 ? (
          <p className="muted">No scores.</p>
        ) : (
          <ol className="scores">
            {ranked.map(([sid, s]) => (
              <li key={sid}>
                {sid === me ? 'you' : sid.slice(0, 6)} — {s}
              </li>
            ))}
          </ol>
        )}
      </section>
    );
  }

  return (
    <section className="game">
      <p className="muted">
        Question {view.qIndex + 1} / {view.total}
      </p>
      <h2>{view.question}</h2>
      <div className="options">
        {view.options.map((o, i) => (
          <button key={i} className="option" disabled={iAnswered} onClick={() => onAnswer(i)}>
            {o}
          </button>
        ))}
      </div>
      {iAnswered && <p className="muted">Answer locked — waiting for others…</p>}
    </section>
  );
}
