"""The twenty candidates. Some are very different from each other, and some are twins on purpose, as in real projects."""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from importlib import import_module
from inspect import signature

import numpy as np

FAMILIES = {"linear": "Linear", "near": "Neighbours and Bayes", "tree": "Trees and forests", "boost": "Boosting", "net": "Neural networks"}
LINEAR, NEAR, BAYES, TREE, ENS, NET = "sklearn.linear_model", "sklearn.neighbors", "sklearn.naive_bayes", "sklearn.tree", "sklearn.ensemble", "sklearn.neural_network"


@dataclass
class Spec:
    name: str
    family: str
    what: str
    home: str
    classifier: str
    regressor: str
    args: dict = field(default_factory=dict)
    splines: bool = False  # every input is turned into smooth curves first
    regressor_home: str = ""
    regressor_args: dict | None = None


def _forest(**k) -> dict:
    return {"n_estimators": 80, "random_state": 0, **k}


def _boost(**k) -> dict:
    return {"early_stopping": False, "random_state": 0, **k}


def _net(**k) -> dict:
    return {"max_iter": 25, "random_state": 0, **k}


SPECS: dict[str, Spec] = {
    "line": Spec("Linear", "linear", "A weighted sum of all inputs", LINEAR, "LogisticRegression", "Ridge", {"c": 1.0}),
    "line_firm": Spec("Linear, strong brake", "linear", "The same with small weights", LINEAR, "LogisticRegression", "Ridge", {"c": 0.01}),
    "curves": Spec("Smooth curves", "linear", "A sum of one curve for each input", LINEAR, "LogisticRegression", "Ridge", {"c": 0.1}, splines=True),
    "near_5": Spec("5 neighbours", "near", "Copies the five most similar rows", NEAR, "KNeighborsClassifier", "KNeighborsRegressor", {"n_neighbors": 5}),
    "near_30": Spec("30 neighbours", "near", "The average of 30 similar rows", NEAR, "KNeighborsClassifier", "KNeighborsRegressor", {"n_neighbors": 30}),
    "near_100": Spec("100 neighbours", "near", "The average of 100 similar rows", NEAR, "KNeighborsClassifier", "KNeighborsRegressor", {"n_neighbors": 100, "weights": "distance"}),
    "bayes": Spec("Bayes", "near", "Treats every input as independent", BAYES, "GaussianNB", "BayesianRidge", {"var_smoothing": 0.1}, regressor_home=LINEAR, regressor_args={}),
    "tree": Spec("Small tree", "tree", "One tree with six levels", TREE, "DecisionTreeClassifier", "DecisionTreeRegressor", {"max_depth": 6, "min_samples_leaf": 20, "random_state": 0}),
    "tree_deep": Spec("Deep tree", "tree", "One tree with twelve levels", TREE, "DecisionTreeClassifier", "DecisionTreeRegressor", {"max_depth": 12, "min_samples_leaf": 5, "random_state": 0}),
    "forest": Spec("Random forest", "tree", "80 deep trees on random rows", ENS, "RandomForestClassifier", "RandomForestRegressor", _forest(min_samples_leaf=2), regressor_args=_forest(min_samples_leaf=2, max_features=0.33)),
    "forest_calm": Spec("Calm forest", "tree", "80 trees with at least 15 rows in a leaf", ENS, "RandomForestClassifier", "RandomForestRegressor", _forest(min_samples_leaf=15), regressor_args=_forest(min_samples_leaf=15, max_features=0.33)),
    "extra": Spec("Extra trees", "tree", "80 trees with random borders", ENS, "ExtraTreesClassifier", "ExtraTreesRegressor", _forest(min_samples_leaf=4), regressor_args=_forest(min_samples_leaf=4, max_features=0.5)),
    "boost": Spec("Boosting", "boost", "120 trees, each corrects the last", ENS, "HistGradientBoostingClassifier", "HistGradientBoostingRegressor", _boost(max_iter=120, learning_rate=0.06, max_leaf_nodes=16)),
    "boost_twin": Spec("Boosting, half the inputs", "boost", "The same, every split sees half of the inputs", ENS, "HistGradientBoostingClassifier", "HistGradientBoostingRegressor", _boost(max_iter=120, learning_rate=0.06, max_leaf_nodes=16, max_features=0.5)),
    "boost_deep": Spec("Deep boosting", "boost", "100 large trees", ENS, "HistGradientBoostingClassifier", "HistGradientBoostingRegressor", _boost(max_iter=100, learning_rate=0.08, max_leaf_nodes=48)),
    "boost_small": Spec("Small boosting", "boost", "200 trees with four leaves", ENS, "HistGradientBoostingClassifier", "HistGradientBoostingRegressor", _boost(max_iter=200, learning_rate=0.08, max_leaf_nodes=4)),
    "net": Spec("Network", "net", "One layer with 40 cells", NET, "MLPClassifier", "MLPRegressor", _net(hidden_layer_sizes=(40,), alpha=0.01)),
    "net_twin": Spec("Network, other start", "net", "The same network, started differently", NET, "MLPClassifier", "MLPRegressor", _net(hidden_layer_sizes=(40,), alpha=0.01, random_state=7)),
    "net_wide": Spec("Deep network", "net", "Two layers, 80 and 40 cells", NET, "MLPClassifier", "MLPRegressor", _net(hidden_layer_sizes=(80, 40), alpha=0.01)),
    "net_firm": Spec("Network, strong brake", "net", "40 cells with small weights", NET, "MLPClassifier", "MLPRegressor", _net(hidden_layer_sizes=(40,), alpha=10.0)),
}
ORDER = list(SPECS)


def what_of(i: str, task: str) -> str:
    return "A sum with the most probable weights" if i == "bayes" and task == "number" else SPECS[i].what


def recipe(i: str, task: str) -> tuple[str, str, dict]:
    """Module, class and arguments of a member."""
    s, number = SPECS[i], task == "number"
    args = dict(s.regressor_args if number and s.regressor_args is not None else s.args)
    home = s.regressor_home or s.home if number else s.home
    if home == LINEAR and "c" in args:
        c = args.pop("c")
        if number:
            args["alpha"] = 1 / c
        else:
            new = "alpha" in signature(import_module(LINEAR).LogisticRegression).parameters  # since scikit-learn 1.10, alpha = 1 / C
            args |= {**({"alpha": 1 / c} if new else {"C": c}), "max_iter": 400, "tol": 1e-3}
    return home, s.regressor if number else s.classifier, args


def build(i: str, task: str):
    home, name, args = recipe(i, task)
    model = getattr(import_module(home), name)(**args)
    if SPECS[i].splines:
        from sklearn.pipeline import make_pipeline
        from sklearn.preprocessing import SplineTransformer

        return make_pipeline(SplineTransformer(n_knots=5, degree=3, include_bias=False), model)
    return model


@dataclass
class Member:
    id: str
    model: object
    task: str
    centre: float = 0.0
    spread: float = 1.0
    seconds: float = 0.0

    def read(self, Z: np.ndarray) -> np.ndarray:
        """Always two dimensions: chances for every class, or one column with the number itself."""
        if self.task == "number":
            return self.model.predict(Z).astype(float)[:, None] * self.spread + self.centre
        return self.model.predict_proba(Z).astype(float)


def train(i: str, task: str, Z: np.ndarray, y: np.ndarray) -> Member:
    start = time.perf_counter()
    centre, spread = (float(y.mean()), float(y.std()) or 1.0) if task == "number" else (0.0, 1.0)
    model = build(i, task).fit(Z, (y - centre) / spread if task == "number" else y)
    return Member(i, model, task, centre, spread, time.perf_counter() - start)
