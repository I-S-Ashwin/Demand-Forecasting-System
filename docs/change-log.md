# Change log

Changes to the scope after the first forecasting model.

| No. | Change | Why | Result |
|---|---|---|---|
| 1 | Group series by demand pattern and add Croston SBA and TSB | Not every product sells every day | Six groups. In June 2017 the smooth group held 98.3% of units (notebook 08) |
| 2 | Try a different model per pattern | One model may not suit every product | No gain: 0.479841 against 0.479677 for LightGBM alone (notebook 10) |
| 3 | Turn forecasts into orders | Managers decide on stock, not on error scores | A 90% buffer raises the simulated fill rate from 91.37% to 94.76% (notebook 11) |
| 4 | Add a store dashboard | The first version was hard to use on a normal workday | One page with forecast, order, delivery date and stock |
| 5 | Split the long notebook into 12 | It was hard to read and explain | One notebook per step |
| 6 | Add city and state totals, a cost range, and bias and promotion tests | The brief asks for regions, and the model forecasts low | A less biased version is ready for a pilot. Promotions did not help |
| 7 | Show six forecasts in the app instead of 15 | Too many choices, and the others never affected an order | Orders did not change. The full comparison is still in the notebooks |
| 8 | Fix forecasts around Christmas and New Year | The model expected almost no sales on normal January days | Early January is treated like December, and 25 December is set to zero |
| 9 | Turn the dashboard into a report with five pages | The scores and charts were spread over several pages | Results, history and regions can be filtered by state, store and product |
| 10 | Show the dataset forecast by default | The app moved old sales onto today's date, which looked like a real current forecast | Every page shows 16 to 31 August 2017. Current dates are optional |
| 11 | Add 30 and 60-day forecasts | 16 days is too short for planning | Each length has its own model and test. 18.5% and 17.5% better than last week |
| 12 | Use one design and one menu on all pages | The home page and the dashboard looked like two different sites | Dark green theme everywhere, dashboard first on the home page |

Change 3 adds about 1.57 million units of leftover stock. It pays off only if a missed sale costs more than 3.92 times a leftover unit.
