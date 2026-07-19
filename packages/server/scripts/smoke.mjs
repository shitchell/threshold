// End-to-end smoke test: drive the AUTHORITATIVE server through a full Trivia round over
// WebSocket and assert the server-computed score — not a debug/log line. If the server's
// state machine is broken, this fails. (Run against a live server on :8787.)
import { WebSocket } from 'ws';

const URL = 'ws://localhost:8787';
const SID = 'smoke-session-1';
// In the POC question set the correct answer is option index 1 for every question.
const CORRECT = 1;

const fail = (msg) => {
  console.error('SMOKE FAIL:', msg);
  process.exit(1);
};
const pass = (msg) => {
  console.log('SMOKE PASS:', msg);
  process.exit(0);
};

let attempts = 0;
let answered = 0;

function connect() {
  const ws = new WebSocket(URL);

  ws.on('error', () => {
    if (++attempts > 40) fail('could not connect to server on ' + URL);
    setTimeout(connect, 200);
  });

  ws.on('open', () => {
    ws.send(JSON.stringify({ t: 'hello', sessionId: SID, username: 'smoke' }));
  });

  ws.on('message', (data) => {
    const m = JSON.parse(String(data));
    if (m.t === 'error') fail('server error: ' + m.message);

    if (m.t === 'welcome') {
      if (!m.places.some((p) => p.id === 'trivia')) fail('trivia missing from welcome.places');
      ws.send(JSON.stringify({ t: 'enterPlace', placeId: 'trivia' }));
      return;
    }

    if (m.t === 'roomState') {
      const s = m.room.state;
      if (s.phase === 'question') {
        ws.send(JSON.stringify({ t: 'action', verb: 'answer', payload: { option: CORRECT } }));
        answered++;
        return;
      }
      if (s.phase === 'done') {
        const score = s.scores[SID];
        if (answered !== 3) fail(`expected to answer 3 questions, answered ${answered}`);
        if (score !== 3) fail(`expected authoritative score 3, got ${JSON.stringify(s.scores)}`);
        pass(`entered Realm → hub → Trivia; answered 3, server-authoritative score = ${score}`);
      }
    }
  });
}

connect();
setTimeout(() => fail('timed out after 8s'), 8000);
