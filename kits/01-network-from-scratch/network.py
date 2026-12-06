"""A neural network from scratch, in about 150 lines of NumPy.

It is the same tiny network as the "How a machine learns" chapter: two numbers in (a dot's x and y),
one hidden layer, one number out (how sure it is the dot is orange). No deep-learning library, so
every step of learning is visible here.

Run:   python network.py
Then:  python network.py --data ring --hidden 0      (one neuron: it cannot solve a ring)
       python network.py --help                      (every knob)
"""
import argparse

import numpy as np


# ----------------------------------------------------------------------------- data
def make_data(kind: str, n: int, noise: float, rng: np.random.Generator):
    """n dots in the square [-1, 1] x [-1, 1], each labelled 0 (blue) or 1 (orange)."""
    if kind == "blobs":  # two groups a straight line can separate
        y = rng.integers(0, 2, n)
        centres = np.where(y[:, None] == 1, [0.45, 0.35], [-0.45, -0.35])
        X = centres + rng.normal(0, 0.28, (n, 2))
    elif kind == "ring":  # blue in the middle, orange around it: no straight line works
        r = np.concatenate([rng.uniform(0, 0.45, n // 2), rng.uniform(0.65, 0.95, n - n // 2)])
        a = rng.uniform(0, 2 * np.pi, n)
        X = np.c_[r * np.cos(a), r * np.sin(a)]
        y = (r > 0.55).astype(int)
    elif kind == "xor":  # orange in two opposite corners, blue in the other two
        X = rng.uniform(-1, 1, (n, 2))
        X += np.sign(X) * 0.08  # a small gap along the axes
        y = (X[:, 0] * X[:, 1] > 0).astype(int)
    elif kind == "spiral":  # two arms wound around each other: needs a bigger network
        t = np.sqrt(rng.uniform(0.02, 1, n)) * 3 * np.pi
        y = rng.integers(0, 2, n)
        X = np.c_[np.cos(t + np.pi * y), np.sin(t + np.pi * y)] * (t / (3 * np.pi))[:, None] * 0.95
    else:
        raise SystemExit(f"unknown --data {kind!r}: use blobs, ring, xor or spiral")
    X = X + rng.normal(0, noise, X.shape)
    return np.clip(X, -1, 1), y


# ----------------------------------------------------------------------------- the network
def sigmoid(z):
    return 1 / (1 + np.exp(-np.clip(z, -40, 40)))


class Network:
    """x (2 numbers) -> hidden layer (tanh) -> one number p = how sure it is the dot is orange.

    With hidden=0 there is no hidden layer: just one neuron, p = sigmoid(w . x + b), whose
    boundary can only ever be a straight line.
    """

    def __init__(self, hidden: int, rng: np.random.Generator):
        self.hidden = hidden
        if hidden:
            self.W1 = rng.normal(0, 1.0, (2, hidden))  # the "knobs": one weight per input per hidden neuron
            self.b1 = np.zeros(hidden)
            self.W2 = rng.normal(0, 1.0 / np.sqrt(hidden), (hidden, 1))
        else:
            self.W2 = rng.normal(0, 0.5, (2, 1))
        self.b2 = np.zeros(1)

    def forward(self, X):
        """Returns p for every row of X, plus what backward() needs to remember."""
        h = np.tanh(X @ self.W1 + self.b1) if self.hidden else X
        return sigmoid(h @ self.W2 + self.b2).ravel(), h

    def loss(self, p, y):
        """The error score: small when it is confident and right, large when confident and wrong."""
        p = np.clip(p, 1e-7, 1 - 1e-7)
        return float(-np.mean(y * np.log(p) + (1 - y) * np.log(1 - p)))

    def step(self, X, y, lr: float) -> float:
        """One round of learning: guess, score the guesses, nudge every knob downhill. Returns the loss."""
        p, h = self.forward(X)
        n = len(y)
        # How the loss changes as the output score moves. For this loss and sigmoid it is simply p - y.
        dz = (p - y)[:, None] / n
        dW2, db2 = h.T @ dz, dz.sum(0)
        if self.hidden:
            # Pass the blame back through the hidden layer (the chain rule; tanh' = 1 - tanh^2).
            dpre = (dz @ self.W2.T) * (1 - h**2)
            self.W1 -= lr * (X.T @ dpre)
            self.b1 -= lr * dpre.sum(0)
        self.W2 -= lr * dW2
        self.b2 -= lr * db2
        return self.loss(p, y)

    def knobs(self) -> int:
        return sum(a.size for a in vars(self).values() if isinstance(a, np.ndarray))


def accuracy(net: Network, X, y) -> float:
    return float(np.mean((net.forward(X)[0] > 0.5) == y))


# ----------------------------------------------------------------------------- run
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", default="ring", help="blobs | ring | xor | spiral (default ring)")
    ap.add_argument("--hidden", type=int, default=8, help="hidden neurons; 0 = a single neuron (default 8)")
    ap.add_argument("--lr", type=float, default=0.5, help="learning rate: how big each nudge is (default 0.5)")
    ap.add_argument("--steps", type=int, default=3000, help="rounds of learning (default 3000)")
    ap.add_argument("--n", type=int, default=200, help="dots to learn from (default 200)")
    ap.add_argument("--noise", type=float, default=0.03, help="random jitter added to every dot (default 0.03)")
    ap.add_argument("--flip", type=float, default=0.0, help="share of learning dots given the wrong colour, like real messy data (default 0)")
    ap.add_argument("--seed", type=int, default=0, help="change it to get different dots and starting knobs")
    ap.add_argument("--plot", action="store_true", help="save the learned boundary to boundary.png (needs matplotlib)")
    args = ap.parse_args()

    rng = np.random.default_rng(args.seed)
    X, y = make_data(args.data, args.n, args.noise, rng)
    wrong = rng.random(len(y)) < args.flip
    y = np.where(wrong, 1 - y, y)  # mislabel some learning dots; the test dots below stay correct
    Xt, yt = make_data(args.data, 1000, args.noise, rng)  # fresh dots it never learns from: the honest test
    net = Network(args.hidden, rng)
    shape = f"2 -> {args.hidden} -> 1" if args.hidden else "2 -> 1 (a single neuron)"
    flipped = f"  ({wrong.sum()} with the wrong colour)" if args.flip else ""
    print(f"data={args.data}  dots={args.n}{flipped}  network {shape}  knobs={net.knobs()}  lr={args.lr}")
    print(f"before learning: accuracy on new dots {accuracy(net, Xt, yt):.0%}\n")

    print(f"{'step':>6}  {'loss':>7}  {'learned dots':>12}")
    every = max(1, args.steps // 10)
    for s in range(args.steps + 1):
        loss = net.step(X, y, args.lr)
        if s % every == 0:
            print(f"{s:>6}  {loss:>7.4f}  {accuracy(net, X, y):>12.0%}")

    print(f"\naccuracy on the dots it learned from: {accuracy(net, X, y):.0%}")
    print(f"accuracy on 1000 dots it never saw:  {accuracy(net, Xt, yt):.0%}")

    # Where there were no dots at all, how sure is it? (The chapter's "empty corners".)
    far = np.array([[3.0, 3.0], [-3.0, 2.5], [0.0, -4.0]])
    print("\nfar outside the square it learned on (no dots were ever there):")
    for (a, b), p in zip(far, net.forward(far)[0]):
        side = "orange" if p > 0.5 else "blue"
        print(f"  at ({a:+.0f}, {b:+.0f}) it says {side}, {max(p, 1 - p):.0%} sure")

    if args.plot:
        plot(net, X, y, args)


def plot(net: Network, X, y, args):
    try:
        import matplotlib

        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ImportError:
        print("\n--plot needs matplotlib: pip install matplotlib")
        return
    g = np.linspace(-1.2, 1.2, 240)
    gx, gy = np.meshgrid(g, g)
    p = net.forward(np.c_[gx.ravel(), gy.ravel()])[0].reshape(gx.shape)
    fig, ax = plt.subplots(figsize=(5, 5))
    ax.contourf(gx, gy, p, levels=20, cmap="RdBu_r", vmin=0, vmax=1, alpha=0.45)
    ax.contour(gx, gy, p, levels=[0.5], colors="k", linewidths=1)
    ax.scatter(*X[y == 0].T, c="#1f4f8f", s=14, label="blue")
    ax.scatter(*X[y == 1].T, c="#c2610c", s=14, marker="s", label="orange")
    ax.set_title(f"{args.data}, hidden={args.hidden}, lr={args.lr}")
    ax.set_aspect("equal")
    ax.legend(loc="lower right")
    fig.savefig("boundary.png", dpi=120, bbox_inches="tight")
    print("\nsaved boundary.png")


if __name__ == "__main__":
    main()
