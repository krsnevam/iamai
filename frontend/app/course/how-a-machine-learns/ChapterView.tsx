"use client";

import { useCallback } from "react";
import { ChapterEnd, ChapterSteps, ChapterHeader, Frontier, Glossary, useTries } from "@/components/Chapter";
import { Playground, type Stats } from "@/components/Playground";
import { Rich, useMessages } from "@/lib/i18n";
import en from "@/messages/en/how-a-machine-learns.json";
import hi from "@/messages/hi/how-a-machine-learns.json";
import kn from "@/messages/kn/how-a-machine-learns.json";

const CHAPTER = "how-a-machine-learns";
const MESSAGES = { en, hi, kn };

/** The open problems this chapter ends on. Each is tied, in the messages, to the moment the learner saw it happen. */
const FRONTIER = ["ood-robustness", "uncertainty-calibration", "sample-efficiency"] as const;

export function ChapterView() {
  const m = useMessages(MESSAGES);
  const { mark } = useTries(CHAPTER);
  const check = useCallback((tests: [string, (s: Stats) => boolean][]) => (s: Stats) => {
    for (const [id, ok] of tests) if (ok(s)) mark(id);
  }, [mark]);

  return (
    <ChapterSteps>
      <ChapterHeader id={CHAPTER} lede={m.lede} />

      <section className="chapter-section" id="guess" aria-labelledby="h-guess">
        <p className="kicker">{m.guess.kicker}</p>
        <h2 id="h-guess">{m.guess.title}</h2>
        <div className="prose">
          {m.guess.intro.map((p) => <p key={p}><Rich text={p} /></p>)}
        </div>
        <Playground title={m.guess.widget} dataset="blobs" n={60} hidden={0} lr={1} startLine={{ tilt: -140, shift: 0.1 }}
                    controls={{ manual: true }}
                    onStats={check([["by-hand", (s) => s.source === "hand" && s.mistakes <= 2],
                                    ["learned", (s) => s.source === "learn" && s.mistakes <= 2]])} />
        <div className="prose">
          <p><Rich text={m.guess.after} /></p>
        </div>
      </section>

      <section className="chapter-section" id="downhill" aria-labelledby="h-downhill">
        <p className="kicker">{m.downhill.kicker}</p>
        <h2 id="h-downhill">{m.downhill.title}</h2>
        <div className="prose">
          {m.downhill.text.map((p) => <p key={p}><Rich text={p} /></p>)}
        </div>
      </section>

      <section className="chapter-section" id="layers" aria-labelledby="h-layers">
        <p className="kicker">{m.layers.kicker}</p>
        <h2 id="h-layers">{m.layers.title}</h2>
        <div className="prose">
          {m.layers.intro.map((p) => <p key={p}><Rich text={p} /></p>)}
        </div>
        <Playground title={m.layers.widget} dataset="ring" n={120} hidden={0} lr={1}
                    controls={{ hidden: true, datasets: ["ring", "xor", "spiral"], draw: true }}
                    onStats={check([["one-fails", (s) => s.dataset === "ring" && s.hidden === 0 && s.steps >= 300],
                                    ["ring", (s) => s.dataset === "ring" && s.hidden > 0 && s.steps > 0 && s.mistakes === 0],
                                    ["spiral", (s) => s.dataset === "spiral" && s.steps > 0 && s.mistakes <= 2]])} />
        <div className="prose">
          <p><Rich text={m.layers.after} /></p>
        </div>
      </section>

      <section className="chapter-section" id="steps" aria-labelledby="h-steps">
        <p className="kicker">{m.steps.kicker}</p>
        <h2 id="h-steps">{m.steps.title}</h2>
        <div className="prose">
          {m.steps.intro.map((p) => <p key={p}><Rich text={p} /></p>)}
        </div>
        <Playground title={m.steps.widget} dataset="ring" n={120} hidden={6} lr={1} controls={{ rate: true }}
                    onStats={check([["wild", (s) => s.lr >= 10 && s.spikes >= 20]])} />
        <div className="prose">
          <p><Rich text={m.steps.after} /></p>
        </div>
      </section>

      <section className="chapter-section" id="unsure" aria-labelledby="h-unsure">
        <p className="kicker">{m.unsure.kicker}</p>
        <h2 id="h-unsure">{m.unsure.title}</h2>
        <div className="prose">
          <p><Rich text={m.unsure.intro} /></p>
        </div>
        <Playground title={m.unsure.widget} dataset="ring" n={120} hidden={6} lr={1} controls={{ zoom: true }}
                    onStats={check([["too-sure", (s) => s.zoomed && s.steps > 0 && s.mistakes === 0]])} />
        <div className="prose">
          <p><Rich text={m.unsure.after} /></p>
        </div>
      </section>

      <Glossary words={m.glossary.map((g): [string, string] => [g.word, g.text])} />

      <Frontier items={FRONTIER.map((id) => ({ id, saw: m.frontier.saw[id] }))} intro={m.frontier.intro} />

      <ChapterEnd id={CHAPTER} kitText={m.kitText} />
    </ChapterSteps>
  );
}
