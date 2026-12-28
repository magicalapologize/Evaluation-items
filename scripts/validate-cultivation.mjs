import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../tests/cultivation-protagonist/", import.meta.url);
const read = file => readFileSync(new URL(file, root), "utf8");
const html = read("index.html");
const historyCode = html.slice(html.indexOf("function buildHistorySnapshot"), html.indexOf("function renderRadarChart"));
const { validateSnapshot } = vm.runInNewContext(read("../../assets/js/test-history.js") + "\nmodule.exports", {module: {exports: {}}, TextEncoder});
const api = vm.runInNewContext(
  ["original.js", "men.js", "women.js", "questions.js", "match.js", "journey.js"].map(read).join("\n")
  + "\nconst state = {historyAttemptId: 'cultivation-validation-88'};\n" + historyCode
  + "\n;({ state, buildHistorySnapshot, QUESTIONS, DIMENSIONS, TYPES, CHARACTER_IMAGES, ARCHETYPE_NOTES, DAO_NOTES, match, scoresFor, features, offsets })"
);
const { QUESTIONS, DIMENSIONS, TYPES, CHARACTER_IMAGES, ARCHETYPE_NOTES, DAO_NOTES, match, scoresFor, features, offsets } = api;
assert.equal(QUESTIONS.length, 42);
assert.equal(new Set(QUESTIONS.map(q => q[2])).size, 42);
assert.equal(new Set(QUESTIONS.map(q => q[0])).size, 7);
assert.equal(DIMENSIONS.length, 8);
assert.equal(new Set(Object.values(CHARACTER_IMAGES).flatMap(Object.values)).size, 88);
for (const [, , , answers] of QUESTIONS) {
  assert.equal(new Set(answers.map(a => a[0])).size, 4);
  for (const [text, weights] of answers) {
    assert(text.length && /^[VPRBECIJSTFvprbecijstf]+$/.test(weights), text);
  }
}
const cast = Object.values(TYPES).flatMap(Object.values);
for (const field of ["alias","quote","portrait","strength","risk","misunderstood"]) {
  assert(cast.every(person => person[field]?.trim()),field);
  assert.equal(new Set(cast.map(person => person[field])).size,88,field);
}
assert.equal(new Set(Object.values(DAO_NOTES).flatMap(notes => Object.values(notes))).size, 88);
assert.equal(new Set(cast.map(r => r.name)).size, 88);
assert.equal(new Set(cast.map(r => r.novel)).size, 74);
let seed = process.argv.includes("--fit") ? 731 : 20260818;
const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) >>> 30;
for (const gender of ["male", "female"]) {
  const keys = Object.keys(TYPES[gender]);
  assert.equal(keys.length, 44);
  for (const k of keys) {
    const person = TYPES[gender][k];
    assert(person.name && person.author);
    assert(person.tags.length === 3 && person.advices.length === 3);
    assert(ARCHETYPE_NOTES[gender][k].portrait && ARCHETYPE_NOTES[gender][k].situation && DAO_NOTES[gender][k]);
    if (!process.argv.includes("--no-art")) {
      const bytes = statSync(new URL("../../images/characters/" + CHARACTER_IMAGES[gender][k] + ".webp", root)).size;
      assert(bytes > 0 && bytes <= 204800, person.name + " " + bytes);
    }
  }
  const uniform = [0,1,2,3].map(i => match(gender, Array(42).fill(i)).key);
  console.log(gender, uniform.map(k => TYPES[gender][k].name));
  const count = Array(44).fill(0);
  const margin = Array(44).fill(-1);
  const best = Array(44);
  const answers = Array(42);
  const fit = process.argv.includes("--fit");
  const n = fit ? 80000 : 1000000;
  if (fit) offsets[gender].fill(0);
  const samples = [];
  for (let i = 0; i < n; i++) {
    for (let q = 0; q < 42; q++) answers[q] = random();
    const scores = scoresFor(gender, features(answers));
    if (fit) { samples.push(scores); continue; }
    let first = 0, second = -Infinity;
    for (let j = 1; j < 44; j++) {
      if (scores[j] > scores[first]) { second = scores[first]; first = j; }
      else if (scores[j] > second) second = scores[j];
    }
    count[first]++;
    const lead = scores[first] - second;
    if (lead > margin[first]) { margin[first] = lead; best[first] = answers.slice(); }
  }
  if (fit) {
    const bias = offsets[gender];
    for (let round = 0; round < 32; round++) {
      count.fill(0);
      for (const scores of samples) {
        let first = 0;
        for (let j = 1; j < 44; j++) if (scores[j]+bias[j] > scores[first]+bias[first]) first = j;
        count[first]++;
      }
      count.forEach((x,i) => bias[i] -= 0.075 * Math.log(Math.max(x,1)*44/n));
    }
    console.log(Math.min(...count), Math.max(...count));
    console.log(JSON.stringify(bias.map(x => +x.toFixed(5))));
    continue;
  }
  assert.equal(new Set(uniform).size, 4);
  for (let i = 0; i < 44; i++) {
    const { key, dimensions, companions } = match(gender, best[i]);
    assert.equal(key, keys[i]);
    assert.equal(dimensions.length, 8);
    assert.equal(companions.length, 2);
    assert(dimensions.every(([,value]) => value >= 0 && value <= 100));
    Object.assign(api.state, {gender, answers:best[i], lastResult:{companions}});
    validateSnapshot(api.buildHistorySnapshot(TYPES[gender][key], key, dimensions, ARCHETYPE_NOTES[gender][key]));
    assert(count[i] >= 8000 && count[i] <= 45000, key + ": " + count[i]);
    console.log([TYPES[gender][key].name, count[i], best[i].map(a => "ABCD"[a]).join("")].join("\t"));
  }
}
