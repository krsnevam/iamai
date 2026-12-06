"use client";

import { useState } from "react";
import { ChapterEnd, ChapterHeader, CopyButton, Frontier, Prose, Section, useTries } from "@/components/Chapter";

const CHAPTER = "everyday-ai";

type Scenario = { title: string; story: string; options: { text: string; best: boolean; why: string }[] };
const SCENARIOS: Scenario[] = [
  { title: "The phone call", story: "Your phone rings. It’s your son’s voice, crying: he’s been in an accident, needs £900 right now, and begs you not to tell anyone.",
    options: [
      { text: "Send the money quickly. It’s definitely his voice.", best: false, why: "A few seconds of someone’s voice from a video online is enough to copy it. A familiar voice is no longer proof." },
      { text: "Ask him something only he would know, like his birthday.", best: false, why: "Better, but birthdays and family details are often findable online. Scammers research their targets." },
      { text: "Hang up and call him back on the number you already have, or ask for your family’s safe word.", best: true, why: "Calling back on a number you know defeats the scam. Urgency and secrecy are the warning signs, whatever the voice sounds like." },
    ] },
  { title: "The video", story: "A video of a well-known TV presenter recommends an investment app that “doubles your money in 30 days”. It looks and sounds exactly like them.",
    options: [
      { text: "It must be real: you can see them saying it.", best: false, why: "Realistic fake videos of public figures are now cheap to make, and investment scams use them heavily." },
      { text: "Treat it as fake. Check the person’s official channels and never invest through a link in an advert.", best: true, why: "Promises of guaranteed fast returns are a scam sign on their own. A famous face adds nothing." },
      { text: "Look closely for glitches around the mouth.", best: false, why: "Sometimes there are glitches, but good fakes have none. Don’t rely on spotting them." },
    ] },
  { title: "The email", story: "An email from “your bank” is perfectly written, uses your name, and asks you to confirm your details through a link because of “unusual activity”.",
    options: [
      { text: "No typos and it knows my name, so it’s genuine.", best: false, why: "AI writes flawless, personalised emails in seconds. Good spelling no longer means it’s real." },
      { text: "Don’t click. Open your banking app or type the bank’s address yourself to check.", best: true, why: "Go in through a door you know. Banks never mind you checking this way." },
      { text: "Reply and ask if it’s real.", best: false, why: "The scammer will happily say yes." },
    ] },
  { title: "The reviews", story: "A product has 2,000 five-star reviews. Most were posted in the same fortnight and sound oddly similar.",
    options: [
      { text: "2,000 people can’t be wrong.", best: false, why: "Fake reviews can now be written by the thousand, each slightly different." },
      { text: "Be sceptical. Look for detailed reviews with photos, mixed ratings, and independent reviews elsewhere.", best: true, why: "Sudden bursts, similar wording and no criticism at all are warning signs." },
      { text: "Ask an AI chatbot whether the reviews are fake.", best: false, why: "It can point out patterns, but it can’t reliably tell real from fake either." },
    ] },
  { title: "The photo", story: "A dramatic photo of a disaster is spreading fast on social media, with angry comments.",
    options: [
      { text: "Share it to warn people.", best: false, why: "Outrage spreads faster than checks. Wait until you know." },
      { text: "Check whether trusted news organisations are reporting it, and search for where the image first appeared.", best: true, why: "Real events get reported by several reliable sources. A reverse image search often shows an image is old, from elsewhere, or made up." },
      { text: "Use an AI detector website.", best: false, why: "Detectors are often wrong in both directions. Treat their verdict as a hint at most." },
    ] },
];

const HEADLINES: { text: string; questions: [string, string][] }[] = [
  { text: "New AI beats doctors at diagnosing disease, study finds", questions: [
    ["Which disease, and which test?", "Often it is one narrow task, such as spotting one condition in one type of scan, not diagnosis in general."],
    ["Compared with whom?", "Specialists, trainees, or doctors working without the patient’s history? The comparison changes what the result means."],
    ["Who ran the study?", "Was it independent, or the company selling the tool? Has it been checked by other researchers?"],
    ["Wrong how often, and which way?", "Missing a disease and raising a false alarm have very different costs. One accuracy number hides that."],
    ["In a lab or in real hospitals?", "Tools that shine on a tidy dataset often do worse with real patients, other machines and other hospitals."],
  ] },
  { text: "Company’s new AI model scores 92% on a top reasoning benchmark", questions: [
    ["What does the test actually measure?", "A benchmark is a fixed set of questions. A high score shows it is good at those questions, not at everything the name suggests."],
    ["Could it have seen the answers?", "Test questions leak onto the internet and into training data, as you saw in chapter 3. A score can be inflated by memorisation."],
    ["Who measured it?", "Companies often report their own scores, choosing settings that flatter them. Independent re-tests can differ."],
    ["Compared with what?", "92% sounds high. Is the test nearly maxed out by everyone? Is the improvement over the last model big or small?"],
  ] },
];

const PLAN = `Our family AI-safety plan
1. Our safe word is: ________ (never post it online).
2. If anyone calls asking for money in a hurry, even with a familiar voice, hang up and call back on a number we already have.
3. We never move money, share codes or click links because a message says it’s urgent.
4. We check surprising news with two trusted sources before sharing.
5. We turn on two-step login for email and banking.
6. If you’re unsure, ask someone in the family first. No one will be cross.`;

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  return (
    <article className="chapter stack loose">
      <ChapterHeader id={CHAPTER} lede={<>
        AI can now copy a voice from a few seconds of audio, make a convincing video of anyone, and write a perfect email in any style.
        This chapter is about protecting yourself and the people you love, and about reading AI news without being fooled by it.
      </>} />

      <Section id="scams" kicker="1 · What would you do?" title="Five everyday situations">
        <Prose><p><b>Try it: choose what you would do in each situation.</b></p></Prose>
        <Scenarios onDone={() => mark("scams")} />
        <Prose>
          <p>
            The pattern: the old warning signs (a strange voice, bad spelling, a blurry photo) no longer work. What still works is
            <b> checking through a channel you already trust</b>, and slowing down whenever something is urgent, secret, or about money.
          </p>
        </Prose>
      </Section>

      <Section id="plan" kicker="2 · Make a plan" title="A family safety plan">
        <Prose><p>Older relatives are targeted most. Copy this, fill in the blank together, and stick it on the fridge.</p></Prose>
        <div className="card stack tight">
          <div className="row between"><h3>Family plan</h3><CopyButton text={PLAN} onCopied={() => mark("plan")} /></div>
          <p className="small template-text">{PLAN}</p>
        </div>
      </Section>

      <Section id="claims" kicker="3 · Reading the news" title="Decoding big AI claims">
        <Prose>
          <p>
            Headlines about AI swing between miracle and doom. A few questions cut through most of them. <b>Try it: click each question
            to see what to look for.</b>
          </p>
        </Prose>
        <Headlines onAll={() => mark("headline")} />
      </Section>

      <Frontier intro="Some of these problems have no technical fix yet." items={[
        { id: "synthetic-media-provenance", saw: "You couldn’t trust your eyes or ears in these situations. Reliably labelling or detecting AI-made images, audio and video is still unsolved." },
        { id: "misuse-safeguards", saw: "The same tools that help you write an email help scammers write thousands. Stopping misuse without blocking normal use is an open problem." },
        { id: "capability-measurement", saw: "The 92% headline is only as good as the test behind it. Researchers are still working out how to measure what AI can really do." },
      ]} />

      <ChapterEnd id={CHAPTER} />
    </article>
  );
}

function Scenarios({ onDone }: { onDone: () => void }) {
  const [picks, setPicks] = useState<Record<number, number>>({});
  return (
    <div className="stack">
      {SCENARIOS.map((s, i) => {
        const p = picks[i];
        const chosen = p === undefined ? null : s.options[p];
        return (
          <div key={s.title} className="card stack tight">
            <h3>{s.title}</h3>
            <p>{s.story}</p>
            <div className="choices" role="group" aria-label={`What would you do: ${s.title}`}>
              {s.options.map((o, j) => (
                <button key={j} className={`choice ${p === j ? (o.best ? "right" : "wrong") : ""}`} disabled={chosen?.best} aria-pressed={p === j}
                        onClick={() => {
                          const next = { ...picks, [i]: j };
                          setPicks(next);
                          if (SCENARIOS.every((sc, k) => next[k] !== undefined && sc.options[next[k]].best)) onDone();
                        }}>
                  <span style={{ textAlign: "left" }}>{o.text}</span>
                </button>
              ))}
            </div>
            {chosen && <p className="small" role="status"><b>{chosen.best ? "Best choice." : "Think again."}</b> {chosen.why}</p>}
          </div>
        );
      })}
    </div>
  );
}

function Headlines({ onAll }: { onAll: () => void }) {
  const [open, setOpen] = useState<string[]>([]);
  const total = HEADLINES.reduce((n, h) => n + h.questions.length, 0);
  return (
    <div className="stack">
      {HEADLINES.map((h) => (
        <div key={h.text} className="card stack tight">
          <p className="headline">&ldquo;{h.text}&rdquo;</p>
          <ul className="stack tight q-list">
            {h.questions.map(([q, a]) => {
              const key = h.text + q, on = open.includes(key);
              return (
                <li key={q}>
                  <button className="btn secondary sm" aria-expanded={on} onClick={() => {
                    if (on) return;
                    const next = [...open, key];
                    setOpen(next);
                    if (next.length === total) onAll();
                  }}>{q}</button>
                  {on && <p className="small" style={{ marginTop: 6 }}>{a}</p>}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
