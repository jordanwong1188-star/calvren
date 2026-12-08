// Read-only monitor policy. No provider calls or customer data.
export function assertPrivateOperationsHealthy(data) {
  if (!data || data.ok !== true) throw Error("Incomplete private operations report.");
  if (typeof data.delivery_alert !== "boolean") throw Error("Missing delivery health status.");
  if (data.delivery_alert) throw Error("Recorded delivery failure requires owner review.");
  for (const [label, state] of [["Follow-up", data.followups_health], ["Hub", data.hub_health]]) {
    if (state !== "recent") throw Error(label + " scheduler health is failed, overdue or unverified; review execution records.");
  }
}
