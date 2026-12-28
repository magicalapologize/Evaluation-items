const PRODUCT_IDS = new Set([
  "solo-business",
  "love-personality",
  "workplace-madness",
  "three-kingdoms-advisor", "three-kingdoms-general",
  "historical-emperor",
  "historical-heroines",
  "cultivation-protagonist",
  "talent-career",
  "love-simulation",
  "seven-sins",
  "socialization-degree",
  "talent-discovery",
  "mbti-ideal-type"
]);

const PLAN_LABELS = {
  monthly: "月度会员",
  quarterly: "季度会员",
  annual: "年度会员",
  lifetime: "终身会员"
};

const SESSION_COOKIE = "yundu_member_session";
const SESSION_DAYS = 30;
const MAX_ACTIVE_SESSIONS = 2;
const MAX_LOGIN_FAILURES = 10;
const PASSWORD_ITERATIONS = 100000;

function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function normalizeCode(value) {
  return String(value || "").trim().toUpperCase().replace(/\s+/g, "");
}

function addDays(date, days) {
  return new Date(date.getTime() + days * 86400000);
}

function parseCookies(request) {
  const cookies = {};
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) cookies[key] = decodeURIComponent(value);
  }
  return cookies;
}

function sessionCookie(token, maxAge = SESSION_DAYS * 86400) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

function isSameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  return origin === new URL(request.url).origin;
}

function randomToken(byteLength = 32) {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256(value) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function normalizeUsername(value) {
  return String(value || "").trim().normalize("NFKC");
}

function isValidUsername(username) {
  const length = Array.from(username).length;
  return length >= 1 && length <= 6 && /^[\p{Script=Han}A-Za-z0-9]+$/u.test(username);
}

function isValidPassword(password) {
  if (typeof password !== "string") return false;
  const length = Array.from(password).length;
  return length >= 6 && length <= 64 && /^[\p{L}\p{N}\p{P}]+$/u.test(password);
}

async function hashPassword(password, saltHex, iterations = PASSWORD_ITERATIONS) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const salt = new Uint8Array(saltHex.match(/.{2}/g).map((byte) => parseInt(byte, 16)));
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    256
  );
  return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hashesMatch(left, right) {
  if (!left || !right || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function isMemberActive(member, now = new Date()) {
  if (!member || member.status !== "active") return false;
  if (!member.expires_at) return true;
  return new Date(member.expires_at).getTime() > now.getTime();
}

function serializeMember(member) {
  const active = isMemberActive(member);
  return {
    authenticated: true,
    active,
    tier: "super",
    tierLabel: "超级会员",
    username: member.username,
    planType: member.plan_type,
    planLabel: PLAN_LABELS[member.plan_type] || "超级会员",
    codeHint: member.code_hint,
    activatedAt: member.activated_at,
    expiresAt: member.expires_at,
    lifetime: !member.expires_at,
    status: active ? "active" : member.status === "active" ? "expired" : member.status
  };
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// 商品码与验收权限分离。仅为三国人物的验收浏览器签发限时许可。
const REVIEW_PATH = "/api/three-kingdoms-review";
const REVIEW_COOKIE = "__Secure-sg_review";
const CULTIVATION_REVIEW_PATH = "/api/cultivation-review";

async function reviewAccess(request, env) {
  const key = env.SG_REVIEW_KEY;
  const configured = typeof key === "string" && key.length >= 32;
  const lifetime = 7 * 86400;
  const now = Math.floor(Date.now() / 1000);
  const sign = async expires => {
    const encoder = new TextEncoder();
    const signingKey = await crypto.subtle.importKey("raw", encoder.encode(key),
      { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = await crypto.subtle.sign("HMAC", signingKey, encoder.encode("sg-review:" + expires));
    return expires + "." + btoa(String.fromCharCode(...new Uint8Array(mac)));
  };
  if (request.method === "GET") {
    const value = (request.headers.get("Cookie") || "").split(";")
      .map(item => item.trim()).find(item => item.startsWith(REVIEW_COOKIE + "="))
      ?.slice(REVIEW_COOKIE.length + 1);
    const expires = Number(value?.split(".")[0]);
    const enabled = configured && expires > now && expires <= now + lifetime && value === await sign(expires);
    return json({ enabled });
  }
  if (request.method !== "POST") return json({success:false}, 405);
  const form = await request.formData().catch(() => null);
  if (!configured || form?.get("key") !== key) return json({success:false}, 403);
  return new Response(null, { status: 303, headers: {
    "Location": "/tests/three-kingdoms-general/",
    "Cache-Control": "no-store",
    "Set-Cookie": REVIEW_COOKIE + "=" + await sign(now + lifetime)
      + "; Path=" + REVIEW_PATH + "; HttpOnly; Secure; SameSite=Lax; Max-Age=" + lifetime
  }});
}

async function cultivationReviewAccess(request, env) {
  if (request.method !== "POST") return json({ success: false, message: "请求方法不支持" }, 405);
  const configured = typeof env.CULTIVATION_REVIEW_CODE === "string" && env.CULTIVATION_REVIEW_CODE.length >= 12;
  if (!configured) return json({ success: false, message: "验收入口未配置" }, 503);
  const body = await readJson(request);
  const code = normalizeCode(body?.code);
  if (code !== normalizeCode(env.CULTIVATION_REVIEW_CODE)) {
    return json({ success: false, message: "验收码无效" }, 403);
  }
  return json({ success: true, review: true });
}

async function verifyCode(request, env) {
  if (request.method !== "POST") {
    return json({ success: false, message: "仅支持 POST 请求" }, 405);
  }

  const body = await readJson(request);
  if (!body) {
    return json({ success: false, message: "请求格式不正确" }, 400);
  }

  const productId = String(body.productId || "").trim();
  const code = normalizeCode(body.code);

  if (!PRODUCT_IDS.has(productId)) {
    return json({ success: false, message: "测试项目不存在" }, 400);
  }

  if (!code || code.length > 64) {
    return json({ success: false, message: "请输入有效的测试码" }, 400);
  }

  try {
    const acceptedProducts = productId === "talent-discovery"
      ? ["talent-discovery", "talent-career"]
      : [productId];
    const placeholders = acceptedProducts.map(() => "?").join(", ");
    const record = await env.DB
      .prepare(`
        SELECT 1
        FROM daily_codes
        WHERE product_id IN (${placeholders})
          AND UPPER(code) = ?
          AND enabled = 1
        LIMIT 1
      `)
      .bind(...acceptedProducts, code)
      .first();

    if (!record) {
      return json({
        success: false,
        message: "测试码无效或已停用，请检查发货信息"
      }, 403);
    }

    return json({ success: true });
  } catch (error) {
    console.error("D1 verification failed", error);
    return json({ success: false, message: "验证服务暂不可用，请稍后再试" }, 503);
  }
}

const MAX_RESULT_SNAPSHOT_BYTES = 64 * 1024;

function validateResultSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object") return "测试记录无效";
  if (snapshot.schemaVersion !== 1) return "测试记录版本无效";
  if (!PRODUCT_IDS.has(snapshot.productId)) return "测试项目不存在";
  if (typeof snapshot.attemptId !== "string" || !snapshot.attemptId || snapshot.attemptId.length > 80) return "测试记录标识无效";
  if (typeof snapshot.productTitle !== "string" || !snapshot.productTitle || snapshot.productTitle.length > 80) return "测试名称无效";
  if (!snapshot.result || typeof snapshot.result.name !== "string" || !snapshot.result.name || snapshot.result.name.length > 100) return "测试结果无效";
  const image = String(snapshot.result.image || "");
  if (image && (!image.startsWith("/images/") || image.includes("..") || image.includes(":"))) return "图片路径无效";
  if (!Array.isArray(snapshot.tags) || !Array.isArray(snapshot.overview) || !Array.isArray(snapshot.dimensions) || !Array.isArray(snapshot.sections)) return "测试内容无效";
  if (!snapshot.createdAt || Number.isNaN(Date.parse(snapshot.createdAt))) return "完成时间无效";
  if (new TextEncoder().encode(JSON.stringify(snapshot)).length > MAX_RESULT_SNAPSHOT_BYTES) return "测试记录内容过大";
  return "";
}

function parseResultSnapshot(row) {
  try { return JSON.parse(row.snapshot_json); } catch { return null; }
}

function serializeResultPreview(row) {
  const snapshot = parseResultSnapshot(row);
  return { id: row.id, productId: row.product_id, productTitle: snapshot?.productTitle || row.product_id, resultName: snapshot?.result?.name || "历史结果", createdAt: row.created_at };
}

async function requireMember(request, env) {
  const member = await getMemberFromRequest(request, env);
  return member && member.status !== "disabled" ? member : null;
}

async function findMemberResultByAttempt(env, memberId, attemptId) {
  return env.DB.prepare("SELECT id, member_id, attempt_id, product_id, snapshot_json, created_at FROM test_results WHERE member_id = ? AND attempt_id = ? LIMIT 1").bind(memberId, attemptId).first();
}

async function createMemberResult(request, env) {
  if (request.method !== "POST") return json({ success: false, message: "仅支持 POST 请求" }, 405);
  if (!isSameOrigin(request)) return json({ success: false, message: "请求来源不正确" }, 403);
  const member = await requireMember(request, env);
  if (!member) return json({ success: false, message: "请先登录会员" }, 401);
  const body = await readJson(request);
  const snapshot = body?.snapshot;
  const validationError = validateResultSnapshot(snapshot);
  if (validationError) return json({ success: false, message: validationError }, 400);
  const existing = await findMemberResultByAttempt(env, member.id, snapshot.attemptId);
  if (existing) return json({ success: true, record: { ...existing, snapshot: parseResultSnapshot(existing) } });
  const id = crypto.randomUUID();
  try {
    await env.DB.prepare("INSERT INTO test_results (id, member_id, attempt_id, product_id, snapshot_json, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, member.id, snapshot.attemptId, snapshot.productId, JSON.stringify(snapshot), snapshot.createdAt).run();
  } catch (error) {
    const raced = await findMemberResultByAttempt(env, member.id, snapshot.attemptId);
    if (!raced) throw error;
    return json({ success: true, record: { ...raced, snapshot: parseResultSnapshot(raced) } });
  }
  return json({ success: true, record: { id, memberId: member.id, attemptId: snapshot.attemptId, productId: snapshot.productId, snapshot, createdAt: snapshot.createdAt } }, 201);
}

async function listMemberResults(request, env) {
  if (request.method !== "GET") return json({ success: false, message: "仅支持 GET 请求" }, 405);
  const member = await requireMember(request, env);
  if (!member) return json({ success: false, message: "请先登录会员" }, 401);
  const result = await env.DB.prepare("SELECT id, member_id, attempt_id, product_id, snapshot_json, created_at FROM test_results WHERE member_id = ? ORDER BY created_at DESC, id DESC").bind(member.id).all();
  return json({ success: true, records: (result.results || []).map(serializeResultPreview) });
}

async function getMemberResult(request, env, resultId) {
  if (request.method !== "GET") return json({ success: false, message: "仅支持 GET 请求" }, 405);
  const member = await requireMember(request, env);
  if (!member) return json({ success: false, message: "请先登录会员" }, 401);
  const row = await env.DB.prepare("SELECT id, member_id, attempt_id, product_id, snapshot_json, created_at FROM test_results WHERE id = ? AND member_id = ? LIMIT 1").bind(resultId, member.id).first();
  if (!row) return json({ success: false, message: "测试记录不存在" }, 404);
  const snapshot = parseResultSnapshot(row);
  if (!snapshot) return json({ success: false, message: "测试记录暂时无法展示" }, 422);
  return json({ success: true, record: { ...row, snapshot } });
}

async function deleteMemberResult(request, env, resultId) {
  if (request.method !== "DELETE") return json({ success: false, message: "仅支持 DELETE 请求" }, 405);
  if (!isSameOrigin(request)) return json({ success: false, message: "请求来源不正确" }, 403);
  const member = await requireMember(request, env);
  if (!member) return json({ success: false, message: "请先登录会员" }, 401);
  const deleted = await env.DB.prepare("DELETE FROM test_results WHERE id = ? AND member_id = ?").bind(resultId, member.id).run();
  if (Number(deleted.meta?.changes || 0) !== 1) return json({ success: false, message: "测试记录不存在" }, 404);
  return json({ success: true });
}

async function getMemberFromRequest(request, env) {
  const token = parseCookies(request)[SESSION_COOKIE];
  if (!token || token.length > 128) return null;

  const tokenHash = await sha256(token);
  const member = await env.DB
    .prepare(`
      SELECT m.id, m.username, m.code_hint, m.plan_type, m.status, m.activated_at, m.expires_at,
             s.id AS session_id
      FROM member_sessions s
      JOIN members m ON m.id = s.member_id
      WHERE s.token_hash = ?
        AND s.revoked_at IS NULL
        AND s.expires_at > ?
      LIMIT 1
    `)
    .bind(tokenHash, new Date().toISOString())
    .first();

  if (!member) return null;

  await env.DB
    .prepare("UPDATE member_sessions SET last_seen_at = ? WHERE id = ?")
    .bind(new Date().toISOString(), member.session_id)
    .run();

  return member;
}

async function createSession(env, memberId) {
  const token = randomToken();
  const tokenHash = await sha256(token);
  const now = new Date();
  const sessionId = crypto.randomUUID();
  const expiresAt = addDays(now, SESSION_DAYS).toISOString();

  await env.DB.batch([
    env.DB
      .prepare(`
        INSERT INTO member_sessions
          (id, member_id, token_hash, created_at, expires_at, last_seen_at, revoked_at)
        VALUES (?, ?, ?, ?, ?, ?, NULL)
      `)
      .bind(sessionId, memberId, tokenHash, now.toISOString(), expiresAt, now.toISOString()),
    env.DB
      .prepare(`
        UPDATE member_sessions
        SET revoked_at = ?
        WHERE member_id = ?
          AND revoked_at IS NULL
          AND id NOT IN (
            SELECT id
            FROM member_sessions
            WHERE member_id = ? AND revoked_at IS NULL
            ORDER BY created_at DESC, id DESC
            LIMIT ?
          )
      `)
      .bind(now.toISOString(), memberId, memberId, MAX_ACTIVE_SESSIONS)
  ]);

  return token;
}

function getClientKey(request) {
  return (request.headers.get("CF-Connecting-IP") || "local").slice(0, 80);
}

async function isRateLimited(request, env) {
  const since = new Date(Date.now() - 15 * 60000).toISOString();
  const result = await env.DB
    .prepare(`
      SELECT COUNT(*) AS count
      FROM member_auth_attempts
      WHERE client_key = ? AND success = 0 AND attempted_at >= ?
    `)
    .bind(getClientKey(request), since)
    .first();
  return Number(result?.count || 0) >= MAX_LOGIN_FAILURES;
}

async function recordAuthAttempt(request, env, success) {
  await env.DB
    .prepare(`
      INSERT INTO member_auth_attempts (client_key, success, attempted_at)
      VALUES (?, ?, ?)
    `)
    .bind(getClientKey(request), success ? 1 : 0, new Date().toISOString())
    .run();
}

async function memberRegister(request, env) {
  if (request.method !== "POST") return json({ success: false, message: "仅支持 POST 请求" }, 405);
  if (!isSameOrigin(request)) return json({ success: false, message: "请求来源不正确" }, 403);

  const body = await readJson(request);
  const code = normalizeCode(body?.code);
  const username = normalizeUsername(body?.username);
  const usernameNormalized = username.toLocaleLowerCase("zh-CN");
  const password = body?.password;
  if (!code || code.length < 16 || code.length > 64) {
    return json({ success: false, message: "请输入有效的会员激活码" }, 400);
  }
  if (!isValidUsername(username)) {
    return json({ success: false, message: "用户名仅支持中文、字母或数字，最多 6 个字符" }, 400);
  }
  if (!isValidPassword(password)) {
    return json({ success: false, message: "密码需为 6-64 位数字、字母或标点符号，不能包含空格" }, 400);
  }

  try {
    if (await isRateLimited(request, env)) {
      return json({ success: false, message: "尝试次数过多，请15分钟后再试" }, 429);
    }

    const codeHash = await sha256(code);
    const usernameExists = await env.DB
      .prepare("SELECT 1 FROM members WHERE username_normalized = ? LIMIT 1")
      .bind(usernameNormalized)
      .first();
    if (usernameExists) {
      await recordAuthAttempt(request, env, false);
      return json({ success: false, message: "该用户名已被使用，请换一个用户名" }, 409);
    }

    let member = await env.DB
      .prepare(`
        SELECT id, username, code_hint, plan_type, status, activated_at, expires_at
        FROM members
        WHERE login_code_hash = ?
        LIMIT 1
      `)
      .bind(codeHash)
      .first();

    const salt = randomToken(16);
    const passwordHash = await hashPassword(password, salt);

    if (member) {
      if (member.username) {
        await recordAuthAttempt(request, env, false);
        return json({ success: false, message: "该激活码已经创建过账号，请直接使用用户名和密码登录" }, 409);
      }

      const claimed = await env.DB
        .prepare(`
          UPDATE members
          SET username = ?, username_normalized = ?, password_hash = ?, password_salt = ?,
              password_iterations = ?, updated_at = ?
          WHERE id = ? AND username IS NULL
        `)
        .bind(username, usernameNormalized, passwordHash, salt, PASSWORD_ITERATIONS, new Date().toISOString(), member.id)
        .run();
      if (Number(claimed.meta?.changes || 0) !== 1) {
        await recordAuthAttempt(request, env, false);
        return json({ success: false, message: "该激活码已经创建过账号，请直接登录" }, 409);
      }
      member.username = username;
    } else {
      const activation = await env.DB
        .prepare(`
          SELECT id, code_hint, plan_type, duration_days
          FROM member_activation_codes
          WHERE code_hash = ? AND status = 'unused'
          LIMIT 1
        `)
        .bind(codeHash)
        .first();

      if (!activation) {
        await recordAuthAttempt(request, env, false);
        return json({ success: false, message: "激活码无效、已使用或已被禁用" }, 403);
      }

      const now = new Date();
      const memberId = crypto.randomUUID();
      const expiresAt = activation.duration_days === null
        ? null
        : addDays(now, Number(activation.duration_days)).toISOString();

      try {
        const activationResults = await env.DB.batch([
          env.DB
            .prepare(`
              INSERT INTO members
                (id, login_code_hash, username, username_normalized, password_hash, password_salt,
                 password_iterations, code_hint, plan_type, status, activated_at, expires_at, created_at, updated_at)
              SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?
              FROM member_activation_codes
              WHERE id = ? AND status = 'unused'
            `)
            .bind(memberId, codeHash, username, usernameNormalized, passwordHash, salt, PASSWORD_ITERATIONS,
              activation.code_hint, activation.plan_type, now.toISOString(), expiresAt, now.toISOString(), now.toISOString(), activation.id),
          env.DB
            .prepare(`
              UPDATE member_activation_codes
              SET status = 'redeemed', redeemed_by = ?, redeemed_at = ?
              WHERE id = ?
                AND status = 'unused'
                AND EXISTS (SELECT 1 FROM members WHERE id = ?)
            `)
            .bind(memberId, now.toISOString(), activation.id, memberId)
        ]);

        if (Number(activationResults[0]?.meta?.changes || 0) !== 1 || Number(activationResults[1]?.meta?.changes || 0) !== 1) {
          await recordAuthAttempt(request, env, false);
          return json({ success: false, message: "该激活码已被使用，请使用已创建的账号登录" }, 409);
        }
      } catch (error) {
        const existingMember = await env.DB
          .prepare(`
            SELECT id, username, code_hint, plan_type, status, activated_at, expires_at
            FROM members WHERE login_code_hash = ? LIMIT 1
          `)
          .bind(codeHash)
          .first();
        if (!existingMember) throw error;
        await recordAuthAttempt(request, env, false);
        return json({ success: false, message: "该激活码已被使用，请使用已创建的账号登录" }, 409);
      }

      if (!member) {
        member = {
          id: memberId,
          username,
          code_hint: activation.code_hint,
          plan_type: activation.plan_type,
          status: "active",
          activated_at: now.toISOString(),
          expires_at: expiresAt
        };
      }
    }

    if (member.status === "disabled") {
      await recordAuthAttempt(request, env, false);
      return json({ success: false, message: "该会员已被停用，请联系店铺客服" }, 403);
    }

    const token = await createSession(env, member.id);
    await recordAuthAttempt(request, env, true);
    return json({ success: true, member: serializeMember(member) }, 200, {
      "Set-Cookie": sessionCookie(token)
    });
  } catch (error) {
    if (String(error?.message || "").includes("members.username_normalized")) {
      return json({ success: false, message: "该用户名已被使用，请换一个用户名" }, 409);
    }
    console.error("Member registration failed", error);
    return json({ success: false, message: "会员注册服务暂不可用，请稍后再试" }, 503);
  }
}

async function memberLogin(request, env) {
  if (request.method !== "POST") return json({ success: false, message: "仅支持 POST 请求" }, 405);
  if (!isSameOrigin(request)) return json({ success: false, message: "请求来源不正确" }, 403);

  const body = await readJson(request);
  const username = normalizeUsername(body?.username);
  const password = body?.password;
  if (!isValidUsername(username) || !isValidPassword(password)) {
    return json({ success: false, message: "用户名或密码不正确" }, 400);
  }

  try {
    if (await isRateLimited(request, env)) {
      return json({ success: false, message: "尝试次数过多，请15分钟后再试" }, 429);
    }

    const member = await env.DB
      .prepare(`
        SELECT id, username, password_hash, password_salt, password_iterations,
               code_hint, plan_type, status, activated_at, expires_at
        FROM members
        WHERE username_normalized = ?
        LIMIT 1
      `)
      .bind(username.toLocaleLowerCase("zh-CN"))
      .first();

    if (!member || !member.password_hash || !member.password_salt) {
      await recordAuthAttempt(request, env, false);
      return json({ success: false, message: "用户名或密码不正确" }, 403);
    }

    const passwordHash = await hashPassword(password, member.password_salt, Number(member.password_iterations || PASSWORD_ITERATIONS));
    if (!hashesMatch(passwordHash, member.password_hash)) {
      await recordAuthAttempt(request, env, false);
      return json({ success: false, message: "用户名或密码不正确" }, 403);
    }
    if (member.status === "disabled") {
      await recordAuthAttempt(request, env, false);
      return json({ success: false, message: "该会员已被停用，请联系店铺客服" }, 403);
    }

    const token = await createSession(env, member.id);
    await recordAuthAttempt(request, env, true);
    return json({ success: true, member: serializeMember(member) }, 200, {
      "Set-Cookie": sessionCookie(token)
    });
  } catch (error) {
    console.error("Member login failed", error);
    return json({ success: false, message: "会员登录服务暂不可用，请稍后再试" }, 503);
  }
}

async function memberMe(request, env) {
  if (request.method !== "GET") return json({ success: false, message: "仅支持 GET 请求" }, 405);
  try {
    const member = await getMemberFromRequest(request, env);
    if (!member) {
      return json({ success: true, member: { authenticated: false, active: false } });
    }
    return json({ success: true, member: serializeMember(member) });
  } catch (error) {
    console.error("Member status failed", error);
    return json({ success: false, message: "会员状态暂时无法读取" }, 503);
  }
}

async function memberLogout(request, env) {
  if (request.method !== "POST") return json({ success: false, message: "仅支持 POST 请求" }, 405);
  if (!isSameOrigin(request)) return json({ success: false, message: "请求来源不正确" }, 403);

  try {
    const token = parseCookies(request)[SESSION_COOKIE];
    if (token) {
      const tokenHash = await sha256(token);
      await env.DB
        .prepare("UPDATE member_sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL")
        .bind(new Date().toISOString(), tokenHash)
        .run();
    }
    return json({ success: true }, 200, { "Set-Cookie": clearSessionCookie() });
  } catch (error) {
    console.error("Member logout failed", error);
    return json({ success: false, message: "退出失败，请稍后再试" }, 503);
  }
}

async function memberRedeem(request, env) {
  if (request.method !== "POST") return json({ success: false, message: "仅支持 POST 请求" }, 405);
  if (!isSameOrigin(request)) return json({ success: false, message: "请求来源不正确" }, 403);

  const body = await readJson(request);
  const code = normalizeCode(body?.code);
  if (!code || code.length < 16 || code.length > 64) {
    return json({ success: false, message: "请输入有效的续费激活码" }, 400);
  }

  try {
    const member = await getMemberFromRequest(request, env);
    if (!member) return json({ success: false, message: "请先登录会员" }, 401);
    if (member.status === "disabled") return json({ success: false, message: "该会员已被停用" }, 403);
    if (!member.expires_at) return json({ success: false, message: "终身会员无需续费" }, 400);

    const codeHash = await sha256(code);
    const activation = await env.DB
      .prepare(`
        SELECT id, plan_type, duration_days
        FROM member_activation_codes
        WHERE code_hash = ? AND status = 'unused'
        LIMIT 1
      `)
      .bind(codeHash)
      .first();

    if (!activation) return json({ success: false, message: "续费码无效、已使用或已被禁用" }, 403);

    const now = new Date();
    const currentExpiry = new Date(member.expires_at);
    const base = currentExpiry.getTime() > now.getTime() ? currentExpiry : now;
    const expiresAt = activation.duration_days === null
      ? null
      : addDays(base, Number(activation.duration_days)).toISOString();

    const redeemResults = await env.DB.batch([
      env.DB
        .prepare(`
          UPDATE member_activation_codes
          SET status = 'redeemed', redeemed_by = ?, redeemed_at = ?
          WHERE id = ? AND status = 'unused'
        `)
        .bind(member.id, now.toISOString(), activation.id),
      env.DB
        .prepare(`
          UPDATE members
          SET plan_type = ?, status = 'active', expires_at = ?, updated_at = ?
          WHERE id = ?
            AND EXISTS (
              SELECT 1
              FROM member_activation_codes
              WHERE id = ? AND redeemed_by = ? AND redeemed_at = ?
            )
        `)
        .bind(activation.plan_type, expiresAt, now.toISOString(), member.id, activation.id, member.id, now.toISOString())
    ]);

    if (Number(redeemResults[0]?.meta?.changes || 0) !== 1 || Number(redeemResults[1]?.meta?.changes || 0) !== 1) {
      return json({ success: false, message: "该续费码已被使用，请更换新的激活码" }, 409);
    }

    const updated = {
      ...member,
      plan_type: activation.plan_type,
      status: "active",
      expires_at: expiresAt
    };
    return json({ success: true, member: serializeMember(updated) });
  } catch (error) {
    console.error("Member redeem failed", error);
    return json({ success: false, message: "续费服务暂不可用，请稍后再试" }, 503);
  }
}

async function handleMemberResults(request, env, resultId = null) {
  try {
    if (resultId) {
      if (request.method === "GET") return await getMemberResult(request, env, resultId);
      if (request.method === "DELETE") return await deleteMemberResult(request, env, resultId);
    } else {
      if (request.method === "POST") return await createMemberResult(request, env);
      if (request.method === "GET") return await listMemberResults(request, env);
    }
    return json({ success: false, message: "请求方法不支持" }, 405);
  } catch (error) {
    console.error("Member results failed", error);
    return json({ success: false, message: "测试记录服务暂不可用，请稍后再试" }, 503);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === REVIEW_PATH) return reviewAccess(request, env);
    if (url.pathname === CULTIVATION_REVIEW_PATH) return cultivationReviewAccess(request, env);
    if (url.pathname === "/api/verify-code") return verifyCode(request, env);
    if (url.pathname === "/api/member/register") return memberRegister(request, env);
    if (url.pathname === "/api/member/login") return memberLogin(request, env);
    if (url.pathname === "/api/member/me") return memberMe(request, env);
    if (url.pathname === "/api/member/logout") return memberLogout(request, env);
    if (url.pathname === "/api/member/redeem") return memberRedeem(request, env);
    if (url.pathname === "/api/member/results") return handleMemberResults(request, env);
    const resultMatch = url.pathname.match(/^\/api\/member\/results\/([0-9a-z-]+)$/i);
    if (resultMatch) return handleMemberResults(request, env, resultMatch[1]);

    return env.ASSETS.fetch(request);
  }
};
