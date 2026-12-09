import { Bot, InlineKeyboard, webhookCallback } from "grammy";
import { DurableObject } from "cloudflare:workers";
import C from "../public/content.json";

let ENV, ORIGIN = "", bot, BOTNAME = "";

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const hotOn = (s) => s.aud === "p" && s.hot;
const okW = (w, s) => (w === "x" ? hotOn(s) : w.includes(s.aud));
const pool = (o, s) => [...(o.fp || []), ...(o[s.aud] || []), ...(hotOn(s) ? o.x || [] : [])];

const getS = async (id) => (await ENV.SETTINGS.get("s:" + id, "json")) || { aud: "f", hot: false };
const putS = (id, s) => ENV.SETTINGS.put("s:" + id, JSON.stringify(s));

function make(kind, s) {
  if (kind === "q") return "💬 " + pick(C.q.filter((c) => okW(c.w, s)).flatMap((c) => c.l));
  if (kind === "t") return "🎭 Правда: " + pick(pool(C.td.t, s));
  if (kind === "d") return "🔥 Действие: " + pick(pool(C.td.d, s));
  if (kind === "w") { const p = pick(pool(C.wyr, s)); return `⚖️ Что выберешь?\n\n1️⃣ ${p[0]}\n2️⃣ ${p[1]}`; }
  if (kind === "h") return "👆 " + pick(pool(C.who, s)) + "\nПокажите пальцем на счёт три!";
  const q = pick(C.qs.filter((x) => okW(x.w, s)));
  return `🧭 ${q.t}\n${q.d}\n\n` + q.s.map((x, i) => `${i + 1}. ${x}`).join("\n");
}

function kb(ctx, kind) {
  const k = new InlineKeyboard().text("Ещё 🔄", "k:" + kind);
  if (ctx.chat && ctx.chat.type === "private") k.row().webApp("🎲 Открыть приложение", ORIGIN);
  return k;
}

function modeKb(s) {
  const k = new InlineKeyboard()
    .text((s.aud === "f" ? "✅ " : "") + "Друзья", "m:f")
    .text((s.aud === "p" ? "✅ " : "") + "Пара", "m:p").row();
  if (s.aud === "p") k.text(s.hot ? "🔥 18+ включён (выключить)" : "🔥 Включить 18+", s.hot ? "m:off" : "m:ask");
  return k;
}
const modeText = (s) => `Режим: ${s.aud === "p" ? "пара" : "друзья"}${hotOn(s) ? ", 18+" : ""}`;

function getBot(env) {
  if (bot) return bot;
  bot = new Bot(env.BOT_TOKEN);

  bot.command("start", (ctx) => {
    const m = /^r_([A-Z0-9]{4,8})$/.exec(ctx.match || "");
    if (m)
      return ctx.reply("Тебя зовут играть вдвоём! Нажми кнопку, чтобы войти в комнату " + m[1] + ".",
        { reply_markup: new InlineKeyboard().webApp("🎲 Войти в комнату", ORIGIN + "/room?r=" + m[1]) });
    const k = new InlineKeyboard();
    if (ctx.chat.type === "private") k.webApp("🎲 Открыть приложение", ORIGIN).row().webApp("👫 Играть с двух телефонов", ORIGIN + "/room").row();
    k.text("⚙️ Режим: друзья / пара / 18+", "m:open");
    return ctx.reply(
      "Привет! Я помогу провести время вдвоём: вопросы, «правда или действие», «что выберешь», квесты.\n\n" +
        "Открой приложение кнопкой ниже или играй прямо в чате:\n/question /truth /dare /wyr /who /quest\n/mode — друзья, пара или 18+",
      { reply_markup: k }
    );
  });

  const cmds = { question: "q", truth: "t", dare: "d", wyr: "w", who: "h", quest: "z" };
  for (const [c, kind] of Object.entries(cmds))
    bot.command(c, async (ctx) => ctx.reply(make(kind, await getS(ctx.chat.id)), { reply_markup: kb(ctx, kind) }));

  bot.command("mode", async (ctx) => { const s = await getS(ctx.chat.id); return ctx.reply(modeText(s), { reply_markup: modeKb(s) }); });

  bot.on("callback_query:data", async (ctx) => {
    const d = ctx.callbackQuery.data, id = ctx.chat.id, s = await getS(id);
    await ctx.answerCallbackQuery();
    if (d.startsWith("k:")) return ctx.reply(make(d.slice(2), s), { reply_markup: kb(ctx, d.slice(2)) });
    if (d === "m:ask")
      return ctx.reply(
        "Раздел 18+ только для взрослых пар и только по обоюдному согласию. Любой вопрос можно пропустить. Вам обоим есть 18?",
        { reply_markup: new InlineKeyboard().text("Да, нам есть 18", "m:on").text("Отмена", "m:open") }
      );
    if (d === "m:f") { s.aud = "f"; s.hot = false; }
    if (d === "m:p") s.aud = "p";
    if (d === "m:on") { s.aud = "p"; s.hot = true; }
    if (d === "m:off") s.hot = false;
    await putS(id, s);
    return ctx.reply(modeText(s), { reply_markup: modeKb(s) });
  });

  bot.catch((e) => console.error("Ошибка бота:", e.error || e));
  return bot;
}

export default {
  async fetch(request, env) {
    ENV = env;
    const url = new URL(request.url);
    ORIGIN = url.origin;

    // Одноразовая настройка: https://<адрес>/setup?key=<WEBHOOK_SECRET>
    if (url.pathname === "/setup") {
      if (!env.WEBHOOK_SECRET || url.searchParams.get("key") !== env.WEBHOOK_SECRET)
        return new Response("forbidden", { status: 403 });
      const b = getBot(env);
      await b.api.setWebhook(ORIGIN + "/webhook", {
        secret_token: env.WEBHOOK_SECRET,
        allowed_updates: ["message", "callback_query"],
      });
      await b.api.setMyCommands([
        { command: "start", description: "Начать" },
        { command: "question", description: "Вопрос" },
        { command: "truth", description: "Правда" },
        { command: "dare", description: "Действие" },
        { command: "wyr", description: "Что выберешь?" },
        { command: "who", description: "Кто из нас?" },
        { command: "quest", description: "Квест" },
        { command: "mode", description: "Друзья / пара / 18+" },
      ]);
      await b.api.setChatMenuButton({ menu_button: { type: "web_app", text: "Играть", web_app: { url: ORIGIN } } });
      return new Response("Готово: вебхук, команды и кнопка «Играть» настроены.");
    }

    if (url.pathname === "/webhook" && request.method === "POST")
      return webhookCallback(getBot(env), "cloudflare-mod", { secretToken: env.WEBHOOK_SECRET })(request);

    const rm = /^\/room\/([A-Za-z0-9]{4,8})$/.exec(url.pathname);
    if (rm && request.headers.get("Upgrade") === "websocket")
      return env.ROOMS.get(env.ROOMS.idFromName(rm[1].toUpperCase())).fetch(request);

    if (url.pathname === "/api/bot") {
      try { if (!BOTNAME) BOTNAME = (await getBot(env).api.getMe()).username; } catch (e) {}
      return Response.json({ username: BOTNAME });
    }

    return env.ASSETS.fetch(request);
  },
};

// Комната для игры с двух телефонов: одна комната = один Durable Object
const fresh = () => ({ names: ["", ""], pids: ["", ""], mode: "f", hot: [false, false], q: null, td: null, w: null, z: {}, picks: [null, null], chat: [], n: 0 });

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.s = fresh();
    ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get("s")) || fresh(); if (!this.s.chat) { this.s.chat = []; this.s.n = 0; } });
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(req) {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async save() {
    await this.ctx.storage.put("s", this.s);
    await this.ctx.storage.setAlarm(Date.now() + 24 * 3600 * 1000); // комната живёт сутки после последнего хода
  }

  async alarm() { this.s = fresh(); await this.ctx.storage.deleteAll(); }

  view(except) {
    const s = this.s, on = [false, false];
    for (const w of this.ctx.getWebSockets()) {
      if (w === except) continue;
      const a = w.deserializeAttachment();
      if (a && a.slot !== undefined) on[a.slot] = true;
    }
    const both = s.picks[0] !== null && s.picks[1] !== null;
    return { t: "state", names: s.names, mode: s.mode, hot: s.hot, q: s.q, td: s.td, w: s.w, z: s.z, chat: s.chat, on,
      picked: [s.picks[0] !== null, s.picks[1] !== null], reveal: both ? s.picks : null };
  }

  broadcast(except) {
    const v = this.view(except);
    for (const w of this.ctx.getWebSockets()) {
      if (w === except) continue;
      const a = w.deserializeAttachment() || {};
      try { w.send(JSON.stringify({ ...v, you: a.slot })); } catch (e) {}
    }
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 20000) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const s = this.s;
    if (m.t === "join") {
      let slot = s.pids.indexOf(String(m.pid));
      if (slot < 0) slot = s.pids.indexOf("");
      if (slot < 0) { ws.send(JSON.stringify({ t: "full" })); ws.close(1000, "full"); return; }
      s.pids[slot] = String(m.pid).slice(0, 40);
      s.names[slot] = String(m.name || "Игрок " + (slot + 1)).slice(0, 16);
      ws.serializeAttachment({ slot });
      await this.save(); this.broadcast(); return;
    }
    const a = ws.deserializeAttachment();
    if (!a || a.slot === undefined) return;
    if (m.t === "hot") s.hot[a.slot] = !!m.on;
    else if (m.t === "pick") s.picks[a.slot] = String(m.val).slice(0, 4);
    else if (m.t === "chat") {
      const x = String(m.text || "").trim().slice(0, 300);
      if (!x) return;
      s.chat.push({ id: ++s.n, s: a.slot, x, q: String(m.q || "").slice(0, 200), ts: Date.now() });
      if (s.chat.length > 60) s.chat.shift();
    }
    else if (m.t === "patch" && m.patch) {
      for (const k of ["mode", "q", "td", "w", "z"]) if (k in m.patch) s[k] = m.patch[k];
      if (s.mode !== "p") s.hot = [false, false];
      if (m.resetPicks) s.picks = [null, null];
    } else return;
    await this.save(); this.broadcast();
  }

  async webSocketClose(ws) { try { ws.close(); } catch (e) {} this.broadcast(ws); }
  async webSocketError(ws) { this.broadcast(ws); }
}
