"""Runs a study on every sample and saves the numbers of docs/REPORT.md. This takes about a minute on two cores.

cd backend && python ../scripts/make_results.py
"""

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

import pandas as pd

from modelcouncil.engine.data import tidy
from modelcouncil.engine.study import run

TASKS = {"houses": {"target": "price_thousand"}, "deposits": {"target": "subscribed"}, "refunds": {"target": "money_back", "time": "received"}}

if __name__ == "__main__":
    out = {}
    for name, task in TASKS.items():
        for size in ("normal", "thorough"):
            start = time.time()
            r = run(tidy(pd.read_parquet(ROOT / "backend" / "samples" / f"{name}.parquet")), {**task, "size": size})[0]
            if (name, size) == ("deposits", "normal"):
                (ROOT / "frontend" / "src" / "test").mkdir(parents=True, exist_ok=True)
                (ROOT / "frontend" / "src" / "test" / "study.json").write_text(json.dumps(r, separators=(",", ":")), encoding="utf-8")
            out[f"{name}-{size}"] = r
            print(name, size, r["chosen"]["method"], len(r["chosen"]["members"]), r["change"]["all"], f"{time.time() - start:.0f} s", flush=True)
    (ROOT / "docs" / "results.json").write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")
