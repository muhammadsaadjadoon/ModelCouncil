"""The study: train twenty candidates, measure how similar they are, let the redundant ones go, and test what changed."""

from __future__ import annotations

import os
import time
import warnings
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass

import numpy as np
import pandas as pd
from scipy.stats import spearmanr
from sklearn.exceptions import ConvergenceWarning
from threadpoolctl import threadpool_limits

from . import council as co
from .data import Encoder, split
from .measure import SCORES, guess
from .members import FAMILIES, ORDER, SPECS, Member, train, what_of

warnings.filterwarnings("ignore", category=ConvergenceWarning)  # the number of passes is fixed on purpose

SIZES = {"quick": {"rows": 3000, "test": 3000}, "normal": {"rows": 6000, "test": 5000}, "thorough": {"rows": 15000, "test": 8000}}
LUCK = 300  # random councils of every size
REDRAWS = 100  # redrawn rows, to see how stable the choice is
LEAST = 3  # fewer members are no council: nobody could outvote a mistake, or show a doubt
LOSS = {"binary": "Brier score", "classes": "Brier score", "number": "Squared error"}


@dataclass
class Kept:
    """Everything that is needed to ask the council about new rows, and to test another council."""

    encoder: Encoder
    members: list[Member]
    task: str
    classes: list[str]
    scale: float
    test_y: np.ndarray
    test_p: np.ndarray  # predictions of every member for the test, (member, row, output)
    choose_p: np.ndarray

    def ask(self, d: pd.DataFrame, who: list[int]) -> np.ndarray:
        """What each of these members says: (member, row, output)."""
        Z = self.encoder.transform(d)
        with threadpool_limits(2):
            return np.stack([self.members[i].read(Z) for i in who])


def sample(n: int, most: int, newest: bool = False) -> np.ndarray:
    """At most this many rows: the newest, or evenly spread over the part."""
    return np.arange(n) if n <= most else np.arange(n - most, n) if newest else np.unique(np.linspace(0, n - 1, most).round().astype(int))


def walk(order: list[dict], m: int) -> list[list[int]]:
    """The councils on the way from everyone down to one member."""
    left = list(range(m))
    return [left, *(left := [i for i in left if i != q["out"]] for q in order)]


def crossed(E: np.ndarray, rule: Callable[[np.ndarray], list[dict]], parts: int = 5) -> np.ndarray:
    """Squared error of every row at every size, with an order of leaving that was found without this row.

    Removing members one by one fits the luck of the rows it looks at. This shows how long it really helps.
    """
    m, n = E.shape[:2]
    part, out = np.random.default_rng(3).permutation(n) % parts, np.zeros((m, n))
    for f in range(parts):
        away = part == f
        for k, who in enumerate(walk(rule(E[:, ~away]), m)):
            out[k, away] = (E[who][:, away].mean(0) ** 2).sum(1)
    return out


def smallest(rows: np.ndarray) -> int:
    """How many may leave: the smallest council, with at least three members, that is not clearly worse than the best size.

    Clearly means: the difference of the squared errors, row by row, is larger than its standard error.
    """
    m, top = len(rows), int(np.argmin(rows.mean(1)))
    d = rows - rows[top]
    good = d.mean(1) <= d.std(1) / np.sqrt(rows.shape[1])
    return max(k for k in range(m - LEAST + 1) if good[k] or k == min(top, m - LEAST))


def run(d: pd.DataFrame, s: dict, tell: Callable[[int, str], None] = lambda p, t: None, seen: Callable[[dict], None] = lambda c: None, stop: Callable[[], bool] = lambda: False) -> tuple[dict, Kept, np.ndarray]:
    tell(1, "Splitting the rows")
    size = SIZES[s.get("size", "normal")]
    tb = split(d, s["target"], s.get("time"), s.get("leave", []))
    task, a, b = tb.task, tb.train, tb.choose
    it, iv, ie = sample(a, size["rows"], tb.by_time), a + sample(b - a, size["test"]), b + sample(len(tb.y) - b, size["test"])
    X, y, yv, yt = tb.X.iloc[it].reset_index(drop=True), tb.y[it], tb.y[iv], tb.y[ie]
    enc = Encoder().fit(X)
    notes = [*tb.notes, *(f"“{c}” is not used: {why}." for c, why in enc.dropped)]
    if len(it) < a:
        notes.append(f"The members learn from {len(it):,} of the {a:,} training rows.")
    Z, Zv, Zt = (enc.transform(q) for q in (X, tb.X.iloc[iv], tb.X.iloc[ie]))
    scale, m = float(y.std()) or 1.0 if task == "number" else 1.0, len(ORDER)

    def one(k: int) -> tuple[Member, np.ndarray, np.ndarray, float]:
        if stop():
            raise InterruptedError
        with threadpool_limits(1):
            q = train(ORDER[k], task, Z, y)
            pv = q.read(Zv)
            start = time.perf_counter()
            pt = q.read(Zt)
            return q, pv, pt, (time.perf_counter() - start) / len(Zt) * 1e6

    done: list = [None] * m
    tell(3, "Training the members")
    with ThreadPoolExecutor(max(1, min(8, os.cpu_count() or 1))) as pool:
        # the slow ones do not wait until the end
        todo = {pool.submit(one, k): k for k in sorted(range(m), key=lambda k: SPECS[ORDER[k]].family not in ("boost", "net"))}
        try:
            for n, f in enumerate(as_completed(todo), 1):
                k = todo[f]
                done[k] = f.result()
                so_far = np.mean([q[1] for q in done if q], 0)
                seen({"id": ORDER[k], "alone": co.rate(task, yv, done[k][1]), "council": co.rate(task, yv, so_far), "size": n, "seconds": done[k][0].seconds})
                tell(3 + round(82 * n / m), "Training the members")
        except BaseException:
            for f in todo:
                f.cancel()
            raise
    if stop():
        raise InterruptedError

    tell(87, "Comparing the members")
    Pv, Pt = np.stack([q[1] for q in done]), np.stack([q[2] for q in done])
    Ev, Et = co.errors(task, yv, Pv, scale), co.errors(task, yt, Pt, scale)
    Gv, Gt = co.gram(Ev), co.gram(Et)
    own = np.diag(Gv)
    alike = co.similarity(task, yv, Pv, Ev, scale)

    # Who leaves, in which order. Everything here is decided on the 15%, and only reported on the test.
    tell(90, "Removing redundant members")
    orders = {"twins": co.drop_twins(alike["errors"], own), "value": co.drop_useless(Gv), "weakest": co.drop_weakest(own)}
    paths, steps = {}, {}
    for name, order in orders.items():
        path = paths[name] = walk(order, m)
        steps[name] = [
            {"size": len(w), "choose": co.loss(Gv, w), "test": co.loss(Gt, w), "score": co.rate(task, yt, Pt[w].mean(0)), **({"out": ORDER[order[k - 1]["out"]], **({"twin": ORDER[order[k - 1]["twin"]], "corr": order[k - 1]["corr"]} if "twin" in order[k - 1] else {})} if k else {})}
            for k, w in enumerate(path)
        ]  # fmt: skip
    rng, luck = np.random.default_rng(0), []
    for k in range(1, m + 1):
        draws = [rng.choice(m, k, replace=False) for _ in range(LUCK if k < m else 1)]
        ls = [co.loss(Gt, w) for w in draws]
        luck.append({"size": k, "mid": float(np.mean(ls)), "low": float(np.quantile(ls, 0.05)), "high": float(np.quantile(ls, 0.95)), "score": float(np.mean([co.rate(task, yt, Pt[w].mean(0)) for w in draws[:60]]))})
    rules = {"twins": lambda e: co.drop_twins(co.correlation(e), np.diag(co.gram(e))), "value": lambda e: co.drop_useless(co.gram(e))}
    check = {name: crossed(Ev, rule) for name, rule in rules.items()}
    for name, v in check.items():
        for q, c in zip(steps[name], v.mean(1), strict=True):
            q["check"] = float(c)
    gone = {name: smallest(v) for name, v in check.items()}
    found = {name: paths[name][gone[name]] for name in gone}
    ends = {name: check[name][gone[name]] for name in gone}
    top = min(ends, key=lambda q: ends[q].mean())
    gap = {name: v - ends[top] for name, v in ends.items()}
    method = min((q for q in gap if gap[q].mean() <= gap[q].std() / np.sqrt(len(yv))), key=lambda q: (len(found[q]), ends[q].mean()))  # the shorter of two equally good lists
    chosen, everyone, star = found[method], list(range(m)), int(np.argmin(own))

    # Would other rows have chosen the same members?
    stay = np.zeros(m)
    for _ in range(REDRAWS):
        i = rng.integers(0, len(yv), len(yv))
        order = [q["out"] for q in co.drop_useless(co.gram(Ev[:, i]))]
        stay[[k for k in range(m) if k not in order[: m - len(chosen)]]] += 1 / REDRAWS

    # What changed, on rows that nobody has seen
    tell(94, "Testing the smaller council")
    weights = {"all": co.best_weights(Gv, everyone), "chosen": co.best_weights(Gv, chosen)}
    groups = {"all": everyone, "chosen": chosen}
    ways = {g: {h: {"score": co.rate(task, yt, p), "loss": _loss(task, yt, p, scale)} for h in ("average", "weights", "vote") for p in [co.combine(task, Pt[w], h, weights[g])]} for g, w in groups.items()}
    p_all, p_new, p_star = Pt.mean(0), Pt[chosen].mean(0), Pt[star]
    change = {"all": co.compare(task, yt, p_all, p_new), "star": co.compare(task, yt, p_star, p_new), "all_star": co.compare(task, yt, p_star, p_all)}
    ms = [q[3] for q in done]

    # Does difference pay? Every pair of members as a council of two.
    pairs = []
    for i in range(m):
        for j in range(i + 1, m):
            pairs.append({"a": ORDER[i], "b": ORDER[j], "corr": float(alike["errors"][i, j]), "gain": float(min(Gt[i, i], Gt[j, j]) - co.loss(Gt, [i, j])), "apart": float(abs(Gt[i, i] - Gt[j, j]))})
    near = [q for q in pairs if q["apart"] <= np.median([q["apart"] for q in pairs])]
    link = {"all": _rank([q["corr"] for q in pairs], [q["gain"] for q in pairs]), "equal": _rank([q["corr"] for q in near], [q["gain"] for q in near])}

    total = co.loss(Gt, everyone)
    members = []
    for i, k in enumerate(ORDER):
        twin = max((j for j in range(m) if j != i), key=lambda j: alike["errors"][i, j])
        members.append({
            "id": k, "name": SPECS[k].name, "family": SPECS[k].family, "what": what_of(k, task), "score": co.rate(task, yt, Pt[i]), "loss": float(Gt[i, i]), "choose": float(own[i]),
            "needed": co.loss(Gt, [j for j in everyone if j != i]) - total, "twin": ORDER[twin], "twin_corr": float(alike["errors"][i, twin]), "average_corr": float((alike["errors"][i].sum() - 1) / (m - 1)),
            "in": i in chosen, "stay": float(stay[i]), "weight": float(weights["all"][i]), "weight_chosen": float(weights["chosen"][chosen.index(i)]) if i in chosen else 0.0, "seconds": done[i][0].seconds, "ms": ms[i],
        })  # fmt: skip
    notes += [f"{q['name']} is no better than a guess alone." for q in members if q["score"] <= guess(task, yt) + 1e-9]
    result = {
        "target": s["target"], "task": task, "classes": tb.classes, "score": SCORES[task][0], "loss": LOSS[task], "base": guess(task, yt), "base_loss": _loss(task, yt, np.repeat(np.full((1, 1), y.mean()) if task == "number" else np.bincount(y, minlength=len(tb.classes))[None] / len(y), len(yt), 0), scale),
        "time": s.get("time") if tb.by_time else None, "by_time": tb.by_time, "rows": {"train": len(it), "choose": len(iv), "test": len(ie), "all": len(d)}, "families": FAMILIES,
        "members": members, "alike": {k: np.round(v, 5).tolist() for k, v in alike.items()}, "gram": Gv.tolist(), "steps": steps, "luck": luck, "found": {k: [ORDER[i] for i in v] for k, v in found.items()},
        "chosen": {"method": method, "members": [ORDER[i] for i in chosen], "score": change["all"]["gain"] + co.rate(task, yt, p_all), "loss": co.loss(Gt, chosen), "ms": float(sum(ms[i] for i in chosen)), "split": co.split_loss(Gt, chosen), "corr": _pairs(alike["errors"], chosen)},
        "everyone": {"score": co.rate(task, yt, p_all), "loss": total, "ms": float(sum(ms)), "split": co.split_loss(Gt, everyone), "corr": _pairs(alike["errors"], everyone)},
        "star": {"id": ORDER[star], "score": co.rate(task, yt, p_star), "loss": float(Gt[star, star])},
        "ways": ways, "change": change, "pairs": pairs, "link": link, "doubt": _doubt(task, yt, Pt[chosen], scale), "notes": notes,
    }  # fmt: skip
    return result, Kept(enc, [q[0] for q in done], task, tb.classes, scale, yt, Pt.astype(np.float32), Pv.astype(np.float32)), tb.order[b:]


def _loss(task: str, y: np.ndarray, p: np.ndarray, scale: float) -> float:
    return float((co.errors(task, y, p[None], scale)[0] ** 2).sum(1).mean())


def _rank(a: list[float], b: list[float]) -> float:
    r = float(spearmanr(a, b).statistic) if len(a) > 2 else 0.0
    return r if np.isfinite(r) else 0.0


def _pairs(C: np.ndarray, who: list[int]) -> float | None:
    """The average similarity of two members."""
    n = len(who)
    return float((C[np.ix_(who, who)].sum() - n) / (n * (n - 1))) if n > 1 else None


def _doubt(task: str, y: np.ndarray, P: np.ndarray, scale: float, parts: int = 5) -> dict | None:
    """Are the rows with the most disagreement really the difficult ones?"""
    if len(P) < 2:
        return None
    v, p = co.doubt(task, P, scale), P.mean(0)
    wrong = np.abs(p[:, 0] - y) if task == "number" else (p.argmax(1) != y).astype(float)
    brier = (co.errors(task, y, p[None], scale)[0] ** 2).sum(1)
    bins = [{"spread": float(v[i].mean()), "wrong": float(wrong[i].mean()), "loss": float(brier[i].mean()), "rows": len(i)} for i in np.array_split(np.argsort(v, kind="stable"), parts)]
    return {"bins": bins, "link": _rank(v.tolist(), brier.tolist()), "border": float(np.quantile(v, 0.8))}
