# Model card

## What it does

Forecasts daily sales per store and product family for 30 or 60 days, and for 16 days to help plan orders. It was trained on Favorita sales from January 2013 to 15 August 2017, for 1,782 store and family pairs.

It is not meant for single products, pack sizes, minimum orders or ordering without a person checking.

## Model

LightGBM and Ridge, trained on `log(1 + sales)` with 18 features: recent averages, the same weekday in past weeks, sales a year ago, how much sales vary, the calendar, holidays and whether the family is perishable.

The dashboard shows LightGBM next to last week. The Forecast lab shows six 16-day forecasts:

- **Selected:** LightGBM, used for the order
- **Last week** and **Weekday mean:** simple rules to compare with
- **Ridge:** a simpler trained model
- **ARIMA** and **SARIMA:** quick fixed versions, fitted on the last 364 days

Series with no sales in the last 56 days get a forecast of zero. The other methods we tested scored worse or added nothing. They are in notebooks 04, 06, 08 and 10.

## Scores

Test period 31 July to 15 August 2017. The model was chosen on three earlier periods, starting 13 June, 29 June and 15 July.

| Method | NWRMSLE | WAPE | Bias |
|---|---:|---:|---:|
| Last week | 0.603377 | 20.66% | +0.41% |
| Weekday mean | 0.518910 | 17.60% | +0.63% |
| LightGBM | 0.479677 | 17.13% | -5.51% |
| Different model per pattern | 0.479841 | 17.13% | -5.51% |

- **NWRMSLE:** relative error, with perishable families counted 1.25 times
- **WAPE:** total error divided by total sales
- **Bias:** below zero means the forecast is too low

The model in the app was trained again on all data up to 15 August, so it can't be scored on this period.

### 30 and 60 days

Each length has its own LightGBM model with the same features and settings, trained on a quarter of the rows. The method was chosen on three earlier windows (see notebook 13).

| Length | Test period | Our NWRMSLE | Last week | Weekday mean | Our WAPE | Our bias |
|---|---|---:|---:|---:|---:|---:|
| 30 days | 17 July to 15 August 2017 | 0.4660 | 0.5718 | 0.4953 | 16.47% | -4.99% |
| 60 days | 17 June to 15 August 2017 | 0.4509 | 0.5463 | 0.4671 | 16.33% | -4.40% |

For 30 days the weekday mean has a slightly lower WAPE (16.32%).

## Known problems

- **It forecasts about 5% too low.** A version aimed at the 0.55 quantile brings that to -0.36%. It isn't in the app yet.
- **Seasonal products can get a zero.** Check last year's sales before accepting it.
- **Sales aren't demand.** If a product was out of stock, the model learns a number that is too low.
- **Christmas and New Year are hard.** Without a fix, the model expected almost no sales in normal January days, because it had linked early January with New Year's Day. Forecasts for current dates (`LIVE_DATES=1`) treat 2 to 31 January as December. Their forecast for 25 December is zero, because no store sold anything on that day from 2013 to 2016. Errors around these dates are still large.
- **The test period isn't fully new.** We looked at it in earlier versions of the project.

## Stock and costs

Order suggestions use simulated stock: 7 days at the start, delivery after 7 days and a new order every 7 days. A buffer for 90% of past errors raises the share of demand served from 91.37% to 94.76% and leaves about 1.57 million more units. The percentage describes past errors. It doesn't guarantee that service level.

All prices and costs in the app are assumptions, so they don't show real savings. The sandbox treats the forecast as true demand, so it can't be used to judge accuracy.

## After launch

Compare forecasts with real sales every 16 days: NWRMSLE, WAPE, bias, empty shelves and waste, per store and family. Update the holiday calendar and train again before using the model for a new year. The app doesn't receive outside sales data by itself.
