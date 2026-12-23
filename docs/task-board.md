# Task board

Owners and links to pull requests still need to be filled in by the team.

| Week | Task | Where | Owner | Status |
|---|---|---|---|---|
| 1–2 | Problem, user, target and plan | [Charter](project-charter.md) | | Done |
| 2 | Check the raw files | Notebook 01 | | Done |
| 3 | Clean the sales data | Notebook 02 | | Done |
| 3 | Explore sales | Notebook 03 | | Done |
| 3 | Baselines and statistical models | Notebook 04 | | Done |
| 4 | Features and leakage test | Notebook 05 | | Done |
| 4 | Train and tune | Notebook 06 | | Done |
| 5 | Test results and explanations | Notebook 07 | | Done |
| 5 | Demand patterns, model per pattern, inventory | Notebooks 08, 10, 11 | | Done |
| 6 | Final forecast and app walkthrough | Notebooks 09, 12 | | Done |
| 6 | 30 and 60-day forecasts | Notebook 13 | | Done |
| 6 | Dashboard and API | `frontend/`, `backend/` | | Done |
| 6 | Report and model card | `docs/` | | Done |
| 7 | Push to GitHub, with everyone committing their own part | GitHub | | To do |
| 7 | Feedback from another team | This page | | To do |
| 7 | Practise the five-minute demo | | | To do |

## Problems found and fixed

These came from our own testing, not from another team's review.

| Where | Problem | Fix |
|---|---|---|
| Forecast chart | The legend and the model buttons could disagree, and a failed request looked like it was still loading | Both now stay in step, and a failed request shows an error with a retry button |
| Landing page | The dashboard was hard to find | Added an **Open dashboard** button at the top |
| Dashboard | Labels were cut off on phones | New layout, checked from 320 to 1440 pixels wide |
| Notebook 02 | Missing variables and a wrong path | Fixed, and added the missing data checks |
| January forecasts | Almost zero on normal days | See change 8 in the [change log](change-log.md) |
