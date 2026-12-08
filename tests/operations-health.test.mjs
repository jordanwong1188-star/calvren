import test from "node:test";
import assert from "node:assert/strict";
import {assertPrivateOperationsHealthy} from "../scripts/operations-health.mjs";
const healthy={ok:true,delivery_alert:false,followups_health:"recent",hub_health:"recent"};
test("private monitor accepts recent successful scheduler execution",()=>assert.doesNotThrow(()=>assertPrivateOperationsHealthy(healthy)));
test("private monitor alerts on either missing, stale, failed or unknown scheduler state",()=>{
 for(const key of ["followups_health","hub_health"]) for(const value of [undefined,null,"unverified_or_overdue","failed","unknown"]) {
  assert.throws(()=>assertPrivateOperationsHealthy({...healthy,[key]:value}),/scheduler health/);
 }
});
test("private monitor rejects missing delivery status and recorded delivery failures",()=>{
 for(const value of [undefined,null,true]) assert.throws(()=>assertPrivateOperationsHealthy({...healthy,delivery_alert:value}),/delivery/i);
 assert.throws(()=>assertPrivateOperationsHealthy({ok:false}),/Incomplete/);
});
