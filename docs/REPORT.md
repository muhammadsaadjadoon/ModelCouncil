# Ensemble diversity analysis

Lab problem 16: build an ensemble of models. Measure model correlation. Remove redundant models. Evaluate the change of the ensemble performance.

| Task | Where |
|---|---|
| The ensemble | Section 1 |
| Model correlation | Sections 2 and 3 |
| Redundant models | Section 4 |
| Performance change | Sections 5 to 7 |

## 1. Data, members and setup

| Data | Rows | Target | Measure | Test |
|---|---:|---|---|---|
| House prices | 20,640 | a number | R² | random 25% |
| Refunds | 24,000 | yes or no | AUC | newest 25% |
| Deposits | 16,000 | yes or no | AUC | random 25% |

All data are real. Sources are in [data/README.md](../data/README.md).

- 60% of the rows teach, 15% decide who leaves, 25% are the test. The test decides nothing.
- 20 members from five families learn from the same rows. Some are twins on purpose, such as the same network with another start. This happens in real projects, too.
- The ensemble is the simple average of the predictions.
- Unless another number is given, the tables use 6,000 training rows.

Quality of every member alone, and the correlation of its errors with its closest twin. Bold: the member stays.

| Member | Family | House prices | twin | Refunds | twin | Deposits | twin |
|---|---|---:|---:|---:|---:|---:|---:|
| Linear | Linear | 0.616 | 1.000 | 0.768 | 0.994 | 0.795 | 0.996 |
| Linear, strong brake | Linear | 0.618 | 0.995 | **0.760** | 0.992 | 0.792 | 0.996 |
| Smooth curves | Linear | 0.676 | 0.949 | 0.762 | 0.988 | **0.797** | 0.996 |
| 5 neighbours | Neighbours and Bayes | 0.700 | 0.875 | 0.663 | 0.918 | 0.720 | 0.931 |
| 30 neighbours | Neighbours and Bayes | 0.686 | 0.975 | **0.744** | 0.978 | 0.771 | 0.983 |
| 100 neighbours | Neighbours and Bayes | 0.651 | 0.975 | 0.749 | 0.987 | 0.779 | 0.985 |
| Bayes | Neighbours and Bayes | 0.616 | 1.000 | 0.746 | 0.751 | **0.781** | 0.730 |
| Small tree | Trees and forests | 0.635 | 0.877 | 0.748 | 0.969 | **0.783** | 0.976 |
| Deep tree | Trees and forests | 0.670 | 0.772 | 0.684 | 0.902 | **0.705** | 0.886 |
| Random forest | Trees and forests | **0.793** | 0.963 | 0.750 | 0.988 | **0.785** | 0.992 |
| Calm forest | Trees and forests | 0.749 | 0.968 | **0.756** | 0.989 | 0.794 | 0.991 |
| Extra trees | Trees and forests | 0.761 | 0.968 | 0.756 | 0.989 | **0.786** | 0.992 |
| Boosting | Boosting | **0.792** | 0.980 | 0.760 | 0.997 | 0.789 | 0.996 |
| Boosting, half the inputs | Boosting | 0.792 | 0.980 | **0.763** | 0.997 | 0.789 | 0.996 |
| Deep boosting | Boosting | **0.810** | 0.947 | **0.742** | 0.978 | 0.775 | 0.983 |
| Small boosting | Boosting | 0.757 | 0.958 | 0.771 | 0.992 | 0.794 | 0.992 |
| Network | Neural networks | 0.702 | 0.969 | 0.771 | 0.995 | 0.797 | 0.995 |
| Network, other start | Neural networks | 0.717 | 0.969 | 0.772 | 0.995 | 0.797 | 0.994 |
| Deep network | Neural networks | 0.745 | 0.932 | **0.742** | 0.950 | **0.779** | 0.979 |
| Network, strong brake | Neural networks | 0.662 | 0.962 | 0.757 | 0.992 | 0.779 | 0.993 |

## 2. Model correlation

The app measures four things for every pair: the correlation of the errors, the correlation of the predictions, how often the decisions differ, and how often both are wrong. The errors matter most, because only different errors cancel out.

| Data | Most similar errors |  | Most different errors |  |
|---|---|---:|---|---:|
| House prices | linear + Bayes | 1.000 | linear + deep tree | 0.581 |
| Refunds | boosting + boosting, half the inputs | 0.997 | Bayes + network, strong brake | 0.626 |
| Deposits | linear, strong brake + smooth curves | 0.996 | Bayes + deep tree | 0.639 |

On average, two members have an error correlation of 0.83 (house prices), 0.92 (refunds) and 0.93 (deposits). It is high on the bank data because the outcome depends much on chance: nobody can know it, so all members are wrong together.

## 3. Does difference pay?

Every pair was tested as a council of two. The gain is how much its squared error is smaller than that of its better member. The table shows the rank correlation between the similarity of the errors and the gain.

| Data | Pairs of similar quality | All 190 pairs |
|---|---:|---:|
| House prices | −0.64 | 0.03 |
| Refunds | −0.69 | 0.55 |
| Deposits | −0.59 | 0.46 |

- **Among members of similar quality** (the half of the pairs with the smaller difference), the rule from the textbook holds: the more different the errors, the larger the gain.
- **Over all pairs it does not.** The most different members are often the worst ones. A bad partner costs more than its different view brings.

## 4. Removing redundant members

Three orders were compared, and random councils as a control:

- **Twins first.** Find the two most similar members, and remove the weaker one.
- **Least useful first.** Remove the member whose absence makes the error of the average smallest.
- **Weakest first.** Remove the member with the largest error of its own.

Quality on the test with the number of members that are left:

| Data | Who leaves | 20 | 15 | 10 | 7 | 5 | 3 | 1 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| House prices | Least useful first | 0.759 | 0.777 | 0.793 | 0.799 | 0.804 | 0.807 | 0.810 |
| House prices | Twins first | 0.759 | 0.768 | 0.769 | 0.767 | 0.783 | 0.784 | 0.810 |
| House prices | Weakest first | 0.759 | 0.777 | 0.788 | 0.798 | 0.800 | 0.804 | 0.810 |
| Refunds | Least useful first | 0.767 | 0.768 | 0.770 | 0.769 | 0.764 | 0.759 | 0.756 |
| Refunds | Twins first | 0.767 | 0.764 | 0.763 | 0.759 | 0.757 | 0.756 | 0.763 |
| Refunds | Weakest first | 0.767 | 0.770 | 0.769 | 0.768 | 0.768 | 0.768 | 0.763 |
| Deposits | Least useful first | 0.791 | 0.794 | 0.791 | 0.789 | 0.793 | 0.793 | 0.785 |
| Deposits | Twins first | 0.791 | 0.789 | 0.786 | 0.783 | 0.781 | 0.776 | 0.785 |
| Deposits | Weakest first | 0.791 | 0.796 | 0.797 | 0.795 | 0.791 | 0.790 | 0.785 |
| House prices | Random | 0.759 | 0.758 | 0.758 | 0.755 | 0.751 | 0.745 | 0.706 |
| Refunds | Random | 0.767 | 0.767 | 0.766 | 0.765 | 0.765 | 0.763 | 0.754 |
| Deposits | Random | 0.791 | 0.791 | 0.791 | 0.791 | 0.790 | 0.790 | 0.784 |

**Similarity alone fails.** It keeps weak members, because they are different from all others. 

**Quality alone does well here.** On the bank data, weakest first is as good as least useful first or a few thousandths better. Such small differences are no proof for one of them. Least useful first is the recommended order because it looks at both reasons at once, and it was the better one on the house prices.

**When to stop?** An order that was found on some rows fits these rows too well. So the 15% are cut into five parts, and every part judges an order that was found without it. The smallest council (at least three members) that is not clearly worse than the best size is recommended. In a comparison on redrawn rows of these three data sets, this rule avoided the worst losses of a simpler rule without the five parts.

The councils:

| Data | Training rows | The council |
|---|---:|---|
| House prices | 6,000 | random forest; boosting; deep boosting |
| House prices | 12,384 | random forest; boosting; deep boosting |
| Refunds | 6,000 | linear, strong brake; 30 neighbours; calm forest; boosting, half the inputs; deep boosting; deep network |
| Refunds | 14,400 | 30 neighbours; deep tree; extra trees; small boosting; network; deep network; network, strong brake |
| Deposits | 6,000 | smooth curves; Bayes; small tree; deep tree; random forest; extra trees; deep network |
| Deposits | 9,600 | smooth curves; small tree; random forest |

**Is the choice stable?** The rows that decide were drawn again 100 times. On average, a seat stays in 79% (house prices), 71% (refunds) and 72% (deposits) of them. Several councils are almost equally good, so the names of the members should not be taken too seriously.

## 5. Performance change

| Data | Training rows | Members that stay | Everyone (20) | The council | Change (95% range) |  | Speed |
|---|---:|---:|---:|---:|---:|---|---:|
| House prices | 6,000 | 3 of 20 | 0.759 | **0.807** | +0.048 (+0.043 to +0.054) | better | 4.3× |
| House prices | 12,384 | 3 of 20 | 0.774 | **0.823** | +0.049 (+0.044 to +0.053) | better | 5.6× |
| Refunds | 6,000 | 6 of 20 | 0.767 | **0.766** | −0.001 (−0.005 to +0.002) | could be luck | 2.8× |
| Refunds | 14,400 | 7 of 20 | 0.782 | **0.783** | +0.002 (−0.002 to +0.005) | could be luck | 3.0× |
| Deposits | 6,000 | 7 of 20 | 0.791 | **0.789** | −0.002 (−0.006 to +0.003) | could be luck | 6.5× |
| Deposits | 9,600 | 3 of 20 | 0.796 | **0.803** | +0.006 (+0.001 to +0.012) | better | 11.2× |

The small council was clearly better than everyone in 3 of 6 studies, and clearly worse in 0. It was 2.8 to 11.2 times as fast.

- **House prices: removing helps a lot.** Members differ much in quality, and a simple average lets the weak ones drag everyone down.
- **Bank data: removing costs nothing**, or helps a little. Here the gain is speed.

Against the best single member (chosen on the 15%):

| Data | Training rows | Best single member | Alone | The council against it (95% range) |  | Everyone against it (95% range) |  |
|---|---:|---|---:|---:|---|---:|---|
| House prices | 6,000 | Deep boosting | 0.810 | −0.002 (−0.006 to +0.001) | could be luck | −0.051 (−0.059 to −0.043) | worse |
| House prices | 12,384 | Deep boosting | 0.829 | −0.006 (−0.009 to −0.003) | worse | −0.055 (−0.061 to −0.048) | worse |
| Refunds | 6,000 | Boosting, half the inputs | 0.763 | +0.003 (−0.004 to +0.010) | could be luck | +0.004 (−0.004 to +0.012) | could be luck |
| Refunds | 14,400 | Small boosting | 0.781 | +0.003 (−0.005 to +0.010) | could be luck | +0.001 (−0.007 to +0.007) | could be luck |
| Deposits | 6,000 | Random forest | 0.785 | +0.004 (−0.006 to +0.014) | could be luck | +0.005 (−0.004 to +0.016) | could be luck |
| Deposits | 9,600 | Random forest | 0.792 | +0.011 (+0.003 to +0.019) | better | +0.005 (−0.004 to +0.014) | could be luck |

The council was clearly better in 1 study and clearly worse in 1. On the house prices, the large ensemble is far behind one good model. An ensemble is no gain in itself.

## 6. Why it works

The squared error of an average is the average error of its members, minus their disagreement (Krogh and Vedelsby 1995). This is not an estimate, it always adds up:

| Data | Who | Average member | − Disagreement | = Council |
|---|---|---:|---:|---:|
| House prices | Everyone | 0.2804 | 0.0493 | 0.2311 |
| House prices | The council (3) | 0.1935 | 0.0088 | 0.1847 |
| Refunds | Everyone | 0.1023 | 0.0100 | 0.0923 |
| Refunds | The council (6) | 0.0961 | 0.0039 | 0.0922 |
| Deposits | Everyone | 0.0816 | 0.0062 | 0.0754 |
| Deposits | The council (7) | 0.0877 | 0.0113 | 0.0764 |

On the house prices and the refunds, the small council disagrees less, but its members are better on average by more than that. On the deposits it is the other way round: weaker members stay because they disagree more.

## 7. How to combine

| Data | Who | Average | Best weights | Vote |
|---|---|---:|---:|---:|
| House prices | Everyone | 0.759 | 0.812 | 0.757 |
| House prices | The council | 0.807 | 0.812 | 0.805 |
| Refunds | Everyone | 0.767 | 0.765 | 0.685 |
| Refunds | The council | 0.766 | 0.763 | 0.571 |
| Deposits | Everyone | 0.791 | 0.791 | 0.745 |
| Deposits | The council | 0.789 | 0.791 | 0.739 |

- **Best weights** (at least zero, sum one) helped everyone in 1 of 3 data sets, most of all where members differ in quality: bad ones get the weight zero. This is another way of removing them.
- **A vote** was worse than the average in 6 of 6 cases. It throws away how sure the members are. For numbers, the vote is the middle value.

## 8. Disagreement as a warning

The test rows in five equal groups, from agreement to dispute:

| Data | Most agreement | 2 | 3 | 4 | Most dispute |
|---|---:|---:|---:|---:|---:|
| House prices (average error, thousand dollars) | 22 | 25 | 31 | 37 | 52 |
| Refunds (wrong decisions) | 1.4% | 7.4% | 9.6% | 14.5% | 25.9% |
| Deposits (wrong decisions) | 3.0% | 5.2% | 6.1% | 8.8% | 25.5% |

Where the members disagree most, the council is wrong far more often. The app marks such rows as disputed, so that a person can look at them. One part of this is that disputed cases often have a chance near the middle, which a single model shows, too. The other part, different opinions about the same row, exists only in a council.

## 9. Recommendation

1. Test the best single model first. If the council is not better, use the model.
2. Look at errors and quality together. Never remove by correlation alone.
3. Decide on rows that are not the test, and check the number of members on other rows than the order.
4. Use the average for a small council of good members, and weights when weak members must stay.
5. Show disputed rows to a person.

## 10. Limits

- All members learn from the same rows with fixed settings. Tuned members could be closer to each other.
- Ranges cover the luck of the test rows, not the luck of the training.
- The order of leaving is found step by step. A better council can exist: there are more than a million.

## 11. Repeat it

```bash
cd backend
python ../scripts/make_results.py
```

This takes about a minute on two cores. Times differ in every run, the other numbers do not.

## Sources

- A. Krogh, J. Vedelsby (1995). Neural Network Ensembles, Cross Validation, and Active Learning. NIPS 7.
- L. I. Kuncheva, C. J. Whitaker (2003). Measures of Diversity in Classifier Ensembles and Their Relationship with the Ensemble Accuracy. Machine Learning 51.
- R. Caruana, A. Niculescu-Mizil, G. Crew, A. Ksikes (2004). Ensemble Selection from Libraries of Models. ICML.
- L. Breiman (1996). Stacked Regressions. Machine Learning 24.

© 2027 Muhammad Saad Jadoon. All rights reserved.
