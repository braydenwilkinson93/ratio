import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { randomInt } from "node:crypto";

// Never run this write test against production or an unexpected database.
if (process.env.VERCEL_ENV !== "preview" ||
    process.env.VERCEL_GIT_COMMIT_REF !== "corydon-integration") {
  console.log("Corydon smoke: skipped outside the integration preview.");
  process.exit(0);
}
const host = new URL(process.env.CORYDON_DATABASE_URL ?? "").hostname;
assert.equal(host, "ep-wandering-night-b4m9it56-pooler.c-6.us-east-2.aws.neon.tech",
  "Refusing to test against a non-development database");
assert.ok(process.env.IP_SALT, "Preview session signing must be configured");
const port = 39847;
const base = "http://127.0.0.1:" + port;
const path = "/api/corydon/vote";
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], {stdio:"ignore", env:{...process.env,NODE_ENV:"production"}});
let passed = 0;
const check = (name, condition) => {
  assert.ok(condition, name);
  console.log("CORYDON PASS: " + name);
  passed++;
};
const ip = "192.0.2." + randomInt(1,255);
async function request(method, cookie, body, origin=base) {
  const headers = {"x-vercel-forwarded-for":ip};
  if(cookie) headers.cookie = cookie;
  if(method==="POST") {
    headers.origin=origin;
    headers["content-type"]="application/json";
  }
  const r = await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  return {status:r.status, data:await r.json(), cookies:r.headers.getSetCookie()};
}
try {
  let started=false;
  for(let i=0;i<60;i++){
    if(child.exitCode!==null)throw Error("Preview test server exited");
    try{ const r=await fetch(base+"/api/corydon/results",{signal:AbortSignal.timeout(3000)}); if(r.ok){started=true;break;} }catch{}
    await delay(500);
  }
  assert.ok(started,"Preview test server unavailable");
  const start=await request("GET");
  const cookie=start.cookies.find(x=>x.startsWith("ratio_corydon_session="))?.split(";")[0];
  check("fresh signed session",start.status===200&&start.data.before===null&&start.data.after===null&&/=[0-9a-f-]{36}\.[0-9a-f]{64}$/.test(cookie??""));
  check("round two before round one rejected",(await request("POST",cookie,{round:2,choice:"approve"})).status===409);
  check("invalid round rejected",(await request("POST",cookie,{round:3,choice:"approve"})).status===400);
  check("invalid option rejected",(await request("POST",cookie,{round:1,choice:"invalid"})).status===400);
  check("cross-origin rejected",(await request("POST",cookie,{round:1,choice:"approve"},"https://example.invalid")).status===403);
  const forged=cookie.slice(0,-1)+(cookie.endsWith("0")?"1":"0");
  check("tampered session rejected",(await request("POST",forged,{round:1,choice:"approve"})).status===409);
  const first=await request("POST",cookie,{round:1,choice:"oppose"});
  check("round one stored",first.status===200&&first.data.before==="oppose"&&first.data.after===null);
  const same=await request("POST",cookie,{round:1,choice:"oppose"});
  check("identical retry is idempotent",same.status===200&&same.data.before==="oppose");
  check("round one overwrite rejected",(await request("POST",cookie,{round:1,choice:"approve"})).status===409);
  const second=await request("POST",cookie,{round:2,choice:"conditions"});
  check("round two stored",second.status===200&&second.data.before==="oppose"&&second.data.after==="conditions");
  check("round two overwrite rejected",(await request("POST",cookie,{round:2,choice:"approve"})).status===409);
  const final=await request("GET",cookie);
  check("original paired votes persisted",final.status===200&&final.data.before==="oppose"&&final.data.after==="conditions");
  const oldVote=await fetch(base+"/api/vote",{method:"POST"});
  check("legacy voting archived",oldVote.status===410);
  const oldAdmin=await fetch(base+"/api/admin/stats");
  check("legacy admin API archived",oldAdmin.status===410);
  console.log("CORYDON SMOKE PASSED: "+passed+"/14");
} finally {child.kill("SIGTERM");}
