import test from "node:test";
import assert from "node:assert/strict";

const source = await import(new URL("../worker.js", import.meta.url));

function request(code) {
  return new Request("https://site.test/api/cultivation-review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code })
  });
}

function env() {
  return { CULTIVATION_REVIEW_CODE: "YUNDU-CULTIVATION-2026", ASSETS: { fetch: () => new Response("asset") } };
}

test("修仙验收码只在 Worker 校验通过后开启选角", async () => {
  const response = await source.default.fetch(request(" YUNDU-CULTIVATION-2026 "), env());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true, review: true });
  assert.equal(response.headers.get("Cache-Control"), "no-store");
});

test("修仙验收码错误时不返回选角授权", async () => {
  const response = await source.default.fetch(request("YUNDU-RESULT-2026"), env());
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { success: false, message: "验收码无效" });
  assert.equal(response.headers.get("Cache-Control"), "no-store");
});
