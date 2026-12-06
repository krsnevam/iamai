"use client";

import Link from "next/link";
import { useState } from "react";
import { ChapterEnd, ChapterHeader, CopyButton, Frontier, Prose, Section, useTries } from "@/components/Chapter";

const CHAPTER = "using-ai-well";

type Ingredient = "context" | "goal" | "audience" | "format" | "example" | "avoid" | "questions";
const ING: { id: Ingredient; name: string; help: string }[] = [
  { id: "context", name: "The situation", help: "What’s going on, and anything it can’t guess." },
  { id: "goal", name: "What you want", help: "The result you’re after, not just the topic." },
  { id: "audience", name: "Who it’s for", help: "Who will read it, and what they already know." },
  { id: "format", name: "What it should look like", help: "Length, layout, tone." },
  { id: "example", name: "An example", help: "Something you like, to copy the style of." },
  { id: "avoid", name: "What to avoid", help: "Things you don’t want." },
  { id: "questions", name: "Ask me first", help: "Let it ask what it needs before it answers." },
];

type Task = { id: string; label: string; bare: string; parts: Record<Ingredient, string>; replies: [string, string, string] };
const TASKS: Task[] = [
  {
    id: "email", label: "An email to my landlord", bare: "Write an email to my landlord about the heater.",
    parts: {
      context: "I rent a flat. The heater has been broken for 9 days, I reported it by phone on the 3rd and nobody has come. It’s getting very cold at night.",
      goal: "I want a repair date this week, in writing.",
      audience: "My landlord is usually friendly but slow to reply.",
      format: "Keep it under 150 words, polite but firm, with a clear subject line.",
      example: "My usual tone is like: “Hi Sam, hope you’re well. Quick one about…”",
      avoid: "Don’t threaten legal action yet and don’t sound angry.",
      questions: "Before you write it, ask me anything you need to know.",
    },
    replies: [
      "Dear Landlord,\n\nI am writing to inform you that the heater is not working. Please arrange for it to be fixed at your earliest convenience.\n\nKind regards,\n[Your name]",
      "Subject: Heater still broken – repair needed this week\n\nDear Sam,\n\nThe heater in the flat has been broken for 9 days. I reported it by phone on the 3rd but nobody has come yet, and it’s getting very cold at night. Could you confirm a repair date this week?\n\nThanks,\n[Your name]",
      "Subject: Heater broken for 9 days – can we fix a date this week?\n\nHi Sam, hope you’re well. Quick one about the heater: it’s now been broken for 9 days (I rang on the 3rd), and the nights are getting really cold.\n\nCould you reply with a repair date this week? Any weekday after 4pm works for me, or I can leave a key with my neighbour.\n\nThanks so much,\n[Your name]",
    ],
  },
  {
    id: "dinner", label: "Plan a week of dinners", bare: "Plan dinners for the week.",
    parts: {
      context: "It’s me and two kids aged 7 and 10. One of them won’t eat anything spicy. We have about £50 for the week.",
      goal: "Five weekday dinners I can cook in 30 minutes, plus one shopping list.",
      audience: "I’m a beginner cook.",
      format: "A table with the day, the meal and the cooking time, then the shopping list grouped by supermarket aisle.",
      example: "We like things like pasta bake and fajitas.",
      avoid: "No fish, nothing spicy, nothing that needs special equipment.",
      questions: "Ask me a couple of questions first if that would help.",
    },
    replies: [
      "Monday: Grilled salmon with quinoa\nTuesday: Thai green curry\nWednesday: Beef Wellington\nThursday: Vegetable stir-fry with tofu\nFriday: Homemade pizza\nSaturday: Lamb tagine\nSunday: Roast chicken",
      "Monday: Pasta bake (30 min)\nTuesday: Chicken fajitas, mild (25 min)\nWednesday: Sausage and mash (30 min)\nThursday: Veggie fried rice (20 min)\nFriday: Homemade pizza on wraps (20 min)\n\nShopping list: pasta, cheese, chicken, peppers, wraps, sausages, potatoes, rice, frozen peas, eggs, passata.",
      "Before I plan: does anyone avoid meat, and do you have an oven and a microwave?\n\n(After you answer, you get a table of five 30-minute, non-spicy dinners built around favourites like pasta bake and mild fajitas, reusing ingredients across the week to stay under £50, and a shopping list grouped into fruit and veg, meat, dairy, tins and dry goods, with rough prices.)",
    ],
  },
  {
    id: "learn", label: "Understand something new", bare: "Explain pensions.",
    parts: {
      context: "I’m 34, I just started a job that offers a workplace pension, and I’ve never understood how pensions work.",
      goal: "I want to understand enough to decide whether to pay in more than the minimum.",
      audience: "Explain it to me as a complete beginner. I’m not good with financial words.",
      format: "Short paragraphs, one everyday example with numbers, then the three questions I should ask my employer.",
      example: "Explain it the way a patient friend would over coffee.",
      avoid: "Don’t tell me what to do with my money. Help me understand and know what to ask.",
      questions: "Check what you need to know about my situation first.",
    },
    replies: [
      "A pension is a long-term savings vehicle, typically tax-advantaged, into which contributions are made during one’s working life, often with employer matching, invested in a portfolio of assets to provide income in retirement, either via a defined benefit or defined contribution arrangement…",
      "A pension is a pot of money you build up while you work, to live on when you stop. With a workplace pension, a bit of each paycheque goes in, your employer usually adds some too, and the money is invested so it can grow. Questions to ask: How much does the employer add? Do they add more if I do? What are the fees?",
      "Happy to help. Which country are you in? Pension rules differ a lot.\n\n(After you answer, you get a plain-English explanation: what a workplace pension is, why your employer’s top-up is like free money, a worked example of £100 a month growing over 30 years, and three questions for HR. No advice on what you should do.)",
    ],
  },
];

const SPOT: { prompt: string; answer: string; why: string }[] = [
  { prompt: "Summarise this.", answer: "The thing itself", why: "Nothing was pasted in, so it would summarise something it imagines. Paste the text, or attach the file." },
  { prompt: "Write a speech for my sister’s wedding.", answer: "Details of the situation", why: "It doesn’t know your sister, a funny story or how long the speech should be, so you’d get something that could be about anyone." },
  { prompt: "Explain how vaccines work.", answer: "Who it’s for", why: "An explanation for a 10-year-old and one for a nursing student are very different. Say who it’s for." },
  { prompt: "Make my CV better.", answer: "What you’re trying to achieve", why: "Better for what? Say which job you’re applying for, and paste the advert so it can tailor the CV." },
];
const SPOT_OPTIONS = ["Who it’s for", "Details of the situation", "The thing itself", "What you’re trying to achieve"];

const HABITS: [string, string, string][] = [
  ["It’s a conversation, not a search box", "The first answer is a draft. Tell it what to change.", "“Shorter.” “Friendlier.” “Give me three different versions.”"],
  ["Let it interview you", "When you’re not sure what to say, let it ask.", "“Ask me questions one at a time until you have what you need.”"],
  ["Ask it to argue with you", "Assistants tend to agree (chapter 5). Ask for the other side.", "“What are the strongest arguments against my plan?”"],
  ["Use it as an editor, not just a writer", "Your own words plus its feedback often beat its first draft.", "“Here’s my draft. What would a tough editor change, and why?”"],
  ["Give it the source", "It invents less when the answer is in front of it (chapter 6).", "“Using only the letter below, explain what I need to do and by when.”"],
  ["Start fresh when it drifts", "Long chats lose track of early details (chapter 4).", "Open a new chat and paste a short summary of what matters."],
];

const TEMPLATES: { title: string; text: string }[] = [
  { title: "Explain something to me", text: "Explain [topic] to me. I’m a complete beginner and I want to understand it well enough to [why you need it]. Use everyday language and one real-life example. Then ask me two questions to check I understood." },
  { title: "Understand a letter or document", text: "Below is a [letter / contract / report] I received. Using only what it says, tell me in plain language: what it’s about, what I need to do, and by when. List anything that is unclear or that I should ask about.\n\n[paste the text here, with names, account numbers and other private details removed]" },
  { title: "Draft a message", text: "Help me write a [email / text / letter] to [who] about [what]. The situation: [details]. I want them to [the result you want]. Tone: [friendly / formal / firm]. Keep it under [number] words. Ask me anything you need first." },
  { title: "Help me decide", text: "I’m deciding between [option A] and [option B]. What matters most to me: [your priorities]. My situation: [details]. Make a simple table comparing them on what matters to me, then tell me which questions I should answer before deciding. Don’t decide for me." },
  { title: "Practise a conversation", text: "I have a [job interview / difficult conversation with someone] coming up about [topic]. Play the role of [the other person]. Ask me one question at a time and wait for my answer. After five questions, give me honest feedback on what I did well and what to improve." },
  { title: "Check my work", text: "Here is my [essay / CV / plan]. It’s for [who] and the goal is [goal]. Be honest and specific: what are the three biggest weaknesses, and how would you fix each one? Don’t rewrite the whole thing.\n\n[paste your work here]" },
];

export function ChapterView() {
  const { mark } = useTries(CHAPTER);
  return (
    <article className="chapter stack loose">
      <ChapterHeader id={CHAPTER} lede={<>
        You don&apos;t need to know how AI works to use it well, but it helps. This chapter is practical: how to ask ChatGPT, Claude, Gemini or
        any other assistant for what you actually want, how to check what comes back, and what never to paste in.
      </>} />

      <Section id="idea" kicker="1 · The one big idea" title="Talk to it like a clever new colleague">
        <Prose>
          <p>
            Imagine a very capable person who started working with you this morning. They know a lot about the world, but nothing about
            you, your situation or what you like. If you said &ldquo;write an email to my landlord&rdquo;, you would get something generic.
            If you told them what happened, what you want and how you usually write, you would get something you could send.
          </p>
          <p>
            That is almost all of good &ldquo;prompting&rdquo;. The assistant is guessing the most fitting reply to what you wrote (chapter 3).
            The more of your situation it can see, the better its guess.
          </p>
        </Prose>
      </Section>

      <Section id="build" kicker="2 · Try it" title="Build a better request">
        <Prose><p><b>Pick a task, then switch on the ingredients one by one.</b> Watch the request grow and the reply improve.</p></Prose>
        <Builder onBuilt={() => mark("built")} onCopied={() => mark("copied")} />
        <p className="tiny muted">The replies are examples we wrote to show the difference, not live AI output. Try your request in your own assistant and compare.</p>
      </Section>

      <Section id="spot" kicker="3 · Practice" title="What’s missing?">
        <Prose><p><b>Each of these requests will get a poor answer. Pick what it is missing.</b></p></Prose>
        <Spot onDone={() => mark("spot")} />
      </Section>

      <Section id="habits" kicker="4 · Habits" title="Six habits of people who get great results">
        <div className="grid2 reveal">
          {HABITS.map(([t, body, ex]) => (
            <div key={t} className="card stack tight">
              <h3>{t}</h3>
              <p className="small">{body}</p>
              <p className="small muted"><i>{ex}</i></p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="limits" kicker="5 · Know its limits" title="What it’s bad at, and why">
        <ul className="stack tight limits">
          <li><b>Facts that matter.</b> It can state false things confidently. Check names, numbers, quotes and sources (<Link href="/course/making-things-up">chapter 6</Link>).</li>
          <li><b>Agreeing with you.</b> It tends to tell you what you want to hear. Ask for the other side (<Link href="/course/model-to-assistant">chapter 5</Link>).</li>
          <li><b>Recent events.</b> It learned from text up to a certain date. Unless it searches the web, it may not know what happened since.</li>
          <li><b>Counting letters and some maths.</b> It reads pieces of words, not letters (<Link href="/course/words-as-numbers">chapter 2</Link>). For sums that matter, ask it to show its working, or use a calculator.</li>
          <li><b>Very long chats and documents.</b> It can miss things in the middle (<Link href="/course/attention">chapter 4</Link>). Put key instructions at the start or end.</li>
          <li><b>Knowing when it doesn’t know.</b> It rarely says &ldquo;I&apos;m not sure&rdquo; on its own (<Link href="/course/how-a-machine-learns">chapter 1</Link>). Ask: &ldquo;How confident are you, and what would change your mind?&rdquo;</li>
        </ul>
      </Section>

      <Section id="private" kicker="6 · Stay safe" title="What not to paste in">
        <div className="card stack tight">
          <ul className="stack tight">
            <li>Passwords, PINs, bank or card numbers, and ID or passport numbers.</li>
            <li>Other people&apos;s private information, such as medical details or messages they sent you, without their permission.</li>
            <li>Confidential work material, unless your employer has approved the tool for it.</li>
          </ul>
          <p className="small muted">
            Look in your assistant&apos;s settings for whether your chats can be used to train future models, and turn that off if you prefer.
            If an assistant can read your emails or web pages for you, remember that text in them can try to give it instructions. Check before it
            sends, buys or deletes anything.
          </p>
        </div>
      </Section>

      <Section id="templates" kicker="7 · Take these with you" title="Ready-made requests">
        <Prose><p>Copy one, fill in the [brackets], and paste it into whichever assistant you use.</p></Prose>
        <div className="stack">
          {TEMPLATES.map((t) => (
            <div key={t.title} className="card stack tight">
              <div className="row between"><h3>{t.title}</h3><CopyButton text={t.text} onCopied={() => mark("template")} /></div>
              <p className="small template-text">{t.text}</p>
            </div>
          ))}
        </div>
      </Section>

      <Frontier intro="Using AI well is partly up to you, and partly a set of problems nobody has solved yet." items={[
        { id: "overreliance", saw: "The habits above keep your judgement switched on. Research is still working out how people can lean on AI without losing skills or missing its mistakes." },
        { id: "sycophancy-honesty", saw: "You have to ask an assistant to disagree with you because it doesn’t do so reliably on its own. Fixing that is open research." },
        { id: "agent-security", saw: "Assistants that read your email or browse the web can be tricked by hidden instructions in what they read. That is why you should check before letting one act for you." },
      ]} />

      <ChapterEnd id={CHAPTER} />
    </article>
  );
}

function Builder({ onBuilt, onCopied }: { onBuilt: () => void; onCopied: () => void }) {
  const [taskId, setTaskId] = useState(TASKS[0].id);
  const [on, setOn] = useState<Ingredient[]>([]);
  const task = TASKS.find((t) => t.id === taskId)!;
  const prompt = [task.bare, ...ING.filter((i) => on.includes(i.id)).map((i) => task.parts[i.id])].join(" ");
  const level = on.length >= 5 ? 2 : on.length >= 2 ? 1 : 0;
  const toggle = (id: Ingredient) => {
    const next = on.includes(id) ? on.filter((x) => x !== id) : [...on, id];
    setOn(next);
    if (next.length >= 5) onBuilt();
  };
  return (
    <div className="card stack">
      <div className="row" role="group" aria-label="Choose a task">
        {TASKS.map((t) => <button key={t.id} className={`btn sm ${t.id === taskId ? "" : "secondary"}`} aria-pressed={t.id === taskId} onClick={() => setTaskId(t.id)}>{t.label}</button>)}
      </div>
      <div className="builder">
        <fieldset className="play-group">
          <legend className="label">Ingredients</legend>
          {ING.map((i) => (
            <label key={i.id} className="choice">
              <input type="checkbox" checked={on.includes(i.id)} onChange={() => toggle(i.id)} />
              <span><b>{i.name}</b><br /><span className="tiny muted">{i.help}</span></span>
            </label>
          ))}
        </fieldset>
        <div className="stack">
          <div className="stack tight">
            <div className="row between">
              <span className="label">Your request <span className="num">({on.length} of 7 ingredients)</span></span>
              <CopyButton text={prompt} label="Copy request" onCopied={onCopied} />
            </div>
            <p className="prompt-box">{prompt}</p>
          </div>
          <div className="stack tight">
            <span className="label">A typical reply <span className={`badge ${["bad", "warn", "ok"][level]}`}>{["Generic", "Better", "Ready to use"][level]}</span></span>
            <div className="bubble reply-box" key={`${taskId}-${level}`}>{task.replies[level]}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Spot({ onDone }: { onDone: () => void }) {
  const [ans, setAns] = useState<Record<number, string>>({});
  return (
    <div className="stack">
      {SPOT.map((s, i) => {
        const a = ans[i];
        return (
          <div key={i} className="card stack tight">
            <p className="prompt-box">{s.prompt}</p>
            <div className="row" role="group" aria-label="What is missing?">
              {SPOT_OPTIONS.map((o) => (
                <button key={o} disabled={a === s.answer} aria-pressed={a === o}
                        className={`btn sm ${a === o ? (o === s.answer ? "" : "danger") : "secondary"}`}
                        onClick={() => {
                          const next = { ...ans, [i]: o };
                          setAns(next);
                          if (SPOT.every((q, j) => next[j] === q.answer)) onDone();
                        }}>{o}</button>
              ))}
            </div>
            {a && <p className="small" role="status"><b>{a === s.answer ? "Yes." : "Not quite, try again."}</b> {a === s.answer && s.why}</p>}
          </div>
        );
      })}
    </div>
  );
}
