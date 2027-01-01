"""Simulate five future minutes, evaluate unseen profiles and export a small browser model."""
from pathlib import Path
import json
import numpy as np
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score, brier_score_loss, average_precision_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.metrics import accuracy_score, recall_score
from sklearn.model_selection import GroupKFold


def simulate(seed=42):
    rng = np.random.default_rng(seed)
    group = np.repeat(np.arange(200), 200)
    n = len(group)
    baseline = rng.integers(60, 86, 200)[group]
    sensitivity = rng.uniform(.65, 1.35, 200)[group]
    pulse = baseline + rng.normal(0, 18, n)
    tilt, motion, dark, exit_bed, door = rng.binomial(
        1, [.18, .55, .35, .15, .12], (n, 5)).T.astype(bool)
    deviation = abs(pulse - baseline)
    x = np.column_stack([deviation, tilt, motion, dark, exit_bed, door])
    # Toy stochastic process. Only initial observations are available at inference.
    event = np.zeros(n, dtype=bool)
    for _ in range(5):
        rate = (.007 + .09 * (deviation / 30).clip(0, 1)**2 +
                tilt * (.10 + .22 * ~motion) + .024 * exit_bed +
                dark * (.05 * motion + .20 * exit_bed + .09 * door))
        event |= rng.random(n) < np.minimum(.90, sensitivity * rate)
        tilt &= rng.random(n) < .77
        exit_bed &= rng.random(n) < .65
        motion ^= rng.random(n) < .16
        deviation = abs(.83 * deviation + rng.normal(0, 4, n))
    return x, event, group


def tree_data(tree, node=0):
    if tree.children_left[node] == -1:
        return round(float(tree.value[node, 0, 0]), 8)
    return [int(tree.feature[node]), float(tree.threshold[node]),
            tree_data(tree, tree.children_left[node]),
            tree_data(tree, tree.children_right[node])]




def features(x):
    """Scale pulse, add a bend in its curve and all pairwise interactions."""
    z = x.copy()
    z[:, 0] = np.minimum(z[:, 0]/30, 1.4)
    return np.column_stack([z, np.maximum(z[:, 0]-.35, 0),
                            np.maximum(z[:, 0]-1, 0)] +
                           [z[:, i]*z[:, j] for i in range(6) for j in range(i+1, 6)])


def fit(x, y):
    trees = GradientBoostingClassifier(n_estimators=54, learning_rate=.09,
                                       max_depth=3, min_samples_leaf=80, random_state=42)
    linear = LogisticRegression(C=.5, max_iter=500, tol=1e-7)
    return trees.fit(x, y), linear.fit(features(x), y)


def outputs(models, x):
    a, b = models
    return a.predict_proba(x)[:, 1], b.predict_proba(features(x))[:, 1]


def report(y, p):
    return dict(accuracy=accuracy_score(y, p >= .5), auc=roc_auc_score(y, p),
                ap=average_precision_score(y, p), brier=brier_score_loss(y, p),
                alertRecall=recall_score(y, p >= .595))


if __name__ == '__main__':
    x, y, group = simulate()
    train, test = next(GroupShuffleSplit(n_splits=1, test_size=.2, random_state=42)
                       .split(x, y, group))
    assert not set(group[train]) & set(group[test])
    a, b = np.zeros(len(train)), np.zeros(len(train))
    for tr, val in GroupKFold(4).split(x[train], y[train], group[train]):
        a[val], b[val] = outputs(fit(x[train[tr]], y[train[tr]]), x[train[val]])
    candidates = [0, .25, .5, .75, 1]
    scores = {w:report(y[train], a*(1-w)+b*w) for w in candidates}
    print('CV', scores, flush=True)
    weight = min(candidates, key=lambda w:scores[w]['brier'])
    models = fit(x[train], y[train])
    a, b = outputs(models, x[test])
    p = a*(1-weight)+b*weight
    metrics = {'Original':report(y[test], a), 'Updated':report(y[test], p)}
    print(weight, metrics, 'prevalence', y[test].mean())
    clf, linear = models
    prior = y[train].mean()
    data = dict(bias=float(np.log(prior/(1-prior))), rate=clf.learning_rate,
                trees=[tree_data(t.tree_) for t in clf.estimators_[:, 0]],
                metrics=metrics, weight=weight, intercept=linear.intercept_[0],
                coef=linear.coef_[0].tolist())
    Path(__file__).with_name('model.js').write_text('const model = '+json.dumps(data)+';\n')
    rows = np.arange(0, len(test), 125)
    fixture = list(zip(x[test[rows]].tolist(), p[rows].tolist()))
    Path(__file__).with_name('parity.json').write_text(json.dumps(fixture))
