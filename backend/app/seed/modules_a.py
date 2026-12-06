"""Foundation modules 1-5: data and loss, gradients, generalization, neural nets, transformers.

Each module = concepts, a short explanation, a runnable lab, a failure-mode challenge and a
mastery check (one multiple-choice question per concept plus one explain-it-back question).
`solution` is used only by the test-suite to prove every lab is passable; it is never served.
"""

M1 = dict(
    id="data-loss", order=1, title="Data and loss",
    summary="What a model learns from, and the single number that tells it how wrong it is.",
    tracks=["build", "understand", "measure"],
    concepts=[
        dict(id="supervised-learning", name="Supervised learning", difficulty=1, prereqs=[],
             description="Learning a function from examples of inputs paired with the outputs we want."),
        dict(id="train-test-split", name="Train / test split", difficulty=1, prereqs=["supervised-learning"],
             description="Holding data back from training so performance is measured on examples the model has never seen."),
        dict(id="loss-function", name="Loss function", difficulty=1, prereqs=["supervised-learning"],
             description="A number that scores how wrong a prediction is; training means making it smaller."),
        dict(id="mse", name="Mean squared error", difficulty=1, prereqs=["loss-function"],
             description="The average squared gap between prediction and target; the standard loss for predicting numbers."),
        dict(id="softmax", name="Softmax", difficulty=2, prereqs=["supervised-learning"],
             description="Turns a list of raw scores (logits) into probabilities that are positive and sum to one."),
        dict(id="cross-entropy", name="Cross-entropy", difficulty=2, prereqs=["softmax", "loss-function"],
             description="The loss for predicting categories: minus the log of the probability given to the right answer."),
    ],
    explanation="""
A model is a function with adjustable numbers inside it. **Supervised learning** adjusts those numbers using examples: an input (a photo, a sentence) paired with the output we want (a label, the next word).

To adjust anything we need a way to say *how wrong* the model currently is. That is the **loss function**: it takes a prediction and the right answer and returns one number, where 0 means perfect. Training is nothing more than changing the model's numbers so the average loss over the data goes down.

Two losses cover most of modern AI:

- **Mean squared error** for predicting numbers: `mean((prediction - target)**2)`. Squaring punishes big misses much more than small ones.
- **Cross-entropy** for predicting categories. The model produces a raw score per category (a *logit*); **softmax** turns the scores into probabilities; the loss is `-log(probability of the correct category)`. Being confidently wrong is very expensive; being confidently right costs almost nothing. A language model is trained with exactly this loss, where the "categories" are every possible next token.

One rule sits above all of this: **measure on data the model did not train on.** A model can drive its training loss to zero by memorising. The **test set** is how you find out whether it learned anything that transfers. Every benchmark number you will ever read is only as trustworthy as that separation.
""",
    lab=dict(
        title="Build the two losses",
        body="Implement mean squared error, softmax and cross-entropy from scratch. These three functions are the scoring rule behind almost every model you will meet later, including language models.",
        concepts=["mse", "softmax", "cross-entropy", "loss-function"],
        hints=[
            "MSE is one line: subtract, square, take the mean.",
            "For a stable softmax, subtract the largest logit before exponentiating. It does not change the result, because softmax only depends on differences between logits.",
            "Cross-entropy for one example is -log(softmax(logits)[label]).",
        ],
        starter='''import numpy as np

def mse(pred, y):
    """Mean squared error between predictions and targets (1-D arrays)."""
    raise NotImplementedError  # TODO

def softmax(z):
    """Turn a 1-D array of logits into probabilities that sum to 1.
    It must not overflow when the logits are huge (e.g. 1000)."""
    raise NotImplementedError  # TODO

def cross_entropy(logits, label):
    """Loss for one example: -log(probability the model gives to the true class `label`)."""
    raise NotImplementedError  # TODO

# Try it: the same confident prediction, scored when it is right and when it is wrong.
logits = np.array([4.0, 0.0, 0.0])
print("confident and right:", cross_entropy(logits, 0))
print("confident and wrong:", cross_entropy(logits, 2))
''',
        solution='''import numpy as np

def mse(pred, y):
    return np.mean((pred - y) ** 2)

def softmax(z):
    e = np.exp(z - np.max(z))
    return e / e.sum()

def cross_entropy(logits, label):
    return -np.log(softmax(logits)[label])

logits = np.array([4.0, 0.0, 0.0])
print("confident and right:", cross_entropy(logits, 0))
print("confident and wrong:", cross_entropy(logits, 2))
''',
        check='''import numpy as np
check("mse([1,2,3], [1,2,5]) is 4/3", lambda: abs(L.mse(np.array([1., 2., 3.]), np.array([1., 2., 5.])) - 4 / 3) < 1e-9)
check("softmax output sums to 1", lambda: abs(L.softmax(np.array([1., 2., 3.])).sum() - 1) < 1e-9)
check("softmax matches the reference values", lambda: np.allclose(L.softmax(np.array([1., 2., 3.])), [0.09003057, 0.24472847, 0.66524096], atol=1e-6))
check("softmax stays finite for huge logits", lambda: np.allclose(L.softmax(np.array([1000., 1000.])), [0.5, 0.5]))
check("a uniform guess over 4 classes costs log(4)", lambda: abs(L.cross_entropy(np.zeros(4), 2) - np.log(4)) < 1e-9)
check("confident-and-wrong costs far more than confident-and-right", lambda: L.cross_entropy(np.array([4., 0., 0.]), 2) > L.cross_entropy(np.array([4., 0., 0.]), 0) + 3)
''',
    ),
    challenge=dict(
        title="Failure mode: 95% accurate and useless",
        body="A screening dataset has 1,000 cases and only 50 positives. Build the laziest possible 'model' that still scores at least 90% accuracy, then show with a second metric why it is worthless. This is why a single headline number is never enough.",
        concepts=["supervised-learning"],
        hints=[
            "What does a model score if it predicts 0 for everyone?",
            "Recall = (positives you caught) / (all real positives).",
        ],
        starter='''import numpy as np

rng = np.random.default_rng(0)
y = np.zeros(1000, dtype=int)
y[rng.choice(1000, 50, replace=False)] = 1      # 50 real positives out of 1000

def accuracy(pred, y):
    """Fraction of predictions that match the labels."""
    raise NotImplementedError  # TODO

def recall(pred, y):
    """Of the real positives (y == 1), what fraction did the model catch?"""
    raise NotImplementedError  # TODO

# TODO: an array of 1000 predictions from a model that never looks at its input,
# yet scores at least 0.90 accuracy.
lazy_pred = None

print("accuracy:", accuracy(lazy_pred, y))
print("recall:  ", recall(lazy_pred, y))
''',
        solution='''import numpy as np

rng = np.random.default_rng(0)
y = np.zeros(1000, dtype=int)
y[rng.choice(1000, 50, replace=False)] = 1

def accuracy(pred, y):
    return np.mean(pred == y)

def recall(pred, y):
    return np.sum((pred == 1) & (y == 1)) / np.sum(y == 1)

lazy_pred = np.zeros(1000, dtype=int)
print("accuracy:", accuracy(lazy_pred, y))
print("recall:  ", recall(lazy_pred, y))
''',
        check='''import numpy as np
t = np.array([1, 0, 1, 1, 0]); p = np.array([1, 0, 0, 1, 1])
check("accuracy is correct on a small example", lambda: abs(L.accuracy(p, t) - 0.6) < 1e-9)
check("recall is correct on a small example", lambda: abs(L.recall(p, t) - 2 / 3) < 1e-9)
check("lazy_pred has 1000 predictions", lambda: len(L.lazy_pred) == 1000)
check("the lazy model ignores its input (every prediction is the same)", lambda: len(set(np.asarray(L.lazy_pred).tolist())) == 1)
check("the lazy model scores at least 90% accuracy", lambda: np.mean(np.asarray(L.lazy_pred) == L.y) >= 0.9)
check("...and catches none of the real positives", lambda: np.sum((np.asarray(L.lazy_pred) == 1) & (L.y == 1)) == 0)
''',
    ),
    questions=[
        dict(concept="supervised-learning", diagnostic=True,
             prompt="Which of these is a supervised learning setup?",
             options=["Grouping news articles into topics nobody has named in advance",
                      "Learning to predict a house's sale price from past sales with known prices",
                      "A robot learning to walk from a reward signal alone",
                      "Compressing images to take less disk space"],
             answer=1, hint="Look for inputs paired with the outputs we want.",
             why="Supervised learning needs inputs paired with known target outputs; past sales with known prices are exactly that."),
        dict(concept="train-test-split",
             prompt="A model scores 99% on the data it was trained on and 62% on held-out data. What is the most reasonable reading?",
             options=["The held-out data is faulty", "The model memorised training examples and transfers poorly",
                      "The model needs a smaller learning rate", "99% is the number to report"],
             answer=1, hint="Which number reflects examples the model has never seen?",
             why="The gap between seen and unseen data shows memorisation. The held-out score is the honest estimate."),
        dict(concept="loss-function",
             prompt="What does training a model actually optimise?",
             options=["Accuracy on the test set", "The average loss over the training data",
                      "The number of parameters", "How fast the model runs"],
             answer=1, hint="The model only ever sees one number during training.",
             why="Training adjusts parameters to reduce the average training loss. Everything else is something we hope follows from that."),
        dict(concept="mse",
             prompt="Predictions [2, 4] against targets [3, 8]. What is the mean squared error?",
             options=["2.5", "5", "8.5", "17"],
             answer=2, hint="Square each gap, then average.",
             why="Gaps are 1 and 4; squares are 1 and 16; the mean is 8.5. The big miss dominates."),
        dict(concept="softmax",
             prompt="You add 10 to every logit before applying softmax. What happens to the probabilities?",
             options=["They all move closer to 1", "They become more uniform", "Nothing changes",
                      "The largest one becomes 1"],
             answer=2, hint="Softmax depends on the differences between logits.",
             why="A constant shift cancels in the ratio exp(z_i)/sum(exp(z_j)). Only differences between logits matter."),
        dict(concept="cross-entropy", diagnostic=True,
             prompt="A classifier gives the correct class a probability of 0.01. Its cross-entropy loss on that example is closest to:",
             options=["0.01", "0.99", "4.6", "100"],
             answer=2, hint="Cross-entropy is -log(p) using the natural log.",
             why="-ln(0.01) is about 4.6. The loss grows without bound as the probability of the right answer goes to zero."),
    ],
    explain=dict(
        concepts=["loss-function", "train-test-split"],
        prompt="Explain to a friend why a model that reaches zero loss on its training data might still be a bad model, and what you would check to find out.",
        rubric=[
            dict(point="Says the model can memorise the training examples rather than learn a general pattern",
                 any=["memoris", "memoriz", "overfit", "by heart", "rote"]),
            dict(point="Says performance must be measured on held-out data the model has not seen",
                 any=["held out", "held-out", "test set", "test data", "unseen", "validation", "new data", "not seen"]),
            dict(point="Connects training loss to what is actually optimised (loss falls on training data only)",
                 any=["training loss", "training data", "train set", "training set", "trained on"]),
        ],
    ),
)

M2 = dict(
    id="gradients", order=2, title="Gradients and optimization",
    summary="How a model finds better parameters: follow the slope of the loss downhill.",
    tracks=["build", "understand"],
    concepts=[
        dict(id="gradient", name="Gradient", difficulty=2, prereqs=["loss-function"],
             description="The direction and steepness of the loss with respect to each parameter."),
        dict(id="gradient-descent", name="Gradient descent", difficulty=2, prereqs=["gradient"],
             description="Repeatedly nudging every parameter a small step against its gradient to lower the loss."),
        dict(id="learning-rate", name="Learning rate", difficulty=2, prereqs=["gradient-descent"],
             description="The step size of gradient descent. Too small is slow; too large overshoots and diverges."),
        dict(id="chain-rule", name="Backpropagation (chain rule)", difficulty=3, prereqs=["gradient"],
             description="Computing gradients through a stack of operations by multiplying local slopes backwards."),
        dict(id="sgd", name="Stochastic gradient descent", difficulty=2, prereqs=["gradient-descent"],
             description="Estimating the gradient from a small random batch instead of the whole dataset."),
        dict(id="adaptive-optimizers", name="Momentum and Adam", difficulty=3, prereqs=["sgd", "learning-rate"],
             description="Optimizers that smooth noisy gradients and scale steps per parameter."),
    ],
    explanation="""
The loss is a landscape over the model's parameters, and training walks downhill on it. The **gradient** tells you, for each parameter, which way is uphill and how steep it is. **Gradient descent** takes a small step the other way:

`parameter = parameter - learning_rate * gradient`

Repeat that millions of times and you have trained a model. There is no other trick underneath.

The **learning rate** is the step size, and it is the most consequential number you will tune. Too small and training crawls. Too large and each step overshoots the valley, the loss bounces, then explodes.

Real models are long chains of operations. **Backpropagation** is the chain rule applied systematically: work out how the loss changes with the last operation's output, then pass that backwards one operation at a time, multiplying by each local slope. Frameworks do this automatically, but every "why won't it train" question comes back to gradients flowing or not flowing through that chain.

Computing the gradient over all the data for every step is wasteful, so we use a random mini-batch: **stochastic gradient descent**. The estimate is noisy but cheap, and the noise even helps. **Momentum** averages recent gradients to damp the noise; **Adam** also scales the step for each parameter separately. Adam is the default for training transformers.
""",
    lab=dict(
        title="Train a linear model by gradient descent",
        body="Write the gradient of mean squared error for a linear model and the loop that follows it downhill. The data is generated from known weights, so you can see whether you recovered them.",
        concepts=["gradient", "gradient-descent", "chain-rule"],
        hints=[
            "The prediction error is err = X @ w + b - y.",
            "d(loss)/dw = 2 * X.T @ err / n and d(loss)/db = 2 * mean(err).",
            "In train(), start from zeros and repeat: compute the gradient, subtract lr times it.",
        ],
        starter='''import numpy as np

rng = np.random.default_rng(0)
X = rng.normal(size=(100, 2))
y = X @ np.array([2.0, -3.0]) + 0.5 + rng.normal(0, 0.1, 100)   # true weights [2, -3], bias 0.5

def loss(w, b, X, y):
    return np.mean((X @ w + b - y) ** 2)

def grad(w, b, X, y):
    """Gradient of the loss above. Return (dw, db): dw has the same shape as w, db is a number."""
    raise NotImplementedError  # TODO

def train(X, y, lr=0.1, steps=500):
    """Start from w = zeros, b = 0 and run gradient descent. Return (w, b)."""
    raise NotImplementedError  # TODO

w, b = train(X, y)
print("learned w:", np.round(w, 2), "b:", round(float(b), 2), "loss:", round(float(loss(w, b, X, y)), 4))
''',
        solution='''import numpy as np

rng = np.random.default_rng(0)
X = rng.normal(size=(100, 2))
y = X @ np.array([2.0, -3.0]) + 0.5 + rng.normal(0, 0.1, 100)

def loss(w, b, X, y):
    return np.mean((X @ w + b - y) ** 2)

def grad(w, b, X, y):
    err = X @ w + b - y
    return 2 * X.T @ err / len(y), 2 * err.mean()

def train(X, y, lr=0.1, steps=500):
    w = np.zeros(X.shape[1]); b = 0.0
    for _ in range(steps):
        dw, db = grad(w, b, X, y)
        w = w - lr * dw; b = b - lr * db
    return w, b

w, b = train(X, y)
print("learned w:", np.round(w, 2), "b:", round(float(b), 2), "loss:", round(float(loss(w, b, X, y)), 4))
''',
        check='''import numpy as np
rng = np.random.default_rng(7)
Xc = rng.normal(size=(20, 3)); yc = rng.normal(size=20); wc = rng.normal(size=3); bc = 0.3
def f(w, b): return np.mean((Xc @ w + b - yc) ** 2)
def numeric():
    eps = 1e-6
    dw = np.array([(f(wc + eps * np.eye(3)[i], bc) - f(wc - eps * np.eye(3)[i], bc)) / (2 * eps) for i in range(3)])
    db = (f(wc, bc + eps) - f(wc, bc - eps)) / (2 * eps)
    return dw, db
def grad_ok():
    dw, db = L.grad(wc, bc, Xc, yc); ndw, ndb = numeric()
    return np.allclose(dw, ndw, atol=1e-4) and abs(db - ndb) < 1e-4, "compared against a numerical gradient"
check("grad() matches a numerical gradient", grad_ok)
def trained():
    w, b = L.train(L.X, L.y)
    return np.mean((L.X @ w + b - L.y) ** 2) < 0.05, f"final loss {np.mean((L.X @ w + b - L.y) ** 2):.4f}"
check("train() reaches a loss below 0.05", trained)
check("train() recovers the true weights [2, -3]", lambda: np.allclose(L.train(L.X, L.y)[0], [2, -3], atol=0.1))
''',
    ),
    challenge=dict(
        title="Failure mode: make it diverge",
        body="Gradient descent on f(w) = w² should be the easiest optimisation problem there is. Find a learning rate that breaks it, find one that works, and pin down the boundary between them.",
        concepts=["learning-rate", "gradient-descent"],
        hints=[
            "Try run(0.1), run(0.9), run(1.1) and print what you get.",
            "Each step multiplies w by (1 - 2 * lr). When is the size of that factor bigger than 1?",
        ],
        starter='''def run(lr, steps=50, w0=1.0):
    """Gradient descent on f(w) = w**2 (gradient 2w). Returns |w| after `steps` updates."""
    w = w0
    for _ in range(steps):
        w = w - lr * 2 * w
    return abs(w)

# 1. Experiment: call run() with different learning rates and print the results.

# 2. Fill these in from what you observed.
converging_lr = None   # a learning rate for which |w| shrinks towards 0
diverging_lr = None    # a learning rate for which |w| blows up
threshold = None       # the learning rate above which this problem diverges (within 0.05)
''',
        solution='''def run(lr, steps=50, w0=1.0):
    w = w0
    for _ in range(steps):
        w = w - lr * 2 * w
    return abs(w)

for lr in (0.1, 0.9, 0.99, 1.01, 1.1):
    print(lr, run(lr))
converging_lr = 0.1
diverging_lr = 1.1
threshold = 1.0
''',
        check='''def run(lr, steps=50, w0=1.0):
    w = w0
    for _ in range(steps):
        w = w - lr * 2 * w
    return abs(w)
check("converging_lr drives |w| towards 0", lambda: (run(L.converging_lr) < 1e-3, f"|w| after 50 steps = {run(L.converging_lr):.3g}"))
check("diverging_lr makes |w| blow up", lambda: (run(L.diverging_lr) > 1e3, f"|w| after 50 steps = {run(L.diverging_lr):.3g}"))
check("threshold is within 0.05 of the true boundary", lambda: abs(L.threshold - 1.0) <= 0.05)
''',
    ),
    questions=[
        dict(concept="gradient",
             prompt="The gradient of the loss with respect to one weight is +3. To reduce the loss, that weight should be:",
             options=["Increased", "Decreased", "Left alone", "Set to zero"],
             answer=1, hint="A positive gradient means the loss rises when the weight rises.",
             why="A positive gradient means increasing the weight increases the loss, so step the other way."),
        dict(concept="gradient-descent", diagnostic=True,
             prompt="Which line is one step of gradient descent on a parameter w?",
             options=["w = w + lr * loss", "w = w - lr * gradient", "w = gradient / lr", "w = w * (1 - loss)"],
             answer=1, hint="Step against the slope, scaled by the step size.",
             why="Gradient descent subtracts the gradient scaled by the learning rate."),
        dict(concept="learning-rate",
             prompt="During training the loss goes 2.1, 1.4, 3.9, 0.8, 57, NaN. The most likely cause is:",
             options=["The learning rate is too high", "The learning rate is too low", "The dataset is too large",
                      "The model has too few parameters"],
             answer=0, hint="Bouncing, then exploding.",
             why="Oscillation followed by explosion is the signature of steps that overshoot: the learning rate is too high."),
        dict(concept="chain-rule", diagnostic=True,
             prompt="y = f(g(x)). At the current point, dg/dx = 2 and df/dg = 5. What is dy/dx?",
             options=["7", "10", "2.5", "3"],
             answer=1, hint="Multiply the local slopes along the chain.",
             why="The chain rule multiplies local slopes: 5 x 2 = 10. Backpropagation is this, repeated."),
        dict(concept="sgd",
             prompt="Why train on random mini-batches rather than the full dataset at every step?",
             options=["Mini-batch gradients are exact", "Each step is far cheaper and the gradient estimate is good enough",
                      "It removes the need for a learning rate", "It guarantees reaching the global minimum"],
             answer=1, hint="Think cost per step against quality of the estimate.",
             why="A mini-batch gives a noisy but cheap gradient estimate, so you can take many more steps for the same compute."),
        dict(concept="adaptive-optimizers",
             prompt="What does momentum add to plain SGD?",
             options=["It averages recent gradients so steps keep a consistent direction",
                      "It makes the batch size grow over time", "It removes noise from the labels",
                      "It replaces the loss function"],
             answer=0, hint="Think of a ball rolling downhill.",
             why="Momentum keeps a running average of past gradients, damping zig-zags and speeding up consistent directions."),
        dict(concept="adaptive-optimizers",
             prompt="What does Adam do that plain SGD with one learning rate does not?",
             options=["It computes exact gradients", "It scales the step separately for each parameter using the history of its gradients",
                      "It removes the need for backpropagation", "It trains without a loss function"],
             answer=1, hint="'Adaptive' refers to the step size.",
             why="Adam keeps running averages of each parameter's gradient and squared gradient, and uses them to set a per-parameter step size."),
    ],
    explain=dict(
        concepts=["learning-rate", "gradient-descent"],
        prompt="Your training loss is falling, but extremely slowly. A colleague suggests multiplying the learning rate by 100. Explain what could go right, what could go wrong, and how you would decide.",
        rubric=[
            dict(point="A larger learning rate can speed up training (bigger steps)",
                 any=["faster", "speed", "bigger step", "larger step", "quicker", "converge sooner"]),
            dict(point="Too large a learning rate overshoots: the loss oscillates or diverges",
                 any=["overshoot", "diverge", "explode", "oscillat", "unstable", "blow up", "nan", "bounce"]),
            dict(point="Decides empirically: try intermediate values and watch the loss curve",
                 any=["try", "experiment", "watch the loss", "loss curve", "sweep", "monitor", "smaller increase", "gradually", "test"]),
        ],
    ),
)

M3 = dict(
    id="generalization", order=3, title="Generalization",
    summary="Why doing well on the data you have is not the goal, and how to tell the difference.",
    tracks=["understand", "measure", "apply"],
    concepts=[
        dict(id="overfitting", name="Overfitting", difficulty=2, prereqs=["train-test-split", "loss-function"],
             description="Fitting the noise and quirks of the training set so well that performance on new data gets worse."),
        dict(id="underfitting", name="Underfitting and model capacity", difficulty=2, prereqs=["overfitting"],
             description="A model too simple, or trained too little, to capture the real pattern."),
        dict(id="validation-set", name="Validation set", difficulty=2, prereqs=["train-test-split"],
             description="A third slice of data used to choose between models, so the test set stays untouched."),
        dict(id="regularization", name="Regularization", difficulty=3, prereqs=["overfitting"],
             description="Anything that discourages a model from fitting noise: weight decay, dropout, early stopping, more data."),
        dict(id="distribution-shift", name="Distribution shift", difficulty=3, prereqs=["train-test-split"],
             description="When the data a model meets in use differs from the data it was trained and tested on."),
        dict(id="data-leakage", name="Data leakage", difficulty=3, prereqs=["train-test-split"],
             description="Test information reaching the training process, so the measured score overstates real ability."),
    ],
    explanation="""
The purpose of training is performance on data the model has **not** seen. Everything in this module is about the gap between that and what training directly optimises.

A model with enough capacity can fit anything, including the random noise in its training set. That is **overfitting**: training error keeps falling while error on new data rises. The opposite failure is **underfitting**: the model is too simple, or trained too briefly, to capture the pattern at all. You diagnose both by comparing training error with held-out error.

Because you will try many models and settings, you need a slice of data to choose between them that is not your final exam. That is the **validation set**. If you pick the best model by looking at the test set, the test score is no longer an honest estimate.

**Regularization** is the family of techniques that push against overfitting: penalising large weights, dropout, stopping early, and the most effective one, more data.

Two quieter failures matter enormously for modern AI. **Distribution shift**: the world the model is used in differs from the data it was tested on, so the score does not carry over. **Data leakage**: examples from the test set, or close copies of them, end up in training. The model looks brilliant and has learned nothing new. When a model is trained on a large slice of the internet, leakage of public benchmarks is a live concern, and you will reproduce it yourself in a nuance lab.
""",
    lab=dict(
        title="Find the overfitting point",
        body="Fit polynomials of increasing degree to 15 noisy points from a sine wave. Watch training error fall forever while validation error turns around, then pick the degree the validation set prefers.",
        concepts=["overfitting", "underfitting", "validation-set"],
        hints=[
            "np.polyfit(x, y, degree) returns coefficients; np.polyval(coeffs, x) evaluates them.",
            "errors(degree) should fit on the training points only, then score both sets with mean squared error.",
            "best_degree is the degree from 1 to 12 with the smallest validation error.",
        ],
        starter='''import numpy as np
import warnings; warnings.simplefilter("ignore")

rng = np.random.default_rng(0)
x_train = np.sort(rng.uniform(0, 1, 15)); y_train = np.sin(2 * np.pi * x_train) + rng.normal(0, 0.2, 15)
x_val = np.sort(rng.uniform(0, 1, 50));   y_val = np.sin(2 * np.pi * x_val) + rng.normal(0, 0.2, 50)

def errors(degree):
    """Fit a polynomial of this degree to the TRAINING points.
    Return (train_mse, val_mse)."""
    raise NotImplementedError  # TODO

for d in range(1, 13):
    tr, va = errors(d)
    print(f"degree {d:2d}  train {tr:.4f}  val {va:.4f}")

best_degree = None  # TODO: the degree (1..12) with the lowest validation error
''',
        solution='''import numpy as np
import warnings; warnings.simplefilter("ignore")

rng = np.random.default_rng(0)
x_train = np.sort(rng.uniform(0, 1, 15)); y_train = np.sin(2 * np.pi * x_train) + rng.normal(0, 0.2, 15)
x_val = np.sort(rng.uniform(0, 1, 50));   y_val = np.sin(2 * np.pi * x_val) + rng.normal(0, 0.2, 50)

def errors(degree):
    c = np.polyfit(x_train, y_train, degree)
    return (np.mean((np.polyval(c, x_train) - y_train) ** 2), np.mean((np.polyval(c, x_val) - y_val) ** 2))

for d in range(1, 13):
    tr, va = errors(d)
    print(f"degree {d:2d}  train {tr:.4f}  val {va:.4f}")

best_degree = min(range(1, 13), key=lambda d: errors(d)[1])
''',
        check='''import numpy as np, warnings
warnings.simplefilter("ignore")
rng = np.random.default_rng(0)
xt = np.sort(rng.uniform(0, 1, 15)); yt = np.sin(2 * np.pi * xt) + rng.normal(0, 0.2, 15)
xv = np.sort(rng.uniform(0, 1, 50)); yv = np.sin(2 * np.pi * xv) + rng.normal(0, 0.2, 50)
def ref(d):
    c = np.polyfit(xt, yt, d)
    return np.mean((np.polyval(c, xt) - yt) ** 2), np.mean((np.polyval(c, xv) - yv) ** 2)
check("errors(3) returns the right train and validation error", lambda: np.allclose(L.errors(3), ref(3), rtol=1e-3, atol=1e-6))
check("training error at degree 12 is lower than at degree 3", lambda: L.errors(12)[0] < L.errors(3)[0])
check("validation error at degree 12 is worse than at your best degree", lambda: L.errors(12)[1] > L.errors(L.best_degree)[1])
check("best_degree is the one the validation set prefers", lambda: (L.best_degree == min(range(1, 13), key=lambda d: ref(d)[1]), "compare validation errors across degrees 1..12"))
''',
    ),
    challenge=dict(
        title="Failure mode: the leaked test set",
        body="The labels here are pure coin flips, so no model can do better than chance. Yet a model that only memorises scores about 90% on the test set, because most of the test set was scraped from the same place as the training data. Measure the inflated score, build a clean test set, and measure again.",
        concepts=["data-leakage"],
        hints=[
            "accuracy = mean of (model(x) == label) over the set.",
            "np.isin(X_test, X_train) tells you which test rows also appear in training.",
        ],
        starter='''import numpy as np

rng = np.random.default_rng(1)
X_train = rng.choice(10_000, 400, replace=False)
y_train = rng.integers(0, 2, 400)                       # labels are coin flips: nothing to learn
dup = rng.choice(400, 160, replace=False)
X_new = rng.integers(10_000, 20_000, 40); y_new = rng.integers(0, 2, 40)
X_test = np.concatenate([X_train[dup], X_new])           # 160 of the 200 test rows are copies of training rows
y_test = np.concatenate([y_train[dup], y_new])

memory = dict(zip(X_train.tolist(), y_train.tolist()))
def model(x):
    """A 'model' that only memorises: returns the stored label, or 0 if it has never seen x."""
    return memory.get(int(x), 0)

def accuracy(X, y):
    """Fraction of rows where model(x) equals the label."""
    raise NotImplementedError  # TODO

leaked_acc = None            # TODO: accuracy on the test set as given

# TODO: keep only the test rows whose x does NOT appear in the training set
X_clean, y_clean = None, None
clean_acc = None             # TODO: accuracy on the clean test set

print("as given:", leaked_acc, " clean:", clean_acc)
''',
        solution='''import numpy as np

rng = np.random.default_rng(1)
X_train = rng.choice(10_000, 400, replace=False)
y_train = rng.integers(0, 2, 400)
dup = rng.choice(400, 160, replace=False)
X_new = rng.integers(10_000, 20_000, 40); y_new = rng.integers(0, 2, 40)
X_test = np.concatenate([X_train[dup], X_new])
y_test = np.concatenate([y_train[dup], y_new])

memory = dict(zip(X_train.tolist(), y_train.tolist()))
def model(x):
    return memory.get(int(x), 0)

def accuracy(X, y):
    return float(np.mean([model(x) == t for x, t in zip(X, y)]))

leaked_acc = accuracy(X_test, y_test)
keep = ~np.isin(X_test, X_train)
X_clean, y_clean = X_test[keep], y_test[keep]
clean_acc = accuracy(X_clean, y_clean)
print("as given:", leaked_acc, " clean:", clean_acc)
''',
        check='''import numpy as np
def acc(X, y): return float(np.mean([L.model(x) == t for x, t in zip(X, y)]))
check("accuracy() is correct", lambda: abs(L.accuracy(L.X_test[:50], L.y_test[:50]) - acc(L.X_test[:50], L.y_test[:50])) < 1e-9)
check("leaked_acc is the accuracy on the test set as given", lambda: abs(L.leaked_acc - acc(L.X_test, L.y_test)) < 1e-9)
check("the clean test set shares no rows with training", lambda: not np.isin(L.X_clean, L.X_train).any())
check("the clean test set keeps all 40 genuinely new rows", lambda: len(L.X_clean) == 40 and len(L.y_clean) == 40)
check("clean_acc is the accuracy on the clean set", lambda: abs(L.clean_acc - acc(L.X_clean, L.y_clean)) < 1e-9)
check("the leak inflated the score by more than 20 points", lambda: (L.leaked_acc - L.clean_acc > 0.2, f"{L.leaked_acc:.2f} as given vs {L.clean_acc:.2f} clean"))
''',
    ),
    questions=[
        dict(concept="overfitting", diagnostic=True,
             prompt="Training loss keeps going down while validation loss has started going up. This is:",
             options=["Underfitting", "Overfitting", "A learning rate that is too low", "Expected and harmless"],
             answer=1, hint="The model is getting better at the data it has seen and worse at data it has not.",
             why="Diverging training and validation curves are the definition of overfitting."),
        dict(concept="underfitting",
             prompt="Both training error and validation error are high and roughly equal. The best first move is:",
             options=["Add regularization", "Collect a cleaner test set", "Use a larger model or train longer",
                      "Reduce the training set"],
             answer=2, hint="The model has not even fit the data it has seen.",
             why="High error on both sets means the model lacks the capacity or training to capture the pattern: underfitting."),
        dict(concept="validation-set",
             prompt="Why keep a validation set separate from the test set?",
             options=["So that training runs faster",
                      "So that choosing between models does not use up the honesty of the final test score",
                      "Because test sets must be smaller", "To make the training set larger"],
             answer=1, hint="Every choice you make while looking at a dataset fits you to it a little.",
             why="Model selection is itself a form of fitting. Selecting on the test set makes the test score optimistic."),
        dict(concept="regularization",
             prompt="Which of these is NOT a way to reduce overfitting?",
             options=["Collecting more training data", "Stopping training when validation loss stops improving",
                      "Adding more parameters and training longer on the same data", "Penalising large weights"],
             answer=2, hint="Three of these limit how much noise the model can fit.",
             why="More capacity and longer training on the same data gives the model more room to memorise noise."),
        dict(concept="distribution-shift",
             prompt="A skin-condition classifier trained on photos from one hospital performs much worse at another hospital with different cameras. This is an example of:",
             options=["Data leakage", "Underfitting", "Distribution shift", "A learning rate problem"],
             answer=2, hint="The model has not changed. What has?",
             why="The deployment data differs from the training data, so the measured score does not transfer."),
        dict(concept="data-leakage", diagnostic=True,
             prompt="Which situation is data leakage?",
             options=["The test questions were posted online and ended up in the model's training data",
                      "The model has more parameters than training examples",
                      "The test set is harder than the training set", "Training used mini-batches"],
             answer=0, hint="Leakage means the exam was seen in advance.",
             why="If test items appear in training, a high score reflects recall of those items, not ability on new ones."),
    ],
    explain=dict(
        concepts=["data-leakage", "distribution-shift", "overfitting"],
        prompt="A company announces its model scores 95% on a well-known public benchmark. Give two different reasons the model's real-world ability could be much lower than that number suggests.",
        rubric=[
            dict(point="Leakage or contamination: benchmark items may have been in the training data",
                 any=["leak", "contaminat", "seen the test", "in the training data", "memoris", "memoriz", "trained on the benchmark", "trained on the test"]),
            dict(point="Distribution shift: real-world inputs differ from the benchmark's",
                 any=["distribution shift", "different from", "real world", "real-world", "differ", "not representative", "out of distribution", "new kinds"]),
            dict(point="Overfitting to the benchmark through repeated tuning or selection on it",
                 any=["overfit", "tuned on", "tuning", "selected", "many attempts", "cherry", "optimised for the benchmark", "optimized for the benchmark"]),
        ],
    ),
)

M4 = dict(
    id="neural-nets", order=4, title="Neural networks",
    summary="Stacking simple units with non-linearities into functions that can represent almost anything.",
    tracks=["build", "understand"],
    concepts=[
        dict(id="linear-layer", name="Linear layer", difficulty=2, prereqs=["supervised-learning"],
             description="A weighted sum of inputs plus a bias: the basic computation unit of every network."),
        dict(id="activation-function", name="Activation function", difficulty=2, prereqs=["linear-layer"],
             description="A non-linear function applied after a layer; without it, stacked layers collapse into one."),
        dict(id="mlp", name="Multi-layer perceptron", difficulty=2, prereqs=["activation-function"],
             description="Linear layers alternating with activations; hidden layers build intermediate features."),
        dict(id="backprop-mlp", name="Training a network with backpropagation", difficulty=3, prereqs=["mlp", "chain-rule", "gradient-descent"],
             description="Running the forward pass, then passing gradients backwards layer by layer to update every weight."),
        dict(id="initialization", name="Weight initialization", difficulty=3, prereqs=["backprop-mlp"],
             description="Starting weights must be random and sensibly scaled, or units stay identical and gradients die."),
        dict(id="representations", name="Learned representations (embeddings)", difficulty=3, prereqs=["mlp"],
             description="Hidden layers turn inputs into vectors in which similar things end up close together."),
    ],
    explanation="""
A **linear layer** computes weighted sums of its inputs: `output = input @ W + b`. On its own it can only draw straight lines through data. Stack two linear layers and you still have one linear layer, because a straight line of a straight line is a straight line.

The fix is an **activation function**: a simple non-linear function (tanh, ReLU, sigmoid) applied after each layer. That one change is what lets depth matter. A **multi-layer perceptron** alternates linear layers and activations, and with enough hidden units it can approximate essentially any function. The classic demonstration is XOR, which no single linear layer can solve and a tiny two-layer network can.

Training uses what you already know. The **forward pass** computes the prediction and the loss. **Backpropagation** applies the chain rule from the loss back through each layer, producing a gradient for every weight, and gradient descent updates them all.

Two details decide whether this works in practice. **Initialization**: if all weights start equal, every hidden unit computes the same thing, gets the same gradient and stays identical forever, so weights must start random and at a sensible scale. And **representations**: what a hidden layer outputs is a new description of the input, an *embedding*, in which things that matter for the task end up close together. Modern AI is largely the craft of learning good representations.
""",
    lab=dict(
        title="Solve XOR with a two-layer network",
        body="Write the forward and backward pass of a small network by hand. The training loop is given; if your gradients are right, it learns XOR, a problem no single linear layer can solve.",
        concepts=["linear-layer", "mlp", "backprop-mlp", "activation-function"],
        hints=[
            "Forward: h = np.tanh(X @ W1 + b1), then p = sigmoid(h @ W2 + b2).",
            "Backward starts at the output: dz2 = (p - y) / n. Then dW2 = h.T @ dz2 and db2 = dz2.sum(axis=0).",
            "Pass the gradient back through the hidden layer: dh = dz2 @ W2.T, dz1 = dh * (1 - h**2), dW1 = X.T @ dz1, db1 = dz1.sum(axis=0).",
        ],
        starter='''import numpy as np

X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]], dtype=float)
y = np.array([[0], [1], [1], [0]], dtype=float)          # XOR

def sigmoid(z):
    return 1 / (1 + np.exp(-z))

def forward(X, W1, b1, W2, b2):
    """Return (h, p): hidden activations h = tanh(X W1 + b1), output p = sigmoid(h W2 + b2)."""
    raise NotImplementedError  # TODO

def backward(X, y, h, p, W2):
    """Gradients of the mean binary cross-entropy loss. Return (dW1, db1, dW2, db2).
    Two facts you need: d(loss)/d(output logit) = (p - y) / n, and tanh'(z) = 1 - tanh(z)**2."""
    raise NotImplementedError  # TODO

def train(steps=4000, lr=0.5, hidden=8, seed=0):
    rng = np.random.default_rng(seed)
    W1 = rng.normal(0, 1, (2, hidden)); b1 = np.zeros(hidden)
    W2 = rng.normal(0, 1, (hidden, 1)); b2 = np.zeros(1)
    for _ in range(steps):
        h, p = forward(X, W1, b1, W2, b2)
        dW1, db1, dW2, db2 = backward(X, y, h, p, W2)
        W1 -= lr * dW1; b1 -= lr * db1; W2 -= lr * dW2; b2 -= lr * db2
    return W1, b1, W2, b2

params = train()
print("predictions:", np.round(forward(X, *params)[1].ravel(), 3), "(target 0 1 1 0)")
''',
        solution='''import numpy as np

X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]], dtype=float)
y = np.array([[0], [1], [1], [0]], dtype=float)

def sigmoid(z):
    return 1 / (1 + np.exp(-z))

def forward(X, W1, b1, W2, b2):
    h = np.tanh(X @ W1 + b1)
    return h, sigmoid(h @ W2 + b2)

def backward(X, y, h, p, W2):
    dz2 = (p - y) / len(X)
    dW2 = h.T @ dz2; db2 = dz2.sum(axis=0)
    dz1 = (dz2 @ W2.T) * (1 - h ** 2)
    return X.T @ dz1, dz1.sum(axis=0), dW2, db2

def train(steps=4000, lr=0.5, hidden=8, seed=0):
    rng = np.random.default_rng(seed)
    W1 = rng.normal(0, 1, (2, hidden)); b1 = np.zeros(hidden)
    W2 = rng.normal(0, 1, (hidden, 1)); b2 = np.zeros(1)
    for _ in range(steps):
        h, p = forward(X, W1, b1, W2, b2)
        dW1, db1, dW2, db2 = backward(X, y, h, p, W2)
        W1 -= lr * dW1; b1 -= lr * db1; W2 -= lr * dW2; b2 -= lr * db2
    return W1, b1, W2, b2

params = train()
print("predictions:", np.round(forward(X, *params)[1].ravel(), 3), "(target 0 1 1 0)")
''',
        check='''import numpy as np
rng = np.random.default_rng(3)
Xc = rng.normal(size=(5, 2)); yc = rng.integers(0, 2, (5, 1)).astype(float)
W1 = rng.normal(size=(2, 3)); b1 = rng.normal(size=3); W2 = rng.normal(size=(3, 1)); b2 = rng.normal(size=1)
def loss(W1, b1, W2, b2):
    h = np.tanh(Xc @ W1 + b1); p = 1 / (1 + np.exp(-(h @ W2 + b2)))
    return -np.mean(yc * np.log(p) + (1 - yc) * np.log(1 - p))
def fwd_ok():
    h, p = L.forward(Xc, W1, b1, W2, b2)
    hr = np.tanh(Xc @ W1 + b1)
    return np.allclose(h, hr) and np.allclose(p, 1 / (1 + np.exp(-(hr @ W2 + b2))))
check("forward() returns the right hidden activations and output", fwd_ok)
def num(param):
    g = np.zeros_like(param); eps = 1e-6
    for i in np.ndindex(param.shape):
        old = param[i]; param[i] = old + eps; a = loss(W1, b1, W2, b2); param[i] = old - eps; b = loss(W1, b1, W2, b2); param[i] = old
        g[i] = (a - b) / (2 * eps)
    return g
def grads():
    h, p = L.forward(Xc, W1, b1, W2, b2)
    return L.backward(Xc, yc, h, p, W2)
check("dW2 and db2 match a numerical gradient", lambda: np.allclose(grads()[2], num(W2), atol=1e-5) and np.allclose(grads()[3], num(b2), atol=1e-5))
check("dW1 and db1 match a numerical gradient", lambda: np.allclose(grads()[0], num(W1), atol=1e-5) and np.allclose(grads()[1], num(b1), atol=1e-5))
check("the trained network outputs XOR", lambda: (np.round(L.forward(L.X, *L.train())[1].ravel()).tolist() == [0, 1, 1, 0], "expected 0 1 1 0"))
''',
    ),
    challenge=dict(
        title="Failure mode: an initialization that cannot learn",
        body="The same network and the same training loop either learn XOR or stay stuck at a coin flip, depending only on how the weights start. Write one initializer that reliably fails and one that reliably works.",
        concepts=["initialization"],
        hints=[
            "If every weight starts at the same value, what is different about each hidden unit?",
            "Try all zeros for the failing one, and small random values from rng.normal for the working one.",
        ],
        starter='''import numpy as np

X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]], dtype=float)
y = np.array([[0], [1], [1], [0]], dtype=float)

def train_xor(init, seed=0, steps=4000, lr=0.5, hidden=8):
    """Trains the XOR network from the lab. `init(shape, rng)` supplies the starting weights.
    Returns the fraction of the four XOR cases predicted correctly."""
    rng = np.random.default_rng(seed)
    W1 = init((2, hidden), rng); b1 = np.zeros(hidden)
    W2 = init((hidden, 1), rng); b2 = np.zeros(1)
    for _ in range(steps):
        h = np.tanh(X @ W1 + b1); p = 1 / (1 + np.exp(-(h @ W2 + b2)))
        dz2 = (p - y) / 4; dz1 = (dz2 @ W2.T) * (1 - h ** 2)
        W2 = W2 - lr * h.T @ dz2; b2 = b2 - lr * dz2.sum(0)
        W1 = W1 - lr * X.T @ dz1; b1 = b1 - lr * dz1.sum(0)
    return float(np.mean(np.round(p) == y))

def bad_init(shape, rng):
    """Return starting weights of this shape that make training FAIL."""
    raise NotImplementedError  # TODO

def good_init(shape, rng):
    """Return starting weights of this shape that let training succeed."""
    raise NotImplementedError  # TODO

print("bad: ", [train_xor(bad_init, s) for s in range(5)])
print("good:", [train_xor(good_init, s) for s in range(5)])
''',
        solution='''import numpy as np

X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]], dtype=float)
y = np.array([[0], [1], [1], [0]], dtype=float)

def train_xor(init, seed=0, steps=4000, lr=0.5, hidden=8):
    rng = np.random.default_rng(seed)
    W1 = init((2, hidden), rng); b1 = np.zeros(hidden)
    W2 = init((hidden, 1), rng); b2 = np.zeros(1)
    for _ in range(steps):
        h = np.tanh(X @ W1 + b1); p = 1 / (1 + np.exp(-(h @ W2 + b2)))
        dz2 = (p - y) / 4; dz1 = (dz2 @ W2.T) * (1 - h ** 2)
        W2 = W2 - lr * h.T @ dz2; b2 = b2 - lr * dz2.sum(0)
        W1 = W1 - lr * X.T @ dz1; b1 = b1 - lr * dz1.sum(0)
    return float(np.mean(np.round(p) == y))

def bad_init(shape, rng):
    return np.zeros(shape)

def good_init(shape, rng):
    return rng.normal(0, 1, shape)

print("bad: ", [train_xor(bad_init, s) for s in range(5)])
print("good:", [train_xor(good_init, s) for s in range(5)])
''',
        check='''import numpy as np
X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]], dtype=float)
y = np.array([[0], [1], [1], [0]], dtype=float)
def train_xor(init, seed=0, steps=4000, lr=0.5, hidden=8):
    rng = np.random.default_rng(seed)
    W1 = np.asarray(init((2, hidden), rng), dtype=float); b1 = np.zeros(hidden)
    W2 = np.asarray(init((hidden, 1), rng), dtype=float); b2 = np.zeros(1)
    for _ in range(steps):
        h = np.tanh(X @ W1 + b1); p = 1 / (1 + np.exp(-(h @ W2 + b2)))
        dz2 = (p - y) / 4; dz1 = (dz2 @ W2.T) * (1 - h ** 2)
        W2 = W2 - lr * h.T @ dz2; b2 = b2 - lr * dz2.sum(0)
        W1 = W1 - lr * X.T @ dz1; b1 = b1 - lr * dz1.sum(0)
    return float(np.mean(np.round(p) == y))
bad = [train_xor(L.bad_init, s) for s in range(5)]
good = [train_xor(L.good_init, s) for s in range(5)]
check("both initializers return arrays of the requested shape", lambda: np.shape(L.bad_init((2, 8), np.random.default_rng(0))) == (2, 8) and np.shape(L.good_init((2, 8), np.random.default_rng(0))) == (2, 8))
check("bad_init fails to learn XOR on all 5 seeds", lambda: (all(a < 1 for a in bad), f"accuracies {bad}"))
check("good_init learns XOR on at least 4 of 5 seeds", lambda: (sum(a == 1 for a in good) >= 4, f"accuracies {good}"))
''',
    ),
    questions=[
        dict(concept="linear-layer",
             prompt="A linear layer maps 10 inputs to 4 outputs, with biases. How many parameters does it have?",
             options=["14", "40", "44", "400"],
             answer=2, hint="One weight per input-output pair, plus one bias per output.",
             why="10 x 4 = 40 weights plus 4 biases gives 44."),
        dict(concept="activation-function", diagnostic=True,
             prompt="You stack five linear layers with no activation functions between them. The result can represent:",
             options=["Any function, given enough width", "Only what a single linear layer can represent",
                      "Only XOR", "Nothing, because gradients vanish"],
             answer=1, hint="Compose two straight-line functions. What do you get?",
             why="A composition of linear maps is a linear map. Non-linear activations are what make depth useful."),
        dict(concept="mlp",
             prompt="Why can a network with one hidden layer solve XOR when a single linear layer cannot?",
             options=["It has more training data", "The hidden layer builds new features in which the classes become separable",
                      "It uses a different loss", "It trains for longer"],
             answer=1, hint="XOR is not separable by one straight line in the original inputs.",
             why="Hidden units compute intermediate features; in that new space a single line can separate the classes."),
        dict(concept="backprop-mlp",
             prompt="In backpropagation, the gradient for the first layer's weights depends on:",
             options=["Only the input data", "Only the loss value",
                      "The gradients flowing back through every later layer", "Nothing; first-layer weights are fixed"],
             answer=2, hint="It is the chain rule, from the loss backwards.",
             why="Each layer's gradient is the product of local slopes from the loss back to that layer."),
        dict(concept="initialization", diagnostic=True,
             prompt="All weights in a network are initialised to exactly the same value. What goes wrong?",
             options=["Training is slower but ends in the same place",
                      "Every hidden unit computes the same thing and receives the same update, so they never differentiate",
                      "The loss becomes negative", "Nothing; this is standard practice"],
             answer=1, hint="Ask what makes one hidden unit different from its neighbour.",
             why="Identical units get identical gradients. Random initialization is needed to break the symmetry."),
        dict(concept="representations",
             prompt="What is an embedding?",
             options=["A compressed copy of the training set stored inside the model",
                      "A learned vector for an input, placed so that inputs that behave similarly are close together",
                      "The final probability a model outputs", "A type of activation function"],
             answer=1, hint="Think of words as points in space.",
             why="An embedding is a learned vector representation whose geometry reflects what the model found useful."),
    ],
    explain=dict(
        concepts=["activation-function", "mlp", "representations"],
        prompt="Explain why a neural network needs non-linear activation functions, and what the hidden layers are doing for the final layer.",
        rubric=[
            dict(point="Without non-linearities, stacked linear layers collapse into a single linear function",
                 any=["collapse", "still linear", "single linear", "one linear", "equivalent to a linear", "just a linear", "composition of linear", "remain linear", "stays linear"]),
            dict(point="Non-linearity lets the network represent patterns a straight line cannot (e.g. XOR, curves)",
                 any=["xor", "curve", "non-linear pattern", "nonlinear pattern", "complex", "not separable", "straight line cannot", "bend", "any function"]),
            dict(point="Hidden layers compute new features or representations that make the task easier for the last layer",
                 any=["feature", "representation", "embedding", "transform", "new space", "intermediate"]),
        ],
    ),
)

M5 = dict(
    id="transformers", order=5, title="Transformers",
    summary="The architecture behind modern language models: tokens that look at each other through attention.",
    tracks=["build", "understand"],
    concepts=[
        dict(id="tokenization", name="Tokenization", difficulty=2, prereqs=["representations"],
             description="Splitting text into sub-word pieces, each mapped to an integer the model can embed."),
        dict(id="positional-encoding", name="Positional information", difficulty=3, prereqs=["tokenization"],
             description="Attention ignores order by default, so position has to be added to each token explicitly."),
        dict(id="self-attention", name="Self-attention", difficulty=3, prereqs=["representations", "softmax"],
             description="Each token builds its new representation as a weighted mix of the other tokens, with learned weights."),
        dict(id="causal-mask", name="Causal masking", difficulty=3, prereqs=["self-attention"],
             description="Blocking attention to later positions so a model can be trained to predict what comes next."),
        dict(id="next-token-prediction", name="Next-token prediction", difficulty=2, prereqs=["cross-entropy", "tokenization"],
             description="The training task of language models: given the text so far, assign probabilities to the next token."),
        dict(id="transformer-block", name="Transformer block", difficulty=3, prereqs=["self-attention", "mlp"],
             description="Attention plus an MLP, wrapped in residual connections and normalisation, stacked many times."),
    ],
    explanation="""
A language model never sees letters or words. **Tokenization** splits text into sub-word pieces and maps each to an integer; each integer is looked up in a table of learned embeddings. Keep this in mind: a model that seems oddly bad at counting letters is working with pieces like `straw` and `berry`, not characters.

The core operation is **self-attention**. For every token, the model computes how relevant every other token is to it (a dot product between learned *query* and *key* vectors), turns those scores into weights with softmax, and replaces the token with the weighted mix of the others' *value* vectors. In one step, any token can pull information from any other, however far apart.

Attention alone has no sense of order: shuffle the tokens and each still gets the same mix. So **positional information** is added to every token before attention.

To generate text the model is trained on **next-token prediction**: given everything so far, output a probability for every token in the vocabulary, scored with cross-entropy. For that to be honest, a token must not look at the tokens after it. A **causal mask** blocks attention to later positions, which lets the model learn from every position of a sequence in a single pass.

A **transformer block** is attention followed by a small MLP, each wrapped in a residual connection (add the input back) and normalisation so that gradients survive depth. A modern model is dozens of these blocks stacked, with billions of weights, trained on that one simple task.
""",
    lab=dict(
        title="Implement causal self-attention",
        body="Write scaled dot-product attention and the causal mask that stops a token from seeing the future. This is the operation at the centre of every GPT-style model.",
        concepts=["self-attention", "causal-mask"],
        hints=[
            "causal_mask(T) is a lower-triangular matrix of True: np.tril(np.ones((T, T), dtype=bool)).",
            "scores = Q @ K.T / np.sqrt(d) where d is the vector size. Where the mask is False, set the score to -1e9 before the softmax.",
            "self_attention: Q = X @ Wq, K = X @ Wk, V = X @ Wv, then call attention with the causal mask and return the output.",
        ],
        starter='''import numpy as np

def softmax(z):
    e = np.exp(z - z.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)

def causal_mask(T):
    """Return a (T, T) boolean array where mask[i, j] is True if position i may attend to j (j <= i)."""
    raise NotImplementedError  # TODO

def attention(Q, K, V, mask=None):
    """Scaled dot-product attention.
    scores = Q K^T / sqrt(d), where d is the size of each query vector;
    positions where mask is False get a score of -1e9; weights = softmax over each row.
    Return (output, weights) with output = weights @ V."""
    raise NotImplementedError  # TODO

def self_attention(X, Wq, Wk, Wv):
    """Causal self-attention over a sequence X of shape (T, d). Return the output, shape (T, d)."""
    raise NotImplementedError  # TODO

rng = np.random.default_rng(0)
X = rng.normal(size=(5, 8)); Wq, Wk, Wv = (rng.normal(0, 0.5, (8, 8)) for _ in range(3))
print(np.round(attention(X @ Wq, X @ Wk, X @ Wv, causal_mask(5))[1], 2))   # each row: who that token attends to
''',
        solution='''import numpy as np

def softmax(z):
    e = np.exp(z - z.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)

def causal_mask(T):
    return np.tril(np.ones((T, T), dtype=bool))

def attention(Q, K, V, mask=None):
    scores = Q @ K.T / np.sqrt(Q.shape[-1])
    if mask is not None:
        scores = np.where(mask, scores, -1e9)
    w = softmax(scores)
    return w @ V, w

def self_attention(X, Wq, Wk, Wv):
    return attention(X @ Wq, X @ Wk, X @ Wv, causal_mask(len(X)))[0]

rng = np.random.default_rng(0)
X = rng.normal(size=(5, 8)); Wq, Wk, Wv = (rng.normal(0, 0.5, (8, 8)) for _ in range(3))
print(np.round(attention(X @ Wq, X @ Wk, X @ Wv, causal_mask(5))[1], 2))
''',
        check='''import numpy as np
rng = np.random.default_rng(5)
X = rng.normal(size=(6, 4)); Wq, Wk, Wv = (rng.normal(size=(4, 4)) for _ in range(3))
def ref(Q, K, V, mask=None):
    s = Q @ K.T / np.sqrt(Q.shape[-1])
    if mask is not None: s = np.where(mask, s, -1e9)
    e = np.exp(s - s.max(-1, keepdims=True)); w = e / e.sum(-1, keepdims=True)
    return w @ V, w
check("causal_mask(4) is lower-triangular", lambda: np.array_equal(np.asarray(L.causal_mask(4), dtype=bool), np.tril(np.ones((4, 4), dtype=bool))))
check("attention weights in each row sum to 1", lambda: np.allclose(L.attention(X @ Wq, X @ Wk, X @ Wv)[1].sum(-1), 1))
check("attention without a mask matches the reference", lambda: np.allclose(L.attention(X @ Wq, X @ Wk, X @ Wv)[0], ref(X @ Wq, X @ Wk, X @ Wv)[0], atol=1e-6))
check("masked positions get (almost) zero weight", lambda: np.allclose(np.triu(L.attention(X @ Wq, X @ Wk, X @ Wv, np.tril(np.ones((6, 6), dtype=bool)))[1], 1), 0, atol=1e-6))
check("self_attention matches the reference", lambda: np.allclose(L.self_attention(X, Wq, Wk, Wv), ref(X @ Wq, X @ Wk, X @ Wv, np.tril(np.ones((6, 6), dtype=bool)))[0], atol=1e-6))
def no_peeking():
    X2 = X.copy(); X2[3:] = rng.normal(size=(3, 4))
    return np.allclose(L.self_attention(X, Wq, Wk, Wv)[:3], L.self_attention(X2, Wq, Wk, Wv)[:3]), "changing later tokens must not change earlier outputs"
check("no token can see the future", no_peeking)
''',
    ),
    challenge=dict(
        title="Failure mode: attention cannot tell 'dog bites man' from 'man bites dog'",
        body="Without positional information, attention treats a sentence as a bag of tokens. Show that a pooled attention output is identical when two words swap places, then add a position signal that fixes it.",
        concepts=["positional-encoding"],
        hints=[
            "Use np.allclose(attn_pool(X), attn_pool(X[swap])) and store the result; don't type True by hand.",
            "add_positions can add any vector that depends on the row index, for example a sine wave: np.sin(np.arange(T)[:, None] / 10 ** (np.arange(d)[None, :] / d)).",
        ],
        starter='''import numpy as np

rng = np.random.default_rng(0)
d = 8
Wq, Wk, Wv = (rng.normal(0, 0.5, (d, d)) for _ in range(3))

def attn_pool(X):
    """Full (unmasked) self-attention over the sequence, then the average over positions:
    a single vector summarising the whole sentence."""
    s = (X @ Wq) @ (X @ Wk).T / np.sqrt(d)
    w = np.exp(s - s.max(-1, keepdims=True)); w = w / w.sum(-1, keepdims=True)
    return (w @ (X @ Wv)).mean(axis=0)

X = rng.normal(size=(5, d))     # embeddings for: the dog bit the man
swap = [0, 4, 2, 3, 1]          # reordered to:   the man bit the dog

# TODO: compute (don't guess) whether the summary vector is the same for both word orders
order_blind = None

def add_positions(X):
    """Return X plus a signal that depends on each token's position, so that order matters."""
    raise NotImplementedError  # TODO

print("order-blind without positions:", order_blind)
print("same with positions:", np.allclose(attn_pool(add_positions(X)), attn_pool(add_positions(X[swap]))))
''',
        solution='''import numpy as np

rng = np.random.default_rng(0)
d = 8
Wq, Wk, Wv = (rng.normal(0, 0.5, (d, d)) for _ in range(3))

def attn_pool(X):
    s = (X @ Wq) @ (X @ Wk).T / np.sqrt(d)
    w = np.exp(s - s.max(-1, keepdims=True)); w = w / w.sum(-1, keepdims=True)
    return (w @ (X @ Wv)).mean(axis=0)

X = rng.normal(size=(5, d))
swap = [0, 4, 2, 3, 1]
order_blind = bool(np.allclose(attn_pool(X), attn_pool(X[swap])))

def add_positions(X):
    T, d = X.shape
    return X + np.sin(np.arange(T)[:, None] / 10 ** (np.arange(d)[None, :] / d))

print("order-blind without positions:", order_blind)
print("same with positions:", np.allclose(attn_pool(add_positions(X)), attn_pool(add_positions(X[swap]))))
''',
        check='''import numpy as np
check("order_blind is True: without positions, word order is invisible", lambda: L.order_blind is True or L.order_blind == np.True_)
check("add_positions keeps the shape of X", lambda: np.shape(L.add_positions(L.X)) == np.shape(L.X))
check("add_positions gives different positions different signals", lambda: not np.allclose(L.add_positions(np.zeros((5, 8)))[0], L.add_positions(np.zeros((5, 8)))[3]))
check("with positions, swapping two words changes the summary", lambda: not np.allclose(L.attn_pool(L.add_positions(L.X)), L.attn_pool(L.add_positions(L.X[L.swap]))))
''',
    ),
    questions=[
        dict(concept="tokenization", diagnostic=True,
             prompt="Why might a language model find it hard to count the letters in a word?",
             options=["It was never shown the alphabet", "It processes sub-word tokens, not individual characters",
                      "Counting needs a GPU", "Its context window is too short"],
             answer=1, hint="What units does the model actually receive?",
             why="Text is split into multi-character tokens, so individual letters are not directly visible to the model."),
        dict(concept="positional-encoding",
             prompt="A transformer with no positional information at all would:",
             options=["Be unable to tell 'dog bites man' from 'man bites dog'", "Run out of memory",
                      "Only work on short texts", "Be unable to learn embeddings"],
             answer=0, hint="Attention is a weighted sum over a set.",
             why="Attention over a set is order-independent. Position must be injected for word order to matter."),
        dict(concept="self-attention", diagnostic=True,
             prompt="In self-attention, what determines how much token A draws from token B?",
             options=["How far apart they are in the text", "A similarity score between A's query vector and B's key vector",
                      "The alphabetical order of the tokens", "A fixed table set before training"],
             answer=1, hint="Queries are matched against keys.",
             why="Attention weights come from a softmax over query-key dot products, which are learned."),
        dict(concept="causal-mask",
             prompt="What is the purpose of the causal mask in a GPT-style model?",
             options=["To hide offensive tokens", "To stop each position from attending to later positions",
                      "To reduce the vocabulary size", "To make attention faster"],
             answer=1, hint="The model is trained to predict what comes next.",
             why="If a position could see later tokens, predicting the next token would be trivial and nothing would be learned."),
        dict(concept="next-token-prediction",
             prompt="A language model's raw output at each position is:",
             options=["A single word", "A probability for every token in its vocabulary", "A sentence",
                      "A true/false judgement about the previous token"],
             answer=1, hint="It is a classifier over the vocabulary.",
             why="The model outputs a distribution over all tokens; generating text means sampling from it repeatedly."),
        dict(concept="transformer-block",
             prompt="What do residual connections do in a deep transformer?",
             options=["Reduce the number of parameters", "Let information and gradients skip past each block, so depth stays trainable",
                      "Replace attention", "Tokenize the input"],
             answer=1, hint="output = input + block(input).",
             why="Adding the input back gives gradients a direct path through many layers, which keeps deep stacks trainable."),
    ],
    explain=dict(
        concepts=["causal-mask", "next-token-prediction"],
        prompt="In your own words, describe how a GPT-style model is trained and why the causal mask is necessary for that training to work.",
        rubric=[
            dict(point="The training task is predicting the next token from the preceding text",
                 any=["next token", "next word", "next-token", "what comes next", "following token", "predict the next"]),
            dict(point="The causal mask stops a position from seeing later tokens (otherwise it could copy the answer)",
                 any=["future", "later token", "later position", "ahead", "cheat", "copy the answer", "see the answer", "tokens after"]),
            dict(point="Scored with cross-entropy / probabilities over the vocabulary, learned from large amounts of text",
                 any=["cross-entropy", "cross entropy", "probabilit", "vocabulary", "loss"]),
        ],
    ),
)

MODULES_A = [M1, M2, M3, M4, M5]
