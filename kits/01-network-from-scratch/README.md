# Kit 1: A neural network from scratch

The network from the chapter "How a machine learns", written in plain NumPy. There's no deep-learning library, so every step of learning is in one file you can read: guess, score the guesses, nudge every knob downhill, repeat.

**You need:** Python 3.9 or newer. It runs on any laptop CPU in under a second. **Time:** about 30 minutes, including the experiments.

## Run it

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python network.py
```

No Python on this computer? Download `network.ipynb`, open [colab.research.google.com](https://colab.research.google.com), choose **File → Upload notebook**, and run the cells.

## What you should see

```text
data=ring  dots=200  network 2 -> 8 -> 1  knobs=33  lr=0.5
before learning: accuracy on new dots 49%

  step     loss  learned dots
     0   0.6975           50%
   300   0.1261          100%
   600   0.0555          100%
  ...
  3000   0.0095          100%

accuracy on the dots it learned from: 100%
accuracy on 1000 dots it never saw:  100%

far outside the square it learned on (no dots were ever there):
  at (+3, +3) it says orange, 100% sure
  at (-3, +2) it says orange, 100% sure
  at (+0, -4) it says orange, 100% sure
```

How to read it:

- **knobs=33.** The network has 33 numbers that it learns. Everything it "knows" is in those 33 numbers.
- **loss.** The error score. It starts near 0.69, the score for a coin toss, and falls as the knobs improve.
- **Accuracy on dots it never saw.** The honest test. Doing well only on the dots it learned from would mean nothing.
- **The last three lines.** The network has never seen anything outside the square, yet it is 100% sure what colour those far-away points are. Keep that in mind for later.

Your numbers can differ slightly on another computer or NumPy version. The pattern should be the same.

## Now change this

Run each one, then predict the result *before* you look.

| Try | What happens | Why |
|---|---|---|
| `python network.py --hidden 0` | Stuck at about 50%, a coin toss. Loss stays at 0.693. | One neuron can only draw a straight line, and no straight line separates a ring. |
| `python network.py --data blobs --hidden 0` | 97% with one neuron. | When a straight line is enough, one neuron is enough. |
| `python network.py --lr 40` | Loss jumps to about 8 and gets stuck at 50%. | Nudges that big overshoot so far that the neurons saturate and stop learning. |
| `python network.py --data spiral --hidden 3 --steps 6000 --lr 1` | About 75% on new dots. | Three hidden neurons can't bend the boundary enough for two interlocking arms. |
| `python network.py --data spiral --hidden 32 --steps 8000 --lr 1` | About 100%. | More neurons, more bends. |
| `python network.py --flip 0.2 --n 60 --hidden 64 --steps 20000 --lr 1` | 100% on its own dots, about 78% on new ones. | 20% of the learning dots have the wrong colour. The big network memorises the mistakes too. That is *overfitting*. |
| Same, with `--hidden 4` | About 92% on its own dots, *more* on new ones (about 81%). | The smaller network can't memorise every mistake, so it learns the real shape. |

Add `--plot` to any run to save the boundary as `boundary.png`.

## Read the code in this order

1. `Network.forward`: how a guess is made. Two multiplications and two squashing functions.
2. `Network.loss`: how a guess is scored.
3. `Network.step`: how the knobs move. The line `dz = (p - y)` is the whole idea: the error tells each knob which way to turn. The `dpre` line passes that blame back to the hidden layer. This is *backpropagation*.

## Going further

- Replace `tanh` with ReLU, `np.maximum(0, x)`, whose slope is 1 above zero and 0 below. What changes?
- Hold out 20% of the 200 dots and stop training when accuracy on them stops improving (*early stopping*). Does it fix the `--flip` run?
- **This is still open:** make the network say "I don't know" for the far-away points instead of "100% sure". Try averaging five networks trained with different `--seed` values and see where they disagree. Real systems have the same problem; see *Calibrated uncertainty* and *Robustness to distribution shift* on the open-problems map.
