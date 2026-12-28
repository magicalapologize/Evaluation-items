// Start a local static server at the site root; use BASE_URL to override the origin.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
let browser;
before(async () => { browser = await chromium.launch({channel:"chrome"}); });
after(() => browser.close());

async function start(t) {
  const p = await browser.newPage({viewport:{width:390,height:844}});
  t.after(() => p.close());
  await p.route("**/api/**", r => r.fulfill({json:{success:true, member:null}}));
  await p.goto((process.env.BASE_URL || "http://127.0.0.1:8765") + "/tests/cultivation-protagonist/");
  return p;
}

test("非本地页面不加载开发选角入口", async t => {
  const p = await browser.newPage();
  t.after(() => p.close());
  const origin = process.env.BASE_URL || "http://127.0.0.1:8765";
  const loads = [];
  await p.route("**/*", async r => {
    const path = new URL(r.request().url()).pathname;
    if(path.startsWith("/api/")) return r.fulfill({json:{success:false}});
    if(path.endsWith("/test-backdoor.js")) loads.push(path);
    await r.fulfill({response:await p.request.get(origin+path)});
  });
  await p.goto("https://preview.invalid/tests/cultivation-protagonist/");
  assert.deepEqual(loads,[]);
});

test("本地验收码直达 88 种真实结果，每个命盘有独立主题、完整立绘和纹样", async t => {
  const {BACKDOOR_CODE} = await import("../assets/js/test-backdoor-core.mjs");
  const p = await start(t);
  await p.fill("#access-code",BACKDOOR_CODE);
  await p.press("#access-code","Enter");
  const list = p.locator(".yundu-backdoor-list button");
  const choices = await list.allTextContents();
  assert.equal(choices.length,88);
  const seen = new Set(), palettes = new Set();
  for (const [i,choice] of choices.entries()) {
    if (i) await p.evaluate(() => {showScreen("home-screen"); $("start-btn").click()});
    await list.nth(i).click();
    const result = await p.evaluate(async () => {
      const motif = getComputedStyle(document.querySelector(".sigil")).backgroundImage;
      await Promise.all([$("result-character-image").decode(),loadPosterImage(motif.split('"')[1])]);
      return {name:$("result-name").textContent, theme:$("role-title").textContent,
        bg:getComputedStyle(document.body).backgroundColor, primary:getComputedStyle($("result-alias")).color,
        visible:$("result-screen").offsetHeight > 0, dimensions:document.querySelectorAll(".radar-dot").length,
        width:document.documentElement.scrollWidth};
    });
    assert.equal(result.name,choice.split(" · ")[1]);
    assert.ok(result.visible && result.dimensions===8 && result.width<=390,choice);
    assert.notEqual(result.theme,"紫霄星河",choice);
    seen.add(result.theme);
    palettes.add(result.bg + result.primary);
  }
  assert.equal(seen.size,88);
  assert.equal(palettes.size,88);
});

test("首屏可开始，七颗星横排，42 题均能看到选项、进度与上一题", async t => {
  const p = await start(t);
  await p.emulateMedia({reducedMotion:"reduce"});
  for (const [width,height] of [[320,720],[360,720],[390,720],[390,844],[1366,768],[1440,900]]) {
    await p.setViewportSize({width,height});
    const layout = await p.evaluate(() => {
      showScreen("home-screen");
      const rect = id => document.querySelector(id).getBoundingClientRect();
      const start = rect("#start-btn").bottom;
      showScreen("quiz-screen");
      let bottom = 0, minAnswer = Infinity;
      for (state.index=0; state.index<QUESTIONS.length; state.index++) {
        renderQuestion();
        bottom = Math.max(bottom, rect(".question-card").bottom);
        for (const btn of document.querySelectorAll(".answer-btn"))
          minAnswer = Math.min(minAnswer,btn.getBoundingClientRect().height);
      }
      return {start,bottom,minAnswer,overflow:document.documentElement.scrollWidth-innerWidth,
        rows:new Set([...document.querySelectorAll("#journey li")].map(el=>el.offsetTop)).size,
        progress:rect("#progress-bar").width / rect(".progress-track").width};
    });
    assert.ok(layout.start <= height && layout.bottom <= height && layout.minAnswer >= 52 &&
      layout.rows === 1 && layout.progress === 1 && layout.overflow === 0, width + ": " + JSON.stringify(layout));
  }
});

test("切换至浅色命盘时，主题按钮的底色立即更新", async t => {
  const p = await start(t);
  const colors = await p.evaluate(() => {
    applyRoleTheme("luo-feng");
    const before = getComputedStyle($("theme-toggle")).backgroundColor;
    applyRoleTheme("bai-qian");
    const after = getComputedStyle($("theme-toggle")).backgroundColor;
    return {before,after};
  });
  assert.notEqual(colors.before, colors.after);
});

test("窄屏角色全名单行显示，姓名不压住人物", async t => {
  const p = await start(t);
  for (const width of [320,390,680,768,1440]) {
    await p.setViewportSize({width,height:844});
    const problems = await p.evaluate(() => {
      const bad = [];
      for (const [gender, roles] of Object.entries(TYPES)) {
        for (const [key,role] of Object.entries(roles)) {
          state.gender=gender;
          state.lastResult={key};
          showScreen("result-screen");
          const el=$("result-name");
          el.textContent=role.name;
          const title=document.createRange();
          title.selectNodeContents(el);
          const motif = document.querySelector(".sigil").getBoundingClientRect();
          $("result-alias").textContent=role.alias;
          if ((innerWidth<=680 && motif.bottom > $("result-quote").getBoundingClientRect().top) ||
              title.getClientRects().length>1 ||
              title.getBoundingClientRect().right > $("result-character-art").getBoundingClientRect().left + 12)
            bad.push(role.name);
        }
      }
      return bad;
    });
    assert.deepEqual(problems,[],width + ": " + problems);
  }
});

test("新访客进入紫霄，切换可记忆", async t => {
  const p = await start(t);
  const theme = () => p.evaluate(() => document.documentElement.dataset.theme);
  assert.equal(await theme(), "star");
  await p.click("#theme-toggle");
  await p.reload();
  assert.equal(await theme(), "light");
  await p.click("#theme-toggle");
  assert.equal(await theme(), "dark");
  await p.click("#theme-toggle");
  assert.equal(await theme(), "star");
});

test("六题一段，回退时星位同步；减少动态时保留进度", async t => {
  const p = await start(t);
  await p.emulateMedia({reducedMotion:"reduce"});
  await p.fill("#access-code","local");
  await p.click("#start-btn");
  await p.click('[data-gender="male"]');
  const stars=p.locator("#quiz-screen [aria-current=step]");
  assert.equal(await stars.count(),1);
  for(let i=1;i<=6;i++){
    await p.click("[data-answer='0']");
    await p.waitForFunction(n => state.index === n,i);
  }
  assert.match(await stars.getAttribute("aria-label"),/宗门修行/);
  await p.click("#prev-btn");
  assert.match(await stars.getAttribute("aria-label"),/初入仙途/);
  assert.equal(await p.evaluate(()=>document.getAnimations().length),0);
});

test("三位角色各有专色，切换阅读模式不改海报，重测恢复原色", async t => {
  const p = await start(t);
  const result = await p.evaluate(async () => {
    const values = [];
    for(const [gender,key] of [["male","reserve"],["male","luo-feng"],["female","vision"]]){
      state.gender=gender;
      const {dimensions,companions}=match(gender,Array(42).fill(0));
      state.lastResult={companions};
      displayReport(buildHistorySnapshot(TYPES[gender][key],key,dimensions,ARCHETYPE_NOTES[gender][key]));
      showScreen("result-screen");
      const color = getComputedStyle(document.querySelector(".result-name")).color;
      const poster = await createPosterImage();
      const image = new Image();
      image.src = poster; await image.decode();
      const ctx=document.createElement("canvas").getContext("2d");
      ctx.drawImage(image,0,0);
      const corner = [...ctx.getImageData(0,0,1,1).data].join(",");
      document.querySelector("#theme-toggle").click();
      const inLight = poster === await createPosterImage();
      document.querySelector("#theme-toggle").click();
      const stable = inLight && poster === await createPosterImage();
      document.querySelector("#theme-toggle").click();
      const motif = getComputedStyle(document.querySelector(".sigil"));
      const visible = motif.display !== "none" && document.querySelector("#role-title").offsetHeight > 0;
      document.querySelector("#restart-btn").click();
      values.push({color,corner,stable,visible,reset:!document.documentElement.dataset.role});
      applyTheme("star");
    }
    return values;
  });
  assert.equal(new Set(result.map(x=>x.color)).size,3);
  assert.equal(new Set(result.map(x=>x.corner)).size,3);
  assert.ok(result.every(x=>x.stable && x.visible && x.reset));
});
