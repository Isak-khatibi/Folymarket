// Example questions for the "Question" box when someone makes a new bet.
// They're shown one at a time, changing every few seconds, as grey hint text
// (a placeholder): they only show while the box is empty.
//
// Edit this list freely:
// - one question per line, inside "double quotes", with a comma after it
// - write a " inside a question as \"
// - the order here is the order they're shown in
export const QUESTION_IDEAS: string[] = [
  "Will Erik be late on Friday?",
  "Will Sara finish the marathon under 4 hours?",
  "Will anyone actually cook at the cabin trip?",
  "Will Johan text his ex this weekend?",
  "Will the group chat plan survive until Saturday?",
  "Will Ali still be at the gym in February?",
];

// How many seconds each question stays before the next one.
export const QUESTION_IDEA_SECONDS = 3.5;
