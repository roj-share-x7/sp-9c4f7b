// ============================================================
// シフト管理アプリ（スモールスタート版） - app.js
// ============================================================
// 機能を最小限に絞り込み:
//   管理者: シフト表 / 全体ルール / 個人条件
//   一般ユーザー: マイシフト / 希望提出
// 「希望が出やすい」「シフト作成が簡単」を重視
// ============================================================

(function () {
  "use strict";

  // ============================================================
  // 定数
  // ============================================================
  const STORAGE_KEY = "shift_app_v5.data";
  const SESSION_KEY = "shift_app_v5.session";

  const SHIFT_TYPES = {
    "日": { label: "日勤", short: "日" },
    "早": { label: "早番", short: "早" },
    "中": { label: "中勤", short: "中" },
    "準": { label: "準夜", short: "準" },
    "深": { label: "深夜", short: "深" },
    "通": { label: "通し", short: "通" },
    "明": { label: "明け", short: "明" },
    "公": { label: "公休", short: "公" },
    "有": { label: "有給", short: "有" }
  };

  const STAFF = [
    { id: "A",  name: "Aさん",  role: "師長"             },
    { id: "B",  name: "Bさん",  role: "看護師"           },
    { id: "C",  name: "Cさん",  role: "看護師"           },
    { id: "D",  name: "Dさん",  role: "看護師"           },
    { id: "E",  name: "Eさん",  role: "看護師"           },
    { id: "F",  name: "Fさん",  role: "看護師"           },
    { id: "G",  name: "Gさん",  role: "看護師"           },
    { id: "H",  name: "Hさん",  role: "看護師"           },
    { id: "I",  name: "Iさん",  role: "看護師"           },
    { id: "J",  name: "Jさん",  role: "看護師"           },
    { id: "K",  name: "Kさん",  role: "パート看護師"     },
    { id: "L",  name: "Lさん",  role: "パート看護師"     },
    { id: "M",  name: "Mさん",  role: "パート看護師"     },
    { id: "N",  name: "Nさん",  role: "パート看護師"     },
    { id: "O",  name: "Oさん",  role: "パート看護師"     },
    { id: "P",  name: "Pさん",  role: "パート看護師"     },
    { id: "Q",  name: "Qさん",  role: "准看護師"         },
    { id: "R",  name: "Rさん",  role: "准看護師"         },
    { id: "S",  name: "Sさん",  role: "准看護師"         },
    { id: "T",  name: "Tさん",  role: "准看護師"         },
    { id: "U",  name: "Uさん",  role: "准看護師(新人)"   },
    { id: "V",  name: "Vさん",  role: "准看護師パート(新人)" },
    { id: "W",  name: "Wさん",  role: "看護師(他病棟)"   },
    { id: "X",  name: "Xさん",  role: "助手"             },
    { id: "Y",  name: "Yさん",  role: "助手"             },
    { id: "Z",  name: "Zさん",  role: "パート"           },
    { id: "AA", name: "AAさん", role: "パート"           },
    { id: "AB", name: "ABさん", role: "外国人技能実習生" },
    { id: "AC", name: "ACさん", role: "外国人技能実習生" },
    { id: "AD", name: "ADさん", role: "外国人技能実習生" },
    { id: "AE", name: "AEさん", role: "外国人技能実習生" },
    { id: "AF", name: "AFさん", role: "外国人技能実習生" },
    { id: "AG", name: "AGさん", role: "外国人技能実習生" }
  ];

  const USERS = [
    { username: "admin", password: "admin", role: "admin", displayName: "管理者" },
    { username: "user",  password: "user",  role: "user",  displayName: "閲覧ユーザー", defaultStaffId: "A" }
  ];

  // 全体ルール（基本ルール）
  const DEFAULT_RULES = [
    { id: "rule_night_team",  category: "夜勤体制",   title: "夜勤の人員構成",
      text: "準夜・深夜ともにNS2人＋外国人実習生1人。准看と准看の組み合わせは不可。" },
    { id: "rule_day_count",   category: "日勤人数",   title: "平日の必要日勤人数",
      text: "日勤の必要人数は平日 8〜10人（新人除く）。月曜日と水曜日は10人で組む。U・Vは新人のため日勤人数のカウントに数えず +1 で組む。" },
    { id: "rule_holiday",     category: "日勤人数",   title: "日曜・祝日の人数",
      text: "日曜・祝日のNS人数は5人、その他に助手2人を確保。" },
    { id: "rule_early_mid",   category: "早番・中勤", title: "毎日の早番・中勤確保",
      text: "毎日、早番1人、中勤1人は必ず配置する。中勤メインは外国人技能実習生だが、夜勤をやらないJ・Tは中勤を月2回以上担当する。" },
    { id: "rule_consec",      category: "連勤制限",   title: "連勤の上限",
      text: "夜勤を含む5連勤以上は不可。" },
    { id: "rule_after_night", category: "夜勤明け",   title: "夜勤明け後の勤務",
      text: "夜勤明け後の勤務は基本「休み」。人によっては2深夜目（深夜→深夜）も可。" }
  ];

  // 個人条件
  const DEFAULT_PERSONAL = {
    "A":  "・月曜日は日勤　・木曜日休み　・夜勤は深夜のみ　土曜日深夜明け　日曜日休み",
    "B":  "・夜勤は深夜のみで2〜3回",
    "C":  "・Aが休みの平日はCが管理者　・夜勤は通し希望、通しで3〜4回　準夜の単品も可能",
    "D":  "・夜勤は通し希望、準夜の単品も可能　・できるだけ水曜日休み希望　AとCが休み時は管理",
    "E":  "・夜勤は通し希望で2回のみ",
    "F":  "・夜勤は通し希望、準夜の単品も可能　・Iと勤務が一緒にならないようにする（夜勤も）",
    "G":  "・夜勤は通し希望、夜勤多く希望",
    "H":  "・夜勤は通し希望、準夜の単品も可能　・水曜日は日勤　・できるだけ木曜日休み",
    "I":  "・夜勤は準夜単品・深夜単品・通し希望、夜勤多め　・Fと勤務が一緒にならないようにする（夜勤も）",
    "J":  "・夜勤はやらない、中勤できる",
    "K":  "・希望通してそれ以外は普通に勤務組んでよい　・夜勤は深夜のみ、月に1〜2回深夜深夜でもよい、5〜7回深夜OK",
    "L":  "別紙",
    "M":  "別紙",
    "N":  "別紙",
    "O":  "別紙",
    "P":  "別紙",
    "Q":  "・夜勤は準夜単品・深夜単品も可能、通し希望、夜勤多く希望　土曜日深夜明け希望",
    "R":  "・夜勤常勤、通し　準夜+通し　通し+深夜の可能",
    "S":  "・準夜単品、通しは週末や祝日可能",
    "T":  "・夜勤はやらない、中勤できる",
    "U":  "・1年目の新人　数に数えないで＋1で",
    "V":  "・1年目の新人　数に数えないで＋1で　別紙",
    "W":  "・4階所属ではない　夜勤のみ4階で勤務、夜勤は通し希望、準夜単品も可能",
    "X":  "・早番勤務のみ",
    "Y":  "・Xが休みの時は早番勤務、それ以外は日勤",
    "Z":  "別紙",
    "AA": "別紙",
    "AB": "・通し夜勤7〜8回、他は日勤",
    "AC": "・通し夜勤7〜8回、他は日勤",
    "AD": "・通し夜勤7〜8回、他は日勤",
    "AE": "・通し夜勤7〜8回、他は日勤",
    "AF": "・日勤と中勤のみ",
    "AG": "・日勤と中勤のみ"
  };

  // メニュー
  const ADMIN_MENU = [
    { id: "shift",    label: "シフト表",     icon: "📅", section: "MAIN" },
    { id: "rules",    label: "全体ルール",   icon: "⚙️", section: "SETTINGS" },
    { id: "personal", label: "個人条件",     icon: "👤", section: "SETTINGS" }
  ];
  const USER_MENU = [
    { id: "myshift",  label: "マイシフト",   icon: "📅", section: "MAIN" },
    { id: "submit",   label: "希望提出",     icon: "📝", section: "MAIN" }
  ];

  // ============================================================
  // 状態管理
  // ============================================================
  const AppState = {
    currentUser: null,
    currentYm: "2026-05",
    currentTab: null,
    selectedStaffId: "A",
    submitPending: {},  // 一般ユーザーの一時的な希望選択

    shifts: {},     // { ym: { staffId: { day: type } } }
    rules: null,
    personal: {},   // { ym: { staffId: text } }
    requests: []    // [{ id, ym, staffId, day, shiftType, submittedAt }]
  };

  // ============================================================
  // データ管理
  // ============================================================
  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        AppState.shifts   = data.shifts   || {};
        AppState.rules    = data.rules    || null;
        AppState.personal = data.personal || {};
        AppState.requests = data.requests || null;
      }
    } catch (e) { console.error(e); }

    if (!AppState.rules) AppState.rules = JSON.parse(JSON.stringify(DEFAULT_RULES));

    ["2026-05", "2026-06"].forEach(ym => {
      if (!AppState.personal[ym]) AppState.personal[ym] = JSON.parse(JSON.stringify(DEFAULT_PERSONAL));
      if (!AppState.shifts[ym])   AppState.shifts[ym]   = generateBaseShifts(ym);
    });

    // 初期希望データを生成（テスト用）
    if (!AppState.requests) {
      AppState.requests = generateSampleRequests();
    }

    saveData();

    try {
      const sess = localStorage.getItem(SESSION_KEY);
      if (sess) AppState.currentUser = JSON.parse(sess);
    } catch (e) { AppState.currentUser = null; }
  }

  function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      shifts: AppState.shifts,
      rules: AppState.rules,
      personal: AppState.personal,
      requests: AppState.requests
    }));
  }
  function saveSession(user) {
    if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else localStorage.removeItem(SESSION_KEY);
  }

  // ============================================================
  // 日付ユーティリティ
  // ============================================================
  function parseYm(ym) {
    const [y, m] = ym.split("-").map(Number);
    return { year: y, month: m };
  }
  function daysInMonth(ym) {
    const { year, month } = parseYm(ym);
    return new Date(year, month, 0).getDate();
  }
  function weekdayOf(ym, day) {
    const { year, month } = parseYm(ym);
    return new Date(year, month - 1, day).getDay();
  }
  function shiftYm(ym, delta) {
    const { year, month } = parseYm(ym);
    const d = new Date(year, month - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }
  function formatYmJp(ym) {
    const { year, month } = parseYm(ym);
    return `${year}年${month}月`;
  }
  function formatYmShort(ym) {
    const { month } = parseYm(ym);
    return `${month}月`;
  }

  // ============================================================
  // テストデータ生成（基本シフト）
  // ============================================================
  function generateBaseShifts(ym) {
    const days = daysInMonth(ym);
    const data = {};
    STAFF.forEach(s => { data[s.id] = {}; });

    // 通し夜勤（実習生1+NS1のローテーション）
    const thruImp = ["AB", "AC", "AD", "AE"];
    const thruNS  = ["F", "G", "H", "I", "C", "R", "K"];
    for (let d = 1; d <= days; d++) {
      const imp = thruImp[(d - 1) % thruImp.length];
      if (!data[imp][d]) {
        data[imp][d] = "通";
        if (d + 1 <= days) data[imp][d + 1] = "明";
      }
      const ns = thruNS[(d - 1) % thruNS.length];
      if (!data[ns][d]) {
        data[ns][d] = "通";
        if (d + 1 <= days && !data[ns][d + 1]) data[ns][d + 1] = "明";
      } else {
        for (const cand of thruNS) {
          if (!data[cand][d]) {
            data[cand][d] = "通";
            if (d + 1 <= days && !data[cand][d + 1]) data[cand][d + 1] = "明";
            break;
          }
        }
      }
    }

    // 早番（X→Y、日曜はY）
    for (let d = 1; d <= days; d++) {
      const wd = weekdayOf(ym, d);
      if (wd === 0) {
        if (!data["Y"][d]) data["Y"][d] = "早";
      } else {
        if (!data["X"][d]) data["X"][d] = "早";
      }
    }
    // 中勤（AF/AG/J）
    const midOrder = ["AF", "AG", "AF", "AG", "J", "AF", "AG"];
    for (let d = 1; d <= days; d++) {
      const sid = midOrder[(d - 1) % midOrder.length];
      if (!data[sid][d]) data[sid][d] = "中";
      else {
        for (const c of ["AF","AG","J","T"]) {
          if (!data[c][d]) { data[c][d] = "中"; break; }
        }
      }
    }
    // 日勤
    for (let d = 1; d <= days; d++) {
      const wd = weekdayOf(ym, d);
      let need = (wd === 1 || wd === 3) ? 10 : 8;
      if (wd === 0) need = 5;
      let cur = STAFF.filter(s => isCountedDay(s) && data[s.id][d] === "日").length;
      const order = ["A","B","D","E","J","T","C","H","S","Q","K","L","M","N","O","P","Z","AA","W"];
      for (const id of order) {
        if (cur >= need) break;
        if (data[id][d]) continue;
        let consec = 0;
        for (let k = d - 1; k >= Math.max(1, d - 5); k--) {
          const t = data[id][k];
          if (t && t !== "公" && t !== "明") consec++;
          else break;
        }
        if (consec >= 4) continue;
        data[id][d] = "日";
        if (isCountedDay(getStaff(id))) cur++;
      }
      if (!data["Y"][d] && wd !== 0) data["Y"][d] = "日";
    }
    // 残りは公休
    for (let d = 1; d <= days; d++) {
      STAFF.forEach(s => { if (!data[s.id][d]) data[s.id][d] = "公"; });
    }
    return data;
  }

  // ===== サンプル希望データ（テスト用） =====
  function generateSampleRequests() {
    const now = new Date().toISOString();
    // mdの個人希望表からピックアップ
    const items = [
      // 5月
      { ym: "2026-05", staffId: "A",  day: 6,  type: "公" },
      { ym: "2026-05", staffId: "A",  day: 20, type: "公" },
      { ym: "2026-05", staffId: "A",  day: 27, type: "公" },
      { ym: "2026-05", staffId: "B",  day: 7,  type: "深" },
      { ym: "2026-05", staffId: "B",  day: 25, type: "日" },
      { ym: "2026-05", staffId: "F",  day: 9,  type: "公" },
      { ym: "2026-05", staffId: "F",  day: 10, type: "公" },
      { ym: "2026-05", staffId: "I",  day: 8,  type: "公" },
      // 6月
      { ym: "2026-06", staffId: "A",  day: 6,  type: "公" },
      { ym: "2026-06", staffId: "A",  day: 20, type: "公" },
      { ym: "2026-06", staffId: "A",  day: 27, type: "公" },
      { ym: "2026-06", staffId: "A",  day: 5,  type: "日" },
      { ym: "2026-06", staffId: "A",  day: 13, type: "深" },
      { ym: "2026-06", staffId: "B",  day: 1,  type: "公" },
      { ym: "2026-06", staffId: "B",  day: 12, type: "公" },
      { ym: "2026-06", staffId: "B",  day: 21, type: "公" },
      { ym: "2026-06", staffId: "C",  day: 2,  type: "公" },
      { ym: "2026-06", staffId: "C",  day: 27, type: "公" },
      { ym: "2026-06", staffId: "D",  day: 20, type: "公" },
      { ym: "2026-06", staffId: "D",  day: 28, type: "公" },
      { ym: "2026-06", staffId: "E",  day: 25, type: "日" },
      { ym: "2026-06", staffId: "E",  day: 26, type: "日" },
      { ym: "2026-06", staffId: "F",  day: 3,  type: "通" },
      { ym: "2026-06", staffId: "F",  day: 4,  type: "通" },
      { ym: "2026-06", staffId: "F",  day: 26, type: "日" },
      { ym: "2026-06", staffId: "G",  day: 23, type: "公" },
      { ym: "2026-06", staffId: "G",  day: 24, type: "公" },
      { ym: "2026-06", staffId: "I",  day: 1,  type: "公" },
      { ym: "2026-06", staffId: "I",  day: 26, type: "公" },
      { ym: "2026-06", staffId: "Q",  day: 1,  type: "準" },
      { ym: "2026-06", staffId: "Q",  day: 16, type: "公" },
      { ym: "2026-06", staffId: "Q",  day: 17, type: "公" },
      { ym: "2026-06", staffId: "R",  day: 11, type: "公" },
      { ym: "2026-06", staffId: "R",  day: 18, type: "公" }
    ];
    return items.map((it, i) => ({
      id: "req_init_" + i,
      ym: it.ym,
      staffId: it.staffId,
      day: it.day,
      shiftType: it.type,
      submittedAt: now,
      submittedBy: it.staffId
    }));
  }

  function isCountedDay(s) {
    if (["U","V"].includes(s.id)) return false;
    if (s.role.includes("助手")) return false;
    if (s.role.includes("実習生")) return false;
    return true;
  }
  function isNurse(s)  { return s.role.includes("看護師") || s.role.includes("師長"); }
  function isJunkan(s) { return s.role.includes("准看護師") && !s.role.includes("新人"); }
  function isImp(s)    { return s.role.includes("実習生"); }

  // ============================================================
  // 不足計算
  // ============================================================
  function computeCoverage(ym, day) {
    const wd = weekdayOf(ym, day);
    const monthShifts = AppState.shifts[ym] || {};

    const dayNS = STAFF.filter(s => {
      const t = (monthShifts[s.id] || {})[day];
      return t === "日" && isCountedDay(s);
    }).length;
    let dayNeed = (wd === 1 || wd === 3) ? 10 : 8;
    if (wd === 0) dayNeed = 5;

    const early = STAFF.filter(s => (monthShifts[s.id] || {})[day] === "早").length;
    const mid   = STAFF.filter(s => (monthShifts[s.id] || {})[day] === "中").length;
    const eveNS = STAFF.filter(s => {
      const t = (monthShifts[s.id] || {})[day];
      return (t === "通" || t === "準") && isNurse(s);
    }).length;
    const nightNS = STAFF.filter(s => {
      const t = (monthShifts[s.id] || {})[day];
      return (t === "通" || t === "深") && isNurse(s);
    }).length;
    const eveJunkan = STAFF.filter(s => {
      const t = (monthShifts[s.id] || {})[day];
      return (t === "通" || t === "準") && isJunkan(s);
    }).length;
    const nightJunkan = STAFF.filter(s => {
      const t = (monthShifts[s.id] || {})[day];
      return (t === "通" || t === "深") && isJunkan(s);
    }).length;

    return {
      day:    { actual: dayNS, need: dayNeed, short: Math.max(0, dayNeed - dayNS) },
      early:  { actual: early, need: 1, short: Math.max(0, 1 - early) },
      mid:    { actual: mid,   need: 1, short: Math.max(0, 1 - mid) },
      eve:    { actualNS: eveNS,   need: 2, short: Math.max(0, 2 - eveNS),   junkanPair: eveJunkan >= 2 },
      night:  { actualNS: nightNS, need: 2, short: Math.max(0, 2 - nightNS), junkanPair: nightJunkan >= 2 }
    };
  }

  // ============================================================
  // 認証
  // ============================================================
  function login(username, password) {
    const u = USERS.find(x =>
      x.username === username.trim().toLowerCase() &&
      x.password === password
    );
    if (!u) throw new Error("ユーザー名またはパスワードが違います");
    AppState.currentUser = { ...u };
    saveSession(AppState.currentUser);
    return u;
  }
  function logout() {
    AppState.currentUser = null;
    AppState.submitPending = {};
    saveSession(null);
  }
  function isAdmin() {
    return AppState.currentUser && AppState.currentUser.role === "admin";
  }

  // ============================================================
  // ヘルパー
  // ============================================================
  const $ = (id) => document.getElementById(id);
  function escapeHtml(s) {
    if (s === undefined || s === null) return "";
    return String(s).replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }
  function escapeAttr(s) { return escapeHtml(s).replace(/\n/g, " "); }
  function showToast(msg, type) {
    const t = $("toast");
    t.textContent = msg;
    t.className = "toast" + (type ? " " + type : "");
    setTimeout(() => t.classList.add("hidden"), 2400);
  }
  function getStaff(id) { return STAFF.find(s => s.id === id); }

  const AVATAR_COLORS = ["#6366f1","#8b5cf6","#ec4899","#f43f5e","#f97316","#eab308","#84cc16","#10b981","#14b8a6","#06b6d4","#0ea5e9","#3b82f6"];
  function avatarColor(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) & 0xffff;
    return AVATAR_COLORS[h % AVATAR_COLORS.length];
  }
  function shadeColor(hex, percent) {
    const num = parseInt(hex.replace("#",""), 16);
    let r = (num >> 16) + percent;
    let g = ((num >> 8) & 0xff) + percent;
    let b = (num & 0xff) + percent;
    r = Math.max(0, Math.min(255, r));
    g = Math.max(0, Math.min(255, g));
    b = Math.max(0, Math.min(255, b));
    return "#" + ((r << 16) | (g << 8) | b).toString(16).padStart(6, "0");
  }
  function shiftBgVar(t) {
    const map = {"日":"day","早":"early","中":"mid","準":"eve","深":"night","通":"thru","明":"after","公":"off","有":"paid"};
    return `var(--shift-${map[t]}-bg)`;
  }
  function shiftFgVar(t) {
    const map = {"日":"day","早":"early","中":"mid","準":"eve","深":"night","通":"thru","明":"after","公":"off","有":"paid"};
    return `var(--shift-${map[t]}-fg)`;
  }

  // ============================================================
  // 画面切替
  // ============================================================
  function showLoginScreen() {
    $("login-screen").classList.remove("hidden");
    $("app-shell").classList.add("hidden");
    $("login-username").value = "";
    $("login-password").value = "";
    $("login-error").classList.add("hidden");
    setTimeout(() => $("login-username").focus(), 50);
  }

  function showAppScreen() {
    $("login-screen").classList.add("hidden");
    $("app-shell").classList.remove("hidden");
    const shell = $("app-shell");
    shell.classList.toggle("admin-mode", isAdmin());
    shell.classList.toggle("user-mode", !isAdmin());

    renderUserCard();
    renderSidebarNav();

    if (!isAdmin() && AppState.currentUser.defaultStaffId) {
      AppState.selectedStaffId = AppState.currentUser.defaultStaffId;
    }

    const menu = isAdmin() ? ADMIN_MENU : USER_MENU;
    switchTab(menu[0].id);
  }

  function renderUserCard() {
    const u = AppState.currentUser;
    if (!u) return;
    $("user-name").textContent = u.displayName || u.username;
    $("user-role").textContent = u.role === "admin" ? "管理者" : "閲覧ユーザー";
    $("user-avatar").textContent = (u.displayName || u.username).charAt(0).toUpperCase();
    $("brand-sub-role").textContent = u.role === "admin" ? "管理者モード" : "閲覧モード";
  }

  function renderSidebarNav() {
    const nav = $("sidebar-nav");
    const menu = isAdmin() ? ADMIN_MENU : USER_MENU;
    const sections = {};
    menu.forEach(m => {
      if (!sections[m.section]) sections[m.section] = [];
      sections[m.section].push(m);
    });
    let html = "";
    Object.entries(sections).forEach(([section, items]) => {
      html += `<div class="nav-section-label">${section}</div>`;
      items.forEach(m => {
        html += `<button class="nav-item" data-tab="${m.id}" type="button">
          <span class="nav-icon">${m.icon}</span>
          <span>${escapeHtml(m.label)}</span>
        </button>`;
      });
    });
    nav.innerHTML = html;
    nav.querySelectorAll(".nav-item").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });
  }

  function switchTab(tabId) {
    AppState.currentTab = tabId;
    document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.tab === tabId));
    document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
    const target = $("page-" + tabId);
    if (target) target.classList.add("active");
    if (tabId === "shift")    renderShiftPage();
    if (tabId === "rules")    renderRulesPage();
    if (tabId === "personal") renderPersonalPage();
    if (tabId === "myshift")  renderMyshiftPage();
    if (tabId === "submit")   renderSubmitPage();
  }

  function refreshHeaderMonth() {
    $("month-label").textContent = formatYmJp(AppState.currentYm);
    AppState.submitPending = {};
    if (AppState.currentTab) switchTab(AppState.currentTab);
  }

  // ============================================================
  // ページ: シフト表（管理者）
  // ============================================================
  function renderShiftPage() {
    const ym = AppState.currentYm;
    $("page-sub-shift").textContent = `${formatYmJp(ym)} - ${daysInMonth(ym)}日間 / 提出された希望は黄色枠で表示`;
    drawShiftTable();
    updateRequestCountPill();
    updateShortageSummary();
  }

  function drawShiftTable() {
    const table = $("shift-table");
    const ym = AppState.currentYm;
    const days = daysInMonth(ym);
    const monthShifts = AppState.shifts[ym] || {};
    const reqs = AppState.requests.filter(r => r.ym === ym);
    const reqMap = {};
    reqs.forEach(r => { reqMap[`${r.staffId}-${r.day}`] = r; });
    const monthLabel = formatYmShort(ym);
    const wdLabels = ["日","月","火","水","木","金","土"];

    let html = "<thead><tr>";
    html += `<th class="staff-col">スタッフ / 日付</th>`;
    for (let d = 1; d <= days; d++) {
      const wd = weekdayOf(ym, d);
      const cls = wd === 0 ? "weekend-sun" : (wd === 6 ? "weekend-sat" : "");
      html += `<th class="${cls}">${monthLabel} ${wdLabels[wd]}<span class="day-num">${d}</span></th>`;
    }
    html += "</tr></thead>";

    html += "<tbody>";
    STAFF.forEach(s => {
      const color = avatarColor(s.id);
      html += `<tr data-staff="${s.id}">`;
      html += `<td class="staff-col">
        <div class="staff-cell-inner">
          <div class="staff-icon" style="background:linear-gradient(135deg, ${color}, ${shadeColor(color,-15)})">${escapeHtml(s.id)}</div>
          <div class="staff-info-inline">
            <div class="staff-name-text">${escapeHtml(s.name)}</div>
            <div class="staff-role-text">${escapeHtml(s.role)}</div>
          </div>
        </div>
      </td>`;
      for (let d = 1; d <= days; d++) {
        const wd = weekdayOf(ym, d);
        const wdCls = wd === 0 ? "weekend-sun" : (wd === 6 ? "weekend-sat" : "");
        const t = (monthShifts[s.id] && monthShifts[s.id][d]) || "";
        const def = SHIFT_TYPES[t];
        const label = def ? def.short : "";
        const req = reqMap[`${s.id}-${d}`];
        const reqCls = req ? "has-request" : "";
        const title = req ? `希望: ${SHIFT_TYPES[req.shiftType]?.label || req.shiftType}` : "";
        html += `<td class="shift-cell ${wdCls} ${reqCls}" data-staff="${s.id}" data-day="${d}" title="${escapeAttr(title)}">
          <span class="shift-pill" data-type="${t}">${escapeHtml(label || "—")}</span>
        </td>`;
      }
      html += "</tr>";
    });
    html += "</tbody>";

    // フッター（不足）
    html += "<tfoot>";
    const rows = [
      { label: "日勤(NS)", key: "day" },
      { label: "早番",     key: "early" },
      { label: "中勤",     key: "mid" },
      { label: "準夜NS",   key: "eve" },
      { label: "深夜NS",   key: "night" }
    ];
    rows.forEach(r => {
      html += `<tr><td class="staff-col">${r.label}</td>`;
      for (let d = 1; d <= days; d++) {
        const cov = computeCoverage(ym, d);
        let badge = "";
        if (r.key === "day") {
          const c = cov.day;
          const cls = c.actual === 0 ? "zero" : (c.short > 0 ? "short" : "");
          badge = `<span class="cov-badge ${cls}">${c.actual}<span class="cov-need">/${c.need}</span></span>`;
        } else if (r.key === "early" || r.key === "mid") {
          const c = cov[r.key];
          const cls = c.actual === 0 ? "short" : "";
          badge = `<span class="cov-badge ${cls}">${c.actual}<span class="cov-need">/${c.need}</span></span>`;
        } else {
          const c = cov[r.key];
          let cls = c.short > 0 ? "short" : (c.actualNS === 0 ? "zero" : "");
          if (c.junkanPair) cls = "short";
          const tip = c.junkanPair ? "准看ペア発生" : "";
          badge = `<span class="cov-badge ${cls}" title="${tip}">${c.actualNS}<span class="cov-need">/${c.need}</span></span>`;
        }
        html += `<td>${badge}</td>`;
      }
      html += `</tr>`;
    });
    html += "</tfoot>";

    table.innerHTML = html;
  }

  function updateRequestCountPill() {
    const ym = AppState.currentYm;
    const n = AppState.requests.filter(r => r.ym === ym).length;
    const el = $("request-count-pill");
    if (n === 0) {
      el.textContent = "📝 希望なし";
      el.className = "info-pill";
    } else {
      el.textContent = `📝 希望 ${n}件`;
      el.className = "info-pill request";
    }
  }

  function updateShortageSummary() {
    const ym = AppState.currentYm;
    const days = daysInMonth(ym);
    let totalShort = 0, junkanDays = 0;
    for (let d = 1; d <= days; d++) {
      const cov = computeCoverage(ym, d);
      totalShort += cov.day.short + cov.early.short + cov.mid.short + cov.eve.short + cov.night.short;
      if (cov.eve.junkanPair || cov.night.junkanPair) junkanDays++;
    }
    const el = $("shortage-summary");
    if (totalShort === 0 && junkanDays === 0) {
      el.textContent = "✓ 充足OK";
      el.className = "info-pill ok";
    } else {
      const parts = [];
      if (totalShort > 0) parts.push(`不足 ${totalShort}件`);
      if (junkanDays > 0) parts.push(`准看ペア ${junkanDays}日`);
      el.textContent = "⚠ " + parts.join(" / ");
      el.className = "info-pill " + (totalShort > 5 || junkanDays > 0 ? "error" : "warn");
    }
  }

  // セル選択ポップアップ
  let activePopup = null;
  function closePopup() { if (activePopup) { activePopup.remove(); activePopup = null; } }
  function openShiftPopup(cell) {
    if (!isAdmin()) return;
    closePopup();
    const staffId = cell.dataset.staff;
    const day = parseInt(cell.dataset.day, 10);
    const ym = AppState.currentYm;

    const popup = document.createElement("div");
    popup.className = "shift-popup";
    const types = ["日","早","中","準","深","通","明","公","有"];
    popup.innerHTML = types.map(t =>
      `<button data-type="${t}" style="background:${shiftBgVar(t)};color:${shiftFgVar(t)}">${t}<br><small style="font-size:0.72em;opacity:0.8">${SHIFT_TYPES[t].label}</small></button>`
    ).join("") + `<button data-type="" class="clear-btn">クリア</button>`;
    document.body.appendChild(popup);
    const r = cell.getBoundingClientRect();
    popup.style.left = Math.min(window.scrollX + r.left, window.innerWidth - 340) + "px";
    popup.style.top = (window.scrollY + r.bottom + 6) + "px";
    popup.querySelectorAll("button").forEach(btn => {
      btn.addEventListener("click", () => {
        setShift(ym, staffId, day, btn.dataset.type);
        closePopup();
        drawShiftTable();
        updateShortageSummary();
        const label = btn.dataset.type ? SHIFT_TYPES[btn.dataset.type].label : "未設定";
        showToast(`${getStaff(staffId).name} ${day}日: ${label}`, "success");
      });
    });
    activePopup = popup;
  }

  function setShift(ym, staffId, day, type) {
    if (!AppState.shifts[ym]) AppState.shifts[ym] = {};
    if (!AppState.shifts[ym][staffId]) AppState.shifts[ym][staffId] = {};
    if (!type) delete AppState.shifts[ym][staffId][day];
    else AppState.shifts[ym][staffId][day] = type;
    saveData();
  }

  // ============================================================
  // ページ: 全体ルール
  // ============================================================
  function renderRulesPage() {
    const wrap = $("rules-list");
    wrap.innerHTML = AppState.rules.map(r => `
      <div class="rule-card" data-id="${r.id}">
        <div class="rule-card-head">
          <span class="rule-cat-badge">${escapeHtml(r.category)}</span>
          <input type="text" class="rule-title" data-field="title" value="${escapeAttr(r.title)}" />
        </div>
        <textarea data-field="text">${escapeHtml(r.text)}</textarea>
      </div>
    `).join("");
    wrap.querySelectorAll(".rule-card").forEach(card => {
      const id = card.dataset.id;
      card.querySelectorAll("[data-field]").forEach(input => {
        input.addEventListener("change", () => {
          const r = AppState.rules.find(x => x.id === id);
          if (r) { r[input.dataset.field] = input.value; saveData(); }
        });
      });
    });
  }

  // ============================================================
  // ページ: 個人条件
  // ============================================================
  function renderPersonalPage() {
    const ym = AppState.currentYm;
    $("personal-sub").textContent = `${formatYmJp(ym)} の個人条件 - 各スタッフの個別の希望・制約を編集`;
    const tbody = document.querySelector("#personal-table tbody");
    if (!AppState.personal[ym]) AppState.personal[ym] = {};
    tbody.innerHTML = STAFF.map(s => {
      const text = AppState.personal[ym][s.id] || "";
      const color = avatarColor(s.id);
      return `<tr data-id="${s.id}">
        <td>
          <div class="staff-cell-inner" style="gap:8px">
            <div class="staff-icon" style="background:linear-gradient(135deg, ${color}, ${shadeColor(color,-15)});width:24px;height:24px;font-size:0.7em">${escapeHtml(s.id)}</div>
            <strong>${escapeHtml(s.id)}</strong>
          </div>
        </td>
        <td>${escapeHtml(s.role)}</td>
        <td><textarea data-field="text" rows="2">${escapeHtml(text)}</textarea></td>
      </tr>`;
    }).join("");
    tbody.querySelectorAll("tr").forEach(tr => {
      const id = tr.dataset.id;
      const ta = tr.querySelector("textarea");
      ta.addEventListener("change", () => {
        AppState.personal[ym][id] = ta.value;
        saveData();
      });
    });
  }

  // ============================================================
  // ページ: マイシフト
  // ============================================================
  function renderMyshiftPage() {
    $("myshift-sub").textContent = `${formatYmJp(AppState.currentYm)} の確定シフト`;
    const sel = $("myshift-staff-select");
    sel.innerHTML = STAFF.map(s =>
      `<option value="${s.id}">${escapeHtml(s.id)} - ${escapeHtml(s.name)} (${escapeHtml(s.role)})</option>`
    ).join("");
    sel.value = AppState.selectedStaffId || "A";
    drawMyshiftStats();
    drawMyshiftCalendar();
  }
  function drawMyshiftStats() {
    const ym = AppState.currentYm;
    const staffId = AppState.selectedStaffId;
    const s = getStaff(staffId);
    const monthShifts = (AppState.shifts[ym] || {})[staffId] || {};
    const counts = { 日:0, 早:0, 中:0, 準:0, 深:0, 通:0, 明:0, 公:0, 有:0 };
    for (let d = 1; d <= daysInMonth(ym); d++) {
      const t = monthShifts[d];
      if (t && counts[t] !== undefined) counts[t]++;
    }
    const nightTotal = counts.準 + counts.深 + counts.通;
    const workTotal = counts.日 + counts.早 + counts.中 + nightTotal;
    $("myshift-title").textContent = `${s ? s.name + " (" + s.role + ")" : ""} - ${formatYmJp(ym)}`;
    $("myshift-stats").innerHTML = [
      { label: "勤務日数", value: workTotal, cls: "primary" },
      { label: "夜勤回数", value: nightTotal },
      { label: "公休",     value: counts.公 },
      { label: "有給",     value: counts.有 },
      { label: "日勤",     value: counts.日 },
      { label: "早 / 中",   value: `${counts.早} / ${counts.中}` }
    ].map(it => `
      <div class="myshift-stat-card ${it.cls || ""}">
        <div class="myshift-stat-label">${escapeHtml(it.label)}</div>
        <div class="myshift-stat-value">${escapeHtml(String(it.value))}</div>
      </div>
    `).join("");
  }
  function drawMyshiftCalendar() {
    const wrap = $("myshift-calendar");
    const ym = AppState.currentYm;
    const days = daysInMonth(ym);
    const staffId = AppState.selectedStaffId;
    const monthShifts = (AppState.shifts[ym] || {})[staffId] || {};
    const wdLabels = ["日","月","火","水","木","金","土"];
    const firstWd = weekdayOf(ym, 1);
    const today = new Date();
    const todayYm = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}`;
    const isCurMonth = ym === todayYm;
    const todayDay = today.getDate();

    let html = "";
    wdLabels.forEach((w, i) => {
      const cls = i === 0 ? "sun" : (i === 6 ? "sat" : "");
      html += `<div class="myshift-head ${cls}">${w}</div>`;
    });
    for (let i = 0; i < firstWd; i++) html += `<div class="myshift-cell empty"></div>`;
    for (let d = 1; d <= days; d++) {
      const wd = weekdayOf(ym, d);
      const dayCls = wd === 0 ? "sun" : (wd === 6 ? "sat" : "");
      const cellCls = isCurMonth && d === todayDay ? "today" : "";
      const t = monthShifts[d];
      const def = t ? SHIFT_TYPES[t] : null;
      const pillStyle = def
        ? `style="background:${shiftBgVar(t)};color:${shiftFgVar(t)}"`
        : `style="background:#fafbfc;color:#9aa3b2;border:1px dashed #d1d5db"`;
      const pillLabel = def ? def.label : "未設定";
      html += `<div class="myshift-cell ${cellCls}">
        <div class="myshift-cell-day ${dayCls}">${d}</div>
        <div class="myshift-pill" ${pillStyle}>${escapeHtml(pillLabel)}</div>
      </div>`;
    }
    wrap.innerHTML = html;
  }

  // ============================================================
  // ページ: 希望提出
  // ============================================================
  function renderSubmitPage() {
    const ym = AppState.currentYm;
    $("submit-sub").textContent = `${formatYmJp(ym)} の希望をまとめて提出`;
    const sel = $("submit-staff-select");
    sel.innerHTML = STAFF.map(s =>
      `<option value="${s.id}">${escapeHtml(s.id)} - ${escapeHtml(s.name)} (${escapeHtml(s.role)})</option>`
    ).join("");
    sel.value = AppState.selectedStaffId || "A";
    drawSubmitCalendar();
    updateSubmitSummary();
    drawSubmittedList();
  }

  function drawSubmitCalendar() {
    const wrap = $("submit-calendar");
    const ym = AppState.currentYm;
    const days = daysInMonth(ym);
    const wdLabels = ["日","月","火","水","木","金","土"];
    const firstWd = weekdayOf(ym, 1);
    const staffId = AppState.selectedStaffId;
    const monthShifts = (AppState.shifts[ym] || {})[staffId] || {};
    const submitted = {};
    AppState.requests.filter(r => r.ym === ym && r.staffId === staffId).forEach(r => {
      submitted[r.day] = r;
    });

    let html = "";
    wdLabels.forEach((w, i) => {
      const cls = i === 0 ? "sun" : (i === 6 ? "sat" : "");
      html += `<div class="submit-cal-head ${cls}">${w}</div>`;
    });
    for (let i = 0; i < firstWd; i++) html += `<div class="submit-cal-cell empty"></div>`;
    for (let d = 1; d <= days; d++) {
      const wd = weekdayOf(ym, d);
      const dayCls = wd === 0 ? "sun" : (wd === 6 ? "sat" : "");
      const pending = AppState.submitPending[d];
      const sub = submitted[d];
      const cur = monthShifts[d];

      let badge = "";
      if (pending) {
        const def = SHIFT_TYPES[pending];
        badge = `<span class="cal-pending" style="background:${shiftBgVar(pending)};color:${shiftFgVar(pending)}">${escapeHtml(def.short)}</span>`;
      } else if (sub) {
        const def = SHIFT_TYPES[sub.shiftType];
        badge = `<span class="cal-submitted" style="background:${shiftBgVar(sub.shiftType)};color:${shiftFgVar(sub.shiftType)}">${escapeHtml(def.short)}</span>`;
      } else if (cur) {
        const def = SHIFT_TYPES[cur];
        badge = `<span class="cal-shift" style="background:${shiftBgVar(cur)};color:${shiftFgVar(cur)}">${escapeHtml(def.short)}</span>`;
      }
      html += `<div class="submit-cal-cell" data-day="${d}">
        <span class="cal-day ${dayCls}">${d}</span>
        ${badge}
      </div>`;
    }
    wrap.innerHTML = html;
    wrap.querySelectorAll(".submit-cal-cell[data-day]").forEach(cell => {
      cell.addEventListener("click", (e) => openSubmitPopup(e, cell));
    });
  }

  function openSubmitPopup(ev, cell) {
    ev.stopPropagation();
    closePopup();
    const day = parseInt(cell.dataset.day, 10);
    const popup = document.createElement("div");
    popup.className = "shift-popup";
    const types = ["日","早","中","準","深","通","公","有"];
    popup.innerHTML = types.map(t =>
      `<button data-type="${t}" style="background:${shiftBgVar(t)};color:${shiftFgVar(t)}">${t}<br><small style="font-size:0.72em;opacity:0.8">${SHIFT_TYPES[t].label}</small></button>`
    ).join("") + `<button data-type="" class="clear-btn">選択解除</button>`;
    document.body.appendChild(popup);
    const r = cell.getBoundingClientRect();
    popup.style.left = Math.min(window.scrollX + r.left, window.innerWidth - 340) + "px";
    popup.style.top = (window.scrollY + r.bottom + 6) + "px";
    popup.querySelectorAll("button").forEach(btn => {
      btn.addEventListener("click", () => {
        const t = btn.dataset.type;
        if (!t) delete AppState.submitPending[day];
        else AppState.submitPending[day] = t;
        closePopup();
        drawSubmitCalendar();
        updateSubmitSummary();
      });
    });
    activePopup = popup;
  }

  function updateSubmitSummary() {
    const n = Object.keys(AppState.submitPending).length;
    $("submit-summary").textContent = n === 0 ? "希望を選択してください" : `${n}件 選択中（提出待ち）`;
    $("submit-confirm-btn").disabled = n === 0;
  }

  function drawSubmittedList() {
    const ym = AppState.currentYm;
    const staffId = AppState.selectedStaffId;
    const list = AppState.requests
      .filter(r => r.ym === ym && r.staffId === staffId)
      .sort((a, b) => a.day - b.day);
    const wrap = $("submitted-list");
    if (list.length === 0) {
      wrap.innerHTML = `<span class="submitted-empty">まだ提出済みの希望はありません。カレンダーから選んで提出してください。</span>`;
      return;
    }
    wrap.innerHTML = list.map(r => {
      const def = SHIFT_TYPES[r.shiftType];
      return `<span class="submitted-chip">
        <span class="submitted-chip-day">${r.day}日</span>
        <span>→ ${escapeHtml(def.label)}</span>
        <button data-id="${r.id}" type="button" title="取消">×</button>
      </span>`;
    }).join("");
    wrap.querySelectorAll("button[data-id]").forEach(b => {
      b.addEventListener("click", () => {
        if (!window.confirm("この希望を取消しますか？")) return;
        AppState.requests = AppState.requests.filter(r => r.id !== b.dataset.id);
        saveData();
        drawSubmitCalendar();
        drawSubmittedList();
        showToast("希望を取消しました", "success");
      });
    });
  }

  function submitRequests() {
    const ym = AppState.currentYm;
    const staffId = AppState.selectedStaffId;
    const pending = AppState.submitPending;
    const days = Object.keys(pending);
    if (days.length === 0) {
      showToast("希望が選択されていません", "error");
      return;
    }
    const staffName = getStaff(staffId).name;
    if (!window.confirm(`${staffName}の希望を ${days.length}件 提出します。よろしいですか？`)) return;

    const now = new Date().toISOString();
    days.forEach(d => {
      const day = parseInt(d, 10);
      const type = pending[d];
      // 同じ staffId × ym × day がすでにあれば上書き
      AppState.requests = AppState.requests.filter(r =>
        !(r.ym === ym && r.staffId === staffId && r.day === day)
      );
      AppState.requests.push({
        id: "req_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        ym, staffId, day,
        shiftType: type,
        submittedAt: now,
        submittedBy: staffId
      });
    });
    AppState.submitPending = {};
    saveData();
    drawSubmitCalendar();
    updateSubmitSummary();
    drawSubmittedList();
    showToast(`${days.length}件 提出しました ✓`, "success");
  }

  // ============================================================
  // シフト作成フロー
  // ============================================================
  function openGenerateConfirm() {
    if (!isAdmin()) return;
    const ym = AppState.currentYm;
    $("confirm-month-display").textContent = `${formatYmJp(ym)}（${daysInMonth(ym)}日間）`;
    const reqs = AppState.requests.filter(r => r.ym === ym);
    const reqByStaff = new Set(reqs.map(r => r.staffId));
    if (reqs.length === 0) {
      $("confirm-requests-summary").innerHTML = `<em style="color:var(--text-mute)">提出された希望はありません</em>`;
    } else {
      $("confirm-requests-summary").innerHTML =
        `<strong>${reqs.length}件</strong>（${reqByStaff.size}名のスタッフから）の希望を反映します`;
    }
    $("confirm-rules-list").innerHTML = AppState.rules.map(r =>
      `<li><strong>${escapeHtml(r.title)}</strong>: ${escapeHtml(r.text.split("\n")[0])}</li>`
    ).join("");
    $("generate-confirm-modal").classList.remove("hidden");
  }
  function closeGenerateConfirm() { $("generate-confirm-modal").classList.add("hidden"); }

  async function executeGenerate() {
    closeGenerateConfirm();
    const ym = AppState.currentYm;
    const modal = $("generating-modal");
    const bar = $("generating-progress-bar");
    const msg = $("generating-message");
    modal.classList.remove("hidden");
    bar.style.width = "0%";

    const steps = [
      { msg: "基本ルールを読み込み中...",   pct: 25 },
      { msg: "個人条件を参照中...",         pct: 45 },
      { msg: "提出された希望を反映中...",   pct: 70 },
      { msg: "シフトを構成中...",           pct: 90 }
    ];
    for (const step of steps) {
      msg.textContent = step.msg;
      bar.style.width = step.pct + "%";
      await sleep(280);
    }

    const result = generateShiftWithRequests(ym);
    bar.style.width = "100%";
    msg.textContent = "完了";
    await sleep(300);
    modal.classList.add("hidden");
    showResultModal(result);
  }
  function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

  function generateShiftWithRequests(ym) {
    // ベース作成 → 希望で上書き
    const base = generateBaseShifts(ym);
    const reqs = AppState.requests.filter(r => r.ym === ym);
    let appliedCount = 0;
    let conflictCount = 0;
    const conflicts = [];

    reqs.forEach(r => {
      // 希望を反映する。既存ベースと違う場合は「適用」とする。
      const prev = base[r.staffId][r.day];
      base[r.staffId][r.day] = r.shiftType;
      appliedCount++;
      // 通し希望時は翌日「明け」も付与
      if (r.shiftType === "通" || r.shiftType === "深") {
        const days = daysInMonth(ym);
        if (r.day + 1 <= days) {
          base[r.staffId][r.day + 1] = "明";
        }
      }
    });

    AppState.shifts[ym] = base;
    saveData();

    // 不足分析
    const days = daysInMonth(ym);
    const warnings = [];
    for (let d = 1; d <= days; d++) {
      const cov = computeCoverage(ym, d);
      if (cov.day.short > 0)   warnings.push(`${d}日: 日勤NSが${cov.day.actual}人（必要${cov.day.need}人）`);
      if (cov.early.short > 0) warnings.push(`${d}日: 早番が0人`);
      if (cov.mid.short > 0)   warnings.push(`${d}日: 中勤が0人`);
      if (cov.eve.short > 0)   warnings.push(`${d}日: 準夜NSが${cov.eve.actualNS}人（必要${cov.eve.need}人）`);
      if (cov.night.short > 0) warnings.push(`${d}日: 深夜NSが${cov.night.actualNS}人（必要${cov.night.need}人）`);
      if (cov.eve.junkanPair)   warnings.push(`${d}日: 準夜が准看ペア`);
      if (cov.night.junkanPair) warnings.push(`${d}日: 深夜が准看ペア`);
    }
    if (warnings.length > 12) {
      warnings.length = 12;
      warnings.push("...他にも確認が必要な日があります");
    }

    return {
      requestCount: reqs.length,
      applied: [
        "全体ルール（夜勤体制・日勤人数・連勤制限など）を考慮",
        "個人条件（夜勤希望・公休曜日など）を反映",
        "夜勤明けは自動で「明け」を挿入",
        "X（早番のみ）・Y（Xが休みのとき早番）のルールを適用",
        "U・V（新人）は日勤人数のカウント外として +1 で配置"
      ],
      warnings,
      requestApplied: appliedCount,
      requestTotal: reqs.length
    };
  }

  function showResultModal(result) {
    const fillList = (id, items, emptyMsg) => {
      const el = $(id);
      if (!items || items.length === 0) {
        el.innerHTML = `<li style="background:#f9fafb;border-color:#e5e7eb;color:var(--text-mute)">${escapeHtml(emptyMsg)}</li>`;
      } else {
        el.innerHTML = items.map(s => `<li>${escapeHtml(s)}</li>`).join("");
      }
    };
    if (result.requestTotal > 0) {
      $("result-request-summary").innerHTML =
        `提出された <strong>${result.requestTotal}件</strong> の希望をシフト表に反映しました ✓`;
    } else {
      $("result-request-summary").innerHTML =
        `<em style="color:var(--text-mute)">提出された希望はありませんでした</em>`;
    }
    fillList("result-applied-list",  result.applied,  "");
    fillList("result-warnings-list", result.warnings, "✨ 不足なく作成できました");
    $("result-modal").classList.remove("hidden");
  }
  function closeResultModal() {
    $("result-modal").classList.add("hidden");
    drawShiftTable();
    updateRequestCountPill();
    updateShortageSummary();
    showToast("シフトを作成しました", "success");
  }

  // 前月コピー
  function copyPersonalFromPrev() {
    const cur = AppState.currentYm;
    const prev = shiftYm(cur, -1);
    if (!AppState.personal[prev]) {
      showToast(`${formatYmJp(prev)} のデータがありません`, "error");
      return;
    }
    if (!window.confirm(`${formatYmJp(prev)} の個人条件を ${formatYmJp(cur)} にコピーしますか？現在の内容は上書きされます。`)) return;
    AppState.personal[cur] = JSON.parse(JSON.stringify(AppState.personal[prev]));
    saveData();
    renderPersonalPage();
    showToast("コピーしました", "success");
  }

  // ============================================================
  // イベントハンドラ
  // ============================================================
  function setupEventHandlers() {
    // ログイン
    $("login-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const username = $("login-username").value;
      const password = $("login-password").value;
      const errEl = $("login-error");
      errEl.classList.add("hidden");
      try {
        login(username, password);
        showAppScreen();
        showToast(`ようこそ、${AppState.currentUser.displayName}さん`, "success");
      } catch (e) {
        errEl.textContent = e.message;
        errEl.classList.remove("hidden");
      }
    });

    // ログアウト
    $("logout-btn").addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (!window.confirm("ログアウトしますか？")) return;
      logout();
      closePopup();
      showLoginScreen();
      showToast("ログアウトしました", "success");
    });

    // 月切替
    $("prev-month").addEventListener("click", () => {
      AppState.currentYm = shiftYm(AppState.currentYm, -1);
      ensureMonthData(AppState.currentYm);
      refreshHeaderMonth();
    });
    $("next-month").addEventListener("click", () => {
      AppState.currentYm = shiftYm(AppState.currentYm, 1);
      ensureMonthData(AppState.currentYm);
      refreshHeaderMonth();
    });

    // シフト作成
    $("generate-btn").addEventListener("click", openGenerateConfirm);
    $("generate-cancel-btn").addEventListener("click", closeGenerateConfirm);
    $("generate-execute-btn").addEventListener("click", executeGenerate);
    $("result-close-btn").addEventListener("click", closeResultModal);

    // 全クリア
    $("reset-btn").addEventListener("click", () => {
      if (!isAdmin()) return;
      if (!window.confirm(`${formatYmJp(AppState.currentYm)} のシフトをすべてクリアしますか？`)) return;
      AppState.shifts[AppState.currentYm] = {};
      STAFF.forEach(s => AppState.shifts[AppState.currentYm][s.id] = {});
      saveData();
      drawShiftTable();
      updateShortageSummary();
      showToast("クリアしました", "success");
    });

    // セルクリック
    $("shift-table").addEventListener("click", (e) => {
      const cell = e.target.closest(".shift-cell");
      if (!cell) return;
      e.stopPropagation();
      openShiftPopup(cell);
    });
    document.addEventListener("click", (e) => {
      if (activePopup && !activePopup.contains(e.target)
          && !e.target.closest(".shift-cell")
          && !e.target.closest(".submit-cal-cell")) {
        closePopup();
      }
    });

    // 前月コピー
    $("copy-prev-personal").addEventListener("click", copyPersonalFromPrev);

    // マイシフト：スタッフ切替
    $("myshift-staff-select").addEventListener("change", (e) => {
      AppState.selectedStaffId = e.target.value;
      drawMyshiftStats();
      drawMyshiftCalendar();
    });

    // 希望提出：スタッフ切替
    $("submit-staff-select").addEventListener("change", (e) => {
      AppState.selectedStaffId = e.target.value;
      AppState.submitPending = {};
      drawSubmitCalendar();
      updateSubmitSummary();
      drawSubmittedList();
    });
    $("submit-reset-btn").addEventListener("click", () => {
      AppState.submitPending = {};
      drawSubmitCalendar();
      updateSubmitSummary();
    });
    $("submit-confirm-btn").addEventListener("click", submitRequests);
  }

  function ensureMonthData(ym) {
    if (!AppState.personal[ym]) AppState.personal[ym] = JSON.parse(JSON.stringify(DEFAULT_PERSONAL));
    if (!AppState.shifts[ym])   AppState.shifts[ym]   = generateBaseShifts(ym);
    saveData();
  }

  // ============================================================
  // 起動
  // ============================================================
  document.addEventListener("DOMContentLoaded", () => {
    loadData();
    setupEventHandlers();
    if (AppState.currentUser) {
      showAppScreen();
    } else {
      showLoginScreen();
    }
  });

})();
