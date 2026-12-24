# Project charter

*Mentor signature and date: to be added.*

## Problem

Store managers decide how much of each product family to order. Order too much and fresh food is wasted. Order too little and shelves are empty. We forecast daily sales for the next 30 and 60 days to support that decision.

| | |
|---|---|
| User | Store manager or replenishment planner |
| Decision | How much of each product family to order |
| Scope | 54 stores × 33 product families, 1,782 series |
| History | 1 January 2013 to 15 August 2017 |
| Forecast | From 16 August 2017: 30 days (to 14 September) and 60 days (to 14 October). Orders use the first 16 days |
| Target variable | Daily `unit_sales` added up per store and family. Returns count as zero |

## Target

Lower the NWRMSLE by at least 10% compared with repeating last week. NWRMSLE is the Kaggle competition score. Perishable families count 1.25 times.

| Method | NWRMSLE | Compared with last week |
|---|---:|---:|
| Last week | 0.6034 | |
| Weekday mean | 0.5189 | 14.0% better |
| LightGBM | 0.4797 | 20.5% better |

These are the 16-day results. For 30 and 60 days the model is 18.5% and 17.5% better than last week.

The target is met against last week. We chose last week because it is the simplest rule a store could follow without a model. That is our assumption and the client should confirm it. Against the weekday mean the gain is 7.6%, so the 10% target is not met there.

We also report WAPE, bias, units over and under forecast, and the simulated fill rate.

## Data

- Eight CSV files from the [Corporación Favorita competition](https://www.kaggle.com/competitions/favorita-grocery-sales-forecasting/data) on Kaggle. `train.csv` has 125,497,040 rows.
- Used under the [competition rules](https://www.kaggle.com/competitions/favorita-grocery-sales-forecasting/rules). The data stays private.
- There is no customer or personal data in it.

## Limits

- We see sales, not demand. If an item was out of stock, the data shows a low number.
- The data has no stock levels, prices, pack sizes or shelf life, so stock and cost results are simulations.
- We looked at the test period more than once during the project. New sales data is needed for a fully fresh test.

## Plan

| Week | Work |
|---|---|
| 1 | Set up, get the data, first checks (notebook 01) |
| 2 | Charter, target and metrics |
| 3 | Cleaning, exploration, baselines (02 to 04) |
| 4 | Features and training (05, 06), change requests |
| 5 | Evaluation, demand patterns, model choice (07, 08, 10) |
| 6 | Final forecast, inventory, dashboard and API (09, 11, 12) |
| 7 | Demo and questions |
