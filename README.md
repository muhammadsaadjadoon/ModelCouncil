<p align="center"><img src="frontend/public/logo.svg" width="92" alt=""></p>

<h1 align="center">ModelCouncil</h1>

<p align="center">A web app that finds the models in an ensemble that only repeat the others, sends them home, and tests what changes.</p>

<p align="center">
<a href="https://github.com/muhammadsaadjadoon/ModelCouncil/actions/workflows/ci.yml"><img src="https://github.com/muhammadsaadjadoon/ModelCouncil/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
<img src="https://img.shields.io/badge/Python-3.11%2B-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python">
<img src="https://img.shields.io/badge/FastAPI-Backend-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI">
<img src="https://img.shields.io/badge/scikit--learn-ML-F7931E?style=flat-square&logo=scikitlearn&logoColor=white" alt="scikit-learn">
<img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=111" alt="React">
<img src="https://img.shields.io/badge/TypeScript-Web%20app-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
</p>

![ModelCouncil: who in your ensemble only repeats the others](docs/screenshots/readme-feature.png)

An ensemble is the average of several models. It helps only when the models make different mistakes. ModelCouncil trains 20 models from five families on your table, compares the errors of all 190 pairs, removes the redundant ones step by step, and compares the small council with everyone and with the best single model on rows that nobody has seen.

## What came out

Three real data sets, each with two amounts of training rows:

| Data | Training rows | Members that stay | Everyone (20) | The council | Change (95% range) |  | Speed |
|---|---:|---:|---:|---:|---:|---|---:|
| House prices | 6,000 | 3 of 20 | 0.759 | **0.807** | +0.048 (+0.043 to +0.054) | better | 4.3× |
| House prices | 12,384 | 3 of 20 | 0.774 | **0.823** | +0.049 (+0.044 to +0.053) | better | 5.6× |
| Refunds | 6,000 | 6 of 20 | 0.767 | **0.766** | -0.001 (-0.005 to +0.002) | could be luck | 2.8× |
| Refunds | 14,400 | 7 of 20 | 0.782 | **0.783** | +0.002 (-0.002 to +0.005) | could be luck | 3.0× |
| Deposits | 6,000 | 7 of 20 | 0.791 | **0.789** | -0.002 (-0.006 to +0.003) | could be luck | 6.5× |
| Deposits | 9,600 | 3 of 20 | 0.796 | **0.803** | +0.006 (+0.001 to +0.012) | better | 11.2× |

The measure is R² for the house prices and AUC for the other two.

- **3 to 7 of 20 members are enough.** The small council was clearly better in 3 of 6 studies, clearly worse in 0, and 3 to 11 times as fast.
- **Similar errors alone are a bad reason to leave.** When the more similar member always leaves, good members go and bad ones stay, because bad ones are so different. For the house prices with 10 members left, this gives 0.769. Removing the least useful member first gives 0.793.
- **Different errors pay, but only among equals.** For pairs of similar quality, the rank correlation between similarity and gain is -0.64, -0.69 and -0.59. Over all pairs the rule disappears.
- **A council is not always needed.** Against its best single member, it was clearly better in 1 of 6 studies and clearly worse in 1. In the other 4, the difference could be luck.
- **The council knows when it is unsure.** On the refunds, it decides wrongly in 1.4% of the cases where the members agree most, and in 25.9% where they disagree most.

All results are in [docs/REPORT.md](docs/REPORT.md).

## Start

You need Python 3.11 or newer. The web part is already built, so Node.js is not needed.

**Windows:** double-click `start_windows.bat`.

**Any system:**

```bash
git clone https://github.com/muhammadsaadjadoon/ModelCouncil.git
cd ModelCouncil
python run.py
```

The first start installs the Python packages and takes a few minutes. Then the app opens at http://localhost:8000. You can look around as a guest.

In VS Code, open the folder and press `Ctrl+Shift+B`.

## Tour

### Sign in

![5 of 20 are enough](docs/screenshots/readme-signin.png)

**Find out which models of an ensemble only repeat each other.** Or continue as a guest.

### Home

![Who in your ensemble only repeats the others](docs/screenshots/readme-home.png)

**20 members to start with.** ModelCouncil trains them, compares their errors, and sends the redundant ones home.

### The members take their seats

![Training the members, the average grows](docs/screenshots/readme-progress.png)

**You can leave this page.** The average grows as each member joins.

### Result

![3 of 20 members are enough](docs/screenshots/readme-result.png)

**Without the other 17, AUC is 1.000, the same as before.** New rows are scored 36 times as fast.

### Similarity

![Correlation of the errors of every pair](docs/screenshots/readme-similarity.png)

**1 means two members are always wrong in the same way.** As a pair, they are worth as much as one of them.

### Removal

![Twins first, the weaker one leaves](docs/screenshots/readme-removal.png)

**Who left, in this order, and why.** Move the slider and watch the council shrink.

### Predictions

![New rows, answered by a council](docs/screenshots/readme-predictions.png)

**Ask a council.** Disputed rows are marked, so you know where the members disagree.

### Jury lab

![When does a majority know more](docs/screenshots/readme-jury.png)

**More of the same kind stop helping.** Different members would.

### Guide

![How a study works, and two reasons to leave](docs/screenshots/readme-guide.png)

**Split, train, compare, remove, test.** Every word explained in plain language.

## The app

| | |
|---|---|
| ![Members](docs/screenshots/02-members.png) **Members.** All 20 with their quality, their closest twin, and what the others would lose without them. | ![Similarity](docs/screenshots/03-similarity.png) **Similarity.** The errors of every pair. |
| ![Removal](docs/screenshots/04-removal.png) **Removal.** Move the slider and watch who leaves. | ![Performance change](docs/screenshots/05-change.png) **Performance change.** Before and after, with ranges. |
| ![Does difference pay?](docs/screenshots/06-difference.png) **Does difference pay?** All 190 pairs as small councils. | ![Your council](docs/screenshots/07-council.png) **Your council.** Give and take seats yourself. |
| ![Predictions](docs/screenshots/08-predictions.png) **Ask the council.** New rows, with a mark on the disputed ones. | ![Jury lab](docs/screenshots/09-jury.png) **Jury lab.** Why more members stop helping. |
| ![Home](docs/screenshots/10-home.png) **Home.** | ![Dark](docs/screenshots/11-dark.png) **Dark colours.** |

Also inside: a live page while the members are trained, a [report](docs/screenshots/12-report.png) to print, a Python script that trains the council without ModelCouncil, an API, search with `Ctrl+K`, notifications, and profiles.

## Use your own data

CSV, Excel or Parquet, up to 100 MB, with at least 600 rows. The target can be a number, two outcomes, or up to 12 classes. With a time column, the newest quarter of the rows is the test. Most studies take less than a minute.

## API

Create a key under Account, then:

```python
import requests

r = requests.post(
    "http://localhost:8000/api/v1/studies/STUDY_ID/predict",
    headers={"Authorization": "Bearer YOUR_KEY"},
    json={"rows": [{"column": "value"}]},
).json()
for row in r["results"]:
    print(row["prediction"], row["disputed"])
```

## Folders

```text
backend/modelcouncil/
├── engine/
│   ├── members.py   the 20 members and their settings
│   ├── council.py   similarity, orders of leaving, disagreement, weights
│   ├── study.py     the whole experiment
│   ├── measure.py   AUC, accuracy, R²
│   ├── data.py      reads and splits tables
│   └── codegen.py   the Python script to download
├── live.py          the council answers new rows
├── api.py           accounts, studies, public API
└── jobs.py          runs studies in the background
backend/samples/     three real data sets (see data/README.md)
frontend/src/        React and TypeScript, charts drawn by hand
scripts/             builds the samples and the numbers of the report
```

```bash
cd backend  && pip install -r requirements-dev.txt && python -m pytest   # 28 tests
cd frontend && npm ci && npm test                                        # 11 tests
python run.py --build                                                    # after changes in frontend/src
```

## Limits

- The 20 members are fixed. Models that you have trained yourself cannot be loaded.
- At least three members stay, even when one would be enough. The app says so when the best single member is as good.
- Members learn from at most 15,000 rows, so that a study ends quickly.
- Speed is measured on your computer and differs a little in every run.

## Author

**Muhammad Saad Jadoon**, University of Haripur
[Portfolio](https://muhammadsaadjadoon.netlify.app) | [LinkedIn](https://www.linkedin.com/in/muhammad-saad-jadoon) | [GitHub](https://github.com/muhammadsaadjadoon)

© 2027 Muhammad Saad Jadoon. All rights reserved. This project is not open source.
