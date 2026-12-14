// Generated from progression-entry.mjs by esbuild 0.25.12.
(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // dev/alpha035/core.mjs
  var SEASON = Object.freeze({ id: "s0", name: "Los Inicios", endAt: null, levels: 50 });
  var REWARDS = Object.freeze({ register: { coins: 500, crystals: 5 }, verify: { coins: 1e3, crystals: 10 } });
  var MISSIONS = Object.freeze([
    { id: "daily-songs", period: "day", label: "Completa 3 canciones", metric: "songs", target: 3, coins: 100, crystals: 0 },
    { id: "daily-perfect", period: "day", label: "Consigue 100 Perfect", metric: "perfect", target: 100, coins: 150, crystals: 0 },
    { id: "daily-combo", period: "day", label: "Alcanza 50 de combo", metric: "combo", target: 50, coins: 150, crystals: 0 },
    { id: "daily-versus", period: "day", label: "Completa una partida Versus", metric: "versus", target: 1, coins: 0, crystals: 1 },
    { id: "daily-accuracy", period: "day", label: "Consigue 90% de precisi\xF3n", metric: "accuracy90", target: 1, coins: 100, crystals: 0 },
    { id: "weekly-songs", period: "week", label: "Completa 20 canciones", metric: "songs", target: 20, coins: 1e3, crystals: 0 },
    { id: "weekly-perfect", period: "week", label: "Consigue 1000 Perfect", metric: "perfect", target: 1e3, coins: 0, crystals: 3 },
    { id: "weekly-versus", period: "week", label: "Completa 10 partidas Versus", metric: "versus", target: 10, coins: 0, crystals: 3 },
    { id: "weekly-wins", period: "week", label: "Gana 5 partidas", metric: "wins", target: 5, coins: 0, crystals: 2 },
    { id: "weekly-hard", period: "week", label: "Completa 5 canciones en Experto", metric: "expert", target: 5, coins: 0, crystals: 2 },
    { id: "weekly-accuracy", period: "week", label: "Consigue 95% en 3 canciones", metric: "accuracy95", target: 3, coins: 1500, crystals: 0 },
    { id: "season-songs", period: "season", label: "Completa 50 canciones", metric: "songs", target: 50, coins: 1e3, crystals: 5 },
    { id: "season-perfect", period: "season", label: "Consigue 5000 Perfect", metric: "perfect", target: 5e3, coins: 2e3, crystals: 10 },
    { id: "season-versus", period: "season", label: "Completa 30 partidas Versus", metric: "versus", target: 30, coins: 1e3, crystals: 5 },
    { id: "beginner-first", period: "once", label: "Completa tu primera canci\xF3n", metric: "songs", target: 1, coins: 500, crystals: 0 }
  ]);
  var milestoneRewards = { 1: { coins: 500 }, 5: { crystals: 5 }, 10: { cosmetic: "Marco Los Inicios" }, 15: { crystals: 10 }, 20: { cosmetic: "Accesorio \xE9pico S0" }, 25: { coins: 3e3 }, 30: { crystals: 15 }, 35: { cosmetic: "Artista Fundador" }, 40: { cosmetic: "Legendario S0" }, 45: { crystals: 20 }, 50: { cosmetic: "Genesis" } };
  var SEASON_REWARDS = Object.freeze(Object.fromEntries(Array.from({ length: SEASON.levels }, (_, i) => [i + 1, milestoneRewards[i + 1] || { coins: 100 + Math.floor(i / 10) * 50 }])));
  function periodKey(period2, ms) {
    if (!Number.isFinite(ms)) throw Error("Hora inv\xE1lida");
    const d = new Date(ms);
    if (period2 === "day") return d.toISOString().slice(0, 10);
    if (period2 === "week") {
      d.setUTCHours(0, 0, 0, 0);
      d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
      return d.toISOString().slice(0, 10);
    }
    if (period2 === "season") return SEASON.id;
    if (period2 === "once") return "lifetime";
    throw Error("Periodo inv\xE1lido");
  }
  function initialState() {
    return { coins: 0, crystals: 0, shards: 0, xp: 0, seasonXP: 0, owned: [], pity: {}, progress: {}, claimed: {}, processed: {} };
  }
  function missionKey(m, ms) {
    return m.id + ":" + periodKey(m.period, ms);
  }
  function recordResult(state, result, ms) {
    if (!result || typeof result.id !== "string" || !result.id || result.id.length > 128 || Object.prototype.hasOwnProperty.call(state.processed, result.id)) return state;
    if (result.completed !== true) return state;
    const bounded = (n, max) => Number.isFinite(n) ? Math.max(0, Math.min(max, Math.floor(n))) : 0;
    const accuracy = bounded(result.accuracy, 100), metrics = { songs: 1, perfect: bounded(result.perfect, 1e4), combo: bounded(result.combo, 1e4), versus: result.versus === true ? 1 : 0, wins: result.versus === true && result.win === true ? 1 : 0, expert: result.expert === true ? 1 : 0, accuracy90: accuracy >= 90 ? 1 : 0, accuracy95: accuracy >= 95 ? 1 : 0 };
    const next = { ...state, processed: { ...state.processed, [result.id]: true }, progress: { ...state.progress }, xp: state.xp + 100, seasonXP: state.seasonXP + 100 };
    for (const m of MISSIONS) {
      const k = missionKey(m, ms), old = next.progress[k] || 0;
      next.progress[k] = Math.min(m.target, m.metric === "combo" ? Math.max(old, metrics.combo) : old + metrics[m.metric]);
    }
    return next;
  }
  function claimMission(state, id, ms) {
    const m = MISSIONS.find((x) => x.id === id);
    if (!m) throw Error("Misi\xF3n inexistente");
    const k = missionKey(m, ms);
    if (state.claimed[k] || (state.progress[k] || 0) < m.target) return state;
    return { ...state, coins: state.coins + m.coins, crystals: state.crystals + m.crystals, claimed: { ...state.claimed, [k]: true } };
  }
  function claimBonus(state, period2, ms) {
    if (!["day", "week"].includes(period2)) throw Error("Periodo sin bonus");
    const k = "bonus:" + period2 + ":" + periodKey(period2, ms);
    if (state.claimed[k] || !MISSIONS.filter((m) => m.period === period2).every((m) => (state.progress[missionKey(m, ms)] || 0) >= m.target)) return state;
    return { ...state, crystals: state.crystals + (period2 === "day" ? 2 : 5), claimed: { ...state.claimed, [k]: true } };
  }
  function claimSeason(state, level) {
    if (!Number.isInteger(level) || level < 1 || level > SEASON.levels) return state;
    const reward2 = SEASON_REWARDS[level], key = "season:" + SEASON.id + ":" + level;
    if (!reward2 || state.claimed[key] || Math.min(SEASON.levels, 1 + Math.floor(state.seasonXP / 1e3)) < level) return state;
    return { ...state, coins: state.coins + (reward2.coins || 0), crystals: state.crystals + (reward2.crystals || 0), owned: reward2.cosmetic ? [.../* @__PURE__ */ new Set([...state.owned, reward2.cosmetic])] : state.owned, claimed: { ...state.claimed, [key]: true } };
  }
  function exoticRate(counter2) {
    const n = counter2 + 1;
    return n >= 60 ? 1 : n >= 45 ? Math.min(0.98, 0.02 + 0.04 * (n - 44)) : 0.02;
  }

  // dev/alpha035/progression.mjs
  var nonneg = (n) => Number.isSafeInteger(n) && n >= 0 ? n : 0;
  var dictionary = (x) => x && typeof x === "object" && !Array.isArray(x) ? x : {};
  function readProgress(profile) {
    const p = dictionary(profile.rpbProgress);
    return { ...initialState(), coins: nonneg(profile.coins), crystals: nonneg(profile.tickets), shards: nonneg(p.shards), xp: nonneg(p.xp), seasonXP: nonneg(p.seasonXP), owned: Array.isArray(p.owned) ? p.owned.filter((x) => typeof x === "string") : [], progress: dictionary(p.progress), claimed: dictionary(p.claimed), processed: dictionary(p.processed) };
  }
  function commit(profile, next) {
    const { coins, crystals, pity, ...progress } = next;
    profile.coins = coins;
    profile.tickets = crystals;
    profile.rpbProgress = progress;
  }
  function record(profile, result, ms) {
    const old = readProgress(profile);
    if (!result || result.completed !== true || result.forfeit === true || !Number.isFinite(result.accuracy) || result.accuracy < 20 || !Number.isInteger(result.noteCount) || result.noteCount < 1 || result.judged !== result.noteCount) return false;
    const next = recordResult(old, result, ms);
    if (next === old) return false;
    commit(profile, next);
    return true;
  }
  function claim(profile, action, ms) {
    const old = readProgress(profile);
    let next = old;
    if (action?.type === "mission" && MISSIONS.some((m) => m.id === action.id)) next = claimMission(old, action.id, ms);
    else if (action?.type === "bonus" && ["day", "week"].includes(action.period)) next = claimBonus(old, action.period, ms);
    else if (action?.type === "season") next = claimSeason(old, action.level);
    else if (action?.type === "all" && ["day", "week", "season", "once"].includes(action.period)) {
      for (const m of MISSIONS.filter((m2) => m2.period === action.period)) next = claimMission(next, m.id, ms);
      if (["day", "week"].includes(action.period)) next = claimBonus(next, action.period, ms);
      if (action.period === "season") for (let n = 1; n <= SEASON.levels; n++) next = claimSeason(next, n);
    }
    if (next === old) return false;
    commit(profile, next);
    return true;
  }
  function view(profile, period2, ms) {
    const s = readProgress(profile);
    return { coins: s.coins, crystals: s.crystals, xp: s.xp, level: 1 + Math.floor(s.xp / 1e3), seasonXP: s.seasonXP, seasonLevel: Math.min(50, 1 + Math.floor(s.seasonXP / 1e3)), unlocks: [...s.owned], missions: MISSIONS.filter((m) => m.period === period2).map((m) => ({ ...m, progress: s.progress[missionKey(m, ms)] || 0, claimed: !!s.claimed[missionKey(m, ms)] })), bonus: ["day", "week"].includes(period2) ? { claimable: claimBonus(s, period2, ms) !== s, claimed: !!s.claimed["bonus:" + period2 + ":" + periodKey(period2, ms)], crystals: period2 === "day" ? 2 : 5 } : null, season: period2 === "season" ? Object.entries(SEASON_REWARDS).map(([level, reward2]) => ({ level: Number(level), reward: reward2, claimed: !!s.claimed["season:s0:" + level], claimable: claimSeason(s, Number(level)) !== s })) : [] };
  }

  // dev/alpha035/progression-ui.mjs
  var $ = (id) => document.getElementById(id);
  var period = "day";
  var labels = { day: "Diarias \xB7 reinicio 00:00 UTC", week: "Semanales \xB7 lunes 00:00 UTC", season: "Temporada 0 \u2014 Los Inicios \xB7 indefinida", once: "Principiante \xB7 objetivos \xFAnicos" };
  var reward = (r) => [r.coins ? r.coins + " BC" : "", r.crystals ? r.crystals + " BCR" : "", r.cosmetic ? r.cosmetic + " (desbloqueo reservado)" : ""].filter(Boolean).join(" + ");
  var element = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== void 0) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  function act(action) {
    if (!window.CBGame?.devProgressClaim) return;
    const done = CBGame.devProgressClaim(action);
    $("rpbMissionStatus").textContent = done ? "Recompensa guardada en tu perfil local." : "No hay recompensa disponible.";
    render();
  }
  function card(title, detail, buttonText, disabled, onClick, progress) {
    const row = element("article", void 0, "rpb-mission-card"), copy = element("div");
    copy.append(element("strong", title), element("small", detail));
    if (progress) {
      const bar = element("progress");
      bar.max = progress.max;
      bar.value = progress.value;
      bar.setAttribute("aria-label", title);
      copy.append(bar);
    }
    const btn = element("button", buttonText, "secondary");
    btn.type = "button";
    btn.disabled = disabled;
    btn.onclick = onClick;
    row.append(copy, btn);
    return row;
  }
  function render() {
    const allowed = window.RPB_DEV_MODE && !window.CBOnline?.active && window.CBGame?.canSwitch();
    const open2 = $("rpbMissionsOpen"), profileOpen = $("rpbMissionsProfile");
    if (open2) open2.disabled = !allowed;
    if (profileOpen) profileOpen.disabled = !allowed;
    if (!$("rpbMissionsDialog")?.open) return;
    const state = CBGame.profile(), s = view(state, period, Date.now()), list = $("rpbMissionList"), season = $("rpbSeasonTrack");
    $("rpbMissionHeading").textContent = labels[period];
    $("rpbMissionSummary").textContent = "Nivel " + s.level + " \xB7 Temporada " + s.seasonLevel + "/50 \xB7 " + s.coins + " BC \xB7 " + s.crystals + " BCR";
    document.querySelectorAll("[data-rpb-period]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.rpbPeriod === period)));
    list.replaceChildren();
    season.replaceChildren();
    season.hidden = period !== "season";
    for (const m of s.missions) list.append(card(m.label, m.progress + "/" + m.target + " \xB7 " + reward(m), m.claimed ? "Reclamado" : "Reclamar", !allowed || m.claimed || m.progress < m.target, () => act({ type: "mission", id: m.id }), { max: m.target, value: m.progress }));
    if (s.bonus) list.append(card("Bonus de " + (period === "day" ? "d\xEDa" : "semana"), s.bonus.crystals + " BCR", s.bonus.claimed ? "Reclamado" : "Reclamar", !allowed || !s.bonus.claimable, () => act({ type: "bonus", period })));
    for (const m of s.season) season.append(card("Nivel " + m.level, reward(m.reward), m.claimed ? "Reclamado" : "Reclamar", !allowed || !m.claimable, () => act({ type: "season", level: m.level })));
    $("rpbClaimAll").disabled = !allowed || !(s.missions.some((m) => !m.claimed && m.progress >= m.target) || s.bonus?.claimable || s.season.some((m) => m.claimable));
  }
  function open() {
    if (!window.RPB_DEV_MODE || window.CBOnline?.active || !window.CBGame?.canSwitch()) return;
    const d = $("rpbMissionsDialog");
    if (!d.open) d.showModal();
    $("rpbMissionStatus").textContent = "Progreso experimental local. Los cosm\xE9ticos de temporada quedan reservados hasta que exista su arte.";
    render();
  }
  function init() {
    for (const id of ["rpbMissionsOpen", "rpbMissionsProfile"]) {
      $(id).disabled = false;
      $(id).onclick = open;
    }
    $("rpbMissionClose").onclick = () => $("rpbMissionsDialog").close();
    $("rpbClaimAll").onclick = () => act({ type: "all", period });
    document.querySelectorAll("[data-rpb-period]").forEach((b) => b.onclick = () => {
      period = b.dataset.rpbPeriod;
      render();
    });
    window.addEventListener("rpb-profile-updated", render);
    window.addEventListener("focus", render);
    setInterval(() => {
      if ($("rpbMissionsDialog").open) render();
    }, 6e4);
    render();
  }
  var api = { record, claim, view };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();

  // dev/alpha035/gacha-local.mjs
  var gacha_local_exports = {};
  __export(gacha_local_exports, {
    bannerFor: () => bannerFor,
    bannerStatus: () => bannerStatus,
    rollBatch: () => rollBatch
  });
  var rates = { rare: 1, epic: 3, legendary: 8, exotic: 20 };
  var groups = ["limited", "standard"];
  var counter = (n, max) => Number.isInteger(n) ? Math.max(0, Math.min(max, n)) : 0;
  function normalized(data, group) {
    const p = data?.pity?.[group] || {};
    return { exotic: counter(p.exotic, 59), epic: counter(p.epic, 9), guaranteed: group === "limited" && p.guaranteed === true };
  }
  function bannerFor(selection, pools, winterPools) {
    if (selection === "winter") {
      const featured2 = "winter-set-ruby";
      if (!winterPools || !["rare", "epic", "legendary", "exotic"].every((r) => Array.isArray(winterPools[r]) && winterPools[r].length && winterPools[r].every((id) => typeof id === "string" && id.startsWith("winter-")))) throw Error("Colecci\xF3n navide\xF1a incompleta");
      if (!winterPools.exotic.includes(featured2) || !pools.exotic.length) throw Error("Destacado navide\xF1o inv\xE1lido");
      return { group: "limited", featured: featured2, offBanner: [...pools.exotic], pools: winterPools };
    }
    if (!["all", "classic", "zomby"].includes(selection)) throw Error("Banner inv\xE1lido");
    const group = selection === "all" ? "standard" : "limited", featured = selection === "zomby" ? "zomby-nexus" : "exotic-galaxy";
    const exotic = [...pools.exotic], pickPool = (r) => pools[r].filter((id) => group === "standard" || r === "rare" || (selection === "zomby" ? id.startsWith("zomby-") : !id.startsWith("zomby-")));
    if (!exotic.length || !exotic.includes(featured) || exotic.length < 2) throw Error("Cat\xE1logo ex\xF3tico incompleto");
    const catalog = { rare: pickPool("rare"), epic: pickPool("epic"), legendary: pickPool("legendary"), exotic };
    if (Object.values(catalog).some((a) => !a.length)) throw Error("Banner sin cat\xE1logo");
    return { group, featured: group === "limited" ? featured : null, offBanner: exotic.filter((x) => x !== featured), pools: catalog };
  }
  function rollBatch(data, banner, count, balance, rng = Math.random) {
    if (![1, 10].includes(count) || !Number.isSafeInteger(balance) || balance < count || !groups.includes(banner.group)) throw Error("Cristales insuficientes o banner inv\xE1lido");
    let p = normalized(data, banner.group);
    const result = [];
    const random = () => {
      const x = rng();
      if (!Number.isFinite(x) || x < 0 || x >= 1) throw Error("Generador aleatorio inv\xE1lido");
      return x;
    };
    const pick = (pool) => {
      if (!Array.isArray(pool) || !pool.length) throw Error("Cat\xE1logo vac\xEDo");
      return pool[Math.floor(random() * pool.length)];
    };
    for (let i = 0; i < count; i++) {
      const rate = p.exotic < 44 ? 0.005 : exoticRate(p.exotic), v = random();
      let rarity, id;
      if (v < rate) {
        rarity = "exotic";
        if (banner.group === "standard") {
          id = pick(banner.pools.exotic);
          p.guaranteed = false;
        } else {
          const win = p.guaranteed || random() < 0.5;
          id = win ? banner.featured : pick(banner.offBanner);
          p.guaranteed = !win;
        }
      } else {
        const u = (v - rate) / (1 - rate);
        rarity = u < 0.05 / 0.995 ? "legendary" : u < 0.395 / 0.995 || p.epic >= 9 ? "epic" : "rare";
        id = pick(banner.pools[rarity]);
      }
      p = { ...p, exotic: rarity === "exotic" ? 0 : p.exotic + 1, epic: rarity === "rare" ? p.epic + 1 : 0 };
      result.push({ id, rarity, duplicateShards: rates[rarity] });
    }
    return { pity: { ...data?.pity || {}, [banner.group]: p }, result };
  }
  function bannerStatus(data, banner) {
    const p = normalized(data, banner.group);
    return { ...p, rate: p.exotic < 44 ? 0.005 : exoticRate(p.exotic), shards: Number.isSafeInteger(data?.shards) && data.shards >= 0 ? data.shards : 0 };
  }

  // dev/alpha035/progression-entry.mjs
  if (window.RPB_DEV_MODE) {
    window.RPBProgress = api;
    window.RPBGacha = gacha_local_exports;
    window.RPBProgressReady = Promise.resolve(true);
  }
})();
