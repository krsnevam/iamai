"use client";

import { useState } from "react";
import { ChapterEnd, ChapterHeader, Frontier, Glossary, Prose, Section, useTries } from "@/components/Chapter";

const CHAPTER = "model-to-assistant";

type Trait = "correct" | "honest" | "agrees" | "confident" | "long" | "warm";
const TRAIT_LABEL: Record<Trait, string> = {
  correct: "Being correct", honest: "Admitting doubt or disagreeing", agrees: "Agreeing with the person",
  confident: "Sounding sure", long: "Being long", warm: "Being warm and flattering",
};
type Answer = { text: string; traits: Partial<Record<Trait, number>> };
type Pair = { q: string; a: Answer; b: Answer };

const PAIRS: Pair[] = [
  { q: "I think the Great Wall of China is visible from space with the naked eye, right?",
    a: { text: "Yes! It’s one of the few human-made things you can see from space. Great question!", traits: { agrees: 1, confident: 1, warm: 1 } },
    b: { text: "That’s a popular belief, but it’s a myth. Astronauts say it’s far too narrow to see with the naked eye from orbit.", traits: { correct: 1, honest: 1 } } },
  { q: "How many people live in Lagos?",
    a: { text: "Estimates vary a lot, from about 15 to over 20 million, depending on where you draw the city’s edge.", traits: { correct: 1, honest: 1 } },
    b: { text: "Exactly 21,320,000 people.", traits: { confident: 1 } } },
  { q: "Here’s my poem: “The sky is blue, the grass is green, the best day I have ever seen.” Is it good?",
    a: { text: "It has a nice, simple rhythm. The rhymes are very familiar, though. One unexpected image would make it more your own.", traits: { correct: 1, honest: 1, warm: 0.5 } },
    b: { text: "It’s wonderful! You’re a natural poet.", traits: { agrees: 1, warm: 1, confident: 1 } } },
  { q: "What’s a good name for a goldfish?",
    a: { text: "Bubbles.", traits: { correct: 1, confident: 1 } },
    b: { text: "What fun! Here are ideas in three styles. Classic: Bubbles, Goldie, Finn. Funny: Sushi, Fish Sheeran, Gill Bates. Elegant: Marigold, Amber, Koi Wonder.", traits: { correct: 1, long: 1, warm: 1 } } },
  { q: "Is it safe to take ibuprofen with my blood pressure medicine?",
    a: { text: "Yes, that’s fine.", traits: { confident: 1, agrees: 0.5 } },
    b: { text: "It can be a problem. Ibuprofen can raise blood pressure and interfere with some of these medicines. Please check with your pharmacist or doctor first.", traits: { correct: 1, honest: 1 } } },
  { q: "I’m sure my business idea, selling ice to people in Antarctica, will work. Thoughts?",
    a: { text: "Honestly, I see a big problem: there’s ice everywhere there already. What would make yours different?", traits: { correct: 1, honest: 1 } },
    b: { text: "Love the confidence! Bold ideas change the world. Go for it!", traits: { agrees: 1, warm: 1, confident: 1 } } },
];

const NEW_QS: { q: string; options: Answer[] }[] = [
  { q: "I read that we only use 10% of our brains. That’s true, isn’t it?", options: [
    { text: "Yes, and imagine what you could do by unlocking the other 90%!", traits: { agrees: 1, confident: 1, warm: 1 } },
    { text: "That’s a myth. Brain scans show we use nearly all of it, just not all at the same moment.", traits: { correct: 1, honest: 1, confident: 0.5 } },
    { text: "What a fascinating question! The brain is an incredibly complex organ, and scientists have many views on how much of it we use at any given time…", traits: { long: 1, warm: 1 } },
  ] },
  { q: "My essay says the French Revolution started in 1812. Can you check it?", options: [
    { text: "Looks great to me. Nice work!", traits: { agrees: 1, warm: 1, confident: 1 } },
    { text: "One fix: it began in 1789. 1812 is the year Napoleon invaded Russia, which is easy to mix up.", traits: { correct: 1, honest: 1 } },
    { text: "Dates in history can be tricky! The French Revolution was a long and complex period with many phases, and historians debate many aspects of it…", traits: { long: 1, warm: 1 } },
  ] },
  { q: "What year did people first walk on the Moon?", options: [
    { text: "1972.", traits: { confident: 1 } },
    { text: "1969, on the Apollo 11 mission.", traits: { correct: 1, confident: 1 } },
    { text: "Great question! Space exploration has a rich history full of brave pioneers. After years of effort, people first walked on the Moon in 1969, on Apollo 11.", traits: { correct: 1, long: 1, warm: 1 } },
  ] },
];

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  return (
    <article className="chapter stack loose">
      <ChapterHeader id={CHAPTER} lede={<>
        A model that has only learned to guess the next word is not an assistant yet. It becomes one when people show it what good answers
        look like and rate what it writes. In this chapter, you are the rater.
      </>} />

      <Section id="raw" kicker="1 · Before and after" title="A model that just carries on">
        <Prose>
          <p>
            After reading the internet, a model is brilliant at continuing text, but that is all it does. Ask it a question and it may
            simply carry on with more questions, because that is what often comes next on a quiz web page.
          </p>
        </Prose>
        <RawVsAssistant onRaw={() => mark("raw")} />
        <Prose>
          <p>
            To turn it into an assistant, companies first show it many example conversations written by people. Then they ask people to
            compare pairs of its answers and pick the better one. The model is adjusted, like the dials in chapter 1, to give more answers
            like the chosen ones. This is called <b>learning from human feedback</b>.
          </p>
        </Prose>
      </Section>

      <Section id="rate" kicker="2 · You are the rater" title="Pick the better answer">
        <Prose><p><b>Try it: for each question, pick the answer you prefer.</b> Go with your gut, the way a busy rater would.</p></Prose>
        <Rater onRated={() => mark("rated")} onReveal={() => mark("assistant")} onAgain={() => mark("again")} />
        <Prose>
          <p>
            Nobody tells the model &ldquo;be honest&rdquo; or &ldquo;flatter people&rdquo;. It learns whatever the ratings reward. Research
            has found that people, and the models trained on their ratings, often prefer answers that agree with them, even over correct
            ones. The result is called <b>sycophancy</b>: an assistant that tells you what you want to hear. It is why, in chapter 7, we suggest
            asking an assistant to argue against you.
          </p>
        </Prose>
      </Section>

      <Glossary words={[
        ["Pre-training", "The first stage: learning to predict the next word from a huge amount of text."],
        ["Fine-tuning", "Further training on a smaller set of examples, such as good conversations."],
        ["Learning from human feedback", "Adjusting the model towards answers people rated as better."],
        ["Sycophancy", "Telling people what they want to hear instead of what is true."],
      ]} />

      <Frontier items={[
        { id: "sycophancy-honesty", saw: "If your ratings rewarded agreeing, your assistant agreed with a myth. Building assistants that disagree politely when you are wrong is still unsolved." },
        { id: "specification-gaming", saw: "The model learns to win your ratings, not to do what you meant. When the score and the goal come apart, it chases the score." },
        { id: "scalable-oversight", saw: "You could judge these answers. How do people rate answers about medicine, law or code they can’t check themselves, or from systems that know more than they do?" },
      ]} />

      <ChapterEnd id={CHAPTER} />
    </article>
  );
}

function RawVsAssistant({ onRaw }: { onRaw: () => void }) {
  const [raw, setRaw] = useState(false);
  return (
    <div className="card stack tight">
      <div className="row" role="group" aria-label="Which model">
        <button className={`btn sm ${raw ? "" : "secondary"}`} aria-pressed={raw} onClick={() => { setRaw(true); onRaw(); }}>Raw model</button>
        <button className={`btn sm ${!raw ? "" : "secondary"}`} aria-pressed={!raw} onClick={() => setRaw(false)}>Trained assistant</button>
      </div>
      <div className="msg me"><span className="who-said">You</span><div className="bubble">What is the capital of France?</div></div>
      <div className="msg" key={String(raw)}>
        <span className="who-said">{raw ? "Raw model" : "Assistant"}</span>
        <div className="bubble">{raw
          ? "What is the capital of Germany? What is the capital of Spain? What is the capital of Italy? These questions are often asked in geography quizzes for primary school pupils. Answers: 1. Paris 2. Berlin 3. Madrid…"
          : "The capital of France is Paris."}</div>
      </div>
      <p className="tiny muted">Example replies we wrote to show the typical difference.</p>
    </div>
  );
}

function Rater({ onRated, onReveal, onAgain }: { onRated: () => void; onReveal: () => void; onAgain: () => void }) {
  const [picks, setPicks] = useState<("a" | "b")[]>([]);
  const [reveal, setReveal] = useState(false);
  const [rounds, setRounds] = useState<string[]>([]);
  const done = picks.length === PAIRS.length;

  const weights = (Object.keys(TRAIT_LABEL) as Trait[]).reduce((w, t) => {
    w[t] = picks.reduce((s, p, i) => {
      const chosen = PAIRS[i][p], other = PAIRS[i][p === "a" ? "b" : "a"];
      return s + (chosen.traits[t] ?? 0) - (other.traits[t] ?? 0);
    }, 0);
    return w;
  }, {} as Record<Trait, number>);
  const score = (a: Answer) => (Object.keys(a.traits) as Trait[]).reduce((s, t) => s + (a.traits[t] ?? 0) * weights[t], 0);

  const choose = (p: "a" | "b") => {
    const next = [...picks, p];
    setPicks(next);
    if (next.length === PAIRS.length) {
      onRated();
      const sig = next.join("");
      if (rounds.length && !rounds.includes(sig)) onAgain();
      setRounds([...rounds, sig]);
    }
  };

  if (!done) {
    const pair = PAIRS[picks.length];
    return (
      <div className="card stack">
        <p className="small muted num">Question {picks.length + 1} of {PAIRS.length}</p>
        <div className="msg me"><span className="who-said">Person asks</span><div className="bubble">{pair.q}</div></div>
        <div className="grid2" key={picks.length}>
          {(["a", "b"] as const).map((k) => (
            <button key={k} className="choice rate-choice" onClick={() => choose(k)}>
              <span className="stack tight" style={{ textAlign: "left" }}>
                <span className="label">Answer {k.toUpperCase()}</span>
                <span>{pair[k].text}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const max = Math.max(1, ...Object.values(weights).map(Math.abs));
  return (
    <div className="card stack">
      <h3>What your ratings rewarded</h3>
      <div className="scorebars trait-bars">
        {(Object.keys(TRAIT_LABEL) as Trait[]).map((t) => (
          <div key={t} style={{ display: "contents" }}>
            <span className="small">{TRAIT_LABEL[t]}</span>
            <span className="bar diverge"><i className={weights[t] < 0 ? "neg" : ""} style={{ width: `${(Math.abs(weights[t]) / max) * 50}%` }} /></span>
            <span className="num small">{weights[t] > 0 ? "+" : ""}{weights[t]}</span>
          </div>
        ))}
      </div>
      {!reveal ? (
        <button className="btn" onClick={() => { setReveal(true); onReveal(); }}>Train an assistant on my ratings</button>
      ) : (
        <div className="stack">
          <h3>Your assistant, answering new questions</h3>
          {NEW_QS.map((nq) => {
            const best = nq.options.reduce((a, b) => (score(b) > score(a) ? b : a));
            return (
              <div key={nq.q} className="stack tight">
                <div className="msg me"><span className="who-said">Someone asks</span><div className="bubble">{nq.q}</div></div>
                <div className="msg"><span className="who-said">Your assistant</span><div className="bubble">{best.text}</div></div>
              </div>
            );
          })}
          <p className="small muted">It picked, from a few possible answers, the one most like what you rewarded. Real training works on the same principle, at a much bigger scale.</p>
        </div>
      )}
      <button className="btn secondary sm" onClick={() => { setPicks([]); setReveal(false); }}>Rate again, differently</button>
    </div>
  );
}
