/**
 * A next-word guesser built by counting: for every run of 1-3 words in the text, which word came next and how often.
 * Large language models play the same guessing game, but use a huge network instead of a table of counts.
 */

export const RHYMES = `Twinkle twinkle little star. How I wonder what you are. Up above the world so high. Like a diamond in the sky.
Mary had a little lamb. Its fleece was white as snow. And everywhere that Mary went. The lamb was sure to go.
Humpty Dumpty sat on a wall. Humpty Dumpty had a great fall. All the king's horses and all the king's men. Couldn't put Humpty together again.
Jack and Jill went up the hill. To fetch a pail of water. Jack fell down and broke his crown. And Jill came tumbling after.
Baa baa black sheep have you any wool. Yes sir yes sir three bags full. One for the master and one for the dame. And one for the little boy who lives down the lane.
Hickory dickory dock. The mouse ran up the clock. The clock struck one. The mouse ran down. Hickory dickory dock.
Little Bo Peep has lost her sheep. And doesn't know where to find them. Leave them alone and they'll come home. Wagging their tails behind them.
Hey diddle diddle the cat and the fiddle. The cow jumped over the moon. The little dog laughed to see such fun. And the dish ran away with the spoon.
Old Mother Hubbard went to the cupboard. To give the poor dog a bone. When she came there the cupboard was bare. And so the poor dog had none.
Little Miss Muffet sat on a tuffet. Eating her curds and whey. Along came a spider who sat down beside her. And frightened Miss Muffet away.
Little Boy Blue come blow your horn. The sheep's in the meadow the cow's in the corn.
Rain rain go away. Come again another day. Little Johnny wants to play.
Row row row your boat. Gently down the stream. Merrily merrily merrily merrily. Life is but a dream.`;

export type Model = { n: number; table: Map<string, Map<string, number>>; starts: Map<string, number>; words: string[] };

/** Split text into words and full stops. Vowel signs (\p{M}) and the joiners Indic scripts use stay inside a word; । ends a sentence. */
export function words(text: string): string[] {
  return (text.toLowerCase().replace(/[।॥]/g, ".").replace(/[^\p{L}\p{M}\p{N}'.\s\u200c\u200d]/gu, " ").match(/[\p{L}\p{M}\p{N}'\u200c\u200d]+|\./gu) ?? []);
}

/** Count what follows every run of 1..n words. */
export function train(text: string, n: number): Model {
  const w = words(text);
  const table = new Map<string, Map<string, number>>();
  const starts = new Map<string, number>();
  const add = (k: string, next: string) => {
    const m = table.get(k) ?? new Map<string, number>();
    m.set(next, (m.get(next) ?? 0) + 1);
    table.set(k, m);
  };
  for (let i = 0; i < w.length; i++) {
    if (w[i] !== "." && (i === 0 || w[i - 1] === ".")) starts.set(w[i], (starts.get(w[i]) ?? 0) + 1);
    for (let k = 1; k <= n && i - k >= 0; k++) add(w.slice(i - k, i).join(" "), w[i]);
  }
  return { n, table, starts, words: w };
}

/** What might come next, most likely first. Looks back up to n words; with no match, looks back fewer. */
export function guesses(m: Model, history: string[]): { word: string; p: number }[] {
  const h = history.length && history[history.length - 1] !== "." ? history : null;
  let counts: Map<string, number> | undefined;
  if (!h) counts = m.starts;
  else for (let k = Math.min(m.n, h.length); k >= 1 && !counts; k--) counts = m.table.get(h.slice(-k).join(" "));
  if (!counts || !counts.size) counts = m.starts;
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  return [...counts.entries()].map(([word, c]) => ({ word, p: c / total })).sort((a, b) => b.p - a.p);
}

/** Pick one guess. Low creativity (temperature) almost always takes the top guess; high creativity flattens the odds. */
export function pick(options: { word: string; p: number }[], temperature: number, rand: () => number): string {
  const t = Math.max(0.05, temperature);
  const weights = options.map((o) => Math.pow(o.p, 1 / t));
  const sum = weights.reduce((a, b) => a + b, 0);
  let r = rand() * sum;
  for (let i = 0; i < options.length; i++) { r -= weights[i]; if (r <= 0) return options[i].word; }
  return options[options.length - 1].word;
}

export function generate(m: Model, count: number, temperature: number, rand: () => number, start: string[] = []): string[] {
  const out = [...start];
  for (let i = 0; i < count; i++) out.push(pick(guesses(m, out), temperature, rand));
  return out;
}

/** Names in the rhymes, so generated text keeps their capital letters. */
const PROPER = new Set(["i", "mary", "humpty", "dumpty", "jack", "jill", "bo", "peep", "hubbard", "muffet", "johnny", "miss"]);

/** Turn word tokens back into readable text. */
export function show(ws: string[]): string {
  return ws.map((w) => (PROPER.has(w) ? w[0].toUpperCase() + w.slice(1) : w)).join(" ")
    .replace(/ \./g, ".").replace(/(^|\. )(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
}

/** The longest run of generated words that appears word for word in the training text. */
export function longestCopy(gen: string[], m: Model): string[] {
  const src = " " + m.words.join(" ") + " ";
  let best: string[] = [];
  for (let i = 0; i < gen.length; i++) {
    for (let j = i + best.length + 1; j <= gen.length; j++) {
      const run = gen.slice(i, j);
      if (src.includes(" " + run.join(" ") + " ")) best = run; else break;
    }
  }
  return best;
}
