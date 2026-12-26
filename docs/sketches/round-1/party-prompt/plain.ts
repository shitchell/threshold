// Punchline — plain: every default accepted.
// IMAGINED API: everything imported from "threshold" is invented for this sketch. None of it exists.
import { game, rounds, ask, poll, reveal, draw, add, rankBy, standard, na, int, type Ballot } from "threshold";

const prompts = [
  "The worst thing to say at a wedding:",
  "A terrible name for a boat:",
  "What the cat is actually plotting:",
  "A rejected ice-cream flavor:",
  "The real reason the dinosaurs died out:",
];

// Asked of every player at once, each on their own phone, against the default timer.
// Answers are sealed (author-only) until a later step shows them.
const answer = ask<string>({ question: draw(prompts) });

// Everyone present votes: players and audience. Choices appear shuffled and unsigned.
const vote = poll({ choices: answer, notOwn: true });

// The game's only logic: ballots in, effects out.
const score = (ballots: Ballot<string>[]) =>
  ballots.map((b) => add(b.choice.by, "score", 100 * b.weight));

export default game({
  title: "Punchline",
  seats: { min: 3, max: 8 },
  metrics: { score: int },
  flow: rounds(3, { answer, vote, reveal: reveal(vote, { then: score }) }),

  // Any item that confers "influence" (the megaphone: amplify -> influence x2) applies it to
  // its user's weight in the vote. Outside the vote step there is no such target, so the
  // effect is "not applicable" and the player gets the default "can't use that here".
  interpret: { influence: vote.weight },

  // The six core things.
  enter: { lobby: "code", late: "watch-then-join-next-round", audience: true },
  exit: standard,
  eliminate: na,
  acquire: na,
  vitality: na,
  resolve: rankBy("score"),
});
