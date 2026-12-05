// Example questions for the "Question" box when someone makes a new bet.
// They're shown one at a time, changing every few seconds, as grey hint text
// (a placeholder): they only show while the box is empty.
//
// Edit this list freely:
// - one question per line, inside "double quotes", with a comma after it
// - write {name} where a name should go: each time a question is shown, it
//   becomes the first name of a random person in the group (not you)
// - write a " inside a question as \"
// - the order here is the order they're shown in
export const QUESTION_IDEAS: string[] = [
  "Will {name} be late on Friday?",
  "Will {name} finish the marathon under 4 hours?",
  "Will anyone actually cook at the cabin trip?",
  "Will {name} text their ex this weekend?",
  "Will the group chat plan survive until Saturday?",
  "Will {name} still be at the gym in February?",
];

// Used for {name} when you're the only one in the group so far.
export const NAME_FALLBACK = "your friend";

// How many seconds each question stays before the next one.
export const QUESTION_IDEA_SECONDS = 3.5;
