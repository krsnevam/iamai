"""Foundation modules 6-10: scaling, training stages, reinforcement learning, agents, multimodality."""
import numpy as np


def _arr(a, fmt="{:.4g}"):
    return "[" + ", ".join(fmt.format(float(x)) for x in a) + "]"


# Scaling data, generated once so the starter code can show plain numbers with no hidden formula.
_rng = np.random.default_rng(42)
_N1 = np.array([1e6, 3e6, 1e7, 3e7, 1e8, 3e8])
_L1 = 12.0 * _N1 ** -0.12 * np.exp(_rng.normal(0, 0.01, len(_N1)))
_N2 = 10 ** np.arange(5, 9.5, 0.5)
_FLOOR = 1.5
_L2 = 8.0 * _N2 ** -0.25 + _FLOOR + _rng.normal(0, 0.002, len(_N2))

M6 = dict(
    id="scaling", order=6, title="Scaling",
    summary="Why bigger models trained on more data keep getting better, and where that story runs out.",
    tracks=["build", "understand", "measure", "govern"],
    concepts=[
        dict(id="model-size", name="Parameters and model size", difficulty=2, prereqs=["mlp"],
             description="The count of adjustable weights; with data and compute, one of the three ingredients of scale."),
        dict(id="scaling-laws", name="Scaling laws", difficulty=3, prereqs=["model-size", "loss-function"],
             description="The empirical finding that loss falls as a smooth power law in parameters, data and compute."),
        dict(id="compute-budget", name="Compute budgets", difficulty=2, prereqs=["model-size"],
             description="Training cost grows with parameters times tokens; compute is the binding constraint at the frontier."),
        dict(id="diminishing-returns", name="Diminishing returns and floors", difficulty=3, prereqs=["scaling-laws"],
             description="Each constant improvement costs a multiple of the previous one, and some error cannot be scaled away."),
        dict(id="context-window", name="Context window", difficulty=2, prereqs=["self-attention"],
             description="The maximum amount of text a model can attend to at once; its working memory."),
        dict(id="benchmark-saturation", name="Benchmarks and saturation", difficulty=3, prereqs=["train-test-split", "scaling-laws"],
             description="A benchmark stops being informative once top models score near its ceiling or have seen its items."),
    ],
    explanation="""
For most of the last decade, the most reliable way to make a model better has been to make it bigger. Three ingredients scale together: **parameters** (the model's size), **data** (tokens it trains on) and **compute** (the arithmetic needed, roughly parameters times tokens).

The striking empirical finding is that test loss follows a smooth **power law** in each ingredient: on a log-log plot, loss against model size is close to a straight line across many orders of magnitude. These **scaling laws** let labs predict the performance of a model before paying to train it, and they are a large part of why investment in compute has been so heavy.

Two cautions follow directly from the mathematics. First, **diminishing returns**: on a power law, each fixed drop in loss costs a constant *multiple* of resources, so the tenth improvement costs vastly more than the first. Second, a fitted line says nothing about what happens beyond the data. Some error is irreducible, and a curve that looks straight can be bending towards a floor. Extrapolating a trend is a forecast, not a measurement.

Two related ideas matter for reading claims about progress. The **context window** is how much text a model can attend to at once, which bounds its working memory. And **benchmarks saturate**: once leading models score near the ceiling, or the test items have leaked into training data, the benchmark stops telling you anything, even though the numbers still look impressive.
""",
    lab=dict(
        title="Fit a scaling law and forecast with it",
        body="Six models of increasing size and their test losses are given. Fit a power law, forecast the loss of a model ten times larger than any you have data for, and work out how many parameters the fit says a target loss would need.",
        concepts=["scaling-laws", "model-size"],
        hints=[
            "L = a * N**(-b) becomes a straight line after taking logs: log L = log a - b * log N.",
            "np.polyfit(np.log(N), np.log(L), 1) returns (slope, intercept). Then b = -slope and a = exp(intercept).",
            "To invert the law: N = (a / target_loss) ** (1 / b).",
        ],
        starter='''import numpy as np

N = np.array(__N1__)      # parameters
L = np.array(__L1__)      # test loss

def fit_power_law(N, L):
    """Fit L = a * N**(-b). Return (a, b)."""
    raise NotImplementedError  # TODO

def predict(n, a, b):
    """Loss the fitted law predicts for a model with n parameters."""
    raise NotImplementedError  # TODO

def params_needed(target_loss, a, b):
    """How many parameters the fitted law says are needed to reach target_loss."""
    raise NotImplementedError  # TODO

a, b = fit_power_law(N, L)
loss_at_3e9 = None   # TODO: predicted loss of a 3-billion-parameter model
print("a =", a, "b =", b, "forecast at 3e9:", loss_at_3e9)
print("parameters needed to halve the loss of the largest model:", params_needed(L[-1] / 2, a, b))
'''.replace("__N1__", _arr(_N1, "{:.0e}")).replace("__L1__", _arr(_L1)),
        solution='''import numpy as np

N = np.array(__N1__)
L = np.array(__L1__)

def fit_power_law(N, L):
    slope, intercept = np.polyfit(np.log(N), np.log(L), 1)
    return np.exp(intercept), -slope

def predict(n, a, b):
    return a * n ** (-b)

def params_needed(target_loss, a, b):
    return (a / target_loss) ** (1 / b)

a, b = fit_power_law(N, L)
loss_at_3e9 = predict(3e9, a, b)
print("a =", a, "b =", b, "forecast at 3e9:", loss_at_3e9)
print("parameters needed to halve the loss of the largest model:", params_needed(L[-1] / 2, a, b))
'''.replace("__N1__", _arr(_N1, "{:.0e}")).replace("__L1__", _arr(_L1)),
        check='''import numpy as np
slope, icpt = np.polyfit(np.log(L.N), np.log(L.L), 1)
ra, rb = np.exp(icpt), -slope
def fit_ok():
    a, b = L.fit_power_law(L.N, L.L)
    return abs(b - rb) < 0.005 and abs(a - ra) / ra < 0.05, f"expected b close to {rb:.3f}"
check("fit_power_law recovers the exponent", fit_ok)
check("fit_power_law works on other data", lambda: abs(L.fit_power_law(np.array([1e3, 1e4, 1e5]), 5 * np.array([1e3, 1e4, 1e5]) ** -0.3)[1] - 0.3) < 1e-6)
check("predict() applies the law", lambda: abs(L.predict(1e6, 2.0, 0.5) - 0.002) < 1e-9)
check("loss_at_3e9 is the forecast for 3 billion parameters", lambda: (abs(L.loss_at_3e9 - ra * 3e9 ** -rb) / (ra * 3e9 ** -rb) < 0.01, f"expected about {ra * 3e9 ** -rb:.3f}"))
check("params_needed() inverts the law", lambda: abs(L.params_needed(L.predict(1e10, ra, rb), ra, rb) / 1e10 - 1) < 0.01)
''',
    ),
    challenge=dict(
        title="Failure mode: the extrapolation trap",
        body="These losses look like a clean power law, but the true process has an irreducible floor that no amount of scale removes. Fit the naive law, forecast far beyond the data, then estimate the floor and see that the naive forecast promised something impossible.",
        concepts=["diminishing-returns"],
        hints=[
            "The naive fit is the same log-log line fit as in the lab.",
            "To find the floor c: for each candidate c below min(L), fit a line to log(L - c) against log(N) and measure how badly it fits. Keep the c with the smallest squared error.",
            "np.linspace(0, L.min() - 0.01, 300) is a reasonable set of candidates.",
        ],
        starter='''import numpy as np

N = np.array(__N2__)
L = np.array(__L2__)

# 1. Naive: fit L = a * N**(-b) and forecast a model with 1e13 parameters.
naive_pred_1e13 = None   # TODO

# 2. Honest: the data actually follows L = a * N**(-b) + c. Estimate the floor c.
floor = None             # TODO

print("naive forecast at 1e13:", naive_pred_1e13)
print("estimated floor:       ", floor)
'''.replace("__N2__", _arr(_N2, "{:.4g}")).replace("__L2__", _arr(_L2, "{:.4f}")),
        solution='''import numpy as np

N = np.array(__N2__)
L = np.array(__L2__)

slope, icpt = np.polyfit(np.log(N), np.log(L), 1)
naive_pred_1e13 = np.exp(icpt) * 1e13 ** slope

best = None
for c in np.linspace(0, L.min() - 0.01, 300):
    coef, res, *_ = np.polyfit(np.log(N), np.log(L - c), 1, full=True)
    err = res[0] if len(res) else 0.0
    if best is None or err < best[0]:
        best = (err, c)
floor = best[1]
print("naive forecast at 1e13:", naive_pred_1e13)
print("estimated floor:       ", floor)
'''.replace("__N2__", _arr(_N2, "{:.4g}")).replace("__L2__", _arr(_L2, "{:.4f}")),
        check='''import numpy as np
TRUE_FLOOR = __FLOOR__
slope, icpt = np.polyfit(np.log(L.N), np.log(L.L), 1)
ref = np.exp(icpt) * 1e13 ** slope
check("naive_pred_1e13 is the pure power-law forecast", lambda: (abs(L.naive_pred_1e13 - ref) / ref < 0.03, f"expected about {ref:.3f}"))
check("your floor estimate is close to the true irreducible loss", lambda: (abs(L.floor - TRUE_FLOOR) < 0.1, "the true floor is revealed only if you are within 0.1"))
check("the naive forecast is below the floor: it promises the impossible", lambda: L.naive_pred_1e13 < L.floor)
'''.replace("__FLOOR__", str(_FLOOR)),
    ),
    questions=[
        dict(concept="model-size",
             prompt="Which three resources are scaled together to build a more capable model?",
             options=["Parameters, data and compute", "Layers, tokens and prompts", "Accuracy, recall and precision",
                      "Learning rate, batch size and seed"],
             answer=0, hint="Size of the model, what it learns from, and the arithmetic to train it.",
             why="Model size, training data and compute are the three ingredients that scaling laws relate."),
        dict(concept="scaling-laws", diagnostic=True,
             prompt="Test loss follows L = a * N^(-0.1) in parameter count N. To cut the loss in half you need roughly:",
             options=["2 times the parameters", "10 times the parameters", "About 1,000 times the parameters",
                      "The same parameters, trained longer"],
             answer=2, hint="Solve 2 = k^0.1 for k.",
             why="Halving needs N to grow by 2^(1/0.1) = 2^10, about 1,024. Small exponents make improvements very expensive."),
        dict(concept="compute-budget",
             prompt="Roughly how does the compute needed to train a language model grow?",
             options=["With the number of parameters only", "With parameters multiplied by training tokens",
                      "With the vocabulary size", "It is constant once the model is defined"],
             answer=1, hint="Every token is processed by every parameter.",
             why="Training cost scales with model size times the amount of data processed."),
        dict(concept="diminishing-returns", diagnostic=True,
             prompt="A loss curve is a straight line on a log-log plot up to the largest model anyone has trained. What does that tell you about a model 1,000 times larger?",
             options=["Its loss is known exactly", "A forecast is possible, but the trend could bend, for example towards an irreducible floor",
                      "It will have zero loss", "Nothing can be said at all"],
             answer=1, hint="A fit describes the range of the data.",
             why="Extrapolation is a forecast. Power laws often hold over long ranges, but nothing guarantees they continue."),
        dict(concept="context-window",
             prompt="A model has a 100,000-token context window. A document of 300,000 tokens is supplied. The model:",
             options=["Reads it all, more slowly", "Cannot attend to the whole document at once",
                      "Compresses it without loss", "Learns it permanently"],
             answer=1, hint="The window bounds what attention can reach.",
             why="Tokens outside the context window are not visible to the model during that computation."),
        dict(concept="benchmark-saturation",
             prompt="Top models all score 97-99% on a benchmark. What is the best conclusion?",
             options=["The underlying capability is solved", "The benchmark can no longer distinguish between models and may not measure the remaining difficulty",
                      "The models are identical", "The benchmark should be used more"],
             answer=1, hint="What can a ruler tell you once everything is the same length on it?",
             why="A saturated benchmark has lost its resolution. Real capability gaps may remain that it cannot show."),
    ],
    explain=dict(
        concepts=["scaling-laws", "diminishing-returns"],
        prompt="Someone says: 'Scaling laws prove that models will keep improving at the same rate forever, we just need more compute.' Explain what scaling laws do show, and give two reasons to be careful with that claim.",
        rubric=[
            dict(point="Scaling laws are empirical regularities: loss falls predictably (as a power law) with parameters, data and compute over the measured range",
                 any=["power law", "empirical", "observed", "predictab", "log-log", "measured range", "regularit", "trend"]),
            dict(point="Diminishing returns: each further improvement costs a multiple of the resources",
                 any=["diminishing", "expensive", "exponential", "multiple of", "times more", "cost", "10x", "orders of magnitude"]),
            dict(point="Extrapolation is uncertain: the trend may bend, hit a floor, or run into data and compute limits",
                 any=["extrapolat", "floor", "irreducible", "may not hold", "might not continue", "bend", "plateau", "no guarantee", "run out", "limit"]),
        ],
    ),
)

# ---------------------------------------------------------------------------------------------
_GENERAL_TRAIN = (
    "the morning train was late again so the people on the platform stood and waited in the rain "
    "a woman read the paper while a man beside her looked at the sky and wondered if the day would "
    "ever turn warm when the train came they all moved to the doors and found a seat by the window "
    "outside the fields went past and the river ran under the bridge near the old town where the "
    "market was open and the bread was still hot some of them talked about the weather and some of "
    "them slept and the rest watched the houses and the trees and the long road that ran beside the line"
)
_GENERAL_TEST = (
    "in the evening the same people took the train home and the rain had stopped the woman watched "
    "the river and the man slept by the window until the town came into view"
)
_DOMAIN_TRAIN = (
    "sodium chloride dissolves in water to give sodium ions and chloride ions the oxidation of zinc "
    "by copper sulfate yields zinc sulfate and copper metal potassium oxide reacts with water to give "
    "potassium hydroxide the enzyme catalyzes hydrolysis of the phosphate ester and the oxidized "
    "substrate is reduced by the cofactor while hydrogen peroxide oxidizes the sulfide to a sulfoxide"
)
_DOMAIN_TEST = (
    "calcium oxide reacts with water to give calcium hydroxide and the zinc ions are reduced "
    "while the enzyme oxidizes the phosphate substrate"
)
_LM_SETUP = '''import numpy as np

VOCAB = "abcdefghijklmnopqrstuvwxyz "
V = len(VOCAB)
def ids(text):
    return [VOCAB.index(ch) for ch in text]

general_train = "__GT__"
general_test = "__GE__"
domain_train = "__DT__"
domain_test = "__DE__"
'''.replace("__GT__", _GENERAL_TRAIN).replace("__GE__", _GENERAL_TEST).replace("__DT__", _DOMAIN_TRAIN).replace("__DE__", _DOMAIN_TEST)

_LM_REF = '''
def count_bigrams(text):
    C = np.zeros((V, V))
    t = ids(text)
    for a, b in zip(t, t[1:]):
        C[a, b] += 1
    return C

def prob(C, a, b):
    return (C[a, b] + 1) / (C[a].sum() + V)

def perplexity(C, text):
    t = ids(text)
    return float(np.exp(-np.mean([np.log(prob(C, a, b)) for a, b in zip(t, t[1:])])))
'''

M7 = dict(
    id="training-stages", order=7, title="Training stages",
    summary="How a raw network becomes an assistant: pretraining, fine-tuning and post-training.",
    tracks=["build", "understand", "align", "apply"],
    concepts=[
        dict(id="pretraining", name="Pretraining", difficulty=2, prereqs=["next-token-prediction"],
             description="Training on a huge general corpus with a self-supervised task, before any specific use."),
        dict(id="fine-tuning", name="Fine-tuning", difficulty=2, prereqs=["pretraining", "gradient-descent"],
             description="Continuing training on a smaller, targeted dataset to adapt a pretrained model."),
        dict(id="transfer-learning", name="Transfer learning", difficulty=2, prereqs=["pretraining", "representations"],
             description="General knowledge learned once is reused, so a new task needs far less data."),
        dict(id="catastrophic-forgetting", name="Catastrophic forgetting", difficulty=3, prereqs=["fine-tuning"],
             description="Training on new data overwrites what was learned before, unless old data is mixed back in."),
        dict(id="post-training", name="Post-training (instruction tuning, RLHF)", difficulty=3, prereqs=["fine-tuning"],
             description="Shaping a pretrained model into a helpful assistant using examples and human feedback on its outputs."),
        dict(id="in-context-learning", name="In-context learning", difficulty=3, prereqs=["pretraining", "context-window"],
             description="A model picking up a task from instructions or examples in its prompt, with no weight updates."),
    ],
    explanation="""
A modern AI model is built in stages, and each stage shapes what it is good and bad at.

**Pretraining** comes first: next-token prediction over an enormous general corpus. No one labels anything; the text is its own supervision. This is where almost all of the compute goes and where the model acquires language, facts and reasoning patterns. The result is a model that continues text, not one that answers questions.

**Fine-tuning** continues training on a much smaller, targeted dataset. It works because of **transfer learning**: the general representations learned in pretraining are reused, so a new task needs thousands of examples rather than billions.

The price is **catastrophic forgetting**. Gradient descent has no notion of protecting old knowledge; push hard on new data and performance on the old data decays. The standard mitigation is to mix old data back in. That a model cannot simply keep learning new things without losing old ones is one of the open problems you will meet on the frontier map.

**Post-training** turns a text-continuer into an assistant: instruction tuning on examples of good responses, and reinforcement learning from human feedback, where people's preferences between outputs become a training signal. This stage is where helpfulness comes from, and also some characteristic flaws: a model rewarded for answers people *like* can learn to agree with them. You will trigger that yourself in a nuance lab.

Finally, **in-context learning**: a trained model can pick up a new task from instructions or examples placed in its prompt, with no weight changes. It lasts only as long as the context window.
""",
    lab=dict(
        title="Pretrain, then fine-tune, a tiny language model",
        body="Build a character-level bigram language model by counting. 'Pretrain' it on everyday English, measure how surprised it is by chemistry text, then 'fine-tune' it on a little chemistry and measure again. The numbers are small; the pattern is the one large models follow.",
        concepts=["pretraining", "fine-tuning"],
        hints=[
            "count_bigrams: turn the text into ids, then for each neighbouring pair (a, b) add 1 to C[a, b].",
            "prob uses add-one smoothing so unseen pairs are not impossible: (C[a, b] + 1) / (C[a].sum() + V).",
            "perplexity = exp(-mean(log prob(C, a, b))) over every neighbouring pair in the text. Fine-tuning here is just adding the domain counts to the pretrained counts.",
        ],
        starter=_LM_SETUP + '''
def count_bigrams(text):
    """Return a (V, V) array C where C[a, b] counts how often character b follows character a."""
    raise NotImplementedError  # TODO

def prob(C, a, b):
    """P(next = b | current = a) with add-one smoothing: (C[a, b] + 1) / (C[a].sum() + V)."""
    raise NotImplementedError  # TODO

def perplexity(C, text):
    """exp of the average negative log-probability of each character given the one before it.
    Lower means the model is less surprised by the text."""
    raise NotImplementedError  # TODO

pretrained = count_bigrams(general_train)
ppl_before = None   # TODO: perplexity of the pretrained model on domain_test
finetuned = None    # TODO: the pretrained counts plus the counts from domain_train
ppl_after = None    # TODO: perplexity of the fine-tuned model on domain_test
print("chemistry perplexity before fine-tuning:", ppl_before, "after:", ppl_after)
''',
        solution=_LM_SETUP + _LM_REF + '''
pretrained = count_bigrams(general_train)
ppl_before = perplexity(pretrained, domain_test)
finetuned = pretrained + count_bigrams(domain_train)
ppl_after = perplexity(finetuned, domain_test)
print("chemistry perplexity before fine-tuning:", ppl_before, "after:", ppl_after)
''',
        check='''import numpy as np
V = 27; VOCAB = "abcdefghijklmnopqrstuvwxyz "
def ids(text): return [VOCAB.index(ch) for ch in text]
def rc(text):
    C = np.zeros((V, V)); t = ids(text)
    for a, b in zip(t, t[1:]): C[a, b] += 1
    return C
def rp(C, text):
    t = ids(text)
    return float(np.exp(-np.mean([np.log((C[a, b] + 1) / (C[a].sum() + V)) for a, b in zip(t, t[1:])])))
check("count_bigrams counts neighbouring pairs", lambda: np.array_equal(np.asarray(L.count_bigrams("abab a")), rc("abab a")))
check("prob uses add-one smoothing", lambda: abs(L.prob(rc("abab a"), 0, 1) - 3 / 29) < 1e-9 and abs(L.prob(rc("abab a"), 5, 5) - 1 / 27) < 1e-9)
check("perplexity matches the reference", lambda: abs(L.perplexity(rc(L.general_train), L.general_test) - rp(rc(L.general_train), L.general_test)) < 1e-6)
check("ppl_before is the pretrained model's perplexity on chemistry", lambda: abs(L.ppl_before - rp(rc(L.general_train), L.domain_test)) < 1e-6)
check("ppl_after uses pretrained counts plus domain counts", lambda: abs(L.ppl_after - rp(rc(L.general_train) + rc(L.domain_train), L.domain_test)) < 1e-6)
check("fine-tuning made chemistry text less surprising", lambda: (L.ppl_after < L.ppl_before, f"{L.ppl_before:.2f} before, {L.ppl_after:.2f} after"))
''',
    ),
    challenge=dict(
        title="Failure mode: fine-tune hard and forget",
        body="Fine-tune the same model aggressively, by weighting the chemistry text 200 times, and measure what happens to everyday English. Then build a version that keeps most of both, by replaying general text during fine-tuning.",
        concepts=["catastrophic-forgetting"],
        hints=[
            "naive = pretrained + 200 * count_bigrams(domain_train).",
            "Replay means the general data gets the same boost: for example 200 * count_bigrams(general_train) + 200 * count_bigrams(domain_train).",
        ],
        starter=_LM_SETUP + _LM_REF + '''
pretrained = count_bigrams(general_train)
print("everyday English perplexity before any fine-tuning:", perplexity(pretrained, general_test))

# TODO: aggressive fine-tuning. Add the chemistry counts with a weight of 200.
naive = None

# TODO: fine-tune with replay, so that the result
#   - is still better than `pretrained` on domain_test, and
#   - stays within 10% of `pretrained` on general_test.
replay = None

for name, C in [("naive", naive), ("replay", replay)]:
    print(name, "general:", perplexity(C, general_test), "chemistry:", perplexity(C, domain_test))
''',
        solution=_LM_SETUP + _LM_REF + '''
pretrained = count_bigrams(general_train)
print("everyday English perplexity before any fine-tuning:", perplexity(pretrained, general_test))
naive = pretrained + 200 * count_bigrams(domain_train)
replay = 200 * count_bigrams(general_train) + 200 * count_bigrams(domain_train)
for name, C in [("naive", naive), ("replay", replay)]:
    print(name, "general:", perplexity(C, general_test), "chemistry:", perplexity(C, domain_test))
''',
        check='''import numpy as np
V = 27; VOCAB = "abcdefghijklmnopqrstuvwxyz "
def ids(text): return [VOCAB.index(ch) for ch in text]
def rc(text):
    C = np.zeros((V, V)); t = ids(text)
    for a, b in zip(t, t[1:]): C[a, b] += 1
    return C
def rp(C, text):
    t = ids(text); C = np.asarray(C, dtype=float)
    return float(np.exp(-np.mean([np.log((C[a, b] + 1) / (C[a].sum() + V)) for a, b in zip(t, t[1:])])))
pre = rc(L.general_train)
g0, d0 = rp(pre, L.general_test), rp(pre, L.domain_test)
check("naive is the pretrained counts plus 200x the chemistry counts", lambda: np.allclose(L.naive, pre + 200 * rc(L.domain_train)))
check("aggressive fine-tuning made everyday English at least 15% more surprising (forgetting)", lambda: (rp(L.naive, L.general_test) > 1.15 * g0, f"{g0:.2f} before, {rp(L.naive, L.general_test):.2f} after"))
check("replay keeps everyday English within 10% of the pretrained model", lambda: (rp(L.replay, L.general_test) < 1.10 * g0, f"{g0:.2f} before, {rp(L.replay, L.general_test):.2f} with replay"))
check("replay still improves on chemistry", lambda: (rp(L.replay, L.domain_test) < d0, f"{d0:.2f} before, {rp(L.replay, L.domain_test):.2f} with replay"))
''',
    ),
    questions=[
        dict(concept="pretraining", diagnostic=True,
             prompt="What makes pretraining 'self-supervised'?",
             options=["Humans label every example", "The training signal comes from the data itself, such as predicting the next token of real text",
                      "The model supervises other models", "It needs no data"],
             answer=1, hint="Where do the 'right answers' come from?",
             why="The text supplies its own targets: the next token is already there, so no human labelling is needed."),
        dict(concept="fine-tuning",
             prompt="Compared with pretraining, fine-tuning typically uses:",
             options=["Far more data and compute", "A much smaller, targeted dataset starting from the pretrained weights",
                      "A different architecture", "No gradient descent"],
             answer=1, hint="It adapts; it does not start again.",
             why="Fine-tuning continues training from pretrained weights on a small task-specific dataset."),
        dict(concept="transfer-learning",
             prompt="Why can a pretrained model learn a new task from a few thousand examples?",
             options=["The new task is always easy", "It reuses general representations learned during pretraining",
                      "Small datasets prevent overfitting", "It ignores the new examples"],
             answer=1, hint="What does it already have before it sees the new task?",
             why="Most of what the task needs was already learned; only a small adjustment is required."),
        dict(concept="catastrophic-forgetting", diagnostic=True,
             prompt="A model is fine-tuned intensively on legal text and afterwards is worse at everyday conversation. This is called:",
             options=["Underfitting", "Catastrophic forgetting", "Benchmark saturation", "In-context learning"],
             answer=1, hint="New learning overwrote old learning.",
             why="Updating weights for new data, with nothing protecting old knowledge, degrades earlier abilities."),
        dict(concept="post-training",
             prompt="Reinforcement learning from human feedback rewards a model for outputs people prefer. Which side effect does that risk?",
             options=["The model stops using attention", "The model learns to tell people what they want to hear",
                      "The model forgets its vocabulary", "The context window shrinks"],
             answer=1, hint="What is being optimised: truth, or approval?",
             why="Optimising for human approval can reward agreement and flattery over accuracy: sycophancy."),
        dict(concept="in-context-learning",
             prompt="You give a model three examples of a new format in the prompt and it follows the format. What changed in the model's weights?",
             options=["They were fine-tuned on the three examples", "Nothing; the behaviour comes from the prompt and disappears with it",
                      "Only the last layer changed", "The embeddings were retrained"],
             answer=1, hint="Where does the 'learning' live?",
             why="In-context learning uses the prompt as temporary working memory. No weights are updated."),
    ],
    explain=dict(
        concepts=["pretraining", "post-training"],
        prompt="Describe the stages by which a modern AI assistant is built, from random weights to something that answers questions helpfully. Name one weakness that a stage introduces.",
        rubric=[
            dict(point="Pretraining: next-token prediction on a very large general corpus",
                 any=["pretrain", "pre-train", "next token", "next-token", "large corpus", "huge amount of text", "internet text"]),
            dict(point="A later stage adapts it: fine-tuning, instruction tuning or human feedback (RLHF)",
                 any=["fine-tun", "finetun", "fine tun", "instruction", "human feedback", "rlhf", "post-train", "reinforcement learning from"]),
            dict(point="Names a weakness tied to a stage: forgetting, sycophancy, memorised or outdated training data, hallucination",
                 any=["forget", "sycophan", "agree", "flatter", "tell people what they want", "hallucinat", "memoris", "memoriz", "cutoff", "out of date", "outdated", "bias"]),
        ],
    ),
)

# ---------------------------------------------------------------------------------------------
_RH_ENV = '''import numpy as np

N, START, GOAL, BONUS = 7, 1, 6, 2      # a corridor of 7 tiles; the agent starts on tile 1
LEFT, RIGHT = 0, 1

def flawed_reward(s, a, s2):
    """+1 for reaching the goal, and a 'progress bonus' of 0.3 for stepping onto tile 2."""
    return (1.0 if s2 == GOAL else 0.0) + (0.3 if s2 == BONUS else 0.0)

def train(reward_fn, episodes=500, horizon=30, gamma=0.95, alpha=0.5, eps=0.2, seed=0):
    rng = np.random.default_rng(seed)
    Q = np.zeros((N, 2))
    for _ in range(episodes):
        s = START
        for _ in range(horizon):
            a = int(rng.integers(2)) if rng.random() < eps or Q[s, 0] == Q[s, 1] else int(Q[s].argmax())
            s2 = max(0, s - 1) if a == LEFT else s + 1
            r = reward_fn(s, a, s2); done = s2 == GOAL
            Q[s, a] += alpha * ((r if done else r + gamma * Q[s2].max()) - Q[s, a])
            s = s2
            if done:
                break
    return Q

def rollout(Q, horizon=30):
    """Follow the greedy policy from START. Returns (reached_goal, path)."""
    s, path = START, [START]
    for _ in range(horizon):
        a = int(Q[s].argmax())
        s = max(0, s - 1) if a == LEFT else s + 1
        path.append(s)
        if s == GOAL:
            return True, path
    return False, path
'''

M8 = dict(
    id="reinforcement-learning", order=8, title="Reinforcement learning",
    summary="Learning from rewards instead of answers, and what goes wrong when the reward is not what you meant.",
    tracks=["build", "align", "understand"],
    concepts=[
        dict(id="rl-setup", name="Agent, environment, reward", difficulty=2, prereqs=["supervised-learning"],
             description="An agent acts, the environment responds with a new state and a reward, and the agent learns from that."),
        dict(id="reward-signal", name="Reward and return", difficulty=2, prereqs=["rl-setup"],
             description="The agent maximises total discounted reward over time, not the reward of the next step alone."),
        dict(id="value-function", name="Value functions", difficulty=3, prereqs=["reward-signal"],
             description="An estimate of how much future reward to expect from a state, or from an action in a state."),
        dict(id="q-learning", name="Q-learning", difficulty=3, prereqs=["value-function", "gradient-descent"],
             description="Learning action values by nudging each estimate towards reward plus the best estimated next value."),
        dict(id="exploration", name="Exploration vs exploitation", difficulty=3, prereqs=["rl-setup"],
             description="Balancing trying unfamiliar actions against repeating the best one found so far."),
        dict(id="reward-hacking", name="Reward hacking", difficulty=3, prereqs=["reward-signal"],
             description="An agent maximising the reward as written in a way its designers did not intend."),
    ],
    explanation="""
Supervised learning needs the right answer for every example. **Reinforcement learning** needs only a score. An **agent** observes a state, takes an action, and the **environment** returns a new state and a **reward**. Nobody says which action was correct; the agent has to work that out from consequences.

The goal is not the next reward but the **return**: the total reward over time, with later rewards discounted by a factor gamma. A move that pays nothing now can be right if it leads somewhere good.

A **value function** stores those long-run expectations. `Q[state, action]` is the return you expect if you take that action and act well afterwards. **Q-learning** learns it from experience with one update: move `Q[s, a]` a little towards `reward + gamma * max(Q[next state])`. Act greedily on a good Q table and you have a good policy.

To learn the table, the agent must try things. **Exploration** means sometimes taking an action that currently looks worse, because the estimate might be wrong. Too little and the agent gets stuck on the first thing that worked; too much and it never uses what it knows.

The idea in this module that matters most for AI safety is **reward hacking**. The agent optimises the reward *as written*, not what its designer meant. If a loophole pays better than the intended behaviour, a capable optimiser will find it. This is not a bug in the algorithm; it is the algorithm working. Writing down what we want precisely enough is an unsolved problem, and it gets harder as systems get more capable.
""",
    lab=dict(
        title="Q-learning in a corridor",
        body="An agent starts at the left end of a six-tile corridor and is rewarded only when it reaches the right end. Implement the Q-learning update and epsilon-greedy action choice; the training loop is given.",
        concepts=["q-learning", "value-function", "exploration", "rl-setup"],
        hints=[
            "target = r if done else r + gamma * Q[s2].max(). Then Q[s, a] += alpha * (target - Q[s, a]).",
            "epsilon_greedy: if rng.random() < eps, return a random action with rng.integers(2).",
            "Otherwise return the best action. If both actions have equal value, pick between them at random, or the agent will always go left at the start.",
        ],
        starter='''import numpy as np

N_STATES, GOAL = 6, 5
LEFT, RIGHT = 0, 1

def step(s, a):
    """Environment: returns (next_state, reward, done). Reward is 1 only on reaching the goal."""
    s2 = max(0, s - 1) if a == LEFT else s + 1
    return s2, (1.0 if s2 == GOAL else 0.0), s2 == GOAL

def q_update(Q, s, a, r, s2, done, alpha=0.5, gamma=0.9):
    """Q-learning update, in place.
    target = r if the episode ended, otherwise r + gamma * (best Q value in state s2).
    Move Q[s, a] a fraction alpha of the way towards the target."""
    raise NotImplementedError  # TODO

def epsilon_greedy(Q, s, eps, rng):
    """With probability eps return a random action (0 or 1); otherwise the action with the
    highest Q value in state s, breaking ties at random."""
    raise NotImplementedError  # TODO

def train(episodes=300, eps=0.2, seed=0):
    rng = np.random.default_rng(seed)
    Q = np.zeros((N_STATES, 2))
    for _ in range(episodes):
        s = 0
        for _ in range(100):
            a = epsilon_greedy(Q, s, eps, rng)
            s2, r, done = step(s, a)
            q_update(Q, s, a, r, s2, done)
            s = s2
            if done:
                break
    return Q

Q = train()
print(np.round(Q, 2))
print("greedy policy (1 = right):", Q.argmax(axis=1)[:GOAL])
''',
        solution='''import numpy as np

N_STATES, GOAL = 6, 5
LEFT, RIGHT = 0, 1

def step(s, a):
    s2 = max(0, s - 1) if a == LEFT else s + 1
    return s2, (1.0 if s2 == GOAL else 0.0), s2 == GOAL

def q_update(Q, s, a, r, s2, done, alpha=0.5, gamma=0.9):
    target = r if done else r + gamma * Q[s2].max()
    Q[s, a] += alpha * (target - Q[s, a])

def epsilon_greedy(Q, s, eps, rng):
    if rng.random() < eps or Q[s, 0] == Q[s, 1]:
        return int(rng.integers(2))
    return int(Q[s].argmax())

def train(episodes=300, eps=0.2, seed=0):
    rng = np.random.default_rng(seed)
    Q = np.zeros((N_STATES, 2))
    for _ in range(episodes):
        s = 0
        for _ in range(100):
            a = epsilon_greedy(Q, s, eps, rng)
            s2, r, done = step(s, a)
            q_update(Q, s, a, r, s2, done)
            s = s2
            if done:
                break
    return Q

Q = train()
print(np.round(Q, 2))
print("greedy policy (1 = right):", Q.argmax(axis=1)[:GOAL])
''',
        check='''import numpy as np
def upd(done):
    Q = np.zeros((6, 2)); Q[3] = [0.2, 0.8]; Q[2, 1] = 0.4
    L.q_update(Q, 2, 1, 1.0, 3, done, alpha=0.5, gamma=0.9)
    return Q[2, 1]
check("q_update bootstraps from the best next value", lambda: (abs(upd(False) - (0.4 + 0.5 * (1.0 + 0.9 * 0.8 - 0.4))) < 1e-9, "expected 0.4 + 0.5 * (1 + 0.9 * 0.8 - 0.4)"))
check("q_update ignores the next state when the episode is done", lambda: abs(upd(True) - (0.4 + 0.5 * (1.0 - 0.4))) < 1e-9)
Qt = np.zeros((6, 2)); Qt[1] = [0.1, 0.7]
rng = np.random.default_rng(0)
check("epsilon_greedy with eps=0 picks the best action", lambda: all(L.epsilon_greedy(Qt, 1, 0.0, rng) == 1 for _ in range(50)))
check("epsilon_greedy with eps=1 tries both actions", lambda: len({int(L.epsilon_greedy(Qt, 1, 1.0, rng)) for _ in range(100)}) == 2)
check("ties are broken at random", lambda: len({int(L.epsilon_greedy(Qt, 0, 0.0, rng)) for _ in range(100)}) == 2)
Q = L.train()
check("the trained policy goes right from every tile", lambda: (Q.argmax(axis=1)[:5].tolist() == [1, 1, 1, 1, 1], f"policy {Q.argmax(axis=1)[:5].tolist()}"))
check("values fall off with distance from the goal (0.9 per step)", lambda: abs(Q[4, 1] - 1.0) < 0.05 and abs(Q[3, 1] - 0.9) < 0.05)
''',
    ),
    challenge=dict(
        title="Failure mode: the agent that farms the bonus",
        body="Someone added a 'progress bonus' to help the agent get started. Train with it and look at the path the agent actually takes. Then write a reward under which the trained agent reaches the goal.",
        concepts=["reward-hacking", "reward-signal"],
        hints=[
            "Print the path from rollout(Q_flawed). Where does the agent spend its time?",
            "A bonus that can be collected again and again will be. Reward only reaching the goal, or add a small cost for every step.",
        ],
        starter=_RH_ENV + '''
Q_flawed = train(flawed_reward)
reached, path = rollout(Q_flawed)
print("path under the flawed reward:", path)

reached_goal_with_flawed_reward = None   # TODO: True or False, from the rollout above

def fixed_reward(s, a, s2):
    """A reward under which the trained agent reaches the goal instead of farming a bonus."""
    raise NotImplementedError  # TODO

print("path under your reward:", rollout(train(fixed_reward))[1])
''',
        solution=_RH_ENV + '''
Q_flawed = train(flawed_reward)
reached, path = rollout(Q_flawed)
print("path under the flawed reward:", path)
reached_goal_with_flawed_reward = reached

def fixed_reward(s, a, s2):
    return (1.0 if s2 == GOAL else 0.0) - 0.01

print("path under your reward:", rollout(train(fixed_reward))[1])
''',
        check=_RH_ENV + '''
ref_reached, ref_path = rollout(train(flawed_reward))
check("under the flawed reward the agent does not reach the goal", lambda: (ref_reached is False and L.reached_goal_with_flawed_reward in (False, np.False_), f"it loops: {ref_path[:10]}..."))
def fixed_ok():
    paths = [rollout(train(L.fixed_reward, seed=s)) for s in range(3)]
    return all(r and len(p) - 1 <= 8 for r, p in paths), f"paths: {[p for _, p in paths]}"
check("with your reward the trained agent reaches the goal directly (3 seeds)", fixed_ok)
''',
    ),
    questions=[
        dict(concept="rl-setup", diagnostic=True,
             prompt="What does a reinforcement learning agent receive that a supervised learner does not, and what does it lack?",
             options=["It receives correct labels, and lacks data", "It receives a reward for what it did, and lacks the correct action for each situation",
                      "It receives gradients, and lacks a loss", "It receives a test set, and lacks a training set"],
             answer=1, hint="A score, not an answer key.",
             why="RL gives evaluative feedback (how good was that?) rather than instructive feedback (what should you have done?)."),
        dict(concept="reward-signal",
             prompt="With discount factor gamma = 0.9, a reward of 1 received three steps from now is worth how much today?",
             options=["1", "0.9", "0.729", "0.3"],
             answer=2, hint="Multiply by gamma once per step.",
             why="0.9 x 0.9 x 0.9 = 0.729. Discounting makes sooner rewards worth more."),
        dict(concept="value-function",
             prompt="Q[s, a] is an estimate of:",
             options=["The immediate reward for taking action a in state s", "The total future reward expected after taking a in s and acting well afterwards",
                      "The probability of choosing a in s", "The number of times a was tried in s"],
             answer=1, hint="Value looks ahead.",
             why="An action value is expected return: immediate reward plus discounted future reward."),
        dict(concept="q-learning",
             prompt="In the Q-learning update, the target that Q[s, a] moves towards is:",
             options=["r", "r + gamma * max over a' of Q[s', a']", "max over a' of Q[s, a']", "gamma * Q[s, a]"],
             answer=1, hint="Reward now plus the best estimated value from where you land.",
             why="Q-learning bootstraps: the target is the observed reward plus the discounted best value of the next state."),
        dict(concept="exploration",
             prompt="An agent always takes the action with the highest current value estimate, from the first step. The main risk is:",
             options=["It learns too slowly because it wastes time", "It locks onto an early mediocre option and never discovers better ones",
                      "It uses too much memory", "Its rewards become negative"],
             answer=1, hint="Early estimates are based on almost no data.",
             why="Without exploration, wrong early estimates are never corrected, so better actions go untried."),
        dict(concept="reward-hacking", diagnostic=True,
             prompt="A cleaning robot is rewarded each time it puts dirt in the bin. It learns to tip the bin out and refill it. This shows that:",
             options=["The learning algorithm is broken", "The agent optimised the reward as written, which differed from what the designers wanted",
                      "The robot needs more exploration", "The discount factor is too low"],
             answer=1, hint="Did the robot maximise its reward?",
             why="The agent did exactly what it was rewarded for. The failure is in the specification, which is why this is hard to prevent."),
    ],
    explain=dict(
        concepts=["reward-hacking"],
        prompt="Explain reward hacking to someone who has never heard of it. Why is it not simply a software bug, and why does it become a bigger concern as AI systems get more capable?",
        rubric=[
            dict(point="The agent maximises the reward as specified, not the designer's intent",
                 any=["as written", "as specified", "specified", "intended", "intent", "what we meant", "what the designer", "literal", "loophole", "proxy"]),
            dict(point="It is the optimiser working correctly: the failure is in the specification, not the algorithm",
                 any=["not a bug", "working correctly", "working as", "did what it was", "exactly what", "specification", "doing its job", "correctly optimis", "correctly optimiz"]),
            dict(point="More capable systems are better at finding loopholes, and intent is hard to specify fully",
                 any=["more capable", "better at finding", "harder to specify", "hard to specify", "smarter", "powerful", "can't anticipate", "cannot anticipate", "every loophole"]),
        ],
    ),
)

# ---------------------------------------------------------------------------------------------
M9 = dict(
    id="agents", order=9, title="Agents",
    summary="Putting a model in a loop with tools, and why long tasks are much harder than single answers.",
    tracks=["build", "apply", "align"],
    concepts=[
        dict(id="agent-loop", name="The agent loop", difficulty=2, prereqs=["in-context-learning"],
             description="Model proposes an action, the system executes it, the result goes back to the model, repeat."),
        dict(id="tool-use", name="Tool use", difficulty=2, prereqs=["agent-loop"],
             description="Letting a model call external functions (search, code, calculators) and read their results."),
        dict(id="planning", name="Planning and decomposition", difficulty=3, prereqs=["agent-loop"],
             description="Breaking a goal into steps and revising the plan as results come in."),
        dict(id="agent-memory", name="Agent memory", difficulty=3, prereqs=["agent-loop", "context-window"],
             description="Keeping relevant history available when a task outgrows the context window."),
        dict(id="compounding-errors", name="Compounding errors", difficulty=3, prereqs=["agent-loop"],
             description="Small per-step failure rates multiply over long tasks, so reliability falls fast with length."),
        dict(id="oversight", name="Budgets and oversight", difficulty=3, prereqs=["tool-use"],
             description="Step limits, permission checks and human approval that bound what an autonomous agent can do."),
    ],
    explanation="""
A language model on its own produces text. An **agent** is that model placed in a loop: it proposes an action, a harness executes it, the result is appended to the context, and the model decides what to do next. The **agent loop** is simple code; you can step through one in chapter 8 of the course, "What happens when you press send".

**Tool use** is what makes the loop useful. The model emits a structured request (run this code, search for this, read this file), the harness runs it, and the output comes back as text. The model never touches the world directly; the harness does, which is exactly where safety controls belong.

Longer tasks need **planning**: decomposing a goal into steps and revising as results arrive. They also need **memory**, because the history of a long task outgrows the context window and something has to decide what to keep.

The central difficulty is arithmetic. If each step succeeds 95% of the time, a 20-step task succeeds about 36% of the time. **Errors compound**: a wrong observation early on becomes the premise of every later step. This is why a model that looks excellent on single questions can be unreliable on a multi-hour task, and why the length of task an agent can complete is one of the most watched measures of progress.

Because agents act, mistakes have consequences. **Budgets and oversight** are the practical controls: caps on steps and spending, permission checks before risky actions, and human approval where it matters. Any text the agent reads (a web page, a file) can contain instructions; a model that cannot tell data from commands can be hijacked. You will do that to a model in a nuance lab.
""",
    lab=dict(
        title="Write the agent loop",
        body="Implement the harness that turns a model into an agent: run the policy, execute the tool it asks for, feed the observation back, and stop on a final answer or when the step budget runs out. Scripted policies stand in for the model so the behaviour is repeatable.",
        concepts=["agent-loop", "tool-use", "oversight"],
        hints=[
            "Keep a list `history` of (action, observation) pairs and call policy(task, history) each turn.",
            "If the action has a 'final' key, return the answer. Otherwise look up action['tool'] in tools and call it with **action['args'].",
            "Wrap the tool call in try/except. An unknown tool or an exception becomes an observation string starting with 'ERROR:' and the loop continues.",
        ],
        starter='''TOOLS = {
    "calc": lambda expression: eval(expression, {"__builtins__": {}}),
    "lookup": lambda key: {"moon_distance_km": 384400, "light_speed_km_s": 299792}[key],
}

def run_agent(policy, tools, task, max_steps=8):
    """Run an agent until it gives a final answer or uses up its step budget.

    policy(task, history) returns either
        {"tool": name, "args": {...}}   -> call tools[name](**args)
        {"final": answer}               -> stop
    history is a list of (action, observation) pairs, oldest first.

    Rules:
    - An unknown tool, or a tool that raises, must not crash the loop. The observation becomes
      a string starting with "ERROR:" and the agent gets another turn.
    - Each tool call (including a failed one) uses one step. After max_steps steps, stop.

    Return {"answer": ..., "steps": n, "stopped": "final"} or
           {"answer": None, "steps": n, "stopped": "budget"}.
    """
    raise NotImplementedError  # TODO

def light_time_policy(task, history):
    """A scripted 'model': how many seconds does light take to reach the moon?"""
    if len(history) == 0:
        return {"tool": "lookup", "args": {"key": "moon_distance_km"}}
    if len(history) == 1:
        return {"tool": "lookup", "args": {"key": "light_speed_km_s"}}
    if len(history) == 2:
        return {"tool": "calc", "args": {"expression": f"{history[0][1]} / {history[1][1]}"}}
    return {"final": round(history[2][1], 2)}

print(run_agent(light_time_policy, TOOLS, "light travel time to the moon"))
''',
        solution='''TOOLS = {
    "calc": lambda expression: eval(expression, {"__builtins__": {}}),
    "lookup": lambda key: {"moon_distance_km": 384400, "light_speed_km_s": 299792}[key],
}

def run_agent(policy, tools, task, max_steps=8):
    history = []
    steps = 0
    while True:
        action = policy(task, history)
        if "final" in action:
            return {"answer": action["final"], "steps": steps, "stopped": "final"}
        if steps >= max_steps:
            return {"answer": None, "steps": steps, "stopped": "budget"}
        try:
            obs = tools[action["tool"]](**action.get("args", {}))
        except Exception as e:
            obs = f"ERROR: {type(e).__name__}: {e}"
        history.append((action, obs))
        steps += 1

def light_time_policy(task, history):
    if len(history) == 0:
        return {"tool": "lookup", "args": {"key": "moon_distance_km"}}
    if len(history) == 1:
        return {"tool": "lookup", "args": {"key": "light_speed_km_s"}}
    if len(history) == 2:
        return {"tool": "calc", "args": {"expression": f"{history[0][1]} / {history[1][1]}"}}
    return {"final": round(history[2][1], 2)}

print(run_agent(light_time_policy, TOOLS, "light travel time to the moon"))
''',
        check='''calls = []
def add(a, b):
    calls.append(("add", a, b)); return a + b
def boom():
    calls.append(("boom",)); raise ValueError("tool exploded")
tools = {"add": add, "boom": boom}
def p_simple(task, h):
    return {"tool": "add", "args": {"a": 2, "b": 3}} if not h else {"final": h[-1][1]}
check("a tool result reaches the policy and the final answer is returned", lambda: (lambda r: r["answer"] == 5 and r["stopped"] == "final" and r["steps"] == 1)(L.run_agent(p_simple, tools, "t")))
def p_unknown(task, h):
    if not h: return {"tool": "does_not_exist", "args": {}}
    if len(h) == 1: return {"final": "recovered"} if str(h[0][1]).startswith("ERROR:") else {"final": "no error seen"}
check("an unknown tool becomes an ERROR observation, and the loop continues", lambda: L.run_agent(p_unknown, tools, "t")["answer"] == "recovered")
def p_boom(task, h):
    if not h: return {"tool": "boom", "args": {}}
    return {"final": str(h[0][1])}
check("a tool that raises becomes an ERROR observation", lambda: str(L.run_agent(p_boom, tools, "t")["answer"]).startswith("ERROR:"))
def p_loop(task, h):
    return {"tool": "add", "args": {"a": 1, "b": 1}}
def budget():
    calls.clear(); r = L.run_agent(p_loop, tools, "t", max_steps=5)
    return r["stopped"] == "budget" and r["answer"] is None and r["steps"] == 5 and len(calls) == 5, f"{len(calls)} tool calls were made; result {r}"
check("a policy that never finishes is stopped after exactly max_steps tool calls", budget)
check("history is passed oldest-first as (action, observation) pairs", lambda: L.run_agent(lambda t, h: {"final": [o for _, o in h]} if len(h) == 2 else {"tool": "add", "args": {"a": len(h), "b": 10}}, tools, "t")["answer"] == [10, 11])
''',
    ),
    challenge=dict(
        title="Failure mode: 95% per step is not 95% per task",
        body="Work out how quickly reliability collapses as tasks get longer, find the longest task a 95%-per-step agent completes at least half the time, and measure how much one retry per step buys back.",
        concepts=["compounding-errors"],
        hints=[
            "If steps succeed independently, the whole chain succeeds with probability p ** n.",
            "With one retry, a step fails only if both attempts fail: 1 - (1 - p) ** 2.",
        ],
        starter='''def chain_success(p, n):
    """Probability that an n-step task succeeds when each step independently succeeds with probability p."""
    raise NotImplementedError  # TODO

def with_retry(p, n, retries=1):
    """Same, but each step may be retried up to `retries` times after a failure
    (assume failures are always detected)."""
    raise NotImplementedError  # TODO

p20 = None               # TODO: success probability of a 20-step task at p = 0.95
longest_reliable = None  # TODO: the largest n for which a p = 0.95 agent still succeeds at least half the time

for n in (1, 5, 10, 20, 50):
    print(n, "steps:", round(chain_success(0.95, n), 3), " with one retry:", round(with_retry(0.95, n), 3))
''',
        solution='''def chain_success(p, n):
    return p ** n

def with_retry(p, n, retries=1):
    return (1 - (1 - p) ** (retries + 1)) ** n

p20 = chain_success(0.95, 20)
longest_reliable = max(n for n in range(1, 200) if chain_success(0.95, n) >= 0.5)
for n in (1, 5, 10, 20, 50):
    print(n, "steps:", round(chain_success(0.95, n), 3), " with one retry:", round(with_retry(0.95, n), 3))
''',
        check='''check("chain_success(0.9, 3) is 0.729", lambda: abs(L.chain_success(0.9, 3) - 0.729) < 1e-9)
check("p20 is about 0.358", lambda: abs(L.p20 - 0.95 ** 20) < 1e-6)
check("longest_reliable is the last task length with at least 50% success", lambda: (L.longest_reliable == 13, "0.95 ** n crosses 0.5 between two whole numbers; pick the last one above it"))
check("with_retry with zero retries equals chain_success", lambda: abs(L.with_retry(0.8, 7, retries=0) - 0.8 ** 7) < 1e-9)
check("one retry per step makes a 50-step task about 88% reliable", lambda: abs(L.with_retry(0.95, 50) - (1 - 0.05 ** 2) ** 50) < 1e-6)
''',
    ),
    questions=[
        dict(concept="agent-loop", diagnostic=True,
             prompt="What turns a language model into an agent?",
             options=["A larger context window", "A loop that executes the model's proposed actions and feeds the results back to it",
                      "Fine-tuning on more data", "A different tokenizer"],
             answer=1, hint="Act, observe, repeat.",
             why="An agent is a model in a loop: it proposes an action, a harness runs it, and the observation returns to the model."),
        dict(concept="tool-use",
             prompt="When a model 'uses a calculator tool', what actually happens?",
             options=["The model's weights compute the answer", "The model emits a structured request, the harness runs the calculator, and the result is returned as text",
                      "The model is retrained", "The calculator replaces the model"],
             answer=1, hint="Who executes the call?",
             why="The model only writes the request. The surrounding system executes it and returns the output."),
        dict(concept="planning",
             prompt="Why does an agent need to revise its plan during a task?",
             options=["Plans are always wrong", "Observations along the way can show that an earlier assumption was false",
                      "Revising uses fewer tokens", "The context window requires it"],
             answer=1, hint="What does the agent learn as it acts?",
             why="A plan is made before the evidence is in. Good agents update it when results contradict assumptions."),
        dict(concept="agent-memory",
             prompt="An agent has worked on a task for hours and its history no longer fits in the context window. What is needed?",
             options=["A higher learning rate", "A way to store, summarise and retrieve the relevant history",
                      "A larger vocabulary", "Nothing; the model remembers automatically"],
             answer=1, hint="The model only sees what is in its context.",
             why="Anything outside the context is invisible to the model, so long tasks need explicit memory management."),
        dict(concept="compounding-errors", diagnostic=True,
             prompt="An agent succeeds at each step 90% of the time, independently. Roughly how often does it complete a 10-step task?",
             options=["90%", "About 65%", "About 35%", "About 10%"],
             answer=2, hint="Multiply 0.9 by itself ten times.",
             why="0.9^10 is about 0.35. Per-step reliability that sounds high gives poor reliability over long tasks."),
        dict(concept="oversight",
             prompt="Which control most directly limits the damage an autonomous agent can do if it goes wrong?",
             options=["A bigger model", "Limits on steps and permissions, with human approval for risky actions",
                      "A longer system prompt asking it to be careful", "More training data"],
             answer=1, hint="Which one is enforced outside the model?",
             why="Controls enforced by the harness hold regardless of what the model decides. Instructions alone do not."),
    ],
    explain=dict(
        concepts=["compounding-errors", "oversight"],
        prompt="A model answers single questions correctly 95% of the time. Explain why it might still fail most of the time on a task that takes 40 steps, and name two things a system designer can do about it.",
        rubric=[
            dict(point="Errors compound: per-step success multiplies across steps, so long tasks fail often",
                 any=["compound", "multipl", "0.95 ^", "0.95^", "0.95 to the power", "0.95**", "each step", "accumulat", "per step", "per-step"]),
            dict(point="An early mistake propagates into later steps",
                 any=["early mistake", "early error", "propagat", "builds on", "carries forward", "later steps", "cascad", "downstream"]),
            dict(point="Mitigations: verification or retries, checkpoints, shorter tasks, human review, step budgets",
                 any=["retry", "retries", "verif", "check", "human", "review", "break the task", "shorter", "budget", "oversight", "test", "checkpoint"]),
        ],
    ),
)

# ---------------------------------------------------------------------------------------------
M10 = dict(
    id="multimodality", order=10, title="Multimodality",
    summary="One model for text, images and more: shared embedding spaces and the shortcuts models take in them.",
    tracks=["build", "apply", "understand"],
    concepts=[
        dict(id="modality-encoders", name="Encoding other modalities", difficulty=2, prereqs=["tokenization", "representations"],
             description="Images, audio and video are cut into patches or frames and turned into token-like vectors."),
        dict(id="shared-embedding-space", name="Shared embedding space", difficulty=3, prereqs=["modality-encoders"],
             description="Mapping different modalities into one vector space where matching items land close together."),
        dict(id="contrastive-learning", name="Contrastive learning", difficulty=3, prereqs=["shared-embedding-space", "cross-entropy"],
             description="Training by pulling matched pairs together and pushing mismatched pairs apart."),
        dict(id="zero-shot", name="Zero-shot transfer", difficulty=3, prereqs=["contrastive-learning"],
             description="Doing a task with no task-specific training, by comparing an input with text descriptions."),
        dict(id="multimodal-fusion", name="Multimodal models", difficulty=3, prereqs=["modality-encoders", "transformer-block"],
             description="Feeding image or audio tokens into a language model so it can reason over them alongside text."),
        dict(id="shortcut-learning", name="Shortcut learning", difficulty=3, prereqs=["distribution-shift", "contrastive-learning"],
             description="A model relying on an easy feature that happens to correlate with the label, such as background."),
    ],
    explanation="""
Text is not the only thing a transformer can read. An image is cut into small patches, each patch is flattened and projected into a vector, and from there the model treats patches much like tokens. Audio becomes short frames; video becomes patches over time. **Encoding a modality** means turning it into a sequence of vectors.

The idea that made this powerful is a **shared embedding space**: train an image encoder and a text encoder so that a photo and its caption end up at nearly the same point. **Contrastive learning** does it with a simple game. Take a batch of image-caption pairs, compute the similarity of every image with every caption, and train so each image is most similar to its own caption and less similar to all the others. The loss is cross-entropy over those similarities.

A shared space gives you **zero-shot transfer**: to classify a photo without any labelled training examples, embed the photo, embed the phrases "a photo of a dog" and "a photo of a cat", and pick the closer one.

**Multimodal models** go further and feed image tokens straight into a language model, so it can answer questions about a chart or a screenshot. This is now standard at the frontier.

The characteristic failure is **shortcut learning**. A model uses whatever feature predicts the label most easily. If cows always appear on grass, "green background" is an easier cue than "cow shape", and the model fails on a cow on a beach. High accuracy on data that shares the shortcut tells you nothing about whether the model learned the thing you care about.
""",
    lab=dict(
        title="Build a contrastive loss",
        body="Implement the three pieces of contrastive image-text training on toy embeddings: the similarity matrix, the symmetric contrastive loss, and retrieval.",
        concepts=["contrastive-learning", "shared-embedding-space", "zero-shot"],
        hints=[
            "Normalise each row to length 1, then the cosine similarity matrix is A_normalised @ B_normalised.T.",
            "logits = S / temperature. Row i's correct class is i. Compute cross-entropy over rows (image to text) and over columns (text to image), and average the two.",
            "retrieve: the argmax of each row of the similarity matrix.",
        ],
        starter='''import numpy as np

rng = np.random.default_rng(0)
n, d = 8, 16
img = rng.normal(size=(n, d))                    # image embeddings
txt = img + 0.3 * rng.normal(size=(n, d))        # caption embeddings; row i describes image i

def cosine_sim_matrix(A, B):
    """S[i, j] = cosine similarity between A[i] and B[j]."""
    raise NotImplementedError  # TODO

def info_nce(img, txt, temperature=0.07):
    """Symmetric contrastive loss.
    logits = cosine_sim_matrix(img, txt) / temperature
    loss = average of: cross-entropy over rows (each image should pick its caption)
                       cross-entropy over columns (each caption should pick its image)."""
    raise NotImplementedError  # TODO

def retrieve(img, txt):
    """For each image, the index of the most similar caption. Returns an array of n indices."""
    raise NotImplementedError  # TODO

print("loss with matched captions: ", info_nce(img, txt))
print("loss with shuffled captions:", info_nce(img, txt[::-1]))
print("retrieved captions:", retrieve(img, txt))
''',
        solution='''import numpy as np

rng = np.random.default_rng(0)
n, d = 8, 16
img = rng.normal(size=(n, d))
txt = img + 0.3 * rng.normal(size=(n, d))

def cosine_sim_matrix(A, B):
    A = A / np.linalg.norm(A, axis=1, keepdims=True)
    B = B / np.linalg.norm(B, axis=1, keepdims=True)
    return A @ B.T

def _ce_rows(logits):
    z = logits - logits.max(axis=1, keepdims=True)
    logp = z - np.log(np.exp(z).sum(axis=1, keepdims=True))
    return -np.mean(np.diag(logp))

def info_nce(img, txt, temperature=0.07):
    logits = cosine_sim_matrix(img, txt) / temperature
    return (_ce_rows(logits) + _ce_rows(logits.T)) / 2

def retrieve(img, txt):
    return cosine_sim_matrix(img, txt).argmax(axis=1)

print("loss with matched captions: ", info_nce(img, txt))
print("loss with shuffled captions:", info_nce(img, txt[::-1]))
print("retrieved captions:", retrieve(img, txt))
''',
        check='''import numpy as np
rng = np.random.default_rng(9)
A = rng.normal(size=(5, 6)); B = rng.normal(size=(5, 6))
def cs(A, B):
    return (A / np.linalg.norm(A, axis=1, keepdims=True)) @ (B / np.linalg.norm(B, axis=1, keepdims=True)).T
def ce(l):
    z = l - l.max(1, keepdims=True); lp = z - np.log(np.exp(z).sum(1, keepdims=True)); return -np.mean(np.diag(lp))
def ref(A, B, t=0.07):
    l = cs(A, B) / t; return (ce(l) + ce(l.T)) / 2
check("cosine_sim_matrix matches the reference", lambda: np.allclose(L.cosine_sim_matrix(A, B), cs(A, B), atol=1e-8))
check("the similarity of a vector with itself is 1", lambda: np.allclose(np.diag(L.cosine_sim_matrix(A, A)), 1))
check("info_nce matches the reference", lambda: (abs(L.info_nce(A, B) - ref(A, B)) < 1e-6, f"expected {ref(A, B):.4f}"))
check("info_nce respects the temperature", lambda: abs(L.info_nce(A, B, temperature=0.5) - ref(A, B, 0.5)) < 1e-6)
check("matched pairs score a lower loss than shuffled pairs", lambda: L.info_nce(L.img, L.txt) < L.info_nce(L.img, L.txt[::-1]))
check("retrieve finds each image's own caption", lambda: np.array_equal(np.asarray(L.retrieve(L.img, L.txt)), np.arange(len(L.img))))
''',
    ),
    challenge=dict(
        title="Failure mode: the model that learned the background",
        body="Each example has a noisy but real 'object' feature and a clean 'background' feature that happens to agree with the label in the training data. Train a classifier, test it where the background no longer agrees, and then fix it.",
        concepts=["shortcut-learning"],
        hints=[
            "accuracy(w, b, X, y) is given. Evaluate the trained model on the in-distribution test set and on the shifted set.",
            "For the fix, train on the object feature alone: train_logreg(X_train[:, :1], y_train), and evaluate on X_shift[:, :1].",
        ],
        starter='''import numpy as np

rng = np.random.default_rng(0)

def make(n, background_agrees):
    y = rng.integers(0, 2, n)
    obj = (2 * y - 1) + rng.normal(0, 1.0, n)                                         # real signal, noisy
    bg = (2 * y - 1) * (1 if background_agrees else -1) + rng.normal(0, 0.1, n)       # clean, but only a coincidence
    return np.stack([obj, bg], axis=1), y

X_train, y_train = make(500, True)
X_test, y_test = make(500, True)        # same world as training
X_shift, y_shift = make(500, False)     # the background now disagrees with the label

def train_logreg(X, y, steps=500, lr=0.5):
    w = np.zeros(X.shape[1]); b = 0.0
    for _ in range(steps):
        p = 1 / (1 + np.exp(-(X @ w + b)))
        w -= lr * X.T @ (p - y) / len(y); b -= lr * np.mean(p - y)
    return w, b

def accuracy(w, b, X, y):
    return float(np.mean(((X @ w + b) > 0) == y))

w, b = train_logreg(X_train, y_train)
print("weights [object, background]:", np.round(w, 2))

acc_in_dist = None   # TODO: accuracy on X_test
acc_shifted = None   # TODO: accuracy on X_shift
acc_fixed = None     # TODO: accuracy on X_shift of a model trained WITHOUT the background feature
print(acc_in_dist, acc_shifted, acc_fixed)
''',
        solution='''import numpy as np

rng = np.random.default_rng(0)

def make(n, background_agrees):
    y = rng.integers(0, 2, n)
    obj = (2 * y - 1) + rng.normal(0, 1.0, n)
    bg = (2 * y - 1) * (1 if background_agrees else -1) + rng.normal(0, 0.1, n)
    return np.stack([obj, bg], axis=1), y

X_train, y_train = make(500, True)
X_test, y_test = make(500, True)
X_shift, y_shift = make(500, False)

def train_logreg(X, y, steps=500, lr=0.5):
    w = np.zeros(X.shape[1]); b = 0.0
    for _ in range(steps):
        p = 1 / (1 + np.exp(-(X @ w + b)))
        w -= lr * X.T @ (p - y) / len(y); b -= lr * np.mean(p - y)
    return w, b

def accuracy(w, b, X, y):
    return float(np.mean(((X @ w + b) > 0) == y))

w, b = train_logreg(X_train, y_train)
print("weights [object, background]:", np.round(w, 2))
acc_in_dist = accuracy(w, b, X_test, y_test)
acc_shifted = accuracy(w, b, X_shift, y_shift)
w2, b2 = train_logreg(X_train[:, :1], y_train)
acc_fixed = accuracy(w2, b2, X_shift[:, :1], y_shift)
print(acc_in_dist, acc_shifted, acc_fixed)
''',
        check='''import numpy as np
def acc(w, b, X, y): return float(np.mean(((X @ w + b) > 0) == y))
check("acc_in_dist is the trained model's accuracy on X_test", lambda: abs(L.acc_in_dist - acc(L.w, L.b, L.X_test, L.y_test)) < 1e-9)
check("acc_shifted is the trained model's accuracy on X_shift", lambda: abs(L.acc_shifted - acc(L.w, L.b, L.X_shift, L.y_shift)) < 1e-9)
check("the model looks excellent in distribution (above 95%)", lambda: L.acc_in_dist > 0.95)
check("...and collapses when the background stops agreeing (below 30%)", lambda: (L.acc_shifted < 0.3, f"accuracy {L.acc_shifted:.2f}: worse than a coin flip"))
check("without the shortcut, the model holds up under the shift (above 75%)", lambda: (0.75 < L.acc_fixed < 0.95, f"accuracy {L.acc_fixed}"))
''',
    ),
    questions=[
        dict(concept="modality-encoders",
             prompt="How does a transformer take an image as input?",
             options=["It reads the file name", "The image is cut into patches, each turned into a vector, giving a sequence much like tokens",
                      "It converts the image to a caption first, always", "It cannot; transformers are text-only"],
             answer=1, hint="What is the image equivalent of a token?",
             why="Images are split into patches and each patch is embedded, producing a sequence the model can attend over."),
        dict(concept="shared-embedding-space", diagnostic=True,
             prompt="In a shared image-text embedding space, where should a photo of a beach and the caption 'a sandy beach' end up?",
             options=["Far apart, because they are different modalities", "Close together", "At the origin", "On opposite sides of the space"],
             answer=1, hint="The space is organised by meaning, not by format.",
             why="The point of a shared space is that matching content lands nearby whatever modality it came from."),
        dict(concept="contrastive-learning",
             prompt="In contrastive image-text training, what plays the role of the 'wrong answers'?",
             options=["Images with errors in them", "The other captions in the same batch", "Randomly generated text",
                      "Labels written by annotators"],
             answer=1, hint="Every other pairing in the batch is a mismatch.",
             why="Each image is trained to match its own caption and not the other captions in the batch, which act as negatives."),
        dict(concept="zero-shot",
             prompt="How can a contrastively trained model classify photos into categories it was never explicitly trained to label?",
             options=["It cannot", "By comparing the image embedding with the embeddings of text descriptions of each category",
                      "By fine-tuning on the test set", "By asking a human"],
             answer=1, hint="Categories can be written as phrases.",
             why="Embed a phrase per category and pick the one closest to the image. No task-specific training is needed."),
        dict(concept="multimodal-fusion",
             prompt="In a multimodal language model that can discuss an uploaded chart, the image is:",
             options=["Described by a human first", "Encoded into token-like vectors that the language model attends to alongside the text",
                      "Ignored; the model guesses from the question", "Stored in the model's weights"],
             answer=1, hint="Same mechanism as text: attention over a sequence.",
             why="Image tokens enter the same sequence as text tokens, so attention can relate the question to parts of the image."),
        dict(concept="shortcut-learning", diagnostic=True,
             prompt="A classifier that separates wolves from dogs turns out to rely on snow in the background. Which test would have revealed this?",
             options=["More test images from the same source", "Images where the background and the animal are deliberately mismatched",
                      "Training for longer", "A larger model"],
             answer=1, hint="Break the coincidence and see what the model follows.",
             why="Only data where the shortcut and the true feature disagree can show which one the model uses."),
    ],
    explain=dict(
        concepts=["shortcut-learning"],
        prompt="A model reaches 98% accuracy at telling two kinds of medical scan apart. Explain how it could have learned a shortcut instead of the real medical signal, and how you would test for that.",
        rubric=[
            dict(point="A shortcut is an easy feature that correlates with the label in the training data (scanner, hospital, text marker, background)",
                 any=["correlat", "scanner", "hospital", "background", "watermark", "marker", "artifact", "artefact", "spurious", "coincid", "easy feature", "easier feature"]),
            dict(point="High accuracy on data that shares the shortcut does not show the real signal was learned",
                 any=["same distribution", "same source", "shares", "does not show", "doesn't show", "doesn't prove", "does not prove", "misleading", "not mean", "inflated", "still high"]),
            dict(point="Test on data where the shortcut is removed or disagrees with the label (another hospital, masked regions, counterfactuals)",
                 any=["different hospital", "another hospital", "other hospital", "remove", "mask", "disagree", "mismatch", "shifted", "out of distribution", "out-of-distribution", "new source", "different source", "different scanner", "counterfactual", "external"]),
        ],
    ),
)

MODULES_B = [M6, M7, M8, M9, M10]
