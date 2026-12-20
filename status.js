// ============================================================================
// status.js —— 镜像「01-学习进度与打卡总表.md」的状态卡 / 仪表盘 / 16 Cycle 里程碑 / 今日三步
// 供 学习工作台.html 直接加载（<script src="status.js">），无需联网、无需服务器。
//
// 【同步铁律】本文件是 01 进度表的「只读镜像」，唯一真源仍是 01-学习进度与打卡总表.md。
//   每次 AI 更新 01 的「当前状态卡 / 仪表盘 / 16 Cycle 里程碑」时，必须同步改这里，
//   改完跑：node --check status.js
//   （详见 ../AGENTS.md §6.1）
// ============================================================================

window.STUDY_STATUS = {
  updatedAt: "2026-12-20",
  source: "01-学习进度与打卡总表.md",

  // ---------- 学习者画像与战略（AGENTS.md §1） ----------
  profile: {
    background: "高中日语、英语零基础；已学完新一全册，正自学新二（从 L16 起）",
    dailyHours: "约 100 分钟（1.5–2 小时）/ 学习日",
    wordsPerDay: "Cycle 02 起固定 20 四级高频词（2 组 × 10 词，不设必加词组；Cycle 01 为 30 词历史）",
    style: "讨厌背词软件；零超纲微短文 + 音节拆解 + 本地自然美音听写 + 日级 +1/+2/+4 轻复习（+7/+15 并入 R1/R2）"
  },
  strategy: [
    { node: "节点一", time: "2027-06", goal: "无压试水（2 周 2–3 套真题热身）", status: "待开始" },
    { node: "节点二", time: "2027-12", goal: "四级保过 425+，冲 460–520+", status: "待开始" }
  ],

  // ---------- 当前状态卡（01 顶部，AI 读档必看） ----------
  card: {
    cycle: "Cycle 02",
    lessons: "L21–L25",
    done: 4,
    target: 5,
    reviewState: "未触发",           // 未触发 / 待跑 R1 / 待跑 R2
    nextLesson: "L25 Do the English speak English?（Unit 2 开篇：并列句语序与关联连词）",
    nextAudio: "../us/NCE2/25.Do the English Speak English.mp3",
    nextDeck: "Day010-L25（#236–#255，固定 20 四级高频词，已预生成）",
    nextDeckFile: "每日词单/Day010-L25.md",
    nextWordNo: "#256",
    valve: "正常🟢（Cycle 02 起固定 20 四级高频词 / 学习单元）｜模块 C ≤ 40 min｜贴报告顺手报耗时｜+7/+15 并入 R1/R2",
    overtimeCount: 0,
    overtimeLimit: 3,
    studyDayIndex: 11              // 打卡日序号（学习日与 R1/R2 复习日完成均 +1，仅忙日跳过不动）
  },

  // ---------- 总体进度仪表盘 ----------
  dashboard: {
    lessonsDone: 9, lessonsTotal: 81,
    cyclesDone: 1, cyclesTotal: 16,
    wordsDone: 230, wordsTotal: 1670,
    stubbornIn: 6, stubbornOut: 16,
    lastR1Accuracy: null
  },

  // ---------- 16 个滚动 Cycle 里程碑（01 中段总表） ----------
  cycles: [
    { id: "Cycle 01", lessons: "L16–L20", focus: "Unit 1 收尾起步（条件句、情态动词、have、动名词）", tier: "Tier 1 启动（150 核心词历史）", state: "已完结", done: 5, target: 5 },
    { id: "Cycle 02", lessons: "L21–L25", focus: "Unit 1 结课(L24) → Unit 2 并列句(L25)", tier: "Tier 1（100 四级高频词）", state: "进行中", done: 4, target: 5 },
    { id: "Cycle 03", lessons: "L26–L30", focus: "Unit 2（状态动词、过去与现在完成时对比、冠词）", tier: "Tier 1（100 词）", state: "待开始", done: 0, target: 5 },
    { id: "Cycle 04", lessons: "L31–L35", focus: "Unit 2（used to、比较结构、方位介词、多时态被动）", tier: "Tier 1（100 词）", state: "待开始", done: 0, target: 5 },
    { id: "Cycle 05", lessons: "L36–L40", focus: "Unit 2（将来完成、过去完成、间接引语、第二类虚拟）", tier: "Tier 1（100 词）", state: "待开始", done: 0, target: 5 },
    { id: "Cycle 06", lessons: "L41–L45", focus: "Unit 2（must/need、have+名词、can/be able to、非谓语）", tier: "Tier 1（100 词）", state: "待开始", done: 0, target: 5 },
    { id: "Cycle 07", lessons: "L46–L50", focus: "Unit 2 结课(L48) → Unit 3 复合句(L49)", tier: "Tier 1 收官（累计 750 核心词）", state: "待开始", done: 0, target: 5 },
    { id: "Cycle 08", lessons: "L51–L55", focus: "Unit 3（现在完成进行时、冠词进阶、would/used to）", tier: "Tier 2 启动（100 词）", state: "待开始", done: 0, target: 5 },
    { id: "Cycle 09", lessons: "L56–L60", focus: "Unit 3（比较替换、报道类被动、主将从现）", tier: "Tier 2（100 词）", state: "待开始", done: 0, target: 5 },
    { id: "Cycle 10", lessons: "L61–L65", focus: "Unit 3（将来/过去完成进行、第三类虚拟、情态动词）", tier: "Tier 2（100 词）", state: "待开始", done: 0, target: 5 },
    { id: "Cycle 11", lessons: "L66–L70", focus: "Unit 3（have sth. done、动名词完成被动、形+介）", tier: "Tier 2（100 词）", state: "待开始", done: 0, target: 5 },
    { id: "Cycle 12", lessons: "L71–L75", focus: "Unit 3 结课(L72) → Unit 4 综合读写(L73)", tier: "Tier 2（100 词）", state: "待开始", done: 0, target: 5 },
    { id: "Cycle 13", lessons: "L76–L80", focus: "Unit 4（完成进行综合、冠词、过去习惯、比较综合）", tier: "Tier 2（100 词）", state: "待开始", done: 0, target: 5 },
    { id: "Cycle 14", lessons: "L81–L85", focus: "Unit 4（介词与被动综合、将来时系列总览）", tier: "Tier 2 收官（累计 1,450 核心词）", state: "待开始", done: 0, target: 5 },
    { id: "Cycle 15", lessons: "L86–L90", focus: "Unit 4（过去完成进行、间接引语、条件句与情态综合）", tier: "Tier 3 启动（100 词）", state: "待开始", done: 0, target: 5 },
    { id: "Cycle 16", lessons: "L91–L96", focus: "新二全册收官（L96 终极全书总复习）", tier: "Tier 3 收官（120 词｜累计 1,670 核心词）", state: "待开始", done: 0, target: 6 }
  ],

  // ---------- 艾宾浩斯日级轻复习（AGENTS.md §7，01 中段「📅 艾宾浩斯复习记录」镜像） ----------
  ebbinghaus: {
    rule: "日级仅保留短周期 #k+1 / #k+2 / #k+4；原 #k+7 与 #k+15 统一并入 R1 / R2 周期复习，彻底告别雪球！",
    perSession: "在 今日复习.html 极简卡片速刷到期词包 + 顽固错词，可全量听写或仅送模糊+顽固词听写；刷完顽固词务必贴报告推进跨日 3/3 毕业",
    dailyCap: "短周期日级自然控量，忙日可弹性顺延合并，零欠债",
    counting: "艾宾浩斯复习一律不递增 X/5；只有当日完整新词包听写才 +1",
    studyDayIndex: 11,
    decks: [
      { deck: "Day001-L16", learnedOnDay: 1, nodes: { p1: "↩ 顺延（#2 未做，并入 #3 节点）", p2: "✅ 已完成（2026-12-12｜学习日 #3）", p4: "✅ 已完成（2026-12-14｜学习日 #5）" } },
      { deck: "Day002-L17", learnedOnDay: 2, nodes: { p1: "✅ 已完成（2026-12-12｜学习日 #3）", p2: "✅ 已完成（2026-12-13｜学习日 #4）", p4: "✅ 已完成（2026-12-15｜学习日 #6）" } },
      { deck: "Day003-L18", learnedOnDay: 3, nodes: { p1: "✅ 已完成（2026-12-13｜学习日 #4）", p2: "✅ 已完成（2026-12-14｜学习日 #5）", p4: "✅ 已完成（2026-12-16｜学习日 #7）" } },
      { deck: "Day004-L19", learnedOnDay: 4, nodes: { p1: "✅ 已完成（2026-12-14｜学习日 #5）", p2: "✅ 已完成（2026-12-15｜学习日 #6）", p4: "✅ 已完成（2026-12-17｜学习日 #8）" } },
      { deck: "Day005-L20", learnedOnDay: 5, nodes: { p1: "✅ 已完成（2026-12-15｜学习日 #6）", p2: "✅ 已完成（2026-12-16｜学习日 #7）", p4: "✅ 已完成（2026-12-18｜学习日 #9）" } },
      { deck: "Day006-L21", learnedOnDay: 8, nodes: { p1: "✅ 已完成（2026-12-18｜学习日 #9）", p2: "✅ 已完成（2026-12-19｜学习日 #10）", p4: "学习日 #12" } },
      { deck: "Day007-L22", learnedOnDay: 9, nodes: { p1: "✅ 已完成（2026-12-19｜学习日 #10）", p2: "✅ 已完成（2026-12-20｜学习日 #11）", p4: "学习日 #13" } },
      { deck: "Day008-L23", learnedOnDay: 10, nodes: { p1: "✅ 已完成（2026-12-20｜学习日 #11）", p2: "学习日 #12", p4: "学习日 #14" } },
      { deck: "Day009-L24", learnedOnDay: 11, nodes: { p1: "学习日 #12", p2: "学习日 #13", p4: "学习日 #15" } }
    ]
  },

  // ---------- 今日三步（Cycle 02 S5：L25 Do the English speak English? · Unit 2 开篇 & 压轴课！） ----------
  todayPlan: {
    note: "Cycle 02 · S4 已打卡（Day009-L24 盲听进阶 95.0%，第一组满分 10/10，第二组仅错 anxious，同日顽固词专练 8/8 100% 让 opportunity / issue / solution 毕业🏆）！下一课（打卡日 #12）进入 Cycle 02 · S5 压轴课（L25 Do the English speak English? + Day010-L25，Unit 2 开篇），同时复习 Day006-L21 / Day008-L23 / Day009-L24，且 rely / congratulate / participate / explore 四词离毕业只差最后 1 步！",
    modules: [
      {
        id: "A",
        name: "模块 A · 新二 L25 网课 + 美音盲听跟读",
        minutes: 55,
        items: [
          "看完新二 L25《Do the English speak English?》网课，开启 Unit 2（并列句语序与关联连词 not only...but...as well / neither...nor / the English）",
          "用 us/NCE2/25.Do the English Speak English.mp3 + .lrc 完成 10 分钟四步盲听跟读"
        ]
      },
      {
        id: "B",
        name: "模块 B · 5 分钟抽查（先作答再批改）",
        minutes: 5,
        items: [
          "在对话发「开始今日学习」或「学完 L25 了」，完成 Cycle02 抽查包 L25 的 3 道快题并存档 05"
        ]
      },
      {
        id: "C",
        name: "模块 C · Day010-L25（20 四级高频词）+ 美音听写",
        minutes: 40,
        items: [
          "精读 每日词单/Day010-L25.md 两段零超纲微短文 + 语法精讲（#236–#255，暗线复现 anxious / rely / feature / explore / participate / congratulate）",
          "在 听写自测器.html 完成 Day010-L25 全部 20 词全拼写，把报告（附总耗时）贴回对话记满 5/5，暂停新课触发 R1 并生成 Cycle 02 总课文！"
        ]
      }
    ]
  },

  // ---------- 常用档案传送门（相对本文件所在目录） ----------
  links: [
    { name: "📅 今日复习道具", path: "今日复习.html", tip: "极简卡片墙 · 点卡片弹详解大卡 · 离线自然美音瞬播" },
    { name: "🎧 听写自测器", path: "听写自测器.html", tip: "本地神经网络美音瞬播 · 音节卡片弹窗 + 例句中文详解" },
    { name: "📄 Day010 词单（L25 · 下一课）", path: "每日词单/Day010-L25.md", tip: "Cycle 02 S5｜#236–#255 固定 20 四级高频词（Unit 2 开篇，已预生成，0 超纲）" },
    { name: "📄 Day009 词单（L24 · 已打卡）", path: "每日词单/Day009-L24.md", tip: "已打卡 20 四级高频词（19/20 = 95.0%），错词 anxious" },
    { name: "📄 Day008 词单（L23 · 已打卡）", path: "每日词单/Day008-L23.md", tip: "已打卡 20 四级高频词（19/20 = 95.0%），错词 feature" },
    { name: "📄 Day007 词单（L22 · 已打卡）", path: "每日词单/Day007-L22.md", tip: "已打卡 20 四级高频词（16/20 = 80.0%），错词 rely / congratulate / participate / explore" },
    { name: "📄 Day006 词单（L21 · 已打卡）", path: "每日词单/Day006-L21.md", tip: "已打卡 20 四级高频词（18/20 = 90.0%），错词 issue / solution" },
    { name: "📝 Cycle 02 抽查包（L21–L25）", path: "新二抽查题库/Cycle02-L21-L25抽查包.md", tip: "Cycle 02 模块 B / R1 / R2 全套题库" },
    { name: "📖 周期总课文（网页阅读器）", path: "周期总课文.html", tip: "Cycle 01 全 155 词 + L16–L20 全语法五幕总故事，点词看详解 + 美音跟读" },
    { name: "📜 Cycle 01 总课文（MD 档）", path: "周期总课文/Cycle01-L16-L20总课文.md", tip: "1,260 词五幕连贯故事，155/155 全词覆盖、0 超纲校验" },
    { name: "📄 Day001 词单（L16）", path: "每日词单/Day001-L16.md", tip: "已打卡 35 词（30 核心 + 历史 5 必加）" },
    { name: "📄 Day002 词单（L17）", path: "每日词单/Day002-L17.md", tip: "已打卡 30 词（29/30 = 96.7%），错词 patient" },
    { name: "📄 Day003 词单（L18）", path: "每日词单/Day003-L18.md", tip: "已打卡 30 词（28/30 = 93.3%），错词 smell / hole" },
    { name: "📄 Day004 词单（L19）", path: "每日词单/Day004-L19.md", tip: "已打卡 30 词（23/30 = 76.7%），错词 event / announce / option / special / mention / provide / especially" },
    { name: "📄 Day005 词单（L20）", path: "每日词单/Day005-L20.md", tip: "已打卡 30 词（28/30 = 93.3%），错词 skill / otherwise" },
    { name: "📝 Cycle 01 抽查包", path: "新二抽查题库/Cycle01-L16-L20抽查包.md", tip: "模块 B 用" },
    { name: "🗂️ 抽查题目存档（05）", path: "05-抽查题目存档.md", tip: "模块 B / 语法变式 / R1 / R2 永久留档" },
    { name: "❓ 英语问题本", path: "../英语问题本/英语问题本.md", tip: "主动提问答疑与待复习索引" },
    { name: "🔥 顽固错词本", path: "02-顽固错词本.md", tip: "3 连胜毕业" },
    { name: "📐 四级补充语法专题", path: "03-四级补充语法专题.md", tip: "12 讲 + 综合卷" },
    { name: "📊 学习进度与打卡总表", path: "01-学习进度与打卡总表.md", tip: "状态卡真源" },
    { name: "🗺️ 2027 四级备考总计划", path: "00-2027四级备考总计划.md", tip: "双节点战略" },
    { name: "🚀 极简启动卡", path: "START_HERE.md", tip: "3 步开始" },
    { name: "🤖 AI 常驻规则", path: "../AGENTS.md", tip: "三大铁律 / 快捷口令" }
  ]
};
