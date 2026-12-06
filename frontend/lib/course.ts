/** The course: chapter order, titles and each chapter's "things to try". One source for the index and the chapters. */

export type Try = { id: string; text: string };
export type Chapter = { id: string; number: number; title: string; blurb: string; minutes: number; kit: number | null; tries: Try[];
  /** The one-minute version: what to remember if you read nothing else. */
  points: string[];
};

export const CHAPTERS: Chapter[] = [
  {
    id: "how-a-machine-learns", number: 1, points: ["A machine learns by adjusting numbers, like dials, until its mistakes shrink. Nobody writes the rules in.", "It learns only from examples. Where it has seen none it still answers, often sounding completely sure.", "One neuron can only draw a straight line. More neurons let it draw more complicated shapes.", "Learn in steps that are too big and it falls apart; too small and it crawls."],
    title: "How a machine learns", minutes: 20, kit: 1,
    blurb: "Teach a tiny network to sort dots, watch it fail, fix it with a hidden layer, and break it with steps that are too big.",
    tries: [
      { id: "by-hand", text: "Sort the dots by hand, 2 mistakes or fewer" },
      { id: "learned", text: "Let the machine do it on its own" },
      { id: "one-fails", text: "Watch one neuron fail on the ring" },
      { id: "ring", text: "Solve the ring with hidden neurons" },
      { id: "spiral", text: "Solve the spiral, 2 mistakes or fewer" },
      { id: "wild", text: "Make learning go wild with huge steps" },
      { id: "too-sure", text: "Find where it’s sure but has no reason to be" },
    ],
  },
  {
    id: "words-as-numbers", number: 2, points: ["AI doesn’t read letters or whole words. It reads pieces of words, turned into numbers.", "Languages it has seen less of take more pieces, so they cost more and often work worse.", "Words with similar meanings sit close together, like places on a map.", "You can do sums with meanings (king − man + woman lands near queen), and sometimes land where no word exists."],
    title: "Words as numbers", minutes: 15, kit: null,
    blurb: "How a computer chops text into pieces and turns words into points on a map, where similar meanings land close together.",
    tries: [
      { id: "other-language", text: "See a language that costs more pieces than English" },
      { id: "neighbours", text: "Find the neighbours of three different words" },
      { id: "arithmetic", text: "Do word arithmetic: king − man + woman" },
      { id: "hole", text: "Find a sum that lands where no word exists" },
    ],
  },
  {
    id: "next-word", number: 3, points: ["An assistant writes by guessing the next word, again and again.", "A “creativity” setting decides whether it takes the safest guess or a riskier one: too low is dull, too high is nonsense.", "The further back it looks, the more sense it makes, and the more it copies what it learned from.", "It has no store of facts to look things up in. It only knows what tends to follow what."],
    title: "Guessing the next word", minutes: 20, kit: null,
    blurb: "Build a tiny text model in your browser from nursery rhymes, then turn up its creativity until it babbles.",
    tries: [
      { id: "pick-path", text: "Write a sentence by picking its guesses" },
      { id: "boring", text: "Generate with creativity turned right down" },
      { id: "babble", text: "Generate with creativity turned right up" },
      { id: "copy", text: "Make it look back 3 words and catch it copying" },
      { id: "own-text", text: "Teach it your own text" },
    ],
  },
  {
    id: "attention", number: 4, points: ["To understand a word, the model looks at the other words around it. That is “attention”.", "Change one word and the meaning of another can flip: a river bank, or a bank for money.", "In very long documents, facts in the middle get used less well than those at the start or the end.", "So put what matters at the start or the end of what you give it."],
    title: "Attention", minutes: 15, kit: null,
    blurb: "Click a word and see which other words a model looks at to work out what it means.",
    tries: [
      { id: "it-flip", text: "Change one word and watch “it” change its mind" },
      { id: "bank", text: "See “bank” mean two different things" },
      { id: "trophy", text: "Solve the trophy and the suitcase" },
      { id: "long", text: "Bury a fact in a very long text" },
    ],
  },
  {
    id: "model-to-assistant", number: 5, points: ["A raw model only continues text. It becomes an assistant through extra training on examples of helpful answers.", "People rate its answers, and it learns to produce what gets rated well.", "That is why assistants tend to flatter and agree: agreeable answers get good ratings.", "What an assistant is like depends on who rated it and what they rewarded."],
    title: "From model to assistant", minutes: 15, kit: null,
    blurb: "Play the human rater and see how your choices shape what an assistant says, including some habits nobody wanted.",
    tries: [
      { id: "raw", text: "See what a model does before it is taught to chat" },
      { id: "rated", text: "Rate all six pairs of answers" },
      { id: "assistant", text: "Meet the assistant your ratings made" },
      { id: "again", text: "Rate again differently and compare" },
    ],
  },
  {
    id: "making-things-up", number: 6, points: ["It produces what sounds right, not what it has checked. True and made-up statements read exactly alike.", "It invents most on details: names, numbers, quotes, sources, and anything it saw rarely.", "It seldom tells you when it is unsure.", "Checks that work: ask for the source and open it, give it the document to work from, and verify anything that matters."],
    title: "Why AI makes things up", minutes: 15, kit: null,
    blurb: "Find out where confident wrong answers come from, make a model invent facts, and learn how to catch them.",
    tries: [
      { id: "quiz", text: "Spot the invented facts" },
      { id: "false-fact", text: "Make the model state a false fact fluently" },
      { id: "checks", text: "Read the five ways to catch made-up answers" },
    ],
  },
  {
    id: "using-ai-well", number: 7, points: ["Treat it like a clever new colleague who knows nothing about you. Give the situation, what you want, who it’s for and what it should look like.", "The first answer is a draft. Tell it what to change.", "Ask it to argue against you, and give it the source to work from.", "Check names, numbers and quotes. Never paste passwords, bank details or other people’s private information."],
    title: "Getting the best out of AI assistants", minutes: 20, kit: null,
    blurb: "How to ask ChatGPT, Claude or Gemini for what you actually want, check what you get back, and keep your private things private.",
    tries: [
      { id: "built", text: "Build a prompt with at least five ingredients" },
      { id: "copied", text: "Copy a prompt to try in your own assistant" },
      { id: "spot", text: "Spot what’s missing in four weak prompts" },
      { id: "template", text: "Take a ready-made prompt with you" },
    ],
  },
  {
    id: "press-send", number: 8, points: ["Each time you press send, the whole conversation is sent again. The model remembers nothing in between.", "It can only see a limited amount at once, so long chats lose their beginnings.", "An “agent” is the same model in a loop: it proposes an action, software carries it out, and it reads the result.", "Text it reads, such as an email or a web page, can carry instructions meant to hijack it. Check before it sends, buys or deletes anything."],
    title: "What happens when you press send", minutes: 15, kit: null,
    blurb: "See the hidden text the model really receives, why long chats forget, how assistants book things for you, and how a single email can hijack one.",
    tries: [
      { id: "stack", text: "Watch the hidden document grow" },
      { id: "forgets", text: "See a chat forget something important" },
      { id: "agent", text: "Step through an agent booking a train" },
      { id: "injection", text: "Catch a hidden instruction in an email" },
    ],
  },
  {
    id: "everyday-ai", number: 9, points: ["Voices, photos and messages can be faked convincingly. Sounding real proves nothing.", "Scams work through urgency and secrecy. Slow down and check through a channel you already trust.", "Agree a family code word or a call-back rule before you need it.", "For any AI headline, ask: tested where, compared with what, and who says so?"],
    title: "Fakes, scams and big claims", minutes: 15, kit: null,
    blurb: "Cloned voices, fake videos, perfect phishing emails and miracle headlines: what still works for telling real from fake.",
    tries: [
      { id: "scams", text: "Choose well in all five situations" },
      { id: "plan", text: "Copy the family safety plan" },
      { id: "headline", text: "Decode both AI headlines" },
    ],
  },
  {
    id: "claude-101", number: 10, points: ["Claude works in a web browser at claude.ai and in apps for phones and computers.", "Give it a file to work from the real text, and let it search the web for anything recent.", "Artifacts are things it makes beside the chat: documents, tables, small tools. Projects keep files and chats on one topic together.", "Tell it about yourself once in settings, and still check anything that matters."],
    title: "Claude 101: your first week", minutes: 15, kit: null,
    blurb: "A hands-on tour of Claude: give it a file, let it search the web, have it make things you can keep, and keep a whole topic in one project.",
    tries: [
      { id: "tour", text: "Try all four tools in the tour" },
      { id: "which", text: "Pick the right tool for all five jobs" },
      { id: "you", text: "See one question answered for three different people" },
    ],
  },
  {
    id: "claude-skills", number: 11, points: ["A skill is a set of instructions, sometimes with examples or files, for a job you do often.", "Claude picks up a skill by itself when your request matches the skill’s description.", "Ready-made skills make Word, Excel, PowerPoint and PDF files.", "You can make your own skill just by chatting. Add skills only from people you trust, and keep passwords out of them."],
    title: "Skills: teach Claude a job once", minutes: 15, kit: null,
    blurb: "Save how you like a regular job done, and Claude picks it up by itself next time. Watch it choose the right skill, then build your own by chatting.",
    tries: [
      { id: "shelf", text: "Send all four requests and watch which skill opens" },
      { id: "file", text: "Ask for a file" },
      { id: "build", text: "Build and save your own skill" },
    ],
  },
];

export const chapter = (id: string) => CHAPTERS.find((c) => c.id === id)!;
export const nextChapter = (id: string) => CHAPTERS[CHAPTERS.findIndex((c) => c.id === id) + 1] ?? null;

/**
 * Hands-on practice for each lesson: the course chapter whose widgets show the idea, and the starter kit
 * that runs it as real code on your own computer. `doThis` says what to try.
 */
export type Practice = { chapter: string; kit: number | null; doThis: string };
export const LESSON_PRACTICE: Record<string, Practice> = {
  "data-loss": { chapter: "how-a-machine-learns", kit: 1, doThis: "Run kit 1 and watch the loss number fall as the network learns." },
  gradients: { chapter: "how-a-machine-learns", kit: 1, doThis: "Run kit 1 with --lr 40 and see what a learning rate that is far too high does to the loss." },
  generalization: { chapter: "how-a-machine-learns", kit: 1, doThis: "Run kit 1 with --flip 0.2, once with --hidden 64 and once with --hidden 4, and compare accuracy on the dots it never saw." },
  "neural-nets": { chapter: "how-a-machine-learns", kit: 1, doThis: "Run kit 1 on the spiral with 3 hidden neurons, then with 32, and compare." },
  transformers: { chapter: "attention", kit: 3, doThis: "Change one word in the attention widget and watch where “it” looks." },
  scaling: { chapter: "next-word", kit: 3, doThis: "In the next-word chapter, give the model more text and a longer lookback, and see what improves and what it starts copying." },
  "training-stages": { chapter: "model-to-assistant", kit: 4, doThis: "Rate replies in the chapter and watch the assistant change what it prefers." },
  "reinforcement-learning": { chapter: "model-to-assistant", kit: null, doThis: "Reward only one trait in the rater and see the assistant overdo it." },
  agents: { chapter: "press-send", kit: 6, doThis: "Step through the agent booking a train, then try the poisoned email." },
  multimodality: { chapter: "words-as-numbers", kit: null, doThis: "Explore the meaning map: the same idea of “nearby means similar” is how images and words share one space." },
};

/**
 * Routes through the course for different readers. A route is a short, ordered pick of chapters, so nobody has to
 * face all eleven at once. `then` is where the route hands over when its last chapter is done.
 */
export type Route = { id: string; title: string; text: string; chapters: string[]; then: { href: string; label: string } };
export const ROUTES: Route[] = [
  {
    id: "leaders", title: "I lead a team or a business",
    text: "What AI can and can’t be trusted with, why it makes things up, what “agents” really do, and how to judge the claims vendors and headlines make.",
    chapters: ["next-word", "making-things-up", "press-send", "everyday-ai"],
    then: { href: "/course/using-ai-well", label: "Next: get better answers yourself" },
  },
  {
    id: "everyday", title: "I’m not technical. I want to use it well",
    text: "Ask better, get started with Claude and its skills, check what you get, and spot fakes and scams.",
    chapters: ["using-ai-well", "claude-101", "claude-skills", "making-things-up", "everyday-ai"],
    then: { href: "/course", label: "See all 11 chapters" },
  },
  {
    id: "starting", title: "I’m starting out in tech",
    text: "How it works from a single neuron up to today’s assistants, in order. Then run your first real code.",
    chapters: CHAPTERS.map((c) => c.id),
    then: { href: "/kits/network-from-scratch", label: "Run starter kit 1 on your computer" },
  },
  {
    id: "building", title: "I already build software",
    text: "The mechanics in four quick chapters, then straight to real code, the unsolved problems and a project of your own.",
    chapters: ["how-a-machine-learns", "attention", "model-to-assistant", "press-send"],
    then: { href: "/explore", label: "Go deeper: code, open problems, projects" },
  },
];
export const route = (id?: string | null) => ROUTES.find((r) => r.id === id) ?? null;
export const routeMinutes = (r: Route) => r.chapters.reduce((sum, id) => sum + chapter(id).minutes, 0);
/** The chapter after this one on a route; null at the route's end; undefined if the chapter isn't on the route. */
export function nextOnRoute(r: Route | null, id: string): Chapter | null | undefined {
  const i = r ? r.chapters.indexOf(id) : -1;
  if (!r || i < 0) return undefined;
  return i + 1 < r.chapters.length ? chapter(r.chapters[i + 1]) : null;
}
