/** The client's settings, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning. */
export const declared = {
  answerDeadline: {
    default: '30s',
    meaning:
      'how long the text client waits for each answer of the server — the opening of the connection, the welcome, the done of a request, the answer of the dev channel, the goodbye — before the call gives up with exit code 2; down waits that long for the server to stop, and wait holds for its own --timeout first. Read where the client runs: THRESH_ANSWER_DEADLINE, or else ./threshold.config.ts',
  },
} as const;
