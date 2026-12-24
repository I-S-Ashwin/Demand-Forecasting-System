# Intelligent Demand Forecasting System

Forecasts how many units of each product family every Favorita store will sell over the next 30 or 60 days, and turns that into a suggested order. It covers 54 stores and 33 product families (1,782 series).

The app has two views: a store dashboard for managers, and a 3D shop (Favorita World) for trying out orders in a simulation.

Live site: https://favorita-world.onrender.com (free hosting, so the first load can take a minute or two)

## Folders

| Folder | What is in it |
|---|---|
| `frontend/` | React and TypeScript app. Browser tests are in `frontend/tests` |
| `backend/` | FastAPI and Django server, saved model and results. Checks are in `backend/tests`, rebuild tools in `backend/tools`, model tests in `backend/experiments` |
| `data/raw/` | The eight Kaggle CSV files. Not in Git because of their size and licence |
| `notebooks/` | The analysis, from raw data to the final forecast |
| `docs/` | Charter, report, model card, change log, task board, deployment and POS setup |
| `scripts/` | Start, check and packaging scripts |
| `blender/` | Source files for the 3D models |

## Run it

You need Windows, [uv](https://docs.astral.sh/uv/) and Node.js 24 or later. The first start downloads the dependencies.

1. Double-click `Start.cmd` and keep the window open.
2. Open http://127.0.0.1:8002 and choose **Open dashboard**.
3. Press Ctrl+C in the window to stop.

If you copy the project to another computer, delete `backend/.venv` there first so it gets rebuilt.

## Results

### 30 and 60 days (shown in the dashboard)

| Length | Test period | Our NWRMSLE | Last week | Weekday mean | Our WAPE | Our bias |
|---|---|---:|---:|---:|---:|---:|
| 30 days | 17 July to 15 August 2017 | 0.4660 | 0.5718 | 0.4953 | 16.47% | -4.99% |
| 60 days | 17 June to 15 August 2017 | 0.4509 | 0.5463 | 0.4671 | 16.33% | -4.40% |

The 30-day model is 18.5% better than repeating last week and the 60-day model 17.5%, so both meet the 10% target. Against the weekday mean they are 5.9% and 3.5% better. For 30 days the weekday mean has a slightly lower WAPE (16.32%).

### 16 days (used for orders and for choosing the model)

Test period: 31 July to 15 August 2017. Lower is better for NWRMSLE and WAPE.

| Method | NWRMSLE | WAPE | Bias |
|---|---:|---:|---:|
| Last week | 0.6034 | 20.66% | +0.41% |
| Weekday mean | 0.5189 | 17.60% | +0.63% |
| LightGBM | 0.4797 | 17.13% | -5.51% |

LightGBM is 20.5% better than repeating last week, so the 10% target is met. Against the harder weekday mean it is 7.6% better. It forecasts a little low, and the test period was looked at more than once during the project. The [report](docs/report.md) and [model card](docs/model-card.md) explain both points.

## Notebooks

Start with [Demand_Forecasting.ipynb](notebooks/Demand_Forecasting.ipynb). It covers the whole project in 15 short steps and takes about six minutes to run. The numbered notebooks hold the full work:

| | |
|---|---|
| 01, 02 | Load and clean the data |
| 03 | Explore sales |
| 04 | Baselines, decomposition, ARIMA, SARIMA |
| 05, 06 | Features, training and tuning |
| 07 | Test results and explanations |
| 08 | Demand patterns |
| 09 | Final 16-day forecast |
| 10 | Choosing a model per pattern |
| 11 | Inventory planning |
| 12 | Using the saved model from the app |
| 13 | Forecasts for 30 and 60 days |

Use the Python environment in `backend/.venv` and run them in order. Notebook 02 reads the 5 GB `train.csv`. The outputs are saved, so you can read everything without running it.

## Using the dashboard

The forecast starts on 16 August 2017, the day after the dataset ends. Choose **30 days** (to 14 September) or **60 days** (to 14 October). Actual sales for those days were never published, so the accuracy comes from the last 30 or 60 days that we do have. **Full forecast** downloads every store, product and day.

- **Overview** shows the expected sales, the accuracy and other scores and the biggest states and products.
- **Model results** compares our forecast with real sales in the final test, and with simpler methods.
- **Sales history** shows months, weekdays and products since 2013.
- **Regions** adds the store forecasts up by city and state, and lists all 54 stores.
- **Store orders** is for one store and product: stock, expected sales and the suggested order. Set **Period** to Replay to see the 16-day forecast next to real sales. Order quantities, the Forecast lab and the 3D shop use the 16-day model.

The **Inventory** page keeps a stock register. Save a count first, then record deliveries, sales and waste. The app never sends orders to a supplier. Sales can also come from a CSV file or a till. See [POS setup](docs/pos-setup.md).

The filters for state, store and product recalculate the scores. Every chart can also be shown as a table. The app keeps running with old code until you restart it, so run `Start.cmd` again after a change.

To try the app with your own current sales, set `LIVE_DATES=1` before starting it. The forecast then starts tomorrow, covers 16 days and fills missing days with old sales, so it is only an estimate. See [POS setup](docs/pos-setup.md).

The API is documented at http://127.0.0.1:8002/docs while the app is running.

## Tests

With the app running and Chrome installed, this runs all backend checks, builds the frontend and runs the browser tests:

```powershell
.\scripts\Check.ps1
```

To run one part only:

```powershell
cd backend
.\.venv\Scripts\python.exe -m tests.check
.\.venv\Scripts\python.exe manage.py test
```

After changing anything in `frontend/src`, run `npm run build` in `frontend`.

## Retraining

Stop the app, put the raw CSV files in `data/raw`, back up `backend/model_files`, then run this from `backend`. It takes a long time.

```powershell
.\.venv\Scripts\python.exe -m tools.rebuild
```

It runs notebooks 01 to 11, saves the model, copies the shared functions into `logic.py` and checks the result. Then train the longer forecasts, which takes a few minutes:

```powershell
.\.venv\Scripts\python.exe -m tools.train_long 30
```

```powershell
.\.venv\Scripts\python.exe -m tools.train_long 60
```

## Team

We are DevX. Each of us looks after one part of the project. Ashwin has the largest part, including setup and the report:

| Member | Notebooks | Backend | Frontend |
|---|---|---|---|
| Ashwin | 04 to 07, 13 and the summary | Forecasts, features, dashboard scores and regions | App layout, Forecast lab and dashboard |
| Cynthia | 01 to 03 | Data, settings and rebuild tools | Home page and styles |
| Syed | 08 and 09 | Accuracy tracking, bias and promotion tests | Accuracy charts and tutorial |
| Atchaya | 10 to 12 | Accounts and stock | Order pages and 3D shop |

## Credits

- Data: [Corporación Favorita Grocery Sales Forecasting](https://www.kaggle.com/competitions/favorita-grocery-sales-forecasting) on Kaggle, used under the competition rules. This is a student project with no link to the retailer.
- Codex and Claude helped write the code, notebooks and documents. The landing page pictures were AI generated.
- The narrator is a synthetic voice made with Kokoro ONNX.
- 3D model and texture sources are listed in [blender/CREDITS.md](blender/CREDITS.md).
