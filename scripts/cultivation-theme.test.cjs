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

test("回望只写本次答卷，末题分四路，旧报告不继承新内容", async t => {
  const p = await start(t);
  const snapshots = await p.evaluate(() => {
    state.gender = "male";
    state.answers = [..."BCDCCCCDDCBACCCCDDADACDADACBDBBBDDCDABAAAD"].map(c=>"ABCD".indexOf(c));
    const make = () => {
      const {key, dimensions, companions} = match(state.gender, state.answers);
      state.lastResult = {companions};
      return buildHistorySnapshot(TYPES.male[key],key,dimensions,ARCHETYPE_NOTES.male[key]);
    };
    const original = make();
    state.answers[3] = 0;
    const revised = make();
    state.answers[3] = 2;
    const endings = [0,1,2,3].map(i=>{
      state.answers[41] = i;
      return make().sections.find(s=>s.title==="飞升之前")?.body;
    });
    displayReport(original);
    const read = () => document.querySelector("#result-screen").innerText;
    showScreen("result-screen");
    const current = read();
    const old = {...original, sections:[{title:"适合你的修炼场",body:"旧版修炼场",items:[]}]};
    displayReport(old);
    const legacy = read();
    displayReport(revised);
    return {current, legacy, revised:read(), endings};
  });
  assert.match(snapshots.current,/你最像韩立的那一刻[\s\S]*灵石[\s\S]*玉符/);
  assert.match(snapshots.revised,/你最像韩立的那一刻/);
  assert.doesNotMatch(snapshots.revised,/买药/);
  assert.match(snapshots.legacy,/旧版修炼场/);
  assert.doesNotMatch(snapshots.legacy,/飞升之前|你最像|最容易被误解的你|命盘解读/);
  for (const [i,pattern] of [/门后|门外|去看看/,/道别|告别/,/阵/,/人间/].entries())
    assert.match(snapshots.endings[i],pattern);
});

test("命盘同样突出时区分独行和结伴，改选岔路后按实际单题回望", async t => {
  const p = await start(t);
  const views = await p.evaluate(()=>{
    const report = (gender,sequence) => {
      state.gender=gender;
      state.answers=[...sequence].map(c=>"ABCD".indexOf(c));
      renderResult();
      return [$("result-name").textContent,$("reading").textContent,$("moment").textContent];
    };
    return [
      report("male","ADBBDBBBACDABACCDBBCDDCCDCDBBBDABBBBBADBDB"),
      report("male","CCCABBCDCBBBDDDBDCCDACDADDACCBBAACACDDABBA")
    ];
  });
  assert.equal(views[0][0],"白小纯");
  assert.match(views[0][1],/结伴/);
  assert.equal(views[1][0],"韩立");
  assert.match(views[1][2],/原路退出/);
});

test("每位角色换答卷后，回望只引用选中的情景，不沿用验收样本", async t => {
  const p = await start(t);
  const failures = await p.evaluate(() => {
    const failures = [];
    for (const name of Object.keys(profiles)) {
      const stories = encounters[name];
      if (!stories?.length) { failures.push(name); continue; }
      for (const [a,b,story] of stories) {
        const choices = Array(42).fill(0);
        for (const code of [a,b]) choices[parseInt(code)-1] = "ABCD".indexOf(code.slice(-1));
        const changed = parseInt(a)-1;
        choices[changed] = (choices[changed]+1)%4;
        if (recallChoice(name,choices)?.[0]===story) failures.push(name+"串题");
      }
      for (let answer=0; answer<4; answer++) {
        const [body,comment] = recallChoice(name, Array(42).fill(answer)) || [];
        if (!body || !comment || comment.includes("想到了一处：")) failures.push(name+answer);
        if (body?.includes("你选了「") && !QUESTIONS.some(q => body.includes(q[2]) && body.includes(q[3][answer][0]))) failures.push(name+"引文");
      }
    }
    return failures;
  });
  assert.deepEqual(failures,[]);
});

test("不同答卷也有成对回望，两位同道不重复同一条评语", async t => {
  const p = await start(t);
  const {pair,repeated} = await p.evaluate(()=>{
    let pair=0, repeated=0, seed=1234;
    for (const gender of ["male","female"]) {
      state.gender = gender;
      for (let i=0; i<500; i++) {
        state.answers=Array.from({length:42},()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)>>>30);
        const {key,dimensions,companions}=match(gender,state.answers);
        state.lastResult={companions};
        const snapshot=buildHistorySnapshot(TYPES[gender][key],key,dimensions,ARCHETYPE_NOTES[gender][key]);
        const sections=YunduHistoryReplay.sectionMap(snapshot);
        if(!sections.get("仙途回望").body.includes("你选了「")) pair++;
        const [,a,,b]=sections.get("同道之人").items;
        if(a.split("，").at(-1)===b.split("，").at(-1)) repeated++;
      }
    }
    return {pair,repeated};
  });
  assert.equal(repeated,0);
  assert.ok(pair>500, String(pair));
});

test("同道画像按姓名和书名匹配，回放旧记录不串图", async t => {
  const p = await start(t);
  await p.evaluate(() => {
    state.gender = "female";
    renderCompanions(["美杜莎·彩鳞 · 《斗破苍穹》","第一段", "林渡 · 《全宗门都是恋爱脑，唯我是真疯批》","第二段"]);
  });
  const portraits = p.locator("#companion-list img");
  assert.equal(await portraits.count(),2);
  assert.match(await portraits.first().getAttribute("src"), /\/cai-lin\.webp/);
  assert.match(await portraits.last().getAttribute("src"), /\/lin-du\.webp/);
  assert.deepEqual(await p.locator("#companion-list p").allTextContents(), ["第一段","第二段"]);
  await p.evaluate(() => renderCompanions(["旧版同道","旧版说明"]));
  assert.equal(await portraits.count(),0);
  assert.match(await p.locator("#companions").textContent(), /旧版同道旧版说明/);
  await p.evaluate(() => renderCompanions([]));
  assert.ok(await p.locator("#companions").evaluate(el => el.hidden));
});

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
        portraits:$("companion-list").querySelectorAll("img").length,
        width:document.documentElement.scrollWidth};
    });
    assert.equal(result.name,choice.split(" · ")[1]);
    assert.equal(result.portraits,2,choice);
    const report = await p.locator("#result-screen").innerText();
    assert.ok(report.includes("你最像"+result.name+"的那一刻"), choice);
    assert.match(report,/命盘解读[\s\S]*最容易被误解的你[\s\S]*飞升之前/);
    assert.doesNotMatch(report,/这一点更像|式的道心|undefined|适合你的修炼场/);
    const [one, two] = await p.locator("#companion-list p").allTextContents();
    assert.notEqual(one, two);
    assert.equal(await p.locator("#advice-list > *").count(),3);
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
