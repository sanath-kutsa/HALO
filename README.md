# HALO | Hazard-Anticipating Longitudinal Observer

HALO is an interactive student project about elderly care. It explores a practical question. If a wristband shows unusual movement, how might information from the room change a caregiver’s decision to check in?

The web app combines fictional wristband and room readings into a five-minute check-in score. You can change individual signals, inspect both models, and rehearse an alert response. The interface runs locally using HTML, CSS and JavaScript. Python and scikit-learn are needed only for training.

> Educational simulation only. HALO has no live hardware connection, verified fall detector, clinical validation or emergency messaging. Never rely on it for supervision or medical decisions.

## Quick start

Clone or download the repository. Open **index.html** directly or use VS Code Live Server. Enter a nickname to start. No account, cloud API, database or build step is required.

For a local HTTP preview from the repository root, run

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [the local dashboard](http://127.0.0.1:8000/).

### Two-minute walkthrough

1. Open **Simulator → Night bed exit → Run prediction**. The sample score is 61. Acknowledge the check-in with **I’m OK**.
2. Reopen Simulator and toggle the night-light. Run again to isolate the effect of lighting. Compare the current and previous results under **Why this score?**.
3. Open **Model insights**. Inspect the two component estimates, their weights and the one-reading changes. These comparisons describe model behavior, not causal effects.
4. Run **Simulated fall** or **SOS button**. Both start a 20-second demo timer independently of the score. Let the timer expire to see the local activity log. No messages leave the browser.

## Hardware concept and data flow

The simulator represents the intended signals of two Arduino-style Tinkercad designs. Inputs are entered manually. The repository contains the dashboard and ML pipeline, without firmware, pairing or a serial bridge.

| Source | Input | How HALO uses it |
|---|---|---|
| Wristband | Pulse dial and chosen baseline | Absolute difference in beats per minute |
| Wristband | Tilt switch | Binary wrist orientation signal |
| Wristband | SOS button | Manual alert independent of the score |
| Room monitor | PIR sensor | Motion or stillness |
| Room monitor | Light sensor | Dim when light is below 25% |
| Room monitor | Pressure release | Simulated bed exit |
| Room monitor | Door switch | Open or closed |
| Room monitor | Temperature | Display only |
| Simulator | Fall event | Explicit test input for the alert workflow |

Training generates model parameters offline. The browser loads those parameters, reads the simulator form, computes six inputs, runs both classifiers and displays the blended score. Changing one reading recalculates its derived features. The browser keeps the activity log in memory.

## Application structure

All 16 views use hash navigation. Browser Back and Forward work without server-side routing.

| Views | Purpose |
|---|---|
| Overview, Stability forecast, Model insights | Current score, contributing readings, alternative scenarios and performance |
| Safety wristband, Room monitor, Heart rate | Sensor details and an illustrative pulse trace ending at the selected reading |
| Rhythm ring, Home hotspots | Compare a sample day with a usual day. Filter fictional near-fall counts by room, time and light |
| Simulator, Activity log | Run five presets or edit individual readings. Review session events |
| Fall alert, Elder mode | Countdown and large acknowledgment control |
| About, Terms & conditions, Disclaimer, Copyright | Project background, methods, usage and limitations |

The ring, map and historical pulse points are separate illustrations. They do not train the model or measure actual behavior. The greeting follows the device clock. The name is stored in tab session storage when available. Sign-out resets the demo and removes the name. Reloading clears readings and the log. The light or dark theme is kept in local storage. Demo sign-in provides no identity verification.

## Machine learning

### Target and data

The simulator generates 40,000 episodes across 200 artificial profiles using seed 42. Each profile has a typical pulse and a hidden sensitivity. For each episode, the generator evolves pulse deviation, wrist tilt, movement and bed-exit state over five one-minute steps. The label is positive if at least one simulated check-in occurs during that window. Only the initial readings are available to the classifiers. Future states, profile IDs and hidden sensitivity are excluded.

### Why two models?

- **Logistic regression** uses 23 terms. Six readings, two bends in the pulse response and 15 pairwise products let a signal have different effects in different settings. For example, a bed exit in dim light can have a different effect from the same exit in a bright room.
- **Gradient boosting** retains the original 54 trees of maximum depth three. Each tree corrects part of the previous ensemble’s prediction error using the six original readings.
- **Weighted ensemble** combines the two probabilities before rounding. Four-fold cross-validation keeps profiles separate within the training set. Among logistic weights of 0%, 25%, 50%, 75% and 100%, the lowest out-of-fold Brier score selected 75%. The Brier score measures mean squared probability error.

```text
score = round(100 × (0.75 × logistic probability + 0.25 × boosted-tree probability))
```

The UI labels 0–24 as normal activity, 25–59 as increased attention and 60–100 as check-in recommended. A manual SOS or simulated fall can independently activate the timer. The score is not a measured probability of falling.

### Evaluation

The same profile split as the original model reserves 160 profiles for training and 40 for testing. Of the 8,000 test episodes, 2,129 have a simulated event. Test profiles were excluded from weight selection. This is a reused synthetic benchmark, not an independent real-world study.

| Metric | Original trees | Updated blend |
|---|---:|---:|
| Accuracy at probability ≥ 0.50 | 78.35% | 78.41% |
| AUROC | 0.7953 | 0.7957 |
| Average precision | 0.5821 | 0.5856 |
| Brier score (lower is better) | 0.15137 | 0.15124 |
| Recall at displayed score ≥ 60 | 27.29% | 24.52% |

The blend classified 6,273 cases correctly versus 6,268 for the original. That small gain may reflect sampling variation. At the app’s stricter alert threshold, the blend catches fewer simulated events. Both models miss most positive episodes at that threshold. Recall here measures model-triggered alerts only, excluding explicit fall and SOS overrides.

## Repository layout

| File | Responsibility |
|---|---|
| [index.html](index.html) | Page shell, logo, navigation, footer and script order |
| [style.css](style.css) | Responsive themes, animations and reduced-motion preferences |
| [dusk.svg](dusk.svg) | Landscape artwork |
| [app.js](app.js) | Views, demo session, sensor controls, explanations and alert lifecycle |
| [engine.js](engine.js) | Feature construction, browser inference, alternative readings and greetings |
| [train.py](train.py) | Data generator, group splits, blend selection, benchmark and export |
| [model.js](model.js) | Generated coefficients, trees, weights and test metrics |
| [requirements.txt](requirements.txt) | Pinned Python dependencies |
| [parity.json](parity.json) | Generated reference predictions from Python |
| [test.cjs](test.cjs) | Node regression tests using DOM doubles |
| [README.md](README.md) | Setup, design, evaluation and project structure |

## Reproduce and test

Use Python 3.12 and Node.js 20 or later from the repository root. On Windows PowerShell, run

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe train.py
node test.cjs
```

On Linux or macOS replace the Python executable path with `.venv/bin/python`. To test the committed model without retraining, run only `node test.cjs`.

Training overwrites model.js and parity.json. Keep the feature order synchronized between Python and JavaScript. Tests cover 64 Python reference predictions, 160 input combinations, both themes, navigation, sign-in, presets, acknowledgments and data views. DOM doubles do not verify rendered layouts.

## Next validation steps

Collect consented, time-aligned recordings with independently labeled outcomes. Evaluate on unseen people and homes, report false alerts per day and missed events, and choose alert thresholds on validation data before any real-world evaluation.
