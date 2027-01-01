"""Fit a transparent classifier to simulated check-in events."""
import json
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score, brier_score_loss
from sklearn.model_selection import GroupShuffleSplit

rng = np.random.default_rng(42)
person = np.repeat(np.arange(100), 200)
baseline = rng.integers(60, 86, 100)[person]
pulse = baseline + rng.normal(0, 18, len(person))
tilt, motion, dark, exit_bed, door = rng.binomial(
    1, [.14, .55, .35, .12, .08], (len(person), 5)).T
X = np.column_stack([abs(pulse-baseline)/10, tilt, tilt*(1-motion),
                     dark*motion, exit_bed, exit_bed*dark, door*dark])
# Artificial labels only. Coefficients are scenario assumptions.
logits = -3.2 + X @ [.66, 1.9, 1.8, .8, .85, 1.6, .9] + rng.normal(0,.5,len(X))
y = rng.binomial(1, 1/(1+np.exp(-logits)))
train, test = next(GroupShuffleSplit(n_splits=1, test_size=.2, random_state=42)
                   .split(X, y, person))
assert not set(person[train]) & set(person[test])
for name, cols in [('Band', 3), ('Combined', 7)]:
    model = LogisticRegression().fit(X[train,:cols], y[train])
    p = model.predict_proba(X[test,:cols])[:,1]
    print(name, 'Synthetic AUROC', round(roc_auc_score(y[test],p),3),
          'Brier', round(brier_score_loss(y[test],p),3))
params = dict(bias=model.intercept_[0], weights=model.coef_[0].tolist())
Path(__file__).with_name('model.js').write_text('const model = '+json.dumps(params)+';\n')
