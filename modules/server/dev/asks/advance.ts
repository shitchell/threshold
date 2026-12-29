import type { Clock, ManualClock } from '../../clock';
import type { Question } from '..';

const manual = (clock: Clock): clock is ManualClock => 'advance' in clock;

/** `advance`: a manual clock moves on, and every timer that falls due on the way runs, in order. It answers what the clock reads then, and each Room that changed. */
const advance: Question = ({ ms = 0 }, { rooms, clock }) => {
  if (!manual(clock)) return { refusal: { kind: 'clock-not-manual' } };
  const before = new Map(rooms.all().map((room) => [room.code, room.rev]));
  clock.advance(ms);
  const changed = rooms.all().flatMap((room) => {
    const from = before.get(room.code) ?? 0;
    return room.rev === from ? [] : [{ code: room.code, from, to: room.rev }];
  });
  return { data: { ms, now: clock.now(), rooms: changed } };
};

export default advance;
