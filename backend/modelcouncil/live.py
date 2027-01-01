"""New rows: every member of the council is asked, and the rows with the most disagreement are marked."""

from __future__ import annotations

import numpy as np
import pandas as pd
from sqlalchemy.orm import Session

from . import jobs
from .db import Batch, Study
from .engine import council as co
from .engine.data import DataError, show
from .engine.members import ORDER
from .engine.study import Kept

MAX_ROWS = 50_000


def active(a: Study) -> list[int]:
    """The members in use: chosen by hand, or recommended."""
    return [ORDER.index(i) for i in (a.council or a.result["chosen"]["members"])]


def border(k: Kept, who: list[int]) -> float:
    """A row is disputed when the members disagree more than on 80% of the rows that chose them."""
    return float(np.quantile(co.doubt(k.task, k.choose_p[who].astype(float), k.scale), 0.8))


def outputs(k: Kept, who: list[int], d: pd.DataFrame) -> tuple[pd.DataFrame, np.ndarray]:
    """The prediction of the council, the chances, and how far its members are apart. Also what every member says."""
    for c in k.encoder.columns:
        if c not in d:
            raise DataError(f"The column “{c}” is missing. The file needs the same columns as the training data.")
    P = k.ask(d, who)
    p = P.mean(0)
    if k.task == "number":
        out = pd.DataFrame({"prediction": p[:, 0], "lowest member": P[:, :, 0].min(0), "highest member": P[:, :, 0].max(0)})
    else:
        out = pd.DataFrame({"prediction": [k.classes[i] for i in p.argmax(1)]})
        for i, c in enumerate(k.classes):
            if k.task != "binary" or i == 1:
                out[f"chance of {c}"] = p[:, i]
        out["members who agree"] = (P.argmax(2) == p.argmax(1)).sum(0)
    out["disputed"] = np.where(co.doubt(k.task, P, k.scale) > border(k, who), "yes", "no") if len(who) > 1 else "no"
    return out, P


def predict(db: Session, a: Study, d: pd.DataFrame, source: str, name: str) -> tuple[Batch, pd.DataFrame]:
    if not 0 < len(d) <= MAX_ROWS:
        raise DataError(f"Send between 1 and {MAX_ROWS:,} rows at a time.")
    k, _ = jobs.kept(a.id)
    who, target = active(a), a.setup["target"]
    out, P = outputs(k, who, d)
    dis = (out["disputed"] == "yes").to_numpy()
    info: dict = {"score": a.result["score"], "members": [ORDER[i] for i in who], "disputed": int(dis.sum())}
    if target in d:  # the file already holds the truth
        at = d[target].notna().to_numpy()
        y = pd.to_numeric(d.loc[at, target], errors="coerce").to_numpy(float) if k.task == "number" else d.loc[at, target].map(lambda v: k.classes.index(show(v)) if show(v) in k.classes else -1).to_numpy(int)
        fine = np.isfinite(y) if k.task == "number" else y >= 0
        if fine.sum() >= 30 and len(np.unique(y[fine])) > 1:
            y, p, rows = y[fine], P.mean(0)[at][fine], d[at][fine]
            info |= {"known": int(fine.sum()), "real": co.rate(k.task, y, p), "all": co.rate(k.task, y, k.ask(rows, list(range(len(ORDER)))).mean(0)), "alone": [co.rate(k.task, y, P[i][at][fine]) for i in range(len(who))]}
            bad = np.abs(p[:, 0] - y) if k.task == "number" else (p.argmax(1) != y).astype(float)
            seen = dis[at][fine]
            if 0 < seen.sum() < len(seen):
                info |= {"wrong_disputed": float(bad[seen].mean()), "wrong_agreed": float(bad[~seen].mean())}
    if k.task == "number":
        info |= {"mean": float(out.prediction.mean()), "low": float(out.prediction.min()), "high": float(out.prediction.max())}
    else:
        info["counts"] = {str(c): int(n) for c, n in out.prediction.value_counts().items()}
    file = jobs.new_id()
    text = d.map(lambda v: None if v is None or pd.isna(v) else str(v)[:10] if isinstance(v, pd.Timestamp) else show(round(v, 6)) if isinstance(v, float) else str(v)).astype("string")
    pd.concat([out, text.rename(columns={c: f"{c} " for c in d.columns if c in out.columns})], axis=1).to_parquet(jobs.rows_of(file), index=False)
    b = Batch(study_id=a.id, source=source, name=name[:200], file=file, rows=len(d), info=info)
    db.add(b)
    db.commit()
    return b, out


def example(db: Session, a: Study, size: int = 500) -> Batch:
    """The next rows of the test. Their true values are known."""
    _, test = jobs.kept(a.id)
    start = a.example_at % len(test)
    part = jobs.load(a.dataset_id).loc[test[start : start + size]].reset_index(drop=True)
    a.example_at = 0 if start + size >= len(test) else start + size
    return predict(db, a, part, "example", f"Test rows {start + 1:,} to {start + len(part):,}")[0]


def one(a: Study, d: pd.DataFrame) -> dict:
    """One row, and the vote of every member. Nothing is stored."""
    k, _ = jobs.kept(a.id)
    for c in k.encoder.columns:
        if c not in d:
            d[c] = None
    who = active(a)
    out, P = outputs(k, who, d)
    votes = [{"id": ORDER[i], "value": float(q[0]) if k.task == "number" else float(q[1] if k.task == "binary" else q.max()), "says": None if k.task == "number" else k.classes[int(q.argmax())]} for i, q in zip(who, P[:, 0], strict=True)]
    return {"answer": out.iloc[0].to_dict(), "votes": votes}


def trial(a: Study, who: list[int]) -> dict:
    """Any council on the test, compared with everyone and with the recommended one."""
    k, _ = jobs.kept(a.id)
    P, y = k.test_p.astype(float), k.test_y
    G = co.gram(co.errors(k.task, y, P, k.scale))
    new, best = P[who].mean(0), P[[ORDER.index(i) for i in a.result["chosen"]["members"]]].mean(0)
    return {"members": [ORDER[i] for i in who], "score": co.rate(k.task, y, new), "loss": co.loss(G, who), "split": co.split_loss(G, who), "against_all": co.compare(k.task, y, P.mean(0), new), "against_chosen": co.compare(k.task, y, best, new)}


def form(a: Study) -> list[dict]:
    e = jobs.kept(a.id)[0].encoder
    out = [{"name": c, "kind": "number", "value": float(f"{m:.6g}"), "options": []} for c, m, *_ in e.numbers]
    return out + [{"name": c, "kind": "text", "value": e.typical[c], "options": [v for v in lv if v not in ("(other)", "(missing)")]} for c, lv in e.texts]
