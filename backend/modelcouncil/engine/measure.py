"""How good predictions are."""

from __future__ import annotations

import numpy as np

SCORES = {"binary": ("AUC", "Log loss"), "classes": ("Accuracy", "Log loss"), "number": ("R²", "RMSE")}


def auc(y: np.ndarray, s: np.ndarray) -> float:
    """Chance that a case with the event gets a higher score than one without."""
    _, i, c = np.unique(s, return_inverse=True, return_counts=True)
    rank = (np.cumsum(c) - (c - 1) / 2)[i]
    a = int(y.sum())
    b = len(y) - a
    return float((rank[y == 1].sum() - a * (a + 1) / 2) / (a * b)) if a and b else 0.5


def score(task: str, y: np.ndarray, p: np.ndarray) -> float:
    """Higher is better: AUC for two outcomes, accuracy for classes, R² for numbers."""
    if task == "binary":
        return auc(y, p[:, 1])
    if task == "classes":
        return float((p.argmax(1) == y).mean())
    return 1 - float(((y - p) ** 2).mean() / max(1e-12, y.var()))


def loss(task: str, y: np.ndarray, p: np.ndarray) -> float:
    """Lower is better: log loss, or the typical error of a number."""
    if task == "number":
        return float(((y - p) ** 2).mean() ** 0.5)
    return float(-np.log(np.clip(p[np.arange(len(y)), y], 1e-7, 1)).mean())


def guess(task: str, y: np.ndarray) -> float:
    """The score of somebody who knows nothing about the single case."""
    return 0.5 if task == "binary" else float(np.bincount(y).max() / len(y)) if task == "classes" else 0.0
