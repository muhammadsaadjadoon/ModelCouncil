"""The arithmetic is checked against known answers, and the study against what it must find."""

import subprocess
import sys

import numpy as np
import pandas as pd
import pytest
from sklearn.metrics import brier_score_loss, mean_squared_error, roc_auc_score

from modelcouncil.engine import council as co
from modelcouncil.engine.codegen import write_script
from modelcouncil.engine.data import DataError, Encoder, read_table, split, tidy
from modelcouncil.engine.measure import auc
from modelcouncil.engine.members import ORDER, SPECS, recipe
from modelcouncil.engine.study import LEAST, crossed, run, smallest, walk


def table(n=900, seed=0):
    g = np.random.default_rng(seed)
    x, k = g.normal(size=(n, 3)), g.choice(["red", "blue", "green"], n)
    z = x[:, 0] - 0.7 * x[:, 1] + (k == "red") * 1.2
    days = pd.date_range("2024-01-01", periods=n, freq="h").strftime("%Y-%m-%d %H:%M")
    return tidy(pd.DataFrame({"day": days, "a": x[:, 0], "b": x[:, 1], "c": x[:, 2], "colour": k, "amount": 10 * z + g.normal(0, 2, n), "class": np.where(z > 1, "high", np.where(z < -0.5, "low", "middle")), "won": np.where(2 * z + g.logistic(size=n) > 1, "Yes", "No")}))


def crowd(n=4000, m=6, same=0.5, seed=0):
    """Members whose errors share a part. The correlation of two errors is `same`. The last one copies the first."""
    g = np.random.default_rng(seed)
    shared, y = g.normal(size=n), g.normal(size=n)
    P = y + np.sqrt(same) * shared + np.sqrt(1 - same) * g.normal(size=(m, n))
    P = np.vstack([P, P[:1] + 0.05 * g.normal(size=n)])
    return y, P[:, :, None]


def test_the_council_error_is_read_from_one_matrix():
    y, P = crowd()
    G = co.gram(co.errors("number", y, P))
    for who in ([0], [1, 3], list(range(7))):
        assert co.loss(G, who) == pytest.approx(mean_squared_error(y, P[who].mean(0)[:, 0]))
        q = co.split_loss(G, who)
        spread = ((P[who] - P[who].mean(0)) ** 2).mean()
        assert q["spread"] == pytest.approx(spread) and q["members"] - q["spread"] == pytest.approx(q["council"])
    t = np.r_[np.zeros(50, int), np.ones(50, int)]
    p = np.random.default_rng(1).random((3, 100))
    both = np.stack([1 - p, p], 2)
    assert co.loss(co.gram(co.errors("binary", t, both)), [0, 1, 2]) == pytest.approx(brier_score_loss(t, p.mean(0)))
    # with two classes the sum over both outputs is twice the Brier score of one
    assert co.loss(co.gram(co.errors("classes", t, both)), [0, 1, 2]) == pytest.approx(2 * brier_score_loss(t, p.mean(0)))


def test_correlation_of_errors():
    y, P = crowd(20000, same=0.5)
    C = co.similarity("number", y, P, co.errors("number", y, P), 1.0)
    assert C["errors"][0, 1] == pytest.approx(0.5, abs=0.03) and C["errors"][0, 6] > 0.99 and np.allclose(C["errors"], np.corrcoef(co.errors("number", y, P)[:, :, 0]))
    t, p = np.array([0, 0, 1, 1]), np.array([[0.1, 0.9, 0.9, 0.1], [0.1, 0.9, 0.1, 0.9]])
    both = np.stack([1 - p, p], 2)
    D = co.similarity("binary", t, both, co.errors("binary", t, both), 1.0)
    assert D["differ"][0, 1] == 0.5 and D["both_wrong"][0, 1] == 0.25 and D["both_wrong"][0, 0] == 0.5


def test_twins_and_useless_members_leave_first():
    y, P = crowd()
    P[3] += 2 * np.random.default_rng(3).normal(size=P[3].shape)  # a bad member
    E = co.errors("number", y, P)
    G = co.gram(E)
    first = co.drop_twins(co.correlation(E), np.diag(G))[0]
    assert {first["out"], first["twin"]} == {0, 6} and G[first["out"], first["out"]] >= G[first["twin"], first["twin"]]
    order = [q["out"] for q in co.drop_useless(G)]
    assert order[0] == 3 and len(order) == 6
    left = list(range(7))
    for out in order:  # every step is the best single step
        now = [i for i in left if i != out]
        assert co.loss(G, now) == pytest.approx(min(co.loss(G, [i for i in left if i != k]) for k in left))
        left = now
    assert co.drop_weakest(np.diag(G))[0]["out"] == 3
    assert [len(w) for w in walk(co.drop_useless(G), 7)] == [7, 6, 5, 4, 3, 2, 1]


def test_the_size_is_checked_on_other_rows():
    y, P = crowd(600, m=11, same=0.2, seed=4)
    E = co.errors("number", y, P)
    rule = lambda e: co.drop_useless(co.gram(e))  # noqa: E731
    rows = crossed(E, rule)
    assert rows.shape == (12, 600) and rows[0] == pytest.approx((E.mean(0) ** 2).sum(1))
    own = [co.loss(co.gram(E), w) for w in walk(rule(E), 12)]
    assert rows[1:].mean(1).mean() > np.mean(own[1:])  # the order fits its own rows better than others
    steps = np.array([[2.0] * 50, [1.0] * 50, [1.0] * 50, [3.0] * 50, [3.0] * 50])
    assert smallest(steps) == 2 and smallest(np.ones((6, 50))) == 6 - LEAST


def test_weights_and_votes():
    y, P = crowd()
    G = co.gram(co.errors("number", y, P))
    w = co.best_weights(G, list(range(7)))
    assert w.sum() == pytest.approx(1) and (w >= 0).all() and w @ G @ w <= co.loss(G, list(range(7))) + 1e-9
    assert co.combine("number", P, "weights", w)[:, 0] == pytest.approx(w @ P[:, :, 0]) and np.allclose(co.combine("number", P, "vote"), np.median(P, 0))
    p = np.array([[[0.6, 0.4]], [[0.6, 0.4]], [[0.1, 0.9]]])
    assert co.combine("binary", p, "vote")[0] == pytest.approx([2 / 3, 1 / 3]) and co.combine("binary", p)[0, 1] > 0.5
    assert co.doubt("binary", p, 1.0)[0] == pytest.approx(np.std([0.4, 0.4, 0.9]))


def test_auc_is_the_usual_one():
    g = np.random.default_rng(0)
    y, s = g.integers(0, 2, 500), np.round(g.random(500), 1)
    assert auc(y, s) == pytest.approx(roc_auc_score(y, s))


def test_members_are_what_they_say():
    assert len(ORDER) == 20 and {s.family for s in SPECS.values()} == {"linear", "near", "tree", "boost", "net"}
    for task in ("binary", "number"):
        for i in ORDER:
            home, name, args = recipe(i, task)
            assert home.startswith("sklearn.") and "c" not in args and (name.endswith("Classifier") or name in ("LogisticRegression", "GaussianNB")) == (task == "binary")


@pytest.fixture(scope="module")
def results():
    d = table(1500)
    return {t: (d, *run(d, {"target": t, "time": "day" if t == "won" else None, "leave": [c for c in ("won", "amount", "class") if c != t], "size": "quick"})) for t in ("won", "amount", "class")}


@pytest.mark.parametrize("target", ["won", "amount", "class"])
def test_a_study_from_start_to_end(results, target):
    _, r, k, test = results[target]
    who = [ORDER.index(i) for i in r["chosen"]["members"]]
    assert LEAST <= len(who) < 20 and len(r["members"]) == 20 and sum(q["in"] for q in r["members"]) == len(who)
    P, y = k.test_p.astype(float), k.test_y
    assert len(y) == r["rows"]["test"] <= len(test)
    assert r["everyone"]["score"] == pytest.approx(co.rate(r["task"], y, P.mean(0)), abs=1e-5) and r["chosen"]["score"] == pytest.approx(co.rate(r["task"], y, P[who].mean(0)), abs=1e-5)
    for name, steps in r["steps"].items():
        assert [q["size"] for q in steps] == list(range(20, 0, -1)) and steps[0]["test"] == pytest.approx(r["everyone"]["loss"])
        assert len({q["out"] for q in steps[1:]}) == 19 and ("check" in steps[0]) == (name != "weakest")
    assert r["change"]["all"]["low"] <= r["change"]["all"]["gain"] <= r["change"]["all"]["high"]
    q = r["chosen"]["split"]
    assert q["members"] - q["spread"] == pytest.approx(q["council"]) and q["council"] == pytest.approx(r["chosen"]["loss"])
    assert r["luck"][-1]["mid"] == pytest.approx(r["everyone"]["loss"]) and len(r["pairs"]) == 190 and all(x["gain"] <= 1 for x in r["pairs"])
    assert r["link"]["equal"] < 0  # among equally good members, different errors pay
    assert all(0 <= x["stay"] <= 1 + 1e-9 for x in r["members"]) and sum(x["weight"] for x in r["members"]) == pytest.approx(1)


def test_rows_are_sorted_by_disagreement(results):
    for target in ("won", "amount", "class"):
        q = results[target][1]["doubt"]
        v = [x["spread"] for x in q["bins"]]
        assert v == sorted(v) and sum(x["rows"] for x in q["bins"]) == results[target][1]["rows"]["test"] and v[3] <= q["border"] + 1e-9 <= v[4] + 1e-9


@pytest.mark.parametrize("target", ["won", "amount", "class"])
def test_the_script_runs_alone(results, target, tmp_path):
    d, r, k, _ = results[target]
    d.to_csv(tmp_path / "my data.csv", index=False)
    e = k.encoder
    (tmp_path / "council.py").write_text(write_script(r, [*r["chosen"]["members"][:2], "curves"], [n[0] for n in e.numbers], [t[0] for t in e.texts], "my data.csv"), encoding="utf-8")
    out = subprocess.run([sys.executable, "council.py", "my data.csv"], cwd=tmp_path, capture_output=True, text=True, encoding="utf-8", env={"PYTHONIOENCODING": "utf-8", "PATH": "", "SYSTEMROOT": "C:\\Windows"})
    assert out.returncode == 0, out.stderr
    lines = out.stdout.strip().splitlines()
    assert lines[-1].startswith("The council") and float(lines[-1].split()[-1]) > r["base"] + 0.1


def test_same_data_same_result(results):
    d, r, *_ = results["won"]
    again = run(d, {"target": "won", "time": "day", "leave": ["amount", "class"], "size": "quick"})[0]
    assert again["chosen"]["members"] == r["chosen"]["members"] and again["everyone"]["loss"] == pytest.approx(r["everyone"]["loss"])


def test_time_order_and_bad_tables():
    d = table(800)
    tb = split(d, "won", "day", ["amount", "class"])
    when = pd.to_datetime(d["day"]).to_numpy()[tb.order]
    assert tb.by_time and when[: tb.choose].max() <= when[tb.choose :].min()
    for raw, text in ((b"", "empty"), (b"\x00\x01" * 50, "CSV")):
        with pytest.raises(DataError, match=text):
            read_table("a.csv", raw)
    with pytest.raises(DataError):
        split(d.head(100), "won")


def test_unknown_and_missing_values_do_not_break_the_encoder():
    d = table(700)[["a", "colour"]]
    e = Encoder().fit(d)
    z = e.transform(pd.DataFrame({"a": [None, "text", 1e12], "colour": ["never seen", None, "red"]}))
    assert np.isfinite(z).all() and z.shape == (3, len(e.names))
