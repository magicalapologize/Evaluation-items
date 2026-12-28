const DEFAULT_ROLE_THEME = {
  name: "紫霄星河",
  bg: "#0b0820",
  surface: "#181238",
  surfaceSoft: "#241d4b",
  primary: "#ad8cff",
  accent: "#39d7f5",
  gold: "#e6bd68",
  ink: "#f8f4ff",
  muted: "#c9c1dc",
  line: "rgba(230,189,104,.3)",
  track: "#3a3266",
  pattern: "astrolabe",
  artFilter: "saturate(1.04) contrast(1.04)"
};

// The web report and the canvas consume the same opaque sRGB colors.
function tint(base, color, amount) {
  const channels = [1, 3, 5].map(i => {
    const a = parseInt(base.slice(i, i + 2), 16);
    const b = parseInt(color.slice(i, i + 2), 16);
    return Math.round(a + (b - a) * amount).toString(16).padStart(2, "0");
  });
  return "#" + channels.join("");
}

function dark(name, pattern, bg, primary, accent, gold) {
  const surface = tint(bg, accent, .06);
  return {name, pattern, bg, primary, accent, gold, surface,
    surfaceSoft:tint(bg, primary, .11), track:tint(bg, primary, .23),
    line:tint(surface, accent, .29), ink:tint("#ffffff", primary, .09),
    muted:tint("#d8dbe0", accent, .24), artFilter:"brightness(1.26) saturate(1.12)"};
}

function light(name, pattern, bg, primary, accent, gold) {
  const surface = tint(bg, "#ffffff", .66);
  return {name, pattern, bg, primary, accent, gold, surface, light:true,
    surfaceSoft:tint(bg, "#ffffff", .32), track:tint(bg, primary, .14),
    line:tint(bg, accent, .22), ink:tint("#10121b", primary, .32),
    muted:tint("#505159", accent, .43), artFilter:"brightness(.89) saturate(1.25) contrast(1.18)"};
}

const ROLE_THEMES = {
  "han-li": {
    name: "玄青藏锋",
    bg: "#071d1e",
    surface: "#102e2d",
    surfaceSoft: "#183c39",
    primary: "#8dd3b7",
    accent: "#bbe6d1",
    gold: "#d6b86a",
    ink: "#edf9f7",
    muted: "#b8d0cf",
    line: "rgba(63,183,196,.3)",
    track: "#30544d",
    pattern: "mist-seal",
    artFilter: "brightness(1.32) contrast(1.05)"
  },
  "luo-feng": {
    name: "刀河星铠",
    bg: "#071522",
    surface: "#102b3b",
    surfaceSoft: "#153649",
    primary: "#ff8279",
    accent: "#48d7ff",
    gold: "#e5b85c",
    ink: "#f4f8ff",
    muted: "#bad4df",
    line: "rgba(72,215,255,.3)",
    track: "#29495d",
    pattern: "energy-grid",
    artFilter: "brightness(1.3) saturate(1.15)"
  },
  "bai-qian": {
    light: true,
    name: "九天月华",
    bg: "#faefed",
    surface: "#fff8f4",
    surfaceSoft: "#fff0f2",
    primary: "#8b4669",
    accent: "#a14e62",
    gold: "#895522",
    ink: "#3e2c44",
    muted: "#765e78",
    line: "rgba(184,117,164,.28)",
    track: "#ead4e1",
    pattern: "moon-plum",
    artFilter: "brightness(.87) saturate(1.32) contrast(1.24)"
  },
  // 男主：命盘名、纹样、底色、主色、辅色、点金色
  "qin-yu": dark("星核初生", "stars", "#091337", "#9abaff", "#80e6ff", "#edcc89"),
  "wang-lin": dark("逆尘化凡", "sword", "#231021", "#ff9299", "#d7c4f4", "#f5c490"),
  "chen-ping-an": dark("青衫问剑", "bamboo", "#10242c", "#99d8de", "#bdd4f4", "#e1bc87"),
  "shi-hao": dark("荒天独照", "sun", "#321c0c", "#ffd072", "#ffad79", "#f7dfaf"),
  "bai-xiao-chun": light("一念丹青", "elixir", "#eaf2ff", "#3456a2", "#296479", "#855426"),
  "ye-fan": dark("玄黄鼎镇", "seal", "#241d17", "#f9cb68", "#ffe7ac", "#ffb085"),
  "lin-dong": dark("祖符雷动", "thunder", "#2c120b", "#ff9c5c", "#ffd689", "#f8ce9a"),
  "xiao-yan": dark("青莲异火", "flame", "#082321", "#6df0bc", "#89e7ed", "#ffb773"),
  "mu-chen": dark("浮屠灵阵", "seal", "#0d1a3c", "#90c2ff", "#97e3f1", "#ffda7b"),
  "meng-hao": light("封天金卷", "scroll", "#e8f1f5", "#245886", "#366a69", "#815619"),
  "ning-que": dark("长夜铁弓", "bow", "#201b1b", "#ffbb73", "#f2d7b7", "#e6bc89"),
  "zhang-xiao-fan": dark("青云噬魂", "moon", "#162234", "#adc8ec", "#ff99a7", "#dec292"),
  "chen-nan": dark("神墓残阳", "bow", "#2d1418", "#f89d79", "#ffd5ae", "#eabc68"),
  "chu-feng": dark("山河场域", "seal", "#16251b", "#acdf99", "#85dfca", "#eac679"),
  "su-ming": dark("乌山问命", "moon", "#211a23", "#d0ae9e", "#f6c9b5", "#ebab8d"),
  "dong-bo-xue-ying": dark("雪域银枪", "frost", "#0c2035", "#93ddff", "#d6eaff", "#b6cadb"),
  "tang-san": dark("蓝银星蔓", "leaf", "#101642", "#8eaaff", "#87e0ff", "#dac9ff"),
  "ji-ning": dark("摘星剑域", "sword", "#0a202a", "#81cfe2", "#b0f3ef", "#d9d8b3"),
  "qin-mu": dark("大墟灯火", "seal", "#10261e", "#89e2ac", "#c7f7ab", "#f9be73"),
  "li-qi-ye": dark("万古长夜", "feather", "#191419", "#e0bd82", "#fbdfac", "#d2a690"),
  "fang-han": dark("玄门永生", "seal", "#0f1524", "#a0b2e1", "#e4d1a5", "#f9c277"),
  "chen-chang-sheng": light("星落道藏", "stars", "#e8eff6", "#2f536f", "#546099", "#825521"),
  "xu-feng-nian": light("北凉听雪", "frost", "#f2eee4", "#454959", "#694745", "#845822"),
  "meng-qi": dark("紫雷快刀", "thunder", "#271735", "#e4b4ff", "#ffb878", "#ffd697"),
  "fang-yun": light("文曲墨香", "scroll", "#f6efda", "#235450", "#536231", "#8a511c"),
  "ye-chen": dark("圣体金焰", "flame", "#251813", "#f7b569", "#8ed9f6", "#f4dd8d"),
  "fang-yuan": dark("春秋蝉影", "wing", "#1b1024", "#d2a7ec", "#ff97ad", "#d7b38a"),
  "li-chang-shou": light("小琼藏局", "bamboo", "#e9f1ef", "#2b5a6f", "#356557", "#775831"),
  "li-huo-wang": dark("丹阳迷障", "seal", "#2c0912", "#ff8588", "#efb6ad", "#d6ac78"),
  "jiang-wang": dark("赤心长剑", "sword", "#102825", "#91dece", "#f4b59c", "#e5c69c"),
  "xu-qing": dark("紫月孤舟", "moon", "#151330", "#b199ff", "#9ed0ff", "#ded2ec"),
  "ning-zhuo": dark("仙工铜枢", "gear", "#1b2127", "#ebb575", "#98d9db", "#f7d7aa"),
  "li-fan": dark("还真推演", "gear", "#11222e", "#9cbbdd", "#a1e4c7", "#e6cc92"),
  "lu-yang": light("问道清风", "sword", "#e3f4f7", "#265b8b", "#326663", "#92511e"),
  "wang-lu": light("灵剑无相", "seal", "#e9edff", "#414f90", "#445e84", "#865321"),
  "xu-qi-an": dark("更鼓夜巡", "moon", "#111932", "#f3c57d", "#9bbae9", "#f3d4a5"),
  "song-shu-hang": dark("万界传音", "stars", "#0e2b32", "#8de9ff", "#90e9c2", "#f6cc7c"),
  "ji-yuan": light("烂柯松风", "bamboo", "#f1efe3", "#4b5f43", "#3e6068", "#835929"),
  "zhang-yu": dark("方寸灵钱", "gear", "#28201b", "#efc68b", "#b1d9b0", "#f2d994"),
  "lv-shu": dark("星图负芒", "stars", "#191c31", "#ffbf6a", "#a9c0ff", "#fbe0aa"),
  "wei-wu-xian": dark("陈情夜笛", "strings", "#200f19", "#ff8996", "#e0b7dc", "#eac49a"),
  "xie-lian": light("花冠白绫", "lotus", "#fff3e7", "#973a39", "#883d52", "#83501a"),
  // 女主
  "hua-qian-gu": dark("妖神绯莲", "lotus", "#300d28", "#ff94b9", "#e9acff", "#f5c78d"),
  "shen-li": dark("碧苍凤火", "feather", "#370f10", "#ff996d", "#ffd49b", "#ffca5c"),
  "xiao-lan-hua": light("息兰初绽", "leaf", "#dff5ec", "#23635b", "#446644", "#865728"),
  "jin-mi": light("霜花入梦", "frost", "#f9e9f6", "#834b85", "#99405d", "#81552c"),
  "yan-dan": light("菡萏凝露", "lotus", "#f2ebff", "#674496", "#82427e", "#835633"),
  "lu-zhao-yao": dark("万戮红衣", "sword", "#330811", "#ff8990", "#f8b8a4", "#f8c374"),
  "chu-xuan-ji": light("琉璃剑心", "sword", "#edf2ff", "#4057a1", "#246279", "#835630"),
  "ji-yun-he": light("沧海归风", "tide", "#dcf0fa", "#175579", "#355f80", "#7f5228"),
  "bai-feng-jiu": light("青丘凤羽", "feather", "#ffe6df", "#a33746", "#8a4450", "#86481f"),
  "yan-hui": dark("护心龙鳞", "wing", "#0b2632", "#7bdbec", "#a2ead7", "#e3c488"),
  "a-yin-feng-yin": light("凤隐朝霞", "flame", "#ffeddb", "#a63e2f", "#904433", "#894f13"),
  "shang-gu": light("混沌初雪", "stars", "#eaf5fa", "#406180", "#43548b", "#815930"),
  "xiao-yao-ji": light("清水长思", "leaf", "#edf2df", "#486129", "#316449", "#86532c"),
  "li-su-su": light("重羽照夜", "feather", "#f1eaff", "#644693", "#434e91", "#885233"),
  "chong-zi": dark("紫煞天魔", "moon", "#230e39", "#da9bff", "#ffafcc", "#e4c0ac"),
  "jian-chou": dark("昆吾断缘", "sword", "#0d2427", "#95ddd7", "#cdd8f8", "#b6c9b5"),
  "ye-qiao": light("长明破阵", "thunder", "#ecf2fa", "#395783", "#366858", "#895a1e"),
  "lin-du": dark("无上弈心", "seal", "#291126", "#f19bbc", "#baabff", "#eac696"),
  "qin-shu": light("晨钟问道", "scroll", "#eff3e5", "#366057", "#315987", "#8a5526"),
  "xiao-yao": dark("千山雷行", "thunder", "#232332", "#e1c6ff", "#b3dfff", "#f5ca77"),
  "mo-tian-ge": light("天歌水镜", "tide", "#e3f2f8", "#295e7d", "#286969", "#825524"),
  "mo-qing-chen": light("仙葫春酿", "leaf", "#e5f3e3", "#33624b", "#43613b", "#78591e"),
  "ye-su": light("千机淬器", "gear", "#e9efed", "#325560", "#465f52", "#785320"),
  "yu-you-you": light("百草丹香", "elixir", "#f2f6de", "#40642f", "#296650", "#825027"),
  "liao-ting-yan": light("闲潭卧月", "moon", "#e1f2ea", "#376354", "#3d626f", "#805523"),
  "kong-hou": light("箜篌云音", "strings", "#e8f6ff", "#2c6092", "#405494", "#795630"),
  "ling-miao-miao": light("竹林妙心", "bamboo", "#f1f4db", "#496539", "#795241", "#885027"),
  "jin-fei-yao": dark("饕餮流金", "sun", "#321d10", "#ffc55c", "#ffa77b", "#ffe4a0"),
  "ning-ning": light("白月清霜", "moon", "#e8f4ff", "#3d5387", "#2a6863", "#83562e"),
  "hen-ren-da-di": dark("飞仙蝶影", "wing", "#1e1d29", "#e6deef", "#cfb1fa", "#e5caa1"),
  "cai-lin": dark("七彩吞天", "scale", "#2e0e32", "#fc8dac", "#d6a1ff", "#ffcd70"),
  "ning-yao": dark("剑气长城", "sword", "#0d172a", "#c1d8ff", "#92bce4", "#e0d1b7"),
  "lu-xue-qi": light("天琊霜华", "frost", "#deeefa", "#254c85", "#245e84", "#66557e"),
  "bi-yao": dark("合欢碧铃", "lotus", "#07251f", "#72e3ad", "#abe8d9", "#f6d581"),
  "li-mu-wan": light("云天丹韵", "elixir", "#e8f4f6", "#315d85", "#38635e", "#835930"),
  "nan-gong-wan": light("朱雀环月", "moon", "#fff1e7", "#973e3a", "#893f58", "#82502a"),
  "huo-ling-er": dark("火桑如约", "flame", "#380f09", "#ffa577", "#ffe09a", "#ffbf60"),
  "ying-huan-huan": light("冰弦凝雪", "strings", "#e1eeff", "#375898", "#793557", "#685078"),
  "sang-sang": dark("永夜微灯", "sun", "#221c18", "#e5b879", "#f1c8a7", "#ffd597"),
  "qian-ren-xue": light("天使圣辉", "sun", "#fff3d8", "#81521a", "#79512b", "#785017"),
  "yun-yun": light("云岚风起", "tide", "#e2f4ef", "#215e63", "#2c6375", "#825721"),
  "zi-ling": dark("紫烟幽兰", "leaf", "#29193a", "#d4a5ff", "#f0b4d8", "#efc69b"),
  "xiao-yi-xian": light("幽谷药草", "elixir", "#efe9f9", "#624586", "#406250", "#7c5332")
};

// Each path is one engraved segment of a 600 × 600 dial, at twelve o'clock.
const engravings = {
  sword: [12,"M0 12 8 101 3 117 24 123 0 130 -24 123 -3 117 -8 101Z M0 35V149 M-4 149h8"],
  flame: [11,"M-28 125Q-43 92 -7 64Q5 54 0 23C46 67 4 74 31 96Q43 84 37 72Q72 112 19 144Q39 119 10 91Q13 131 -28 125Z"],
  lotus: [12,"M0 24C-6 57 -86 86 0 157C86 86 6 57 0 24Z M0 59Q-34 109 0 145Q34 109 0 59Z"],
  leaf: [9,"M-24 163Q47 78 26 19C-42 53 -43 94 -24 163Z M-25 161Q-7 69 26 19 M-15 120 11 97 M-7 89 -17 65"],
  feather: [15,"M-36 149Q-43 85 27 16Q39 44 26 65L9 76 24 74Q16 106 -36 149Z M-40 160Q-3 74 22 32"],
  stars: [8,"M0 10Q4 65 33 70Q4 75 0 130Q-4 75 -33 70Q-4 65 0 10Z M33 70 87 96 121 115 M87 88V104 M79 96H95"],
  sun: [24,"M0 8 8 94 0 131 -8 94Z M19 62 14 109"],
  seal: [8,"M-54 94V55L0 26 54 55V94L0 124Z M-36 66 0 44 36 66 0 88Z M-19 77V90L0 101 19 90V77 M0 0V70"],
  thunder: [8,"M14 11 -51 95 -13 93 -35 159 61 59 13 65Z M-62 106 -30 105 -42 138"],
  bow: [4,"M-155 121Q-92 104 -78 81T0 51Q62 55 78 81T155 121Z M0 7V169 M-14 42 0 7 14 42 0 34Z"],
  wing: [6,"M0 137Q-97 100 -64 33Q-3 51 0 137Q3 51 64 33Q97 100 0 137Z M0 137Q76 73 71 132Q60 165 0 137Q-60 165 -71 132Q-76 73 0 137Z"],
  frost: [6,"M0 8V159 M-27 32 0 60 27 32 M-52 52 0 104 52 52 M-52 78H-26V52 M52 78H26V52 M-24 119 0 97 24 119 0 141Z"],
  gear: [16,"M-46 75H-25L-19 36H19L25 75H46 M-40 103H40 M-18 126H18V149H-18Z M0 50V104"],
  bamboo: [5,"M-86 151 -11 29 M-71 127 -52 138 M-34 71 -22 79 M-54 98Q-59 53 -86 32Q-82 89 -54 98Q20 21 94 51Q34 49 -54 98Q57 66 72 121Q4 78 -54 98Z"],
  scroll: [8,"M-57 49Q-23 47 0 63Q23 47 57 49V125Q28 120 0 141Q-28 120 -57 125Z M0 63V141 M-41 65V106 M-28 67V111 M-15 73V98 M41 65V106 M28 67V93 M15 73V117"],
  moon: [6,"M19 28A58 58 0 1 0 52 111A57 57 0 0 1 19 28Z M28 46V88 M13 67H43"],
  tide: [7,"M-108 82Q-66 136 -18 70C26 11 103 51 75 97C52 133 7 99 32 77Q58 60 59 90 M-101 101Q-44 161 1 85Q0 127 51 132"],
  strings: [4,"M-142 109Q-15 55 146 113 M-126 122Q-15 69 126 122 M-104 133Q-15 85 104 133 M-31 60 0 20 31 60 0 149Z M0 20V149"],
  scale: [12,"M-56 97Q-28 27 0 21Q28 27 56 97Q28 89 0 141Q-28 89 -56 97Z M-31 89 0 46 31 89 0 115Z M0 56V105"],
  elixir: [8,"M-27 42H27L14 70A43 43 0 1 1 -14 70Z M-38 58H38 M-33 111Q0 90 33 111Q0 132 -33 111Z M-16 38Q-25 19 7 14"]
};

function motifUrl({pattern, accent, gold}) {
  const engraving = engravings[pattern];
  if (!engraving) return "./" + pattern + ".svg";
  const [count, path] = engraving;
  const marks = Array.from({length:count}, (_, i) =>
    '<use href="#mark" transform="rotate(' + i * 360 / count + ' 300 300)"/>').join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600" fill="none">
    <defs>
      <path id="mark" d="${path}" stroke="${gold}" stroke-width="2.2" stroke-linejoin="round" transform="translate(300 0)"/>
      <radialGradient id="clear" cx=".58" cy=".2" r=".32"><stop offset=".48"/><stop offset="1" stop-color="white"/></radialGradient>
      <mask id="portrait"><rect width="600" height="600" fill="url(#clear)"/></mask>
    </defs>
    <g mask="url(#portrait)" stroke="${accent}">
      <circle cx="300" cy="300" r="237" stroke-width="2"/>
      <circle cx="300" cy="300" r="224" stroke-width="6" stroke-dasharray="1 10"/>
      <circle cx="300" cy="300" r="180" stroke-width="2"/>
      ${marks}
    </g>
  </svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}

function getRoleTheme(key) {
  return ROLE_THEMES[key] || DEFAULT_ROLE_THEME;
}

const themeRoot = document.documentElement;
const nextMode = {star:"light", light:"dark", dark:"star"};
const readingModes = { star: "紫霄", light: "青玉", dark: "玄夜" };

function applyRoleTheme(id) {
  const theme = getRoleTheme(id);
  themeRoot.dataset.pattern = theme.pattern;
  themeRoot.classList.toggle("light-palette", !!theme.light);
  themeRoot.style.setProperty("--motif", 'url("' + motifUrl(theme) + '")');
  for (const [name, color] of Object.entries(theme)) {
    if (name !== "name" && name !== "pattern" && name !== "light") themeRoot.style.setProperty("--role-" + name, color);
  }
  document.getElementById("role-title").textContent = theme.name;
  const mode = themeRoot.dataset.theme;
  const label = mode === "star" && id ? "命盘" : readingModes[mode];
  document.querySelector(".theme-toggle-label").textContent = label;
  const next = id && nextMode[mode] === "star" ? "命盘" : readingModes[nextMode[mode]];
  document.getElementById("theme-toggle").setAttribute("aria-label", "当前主题：" + label + "，切换为" + next);
  document.querySelector('meta[name="theme-color"]').content =
    mode === "light" ? "#b9ddd3" : mode === "dark" ? "#07110f" : theme.bg;
}

function applyTheme(mode) {
  if (!Object.hasOwn(readingModes, mode)) mode = "star";
  themeRoot.dataset.theme = mode;
  applyRoleTheme(themeRoot.dataset.role);
}

function setScene(screen) {
  if (screen === "result-screen") {
    themeRoot.dataset.role = CHARACTER_IMAGES[state.gender][state.lastResult.key];
  } else {
    delete themeRoot.dataset.role;
  }
  applyRoleTheme(themeRoot.dataset.role);
}

const realms = ["入道", "炼气", "筑基", "金丹", "元婴", "化神", "渡劫"];
function showJourney(index, advanced) {
  const stage = Math.floor(index / 6);
  const stars = document.getElementById("journey");
  if (!stars.children.length) {
    realms.forEach((realm,i) => {
      const star = document.createElement("li");
      star.setAttribute("aria-label", realm + " · " + QUESTIONS[i*6][0]);
      stars.append(star);
    });
  }
  Array.from(stars.children).forEach((node,i) => {
    node.classList.toggle("lit", i < stage);
    if (i === stage) node.setAttribute("aria-current","step");
    else node.removeAttribute("aria-current");
  });
  const realm = document.getElementById("realm");
  realm.textContent = realms[stage];
  const burst = advanced && index % 6 === 0;

  realm.title = QUESTIONS[index][0];
  const reduced = motionPreference.matches;
  if (reduced || themeRoot.classList.contains("still") || document.hidden || !Element.prototype.animate || !document.getElementById("quiz-screen").classList.contains("active")) return;
  const card = document.querySelector(".question-card");
  stopQuestionMotion();
  card.animate([{opacity:.68, transform:"translateY(5px)"}, {opacity:1, transform:"none"}],
    {duration:210, easing:"cubic-bezier(.16,1,.3,1)"});
  if (burst) {
    const flare = document.getElementById("realm-flare");
    flare.textContent = "踏入" + realms[stage] + "境";
    flare.animate([{opacity:0}, {opacity:1,offset:.18}, {opacity:1,offset:.77}, {opacity:0}],460);
  }
}

function stopQuestionMotion() {
  document.querySelectorAll(".question-card, #realm-flare").forEach(el =>
    el.getAnimations?.().forEach(animation => animation.cancel()));
}
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
motionPreference.addEventListener?.("change", stopQuestionMotion);
function pauseSky() {
  if (document.hidden) stopQuestionMotion();
  themeRoot.classList.toggle("sky-paused",document.hidden);
}
document.addEventListener("visibilitychange",pauseSky);
pauseSky();
