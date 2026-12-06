"use client";

import { useMemo, useState } from "react";
import { ChapterEnd, ChapterHeader, Frontier, Glossary, Prose, Section, useTries } from "@/components/Chapter";
import { generate, guesses, longestCopy, RHYMES, show, train, words } from "@/lib/ngram";

const CHAPTER = "next-word";

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  return (
    <article className="chapter stack loose">
      <ChapterHeader id={CHAPTER} lede={<>
        ChatGPT, Claude and Gemini all do one thing over and over: guess the next word. That sounds too simple to write an essay or answer
        a question, so in this chapter you will build a word-guesser yourself, from a few nursery rhymes, and find out how far guessing goes.
      </>} />

      <Section id="guess" kicker="1 · The guessing game" title="What comes next?">
        <Prose>
          <p>
            If I say &ldquo;Twinkle twinkle little&rdquo;, you already know the next word. You have heard the rhyme so often that one
            word follows the others. A computer can learn the same thing just by counting: in all the text it has read, which word came
            after these ones, and how often?
          </p>
          <p>
            We have fed this guesser 13 nursery rhymes. <b>Try it: click its guesses to write a sentence.</b> The bars show how likely it
            thinks each next word is.
          </p>
        </Prose>
        <Guesser onLength={(n) => n >= 6 && mark("pick-path")} />
        <Prose>
          <p>
            It looks back at the last two words to make its guess. That&apos;s its <b>context</b>. A large model does the same, but instead
            of a table of counts it uses a huge network like the one in chapter 1, trained on a large share of the public internet, and its
            context can be a whole book. That is how it can &ldquo;answer&rdquo; you: your question is the start of the text, and the
            answer is the most fitting continuation.
          </p>
        </Prose>
      </Section>

      <Section id="creative" kicker="2 · Creativity" title="Always pick the favourite?">
        <Prose>
          <p>
            If the model always takes its top guess, it says the same thing every time. So it rolls a weighted dice instead. A setting
            usually called <b>temperature</b> decides how much it favours the top guess. We call it creativity here.
          </p>
          <p>
            <b>Try it: generate with creativity right down, then right up.</b> Then set it to look back 3 words instead of 1 and see
            what happens.
          </p>
        </Prose>
        <Generator onRun={(r) => {
          if (r.temperature <= 0.2) mark("boring");
          if (r.temperature >= 2) mark("babble");
          if (r.lookback === 3 && r.copied >= 8) mark("copy");
          if (r.own) mark("own-text");
        }} />
        <Prose>
          <p>
            Low creativity gets stuck repeating its favourite phrases. High creativity jumbles things together. Looking back further makes it sound better,
            but with so little to learn from it simply <b>copies its training text word for word</b>. That is one reason large models can repeat
            passages from books or articles, and why it is hard to tell whether a model has really learned to answer test questions or has
            simply seen the answers before.
          </p>
        </Prose>
      </Section>

      <Glossary words={[
        ["Language model", "A program that guesses the next word (strictly, the next token) given the words so far."],
        ["Context", "The words the model can see when it makes its guess. In large models, up to a whole book or more."],
        ["Temperature", "How adventurous its picks are. Low: always the favourite. High: anything goes."],
        ["Memorisation", "Repeating training text word for word instead of making something new."],
      ]} />

      <Frontier items={[
        { id: "contamination-resistant-eval", saw: "Looking back 3 words, your model copied rhymes word for word. Large models have read so much of the internet that test questions are often in their training text, so a high score may just mean they have seen the answers." },
        { id: "compositional-generalization", saw: "Your guesser could only stitch together runs of words it had seen. Large models are far better, but still struggle to reliably combine familiar pieces in ways they have never seen." },
      ]} />

      <ChapterEnd id={CHAPTER} />
    </article>
  );
}

function Guesser({ onLength }: { onLength: (n: number) => void }) {
  const model = useMemo(() => train(RHYMES, 2), []);
  const [sent, setSent] = useState<string[]>([]);
  const opts = guesses(model, sent).slice(0, 6);
  const add = (w: string) => { const next = [...sent, w]; setSent(next); onLength(next.filter((x) => x !== ".").length); };
  return (
    <div className="card stack">
      <p className="guess-sentence" aria-live="polite">{sent.length ? show(sent) : <span className="muted">Pick a first word…</span>}<span className="caret" aria-hidden="true" /></p>
      <div className="stack tight" role="group" aria-label="Its guesses for the next word">
        {opts.map((o) => (
          <button key={o.word} className="guess-bar" onClick={() => add(o.word)}>
            <span className="guess-word">{o.word === "." ? "(end of line)" : o.word}</span>
            <span className="bar"><i style={{ width: `${Math.max(3, o.p * 100)}%` }} /></span>
            <span className="num tiny muted">{Math.round(o.p * 100)}%</span>
          </button>
        ))}
      </div>
      <div className="row">
        <button className="btn secondary sm" disabled={!sent.length} onClick={() => setSent(sent.slice(0, -1))}>Undo</button>
        <button className="btn quiet sm" disabled={!sent.length} onClick={() => setSent([])}>Start again</button>
      </div>
    </div>
  );
}

function Generator({ onRun }: { onRun: (r: { temperature: number; lookback: number; copied: number; own: boolean }) => void }) {
  const [temperature, setT] = useState(1);
  const [lookback, setL] = useState(1);
  const [text, setText] = useState("");
  const [out, setOut] = useState<{ words: string[]; copy: string[] } | null>(null);
  const own = words(text).length >= 30;
  const models = useMemo(() => [1, 2, 3].map((n) => train(own ? text : RHYMES, n)), [own, text]);
  const run = () => {
    const m = models[lookback - 1];
    const ws = generate(m, 45, temperature, Math.random);
    const copy = longestCopy(ws, m);
    setOut({ words: ws, copy });
    onRun({ temperature, lookback, copied: copy.length, own });
  };
  return (
    <div className="card stack">
      <div className="grid2">
        <label className="field small">
          <span>Creativity (temperature): <b className="num">{temperature.toFixed(1)}</b> <span className="hint">{temperature <= 0.3 ? "plays it safe" : temperature >= 1.8 ? "anything goes" : "balanced"}</span></span>
          <input type="range" min={0.1} max={2.5} step={0.1} value={temperature} onChange={(e) => setT(Number(e.target.value))} />
        </label>
        <div className="field small">
          <span>Looks back</span>
          <div className="row" role="group" aria-label="How many words it looks back">
            {[1, 2, 3].map((n) => <button key={n} className={`btn sm ${lookback === n ? "" : "secondary"}`} aria-pressed={lookback === n} onClick={() => setL(n)}>{n} word{n > 1 ? "s" : ""}</button>)}
          </div>
        </div>
      </div>
      <div className="row">
        <button className="btn" onClick={run}>Generate</button>
        <span className="small muted">Learning from: {own ? "your text" : "13 nursery rhymes"}</span>
      </div>
      {out && (
        <div className="stack tight">
          <p className="gen-out">{show(out.words)}</p>
          {out.copy.length >= 8 && (
            <p className="note warn small">These {out.copy.length} words in a row are copied exactly from what it learned: <i>&ldquo;{show(out.copy.slice(out.copy[0] === "." ? 1 : 0))}&rdquo;</i></p>
          )}
        </div>
      )}
      <details>
        <summary className="small" style={{ cursor: "pointer" }}>Teach it your own text</summary>
        <label className="field small" style={{ marginTop: 8 }}>
          <span>Paste at least 30 words: a song, a recipe, a few emails. It stays in your browser.</span>
          <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        {text && !own && <p className="tiny muted">{30 - words(text).length} more words needed.</p>}
      </details>
    </div>
  );
}
