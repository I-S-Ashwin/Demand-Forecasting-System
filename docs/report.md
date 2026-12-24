# Report

## Summary

We forecast daily sales for 54 stores and 33 product families, 16, 30 and 60 days ahead, and turn the forecast into a suggested order.

We recommend a pilot in a few stores, with the LightGBM forecast shown next to the weekday mean. The model beats repeating last week by 20.5%, which is more than the 10% target. Against the weekday mean the gain is smaller (7.6%), and with our assumed costs the two are about equal. A pilot with real stock and prices would show whether the model saves money.

## How it works

```mermaid
flowchart LR
    A[Raw CSV files] --> B[Clean and explore<br>01-03]
    B --> C[Baselines<br>04]
    B --> D[Features and training<br>05-06]
    C --> E[Evaluation<br>07-08]
    D --> E
    E --> F[Final forecast<br>09-10]
    F --> G[Inventory<br>11]
    G --> H[API and dashboard]
```

The numbers are the notebooks in `notebooks/`.

## Data

| Check | Result | What we did |
|---|---:|---|
| Rows in `train.csv` | 125,497,040 | Read in chunks of 400,000 |
| Missing promotion flags | 21,657,651 (17.26%) | Not used as a model input |
| Negative sales (returns) | 7,795 | Set to 0 |
| Duplicate rows | 0 | |
| Rows after filling the calendar | 3,008,016 | 946,113 of them had no record and are marked |
| Days without any sales | 4 | 25 December, 2013 to 2016 |

Three families make up 63.3% of all units, and Sundays sell 56.4% more than Thursdays. Very high days are kept, because they can be real bulk purchases.

## Model results

Three validation windows (starting 13 June, 29 June and 15 July 2017) were used to choose the model. The table shows the test period, 31 July to 15 August 2017.

| Method | NWRMSLE | WAPE | Bias |
|---|---:|---:|---:|
| Last week | 0.603377 | 20.66% | +0.41% |
| Weekday mean | 0.518910 | 17.60% | +0.63% |
| **LightGBM** | **0.479677** | 17.13% | -5.51% |
| Different model per pattern | 0.479841 | 17.13% | -5.51% |

We had looked at this test period in earlier versions, so the result needs to be confirmed on new sales. `backend/tools/kaggle_file.py` prepares a file for Kaggle's Store Sales competition, which covers 16 to 31 August. We have not submitted it yet.

### 30 and 60 days

Managers plan further than 16 days, so we trained a separate model for each length and tested it on the last 30 or 60 days of real sales.

| Length | Test period | Our NWRMSLE | Last week | Weekday mean | Our WAPE | Our bias |
|---|---|---:|---:|---:|---:|---:|
| 30 days | 17 July to 15 August 2017 | 0.4660 | 0.5718 | 0.4953 | 16.47% | -4.99% |
| 60 days | 17 June to 15 August 2017 | 0.4509 | 0.5463 | 0.4671 | 16.33% | -4.40% |

They beat last week by 18.5% and 17.5%. The lead over the weekday mean gets smaller with a longer forecast (5.9% and 3.5%), and for 30 days the weekday mean has a slightly lower WAPE (16.32%). In the 60-day test the weekly error stays between about 14% and 19%.

### Fixing the low forecasts

LightGBM forecasts about 5% too little. We tried several fixes on the validation windows and looked for a bias within 1%, then the lowest WAPE. Aiming the model slightly above the middle (quantile 0.55) worked best.

| Model | Validation NWRMSLE | Validation WAPE | Validation bias | Test NWRMSLE | Test WAPE | Test bias |
|---|---:|---:|---:|---:|---:|---:|
| Current LightGBM | 0.3978 | 14.85% | -4.31% | 0.4797 | 17.13% | -5.51% |
| Quantile 0.55 | 0.4098 | 13.41% | -0.66% | 0.4785 | 16.42% | -0.36% |
| Weekday mean | 0.4284 | 13.94% | +2.76% | 0.5189 | 17.60% | +0.63% |

It costs about 3% on the validation score. We suggest it for the pilot, but the app still uses the current model.

### Promotions

Counting a store's own promoted items gives away the answer, because the file only lists items that sold. We used the promotion share in other stores instead. The validation score was 0.3985 with it and 0.3978 without, so we left promotions out. The test score was slightly better with it (0.4753 against 0.4797), so it is worth trying again with a real promotion plan.

Both tests are in `backend/experiments`.

## What drives the forecast

Recent averages, the same weekday in past weeks and sales a year ago matter most. For single forecasts, notebook 07 shows how much each feature adds or takes away.

Some forecasts need a person to check them:

- Sudden bulk purchases. Store 39 sold 6,263 units of cleaning products on 2 August and we forecast 1,118.
- Seasonal products. With no sales in the last 8 weeks the forecast is 0, but Store 6 sold 66 units of school and office supplies in the same weeks a year earlier.

We checked the errors by store, fresh or not, activity and forecast day. The data has no personal information.

## Stock

The simulation assumes delivery after 7 days, a new order every 7 days and 7 days of stock at the start.

| Spare stock | Demand served | Left over |
|---|---:|---:|
| None | 91.37% | |
| Covers 90% of past errors | 94.76% | about 1.57 million units more |

The spare stock avoids 399,362 missed units. It is worth it if a missed sale costs more than 3.92 times a leftover unit.

With the same spare stock, the weekday mean serves 94.86% and leaves 1.95 million units, against 94.76% and 1.88 million for our model. So the service is about the same, with about 3% less left over.

### What it could be worth

The data has no prices, so **these costs are assumptions**. The table shows dollars saved for all 54 stores in one 14-day cycle. A minus means the simple rule was cheaper.

| | Low | Medium | High |
|---|---:|---:|---:|
| Cost of a missed sale | $0.50 | $1.00 | $2.00 |
| Cost of a leftover unit | $0.05 | $0.15 | $0.30 |
| Current model vs last week | $15,739 | $55,379 | $110,758 |
| Current model vs weekday mean | -$2,494 | -$1,789 | -$3,578 |
| Quantile 0.55 vs last week | $18,535 | $55,959 | $111,917 |
| Quantile 0.55 vs weekday mean | $302 | -$1,209 | -$2,419 |

The value is clear against last week and close to zero against the weekday mean.

## Next step

Run a four-week pilot with real stock counts, delivery times, shelf life and prices. Compare the model with the weekday mean before ordering automatically.
