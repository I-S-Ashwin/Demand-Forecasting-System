# Connect a store to Favorita World

Use one signed-in manager account per register. Open [Inventory](http://127.0.0.1:8002/?view=inventory) in Forecast mode. Each store and product family has a separate balance. The dashboard and inventory check for newer entries every seven seconds while visible. Historical replay stays separate.

## Start with a count

1. Download the [CSV headers](http://127.0.0.1:8002/stock-template.csv). Export UTF-8 comma-separated files with one header row and up to 2,000 events under 2 MB.
2. Map the POS product codes to the catalogue families. Sum stock across all products in each family for a physical count. Never send an individual item's count as the family balance. Use consistent units.
3. Choose a cutoff. Send the count at that time, then only movements after the count. Give each line a permanent ID unique within its store, including a line number for multi-line receipts. Use ISO timestamps with UTC offset and up to three decimal places for units.
4. Open **Inventory sync → Import sales and counts from CSV**. Choose the file, preview all affected balances and apply within 15 minutes. Review the stock register and recent entries.

Illustrative data only, showing a final balance of 113 units

```csv
event_id,occurred_at,store,family,action,quantity
opening-001,2025-02-01T08:00:00-05:00,1,DAIRY,count,120
receipt-142-line-1,2025-02-01T08:10:00-05:00,1,DAIRY,sale,8
refund-5-line-1,2025-02-01T08:20:00-05:00,1,DAIRY,return,1
```

A count replaces the balance. Use receipt for inbound deliveries, return for sellable customer returns, sale for sold units and waste for losses. Send positive quantities except a count or a confirmed zero-sales day may be zero. Omit customer details and payment data.

## Recommended local setup

1. Sign in and open **Inventory sync → Automatic POS updates → Create POS key**. Keep the key private. Save it in your password manager before hiding it. Revoke and replace it if lost.
2. Double-click **Start-POS.cmd** in the `scripts` folder. Paste the key at the hidden prompt. Keep the website server and this window running. Restart the connector after reboot. Stop with Ctrl+C.
3. Schedule your POS to export files in the template format to the displayed inbox under your Windows home folder (Favorita POS/inbox). Use sortable filenames such as 20250201-081000.csv. Write to a temporary extension and rename to .csv after the export completes. Run one connector per inbox.
4. Successful files move to the adjacent archive folder. Check rejected for failed files and explanations. Correct errors before sending later batches. Network failures leave files in the inbox for retry. Protect those folders and apply your store's retention policy.

## Direct POS connection

A local POS application can instead POST JSON to http://127.0.0.1:8002/api/inventory/pos with Content-Type application/json and Authorization: Bearer YOUR_KEY. The key grants inventory writes across this account's stores. Use the [API explorer](http://127.0.0.1:8002/docs) for field definitions. The website listens on loopback only. Remote cloud services need a local adapter.

```json
{"events":[{"event_id":"register-3-153-1","occurred_at":"2025-02-01T09:15:00-05:00","store":1,"family":"DAIRY","action":"sale","quantity":2}]}
```

Keep events chronological. Equal timestamps use file order. HTTP 200 reports added, skipped and changes. Retries with the same IDs and data are safe across CSV and POS. An ID conflict, future time, late movement or negative stock rejects the whole batch. Correct HTTP 400 data errors, check the key on 401 and retry 409 with unchanged IDs. Reconcile missed or late sales using a verified fresh count before resuming. Never reissue a sale with a new ID to bypass a conflict.

## Rolling forecasts

This is off by default. The app shows the dataset forecast for 16 to 31 August 2017, and imported sales only change the stock balance. To forecast from tomorrow with your own sales, set `LIVE_DATES=1` and restart the app. The rest of this section describes that mode.

The forecast runs from tomorrow through day 16 in mainland Ecuador time (UTC−05). Open manager screens check the stock revision and calendar date every seven seconds. The forecast API recalculates on request. Keep using the account that owns the POS connection.

- Each sale contributes to its local calendar day. Imported events use their occurrence time and manual sales use the time saved. Today can be incomplete. Only sales feed demand. Counts, returns, waste and receipts affect stock and order quantities. A new count does not erase earlier sales.
- To report a confirmed day with no sales, send a CSV or POS sale with quantity 0 and a unique event ID for that day. Include these chronologically after the opening count. A missing day is unknown, not a confirmed zero.
- The dashboard shows coverage for the recent 56 days. Model status shows coverage for the full 364-day window. Missing dates use the latest archived 52 weeks aligned by weekday. If no new sales are reported the displayed forecast is a historical estimate. Report all days for reliable inputs.
- Models, selection, historical calibration and holiday tables are unchanged. Future holidays beyond the supplied calendar are unavailable. Forecasting on new dates does not retrain the models or validate accuracy for the current year. Check actuals against forecasts before using them for purchasing.
