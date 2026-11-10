"""Turn the stock simulation into a money range.

The dataset has no prices or costs, so every dollar figure here is an ASSUMPTION.
Replace CASES with the client's own numbers before quoting a result.
"""
CASES = {
    # dollars per unit: missed sale, unit left over at the end of the 14 days
    "Low": dict(missed=0.50, leftover=0.05),
    "Medium": dict(missed=1.00, leftover=0.15),
    "High": dict(missed=2.00, leftover=0.30),
}


def savings(backtest, percentile=0.9, method="Selected"):
    """Compare our order plan with the two simple rules, using the same safety buffer."""
    rows = {r["Method"]: r for r in backtest if r["Percentile"] == percentile}
    ours, output = rows[method], []
    for rule in ("Last week", "Weekday mean"):
        fewer_missed = rows[rule]["Lost after"] - ours["Lost after"]
        fewer_left = rows[rule]["Ending stock"] - ours["Ending stock"]
        output.append({
            "Compared with": rule, "Fewer missed units": fewer_missed, "Fewer leftover units": fewer_left,
            # Above this missed/leftover cost ratio, the simple rule is cheaper.
            "Break-even ratio": -fewer_left / fewer_missed if fewer_missed * fewer_left < 0 else None,
            **{case: fewer_missed * c["missed"] + fewer_left * c["leftover"] for case, c in CASES.items()},
        })
    return output
