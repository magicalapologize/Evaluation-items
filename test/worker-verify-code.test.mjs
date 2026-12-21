import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../worker.js", import.meta.url), "utf8");
const worker = (await import("data:text/javascript," + encodeURIComponent(source))).default;

class VerifyD1 {
  constructor(rows) { this.rows = rows; }
  prepare(sql) {
    const db = this;
    return { bind(...values) { return { async first() {
      if (!sql.includes("FROM daily_codes")) return null;
      const code = values.at(-1); const products = values.slice(0, -1);
      return db.rows.some((row) => products.includes(row.product_id) && row.code.toUpperCase() === code && row.enabled === 1) ? { ok: 1 } : null;
    } }; } };
  }
}

function request(body) { return new Request("https://site.test/api/verify-code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); }
function env(rows) { return { DB: new VerifyD1(rows), ASSETS: { fetch: () => new Response("asset") } }; }

test("天赋职业评估测试码可以授权天赋挖掘测试", async () => {
  const response = await worker.fetch(request({ productId: "talent-discovery", code: "CAREER-01" }), env([{ product_id: "talent-career", code: "CAREER-01", enabled: 1 }]));
  assert.equal(response.status, 200); assert.deepEqual(await response.json(), { success: true });
});

test("天赋挖掘测试不接受其他产品测试码或停用码", async () => {
  const database = [{ product_id: "love-personality", code: "LOVE-01", enabled: 1 }, { product_id: "talent-career", code: "OLD-01", enabled: 0 }];
  for (const code of ["LOVE-01", "OLD-01"]) {
    const response = await worker.fetch(request({ productId: "talent-discovery", code }), env(database));
    assert.equal(response.status, 403);
  }
});

test("未知产品仍被拒绝", async () => {
  const response = await worker.fetch(request({ productId: "unknown", code: "CAREER-01" }), env([]));
  assert.equal(response.status, 400);
});

test("MBTI理想型码只可进入自身产品", async () => {
  const database = [{ product_id: "mbti-ideal-type", code: "MB-TEST-ONLY", enabled: 1 }];
  const response = await worker.fetch(request({ productId: "mbti-ideal-type", code: "MB-TEST-ONLY" }), env(database));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const cross = await worker.fetch(request({ productId: "love-personality", code: "MB-TEST-ONLY" }), env(database));
  assert.equal(cross.status, 403);
});

test("三国人物只接受自己的启用码，与谋士隔离", async () => {
  const productId = "three-kingdoms-general";
  const rows = [
    {product_id: productId, code: "CURRENT", enabled: 1},
    {product_id: productId, code: "OFF", enabled: 0},
    {product_id: "three-kingdoms-advisor", code: "OTHER", enabled: 1}
  ];
  for (const [code,status] of [["CURRENT",200],["OFF",403],["OTHER",403],["WRONG",403]]) {
    const res = await worker.fetch(request({productId,code}),env(rows));
    assert.equal(res.status,status);
    assert.equal(res.headers.get("Cache-Control"),"no-store");
  }
});

test("三国人物验收仅向已授权浏览器开放，撤销配置立即失效", async () => {
  const url = "https://site.test/api/three-kingdoms-review";
  const key = "a".repeat(64);
  const config = { ...env([]), SG_REVIEW_KEY: key };
  const authorize = value => new Request(url, {method:"POST",body:new URLSearchParams({key:value})});
  const state = async (cookie="", bindings=config) => {
    const response = await worker.fetch(new Request(url,{headers:{Cookie:cookie}}),bindings);
    assert.equal(response.headers.get("Cache-Control"),"no-store");
    return (await response.json()).enabled;
  };
  assert.equal(await state(),false);
  assert.equal((await worker.fetch(authorize(""),env([]))).status,403);
  assert.equal((await worker.fetch(authorize("b".repeat(64)),config)).status,403);
  const res=await worker.fetch(authorize(key),config);
  assert.equal(res.status,303);
  assert.equal(res.headers.get("location"),"/tests/three-kingdoms-general/");
  const cookie=res.headers.get("set-cookie");
  assert.match(cookie,/HttpOnly/);
  assert.match(cookie,/Secure/);
  assert.match(cookie,/Path=\/api\/three-kingdoms-review/);
  assert.ok(!cookie.includes(key));
  const signed=cookie.split(";")[0];
  assert.equal(await state(signed),true);
  assert.equal(await state(signed+"x"),false);
  assert.equal(await state(signed,env([])),false);
  assert.equal(await state(signed,{...config,SG_REVIEW_KEY:"b".repeat(64)}),false);
  const req=request({productId:"three-kingdoms-general",code:"WRONG"});
  req.headers.set("Cookie",signed);
  assert.equal((await worker.fetch(req,config)).status,403);
});
