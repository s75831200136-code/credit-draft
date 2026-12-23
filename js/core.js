// 計算核心：不碰畫面，瀏覽器與 Node 都能跑。
(function (root) {
  "use strict";
  const PING = 3.305785;
  // data/deals.js 每一列的欄位順序，須與 update.py 的 out.append 一致
  const F = { dist: 0, type: 1, road: 2, addr: 3, date: 4, built: 5, net: 6, park: 7, parkArea: 8, parkPrice: 9, total: 10, floor: 11, floors: 12, rooms: 13, use: 14, note: 15, id: 16, units: 17 };
  const pv = (p, k) => Number(p[k].值);

  const toDate = n => new Date(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100);
  const ymd = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const days = (a, b) => Math.round((b - a) / 86400000);
  const median = a => quantile(a, 0.5);
  function quantile(a, q) {
    if (!a.length) return null;
    const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, l = Math.floor(i);
    return s[l] + (s[Math.min(l + 1, s.length - 1)] - s[l]) * (i - l);
  }
  const ping = r => r[F.net] / PING;
  // 單價（萬元／坪）＝（總價 − 車位價）÷ 不含車位坪數
  const unit = r => (r[F.total] - r[F.parkPrice]) / ping(r) / 10000;
  const age = (r, today) => r[F.built] ? (today.getFullYear() * 12 + today.getMonth() - (Math.floor(r[F.built] / 100) * 12 + r[F.built] % 100 - 1)) / 12 : null;
  const has = (s, words) => words.some(w => s.includes(w));

  const floorList = s => s.split(/[，,、]/);
  // 「二十三層」→「23」，只供顯示
  function floorText(s) {
    const d = "零一二三四五六七八九";
    return (s || "—").replace(/([一二三四五六七八九]?)十([一二三四五六七八九]?)層/g, (_, a, c) => String((a ? d.indexOf(a) : 1) * 10 + (c ? d.indexOf(c) : 0)))
      .replace(/([一二三四五六七八九])層/g, (_, a) => String(d.indexOf(a)));
  }

  // 回傳錯誤訊息陣列；缺資料不當成 0
  function validate(q) {
    const e = [];
    if (!/^[A-Za-z0-9_-]{1,20}$/.test(q.code || "")) e.push("案件代號：限英文、數字、- 與 _，20 字內，請勿輸入姓名");
    else if (/^[A-Za-z][1289A-Da-d]\d{8}$/.test(q.code) || /^09\d{8}$/.test(q.code)) e.push("案件代號：看起來像身分證字號或手機號碼，請改用代號");
    if (!(q.dist >= 0)) e.push("行政區：請選擇");
    if (!(q.type >= 0)) e.push("建物型態：請選擇");
    if (!(q.ping > 0 && q.ping < 2000)) e.push("坪數：請輸入大於 0 的數字（不含車位）");
    if (q.age === null || !(q.age >= 0 && q.age <= 100)) e.push("屋齡：請輸入 0~100");
    if (q.scope === "road" && !(q.road >= 0)) e.push("路段：請從清單選擇，或把範圍改成同區");
    return e;
  }

  // q: {dist,type,road,ping,age,presale,scope:'road'|'dist',types:[放寬的型態]}
  function search(data, q, P, W, today) {
    const lim = new Date(today); lim.setFullYear(lim.getFullYear() - pv(P, "成交年數上限"));
    const cut = ymd(lim), out = [], ex = {};
    const types = new Set([q.type, ...(q.types || [])]);
    const drop = (k, r) => (ex[k] = ex[k] || []).push(r);
    let scope = 0;
    for (const r of data.rows) {
      if (r[F.dist] !== q.dist || (q.scope === "road" && r[F.road] !== q.road)) continue;
      scope++;
      const a = age(r, today);
      if (!types.has(r[F.type])) drop("建物型態不同", r);
      else if (has(r[F.note], W.special)) drop("特殊關係或特殊交易", r);
      else if (r[F.units] > 1) drop("一次買多戶", r);
      else if (has(r[F.note], W.presale) !== !!q.presale) drop(q.presale ? "一般成交（另列）" : "預售屋或分件登記（另列）", r);
      else if (r[F.date] < cut) drop(`成交超過 ${pv(P, "成交年數上限")} 年`, r);
      else if (r[F.park] && !r[F.parkPrice]) drop("車位未拆價，單價不能混算", r);
      else if (r[F.parkPrice] && !r[F.parkArea]) drop("車位面積不明", r);
      else if (Math.abs(ping(r) / q.ping - 1) * 100 > pv(P, "坪數差上限") + 1e-9) drop("坪數差太多", r);
      else if (a === null) drop("屋齡不明", r);
      else if (Math.abs(a - q.age) > pv(P, "屋齡差上限") + 1e-9) drop("屋齡差太多", r);
      else out.push(r);
    }
    const u = out.map(unit), mid = median(u);
    const cands = out.map(r => {
      const m = days(toDate(r[F.date]), today) / 30.4;
      return {
        r, unit: unit(r), ping: ping(r), age: age(r, today), warn: warnings(r, q, mid, P, data),
        score: Math.abs(ping(r) / q.ping - 1) * 100 / pv(P, "坪數差上限") + Math.abs(age(r, today) - q.age) / pv(P, "屋齡差上限")
          + m / (12 * pv(P, "成交年數上限")) + (q.road >= 0 && r[F.road] !== q.road ? 1 : 0) + (r[F.type] !== q.type ? 1 : 0)
      };
    }).sort((x, y) => x.score - y.score);
    return { cands, excluded: ex, scope, stat: stats(u) };
  }

  function warnings(r, q, mid, P, data) {
    const w = [], u = unit(r), use = data.use[r[F.use]];
    if (mid && Math.abs(u / mid - 1) * 100 > pv(P, "單價偏離提醒")) w.push(`單價偏離中位數 ${u > mid ? "+" : "-"}${Math.abs((u / mid - 1) * 100).toFixed(0)}%`);
    if (r[F.type] !== q.type) w.push("建物型態不同");
    if (floorList(r[F.floor]).includes("一層") && data.type[r[F.type]] !== "透天厝") w.push("一樓");
    if (r[F.floors] && floorList(r[F.floor]).includes(r[F.floors]) && data.type[r[F.type]] !== "透天厝") w.push("頂樓");
    if (data.type[r[F.type]] === "透天厝") w.push("透天厝：未計土地持分");
    if (use && !use.includes("住")) w.push("用途：" + use);
    const n = r[F.note].replace(/預售屋、或土地及建物分件登記案件/g, "").replace(/^[；;\s]+|[；;\s]+$/g, "");
    if (n) w.push("備註：" + n);
    return w;
  }

  const stats = u => ({ n: u.length, min: u.length ? Math.min(...u) : null, q1: quantile(u, .25), mid: median(u), q3: quantile(u, .75), max: u.length ? Math.max(...u) : null });

  // 勾選結果：有提醒但沒填理由者列為待補；檢查是否偏向高價或低價
  function review(res, picks, P) {
    const sel = res.cands.filter(c => picks[c.r[F.id]] && picks[c.r[F.id]].on);
    const s = stats(sel.map(c => c.unit)), need = pv(P, "最少案例數");
    const bias = s.mid && res.stat.mid ? (s.mid / res.stat.mid - 1) * 100 : null;
    return { sel, stat: s, enough: sel.length >= need, need, bias, biased: bias !== null && Math.abs(bias) > pv(P, "挑案偏離提醒"),
      missing: sel.filter(c => c.warn.length && !picks[c.r[F.id]].why).length };
  }

  const staleParams = (P, today) => Object.keys(P).filter(k => { const d = new Date(P[k].查核日 + "T00:00:00"); return isNaN(d) || days(d, today) > pv(P, "參數查核期限"); });

  // 內建驗收題：全部虛構。改規則或改程式後都會自動重跑。
  function selfTest() {
    const v = (x, 單位) => ({ 值: x, 單位, 查核日: "2026-12-23" });
    const P = { 成交年數上限: v(2), 坪數差上限: v(30), 屋齡差上限: v(10), 最少案例數: v(3), 單價偏離提醒: v(20), 挑案偏離提醒: v(10), 資料過舊提醒: v(60), 參數查核期限: v(90) };
    const W = { special: ["特殊關係"], presale: ["預售屋、或"] }, T = new Date(2026, 11, 23);
    const A = 30 * PING;
    const mk = (id, o = {}) => { const b = { dist: 0, type: 0, road: 0, addr: "1號", date: 20261001, built: 201612, net: A, park: 0, parkArea: 0, parkPrice: 0, total: 12e6, floor: "五層", floors: "十二層", rooms: 3, use: 0, note: "", id, units: 1, ...o }; return Object.keys(F).map(k => b[k]); };
    const D = rows => ({ dist: ["甲區", "乙區"], type: ["住宅大樓", "華廈", "透天厝"], road: ["甲路", "乙路"], use: ["住家用"], rows });
    const Q = { code: "TEST-1", dist: 0, type: 0, road: 0, ping: 30, age: 10, presale: false, scope: "dist", types: [] };
    const run = (rows, q = {}) => search(D(rows), { ...Q, ...q }, P, W, T);
    const near = (a, b) => Math.abs(a - b) < 1e-6, t = [], ok = (n, c) => t.push([n, !!c]);
    let r = run([mk("a"), mk("b", { total: 114e5 }), mk("c", { total: 126e5 })]);
    ok("單價與中位數：38、40、42 萬／坪", near(r.stat.min, 38) && near(r.stat.mid, 40) && near(r.stat.max, 42));
    r = run([mk("a", { park: 1, parkArea: 10 * PING, parkPrice: 15e5, total: 135e5 })]);
    ok("車位先扣再算單價", near(r.cands[0].unit, 40));
    const one = (o, key, q) => { const x = run([mk("a", o)], q); return x.cands.length === 0 && Object.keys(x.excluded)[0].startsWith(key); };
    ok("車位未拆價不混算", one({ park: 1 }, "車位未拆價"));
    ok("車位有價無面積不混算", one({ park: 1, parkPrice: 1e6 }, "車位面積不明"));
    ok("特殊關係排除", one({ note: "親友、特殊關係間之交易" }, "特殊關係"));
    ok("滿 2 年當日保留、前一日排除", run([mk("a", { date: 20241223 })]).cands.length === 1 && one({ date: 20241222 }, "成交超過 2 年"));
    ok("預售屋與一般成交分開", one({ note: "預售屋、或土地及建物分件" }, "預售屋") && one({}, "一般成交", { presale: true }));
    ok("坪數差 30% 保留、31% 排除", run([mk("a", { net: A * 1.3 })]).cands.length === 1 && one({ net: A * 1.31 }, "坪數差"));
    ok("屋齡差超過 10 年排除、屋齡不明不當成 0", one({ built: 200511 }, "屋齡差") && one({ built: 0 }, "屋齡不明"));
    ok("多戶排除", one({ units: 2 }, "一次買多戶"));
    ok("型態不同預設排除，放寬後保留並提醒", one({ type: 1 }, "建物型態不同") && run([mk("a", { type: 1 })], { types: [1] }).cands[0].warn.includes("建物型態不同"));
    ok("同路段只看同路段", run([mk("a"), mk("b", { road: 1 })], { scope: "road" }).cands.length === 1 && run([mk("a"), mk("b", { road: 1 }), mk("c", { dist: 1 })]).cands.length === 2);
    const wf = o => run([mk("a", o)]).cands[0].warn;
    ok("一樓（含騎樓、夾層）與頂樓會提醒", wf({ floor: "一層，騎樓" }).includes("一樓") && wf({ floor: "十二層" }).includes("頂樓") && !wf({ floor: "十一層" }).length);
    ok("樓層顯示轉數字", floorText("二十三層") === "23" && floorText("十層") === "10" && floorText("一層，騎樓") === "1，騎樓" && floorText("") === "—");
    r = run([mk("a"), mk("b"), mk("c"), mk("d", { total: 18e6 })]);
    ok("離群值只提醒不刪除", r.cands.length === 4 && r.cands.find(c => c.r[F.id] === "d").warn.length === 1);
    let v1 = review(r, { a: { on: true }, d: { on: true } }, P);
    ok("少於 3 筆標示不足、缺理由列待補、偏高提醒", !v1.enough && v1.missing === 1 && v1.biased && v1.bias > 0);
    ok("沒有案例不給數字", run([]).stat.mid === null && review(run([]), {}, P).bias === null);
    ok("缺坪數、屋齡、路段會擋下", validate({ ...Q, ping: NaN, age: null, scope: "road", road: -1 }).length === 3 && validate(Q).length === 0);
    ok("代號擋下姓名、身分證與手機格式", ["王小明", "A123456789", "0912345678", ""].every(c => validate({ ...Q, code: c }).length === 1));
    ok("參數逾 90 天標示未確認", staleParams(P, new Date(2027, 2, 23)).length === 0 && staleParams(P, new Date(2027, 2, 24)).length === 8);
    return t;
  }

  const api = { F, floorText, ping, unit, age, median, quantile, stats, validate, search, review, staleParams, selfTest, toDate, ymd, days };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Core = api;
})(typeof window !== "undefined" ? window : globalThis);
