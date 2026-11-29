export const views = {
  Dashboard: "dashboard",
  "Forecast lab": "forecast",
  Inventory: "inventory",
  History: "history",
  Patterns: "patterns",
  Impact: "impact",
  Monitor: "monitor",
}

export function currentView() {
  const name = new URLSearchParams(location.search).get("view")
  return Object.keys(views).find(key => views[key] === name) || "Home"
}

export function rememberView(page: string, previous: string) {
  if (!views[page] && !views[previous]) return
  const url = new URL(location.href)
  if (views[page]) url.searchParams.set("view", views[page])
  else url.searchParams.delete("view")
  if (url.href !== location.href) history.pushState(null, "", url)
}
