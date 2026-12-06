"use client";

import { useCallback } from "react";
import { ChapterEnd, ChapterHeader, Frontier, Glossary, useTries } from "@/components/Chapter";
import { Playground, type Stats } from "@/components/Playground";

const CHAPTER = "how-a-machine-learns";

/** Each open problem, tied to the moment in this chapter where the learner saw it happen. */
const FRONTIER: { id: string; saw: string }[] = [
  { id: "ood-robustness", saw: "When you zoomed out, the network painted confident colours over empty space it had never seen. Real systems do the same when the world they meet differs from the data they learned from, and nobody yet knows how to make that reliably safe." },
  { id: "uncertainty-calibration", saw: "The shading showed how sure the network was. Being sure is not the same as being right. Getting large models to be exactly as confident as they deserve to be is still open." },
  { id: "sample-efficiency", saw: "Your network needed dozens of dots and hundreds of rounds to learn a ring that you saw at a glance. People learn from a handful of examples; machines still need far more." },
];

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  const check = useCallback((tests: [string, (s: Stats) => boolean][]) => (s: Stats) => {
    for (const [id, ok] of tests) if (ok(s)) mark(id);
  }, [mark]);

  return (
    <article className="chapter stack loose">
      <ChapterHeader id={CHAPTER} lede={<>
        Every AI system you have heard of, from spam filters to chatbots, learns the same basic way. In the next 20 minutes you will teach
        one yourself, watch it fail, fix it, and then see the places where the best systems in the world still fail in exactly the same way.
      </>} />

      <section className="chapter-section" id="guess" aria-labelledby="h-guess">
        <p className="kicker">1 · A machine that guesses</p>
        <h2 id="h-guess">Start with a line</h2>
        <div className="prose">
          <p>
            Here are some blue dots and orange dots. Imagine they are emails: blue is real mail, orange is spam, and where a dot sits depends on
            two things we measured, like how many links it has and how many words are in capitals.
          </p>
          <p>
            Our machine is as simple as it gets. It draws one straight line and says &ldquo;orange on this side, blue on that side&rdquo;. That line
            is controlled by two dials: <b>turn</b> and <b>slide</b>. Right now the dials are set badly. <b>Try it: move the dials until
            almost every dot is on the right side.</b> Dots it gets wrong have a dark outline.
          </p>
        </div>
        <Playground title="Sort the dots with one line" dataset="blobs" n={60} hidden={0} lr={1} startLine={{ tilt: -140, shift: 0.1 }}
                    controls={{ manual: true }}
                    onStats={check([["by-hand", (s) => s.source === "hand" && s.mistakes <= 2],
                                    ["learned", (s) => s.source === "learn" && s.mistakes <= 2]])} />
        <div className="prose">
          <p>
            Now press <b>Start over</b>, then <b>Let it learn</b>, and keep your eyes on the dials. They move on their own.
            That is all &ldquo;machine learning&rdquo; means: <b>the machine turns its own dials until its mistakes go down.</b> The dials
            have a proper name, <b>weights</b>, and the single line-drawing unit is called a <b>neuron</b>.
          </p>
        </div>
      </section>

      <section className="chapter-section" id="downhill" aria-labelledby="h-downhill">
        <p className="kicker">2 · How it knows which way to turn</p>
        <h2 id="h-downhill">Walking downhill in fog</h2>
        <div className="prose">
          <p>
            The machine can&apos;t see the answer. All it gets is a score for how wrong it is right now: the <b>error score</b>, the number
            under the chart above. Confident and wrong costs a lot; unsure costs a little; confident and right costs almost nothing.
          </p>
          <p>
            Picture standing on a hillside in thick fog, trying to reach the bottom. You can&apos;t see the valley, but you can feel which way
            the ground slopes under your feet. So you take a small step downhill, feel again, and take another step. Do that enough
            times and you reach the bottom.
          </p>
          <p>
            That is exactly what happened when you pressed <b>Let it learn</b>. Each round, the machine works out, for every dial, whether
            turning it a little up or a little down would lower the error score, and nudges it that way. This is called
            <b> gradient descent</b>, and it is how every large AI model is trained, including the ones with hundreds of billions of
            dials. The chart under the stats is the walk downhill.
          </p>
        </div>
      </section>

      <section className="chapter-section" id="layers" aria-labelledby="h-layers">
        <p className="kicker">3 · When a straight line isn&apos;t enough</p>
        <h2 id="h-layers">The ring problem</h2>
        <div className="prose">
          <p>
            Now the blue dots sit in the middle and the orange dots surround them. <b>Press Let it learn and watch.</b> However long it tries,
            one straight line cannot put a ring on one side. The error score gets stuck near 0.69, which is what you&apos;d get from tossing a coin.
          </p>
          <p>
            The fix: put a few neurons <em>in between</em>, each drawing its own line, and let the last neuron combine their votes. These
            in-between neurons are a <b>hidden layer</b>. <b>Slide &ldquo;Hidden neurons&rdquo; up to 3 and press Let it learn again.</b> How
            few can solve it? Then try the four corners, the spiral, or click to draw your own pattern.
          </p>
        </div>
        <Playground title="Add hidden neurons" dataset="ring" n={120} hidden={0} lr={1}
                    controls={{ hidden: true, datasets: ["ring", "xor", "spiral"], draw: true }}
                    onStats={check([["one-fails", (s) => s.dataset === "ring" && s.hidden === 0 && s.steps >= 300],
                                    ["ring", (s) => s.dataset === "ring" && s.hidden > 0 && s.steps > 0 && s.mistakes === 0],
                                    ["spiral", (s) => s.dataset === "spiral" && s.steps > 0 && s.mistakes <= 2]])} />
        <div className="prose">
          <p>
            Stack more layers and you get a <b>deep</b> network; that is all &ldquo;deep learning&rdquo; means. The spiral needs about 16
            hidden neurons. A model that writes text uses billions, arranged in dozens of layers, but each one is still this same little
            line-drawer with dials.
          </p>
        </div>
      </section>

      <section className="chapter-section" id="steps" aria-labelledby="h-steps">
        <p className="kicker">4 · Learning too fast</p>
        <h2 id="h-steps">How big a step?</h2>
        <div className="prose">
          <p>
            Back to the foggy hill. How far should each step go? Tiny steps are safe but take forever. Big steps are fast, until you leap
            straight over the valley and land higher up the other side. The size of the step is the <b>learning rate</b>.
          </p>
          <p><b>Try it: press Let it learn at 0.03, then at 1, then drag the step size to 30 or 100.</b> Watch the error chart.</p>
        </div>
        <Playground title="Change the step size" dataset="ring" n={120} hidden={6} lr={1} controls={{ rate: true }}
                    onStats={check([["wild", (s) => s.lr >= 10 && s.spikes >= 20]])} />
        <div className="prose">
          <p>
            At huge step sizes the error score jumps around and can get stuck for good, with the neurons pushed so far they stop responding.
            Choosing the step size is one of the first things engineers tune when training real models, and a bad choice can waste weeks of
            computer time.
          </p>
        </div>
      </section>

      <section className="chapter-section" id="unsure" aria-labelledby="h-unsure">
        <p className="kicker">5 · What it knows, and what it doesn&apos;t</p>
        <h2 id="h-unsure">Sure, but for no reason</h2>
        <div className="prose">
          <p>
            Let this one learn until it makes no mistakes. Point at the picture: near the dots it is rightly confident. Now press
            <b> Zoom out</b> to see far beyond the square where the dots live, and point at the empty space.
          </p>
        </div>
        <Playground title="Look beyond the dots" dataset="ring" n={120} hidden={6} lr={1} controls={{ zoom: true }}
                    onStats={check([["too-sure", (s) => s.zoomed && s.steps > 0 && s.mistakes === 0]])} />
        <div className="prose">
          <p>
            Out there, where it has never seen a single dot, it still answers, often 100% sure. It has no way to say &ldquo;I&apos;ve never seen
            anything like this&rdquo;. It only knows how to pick a side. Keep that picture in mind: you have just found one of the biggest
            unsolved problems in AI.
          </p>
        </div>
      </section>

      <Glossary words={[
        ["Neuron", "A unit that weighs its inputs and gives one answer. On its own it can only draw a straight line."],
        ["Weights", "The dials inside a neuron. Learning means setting them."],
        ["Error score (loss)", "One number for how wrong the machine is right now. Training tries to lower it."],
        ["Gradient descent", "Nudging every dial a little in the direction that lowers the error, over and over."],
        ["Hidden layer", "Neurons between input and answer. They let the boundary bend."],
        ["Learning rate", "How big each nudge is. Too small is slow; too big goes wild."],
      ]} />

      <Frontier items={FRONTIER} intro="What you saw in this little network is still unsolved in the largest AI systems." />

      <ChapterEnd id={CHAPTER} kitText={<>
        The same network you just trained, in about 150 lines of Python, with no AI library hiding the steps. Run it on any laptop in
        under a second, then try the experiments: the ring that one neuron can&apos;t solve, the step size that blows up, and a big
        network that memorises mistakes.
      </>} />
    </article>
  );
}
