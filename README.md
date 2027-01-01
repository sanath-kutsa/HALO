# HALO
Hazard-Anticipating Longitudinal Observer • caregiver dashboard prototype

Open **index.html** directly in a modern browser. No server, account or installation required. Select **Simulator → Night bed exit → Apply readings**, then **Why this score?**. Compare with the same readings in bright light. Try SOS to see an independent manual override.

## What runs locally
- Wristband proxies for pulse, tilt and SOS. The potentiometer stands in for pulse.
- Room motion, light, pressure release (bed exit), door switch and temperature. Temperature is display-only. Light under 25% represents darkness.
- Inputs emulate the two Arduino designs using the prototype's intended mappings. No serial bridge or verified firmware protocol. The graph uses illustrative history with the current pulse as its endpoint. The session log resets on reload.
- No actual alarms, emergency messages or patient data. Do not use for care decisions.

## Model
A single logistic regression replaces the proposed SGH-Net. It estimates a synthetic check-in label for the current snapshot. It cannot forecast falls. The user sets a personal pulse baseline. Features in export order are absolute pulse deviation per 10 bpm, tilt, tilt with no motion, motion in darkness, bed exit, bed exit in darkness and open door in darkness. The browser sums the intercept and weighted features, applies sigmoid and rounds to a 0–100 score. Demo thresholds are 25 and 60.

## Reproduce
With Python 3.12 and Node 20+, from the project directory run

    python -m pip install -r requirements.txt
    python train.py
    node test.cjs

Training regenerates model.js. Tests exercise the preset forms, explanations, log and chart using DOM doubles. Check rendering separately in a browser.

Seed 42 generates 20,000 independent snapshots across 100 fictional profiles. Labels are sampled from a hand-designed noisy logistic function. Group splitting reserves 20 profiles for evaluation.

| Inputs | Synthetic AUROC | Brier score |
|---|---:|---:|
| Wristband only | 0.765 | 0.142 |
| Wristband and room | 0.813 | 0.129 |

Room signals influence the generator by construction. This comparison tests pipeline behavior only. Real evaluation would require synchronized, labelled recordings, subject-disjoint validation and measurement of false alerts over time.
