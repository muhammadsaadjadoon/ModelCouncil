"""The arithmetic of councils: how similar the errors are, who can leave, and what the average is worth.

Everything follows from one matrix. G[i, j] is the average product of the errors of the members i and j.
The squared error of an average of members is then the average of their block in G.
"""

from __future__ import annotations

import numpy as np
from scipy.optimize import nnls

from .measure import score


def errors(task: str, y: np.ndarray, P: np.ndarray, scale: float = 1.0) -> np.ndarray:
    """Errors of every member, in the shape (member, row, output). `scale` is the spread of a number target."""
    if task == "number":
        return (P - y[None, :, None]) / scale
    if task == "binary":
        return P[:, :, 1:] - y[None, :, None]
    return P - np.eye(P.shape[2])[y][None]


def gram(E: np.ndarray) -> np.ndarray:
    flat = E.reshape(len(E), -1)
    return flat @ flat.T / E.shape[1]


def loss(G: np.ndarray, who: list[int] | np.ndarray) -> float:
    """Squared error of the average of these members (Brier score for outcomes)."""
    return float(G[np.ix_(who, who)].mean())


def split_loss(G: np.ndarray, who: list[int] | np.ndarray) -> dict:
    """Krogh and Vedelsby (1995): error of the council = average error of its members - their disagreement. This is exact."""
    alone, together = float(np.diag(G)[who].mean()), loss(G, who)
    return {"members": alone, "spread": alone - together, "council": together}


def correlation(V: np.ndarray) -> np.ndarray:
    flat = V.reshape(len(V), -1)
    flat = flat - flat.mean(1, keepdims=True)
    size = np.sqrt((flat**2).sum(1))
    size[size == 0] = 1
    return np.clip((flat @ flat.T) / np.outer(size, size), -1, 1)


def similarity(task: str, y: np.ndarray, P: np.ndarray, E: np.ndarray, scale: float) -> dict[str, np.ndarray]:
    out = {"errors": correlation(E), "predictions": correlation(P if task != "binary" else P[:, :, 1:])}
    m = len(P)
    if task == "number":
        out["differ"] = np.array([[np.sqrt(((P[i] - P[j]) ** 2).mean()) / scale for j in range(m)] for i in range(m)])
        return out
    said = P.argmax(2)
    wrong = (said != y).astype(float)
    out["differ"] = np.array([[(said[i] != said[j]).mean() for j in range(m)] for i in range(m)])
    out["both_wrong"] = wrong @ wrong.T / len(y)
    return out


def drop_twins(C: np.ndarray, own: np.ndarray) -> list[dict]:
    """Again and again: take the two most similar members, and send the weaker one home."""
    left, out = list(range(len(C))), []
    while len(left) > 1:
        sub = C[np.ix_(left, left)].copy()
        np.fill_diagonal(sub, -2)
        a, b = (left[k] for k in np.unravel_index(sub.argmax(), sub.shape))
        go, stay = (a, b) if own[a] > own[b] else (b, a)
        left.remove(go)
        out.append({"out": go, "twin": stay, "corr": float(C[go, stay])})
    return out


def drop_useless(G: np.ndarray) -> list[dict]:
    """Again and again: send the member home whose absence leaves the council with the smallest error."""
    left, out = list(range(len(G))), []
    while len(left) > 1:
        total, n = G[np.ix_(left, left)].sum(), len(left)
        row = G[np.ix_(left, left)].sum(1)
        after = [(total - 2 * row[k] + G[i, i]) / (n - 1) ** 2 for k, i in enumerate(left)]
        out.append({"out": left.pop(int(np.argmin(after)))})
    return out


def drop_weakest(own: np.ndarray) -> list[dict]:
    return [{"out": int(i)} for i in np.argsort(-own, kind="stable")[:-1]]


def best_weights(G: np.ndarray, who: list[int]) -> np.ndarray:
    """Weights of at least zero with the sum one that make the error as small as possible."""
    sub = G[np.ix_(who, who)] + 1e-9 * np.eye(len(who))
    root, push = np.linalg.cholesky(sub).T, 1e3 * np.sqrt(np.trace(sub) / len(who))
    w, _ = nnls(np.vstack([root, np.full(len(who), push)]), np.r_[np.zeros(len(who)), push])
    return w / w.sum()


def combine(task: str, P: np.ndarray, how: str = "average", w: np.ndarray | None = None) -> np.ndarray:
    """One prediction out of many. A vote counts heads. For numbers it is the median."""
    if how == "weights":
        return np.tensordot(w, P, 1)
    if how == "vote":
        return np.median(P, 0) if task == "number" else np.eye(P.shape[2])[P.argmax(2)].mean(0)
    return P.mean(0)


def rate(task: str, y: np.ndarray, p: np.ndarray) -> float:
    return score(task, y, p[:, 0] if task == "number" else p)


def doubt(task: str, P: np.ndarray, scale: float) -> np.ndarray:
    """How much the members disagree about every row: the typical distance from their average."""
    d = ((P - P.mean(0)) ** 2).mean(0)
    return np.sqrt(d[:, 0]) / scale if task == "number" else np.sqrt(d[:, 1]) if task == "binary" else np.sqrt(d.sum(1))


def compare(task: str, y: np.ndarray, a: np.ndarray, b: np.ndarray, rounds: int = 400) -> dict:
    """How much better b is than a, with a 95% range from redrawn rows."""
    rng, n = np.random.default_rng(0), len(y)
    draws = []
    for _ in range(rounds):
        i = rng.integers(0, n, n)
        draws.append(rate(task, y[i], b[i]) - rate(task, y[i], a[i]))
    return {"gain": rate(task, y, b) - rate(task, y, a), "low": float(np.quantile(draws, 0.025)), "high": float(np.quantile(draws, 0.975))}
