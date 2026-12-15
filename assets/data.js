/* =========================================================
   演示数据与生成器
   所有机构、人员、交易与指标均为演示原型虚构数据
   ========================================================= */
(function () {
  "use strict";

  function mulberry32(seed) {
    let a = seed;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rand = mulberry32(20261215);
  const pad = (n) => String(n).padStart(2, "0");

  const dimensionMeta = {
    "市场风险": { short: "市场", color: "#2563eb", soft: "#eef4ff", group: "main" },
    "操作风险": { short: "操作", color: "#d97706", soft: "#fff5e5", group: "main" },
    "合规风险": { short: "合规", color: "#0e9488", soft: "#e9faf5", group: "main" },
    "信用风险": { short: "信用", color: "#6d5bd0", soft: "#f0edff", group: "ext" },
    "交易对手风险": { short: "交易对手", color: "#0b8a9a", soft: "#e6f6f8", group: "ext" },
    "流动性风险": { short: "流动性", color: "#118c63", soft: "#e9f8f1", group: "ext" }
  };

  const institutions = [
    { name: "蜀州农商银行", health: 88, limitUse: 78 },
    { name: "嘉陵农商银行", health: 86, limitUse: 81 },
    { name: "三江农商银行", health: 91, limitUse: 72 },
    { name: "锦官农商银行", health: 89, limitUse: 76 },
    { name: "巴山农商银行", health: 84, limitUse: 85 },
    { name: "青衣江农商银行", health: 90, limitUse: 70 }
  ];

  const traders = [
    {
      id: "T0281", name: "陈*", institution: "蜀州农商银行", type: "自营",
      dims: { market: 68, execution: 54, behavior: 61, concentration: 73 },
      tags: [{ text: "频繁突破预警值", tone: "warn" }, { text: "一二级联动亏损", tone: "danger" }],
      position: "3.82", overnight: "2.46", dv01: "18.6", dailyPnl: "-186.4", ytdLoss: "-420.6",
      stopUse: 86, limitUse: 88, highFreq: 2, deviationCount: 5, deviationAmount: "42.6",
      linkageLoss: 1, nameHits: 1,
      trend: [82, 79, 76, 73, 70, 66],
      summary: "近30日出现3次隔夜头寸超限、5笔不利己偏离，且1笔一级申购后5个交易日内亏损卖出；10年期DV01集中度偏高，评分连续4个月下降。"
    },
    {
      id: "T0652", name: "何*", institution: "嘉陵农商银行", type: "自营",
      dims: { market: 74, execution: 63, behavior: 62, concentration: 72 },
      tags: [{ text: "名单过期交易", tone: "warn" }, { text: "超限说明未提交", tone: "danger" }],
      position: "2.14", overnight: "1.32", dv01: "9.4", dailyPnl: "-42.8", ytdLoss: "-162.3",
      stopUse: 58, limitUse: 74, highFreq: 1, deviationCount: 3, deviationAmount: "18.4",
      linkageLoss: 0, nameHits: 2,
      trend: [76, 75, 73, 72, 71, 68],
      summary: "名单维护与超限说明提交方面存在薄弱环节；交易对手白名单过期期间仍发生交易，另有一笔超限事项未按期提交说明。"
    },
    {
      id: "T0462", name: "赵*", institution: "锦官农商银行", type: "自营",
      dims: { market: 76, execution: 64, behavior: 70, concentration: 72 },
      tags: [{ text: "不利己偏离偏多", tone: "warn" }, { text: "日止损使用率偏高", tone: "warn" }],
      position: "3.05", overnight: "2.76", dv01: "15.2", dailyPnl: "-96.3", ytdLoss: "-238.5",
      stopUse: 91, limitUse: 82, highFreq: 1, deviationCount: 4, deviationAmount: "33.2",
      linkageLoss: 0, nameHits: 0,
      trend: [82, 80, 78, 74, 72, 71],
      summary: "不利己价格偏离次数偏多，现券执行质量得分较低；日止损使用率一度达到91%，需关注后续交易节奏。"
    },
    {
      id: "T0416", name: "周*", institution: "三江农商银行", type: "自营",
      dims: { market: 78, execution: 66, behavior: 72, concentration: 82 },
      tags: [{ text: "集中度偏高", tone: "warn" }],
      position: "2.91", overnight: "1.98", dv01: "13.4", dailyPnl: "-28.6", ytdLoss: "-86.2",
      stopUse: 72, limitUse: 79, highFreq: 2, deviationCount: 2, deviationAmount: "12.8",
      linkageLoss: 0, nameHits: 0,
      trend: [78, 77, 76, 76, 75, 74],
      summary: "证券公司类交易对手集中度偏高，单一对手方成交占比处于近两年 94 分位；其他维度表现平稳。"
    },
    {
      id: "T0611", name: "孙*", institution: "巴山农商银行", type: "代客",
      dims: { market: 80, execution: 73, behavior: 79, concentration: 78 },
      tags: [{ text: "流动性缺口关注", tone: "warn" }],
      position: "2.02", overnight: "1.46", dv01: "11.2", dailyPnl: "-64.2", ytdLoss: "-104.6",
      stopUse: 77, limitUse: 83, highFreq: 0, deviationCount: 2, deviationAmount: "9.6",
      linkageLoss: 0, nameHits: 0,
      trend: [80, 80, 79, 79, 78, 78],
      summary: "代客组合 30 天净现金流缺口 6.2 亿元，主要受同业存单集中到期影响；交易执行质量与行为合规表现尚可。"
    },
    {
      id: "T0523", name: "林*", institution: "蜀州农商银行", type: "代客",
      dims: { market: 83, execution: 78, behavior: 80, concentration: 82 },
      tags: [{ text: "表现稳定", tone: "good" }],
      position: "1.84", overnight: "1.12", dv01: "9.8", dailyPnl: "42.1", ytdLoss: "-18.4",
      stopUse: 58, limitUse: 71, highFreq: 0, deviationCount: 1, deviationAmount: "4.2",
      linkageLoss: 0, nameHits: 0,
      trend: [81, 81, 82, 82, 81, 81],
      summary: "组合头寸与止损使用率处于合理区间，本月无超限与联动亏损；画像评分保持稳定。"
    },
    {
      id: "T0570", name: "刘*", institution: "嘉陵农商银行", type: "自营",
      dims: { market: 86, execution: 82, behavior: 83, concentration: 84 },
      tags: [{ text: "表现稳定", tone: "good" }],
      position: "2.26", overnight: "1.28", dv01: "10.6", dailyPnl: "36.4", ytdLoss: "-22.1",
      stopUse: 46, limitUse: 69, highFreq: 0, deviationCount: 1, deviationAmount: "3.8",
      linkageLoss: 0, nameHits: 0,
      trend: [82, 83, 83, 84, 84, 84],
      summary: "各维度均衡，限额使用率与止损水平处于稳健区间；本月无重点关注事项。"
    },
    {
      id: "T0699", name: "唐*", institution: "三江农商银行", type: "自营",
      dims: { market: 88, execution: 85, behavior: 84, concentration: 88 },
      tags: [{ text: "画像持续改善", tone: "good" }],
      position: "2.48", overnight: "1.56", dv01: "12.2", dailyPnl: "58.2", ytdLoss: "-31.6",
      stopUse: 43, limitUse: 66, highFreq: 0, deviationCount: 1, deviationAmount: "2.6",
      linkageLoss: 0, nameHits: 0,
      trend: [80, 82, 83, 84, 85, 86],
      summary: "近6个月评分稳步提升，不利己偏离与超限次数明显下降；可作为正面案例纳入经验分享。"
    },
    {
      id: "T0338", name: "王*", institution: "锦官农商银行", type: "自营",
      dims: { market: 92, execution: 88, behavior: 85, concentration: 90 },
      tags: [{ text: "执行质量优秀", tone: "good" }],
      position: "1.96", overnight: "1.04", dv01: "7.6", dailyPnl: "56.8", ytdLoss: "-12.4",
      stopUse: 34, limitUse: 56, highFreq: 0, deviationCount: 0, deviationAmount: "0",
      linkageLoss: 0, nameHits: 0,
      trend: [87, 88, 88, 89, 89, 89],
      summary: "交易执行质量优秀，头寸与止损控制良好；近30日无不利己偏离与超限。"
    },
    {
      id: "T0638", name: "郭*", institution: "巴山农商银行", type: "代客",
      dims: { market: 94, execution: 92, behavior: 90, concentration: 92 },
      tags: [{ text: "表现稳定", tone: "good" }],
      position: "1.42", overnight: "0.86", dv01: "6.4", dailyPnl: "48.6", ytdLoss: "-9.8",
      stopUse: 31, limitUse: 52, highFreq: 0, deviationCount: 0, deviationAmount: "0",
      linkageLoss: 0, nameHits: 0,
      trend: [91, 91, 92, 92, 92, 92],
      summary: "代客业务风险控制与执行质量均表现突出，本月画像评分 92 分，处于样本领先水平。"
    },
    {
      id: "T0704", name: "罗*", institution: "蜀州农商银行", type: "自营",
      dims: { market: 80, execution: 72, behavior: 77, concentration: 79 },
      tags: [{ text: "集中度回落", tone: "good" }],
      position: "2.62", overnight: "1.72", dv01: "12.8", dailyPnl: "18.4", ytdLoss: "-46.2",
      stopUse: 62, limitUse: 73, highFreq: 0, deviationCount: 2, deviationAmount: "8.4",
      linkageLoss: 0, nameHits: 0,
      trend: [74, 75, 76, 77, 77, 77],
      summary: "集中度指标连续两个月回落，评分持续改善；需继续关注现券执行质量。"
    },
    {
      id: "T0718", name: "邓*", institution: "嘉陵农商银行", type: "代客",
      dims: { market: 84, execution: 82, behavior: 82, concentration: 85 },
      tags: [{ text: "表现稳定", tone: "good" }],
      position: "1.68", overnight: "1.06", dv01: "8.2", dailyPnl: "29.6", ytdLoss: "-17.8",
      stopUse: 52, limitUse: 68, highFreq: 0, deviationCount: 1, deviationAmount: "3.2",
      linkageLoss: 0, nameHits: 0,
      trend: [82, 82, 83, 83, 83, 83],
      summary: "各项风险指标处于稳健区间，代客组合期限结构较为均衡。"
    }
  ];

  traders.forEach((t, index) => {
    t.avatarClass = "av-" + ((index % 6) + 1);
  });

  const traderById = Object.fromEntries(traders.map((t) => [t.id, t]));

  /* ---------- 信号模板 ---------- */
  const signalTemplates = [
    {
      key: "C01", dimension: "市场风险", model: "C01", title: "交易员隔夜头寸超限",
      severity: "高", scope: "trader",
      detail: "日终隔夜头寸 3.42 亿元，超过该交易员隔夜限额 3.00 亿元，超限幅度 14.0%。",
      actual: "3.42", limit: "3.00", unit: "亿元",
      suggestion: "暂停新增隔夜头寸，3 个工作日内提交压降计划；下调日间交易限额并跟踪至预警值以内。",
      evidence: ["交易员限额配置及授权记录", "当日逐笔交易明细与头寸归集", "超限说明与压降安排"]
    },
    {
      key: "C02", dimension: "市场风险", model: "C02", title: "交易员分档 DV01 超预警值",
      severity: "中", scope: "trader",
      detail: "10 年期分档 DV01 为 6.42 万元/BP，超过交易员 10Y 期限预警值 5.80 万元/BP。",
      actual: "6.42", limit: "5.80", unit: "万元/BP",
      suggestion: "压降 10 年期头寸或通过国债期货、利率互换对冲；对单笔 DV01 限额执行情况开展复核。",
      evidence: ["交易员分档 DV01 计量结果", "限额配置及预警值设置", "持仓明细与估值参数"]
    },
    {
      key: "C04", dimension: "市场风险", model: "C04", title: "交易员日止损接近限额",
      severity: "高", scope: "trader",
      detail: "当日已实现损益与浮动盈亏合计亏损 91.4 万元，日止损使用率 91%，逼近日止损限额 100 万元。",
      actual: "91.4", limit: "100.0", unit: "万元",
      suggestion: "暂停当日新增交易，评估存量头寸风险；触及日止损限额后按制度强制平仓并逐级报告。",
      evidence: ["交易员当日已实现损益与浮动盈亏", "日止损限额与触发记录", "交易主管处置意见"]
    },
    {
      key: "C05", dimension: "市场风险", model: "C05", title: "交易员浮盈亏安全垫为负",
      severity: "高", scope: "trader",
      detail: "个人持仓浮盈亏安全垫为 −12.4BP，低于 0 预警线，对应安全线 2.18%。",
      actual: "−12.4", limit: "0", unit: "BP",
      suggestion: "核实持仓久期与估值参数，审慎压降长久期头寸；在安全垫回正前限制新增长久期债券。",
      evidence: ["中债估值与持仓摊余成本", "安全垫与安全线计算底稿", "组合久期与期限分布"]
    },
    {
      key: "M01", dimension: "市场风险", model: "M01", title: "类交易性债券占比达到预警值",
      severity: "中", scope: "institution",
      detail: "类交易性债券占比 6.82%，超过预警值 6.40%，距离限额值 8.00% 还有 1.18 个百分点。",
      actual: "6.82", limit: "6.40", unit: "%",
      suggestion: "加强跟踪，审慎新增类交易性债券头寸，评估存量压降与重分类空间；关注长端集中度。",
      evidence: ["机构限额配置及三档阈值", "FVOCI/FVTPL 债券余额与核心资金业务资产", "剔除到期收益率2.2%以上债券的计算底稿"]
    },
    {
      key: "M04", dimension: "市场风险", model: "M04", title: "单券估值触及损失限额",
      severity: "中", scope: "trader",
      detail: "T-1 日估值相当于买入净价的 96.8%，低于 98% 损失限额，涉及持仓 3,200 万元。",
      actual: "96.8", limit: "98.0", unit: "%",
      suggestion: "核查买入定价依据与持有策略，评估止损或补仓安排；跟踪估值修复情况。",
      evidence: ["单券估值与买入净价", "损失限额监控结果", "持仓明细及处置方案"]
    },
    {
      key: "C06", dimension: "操作风险", model: "C06", title: "现券不利己价格偏离",
      severity: "中", scope: "trader",
      detail: "现券买入成交净价高于上一日中债估值 0.62%，偏离金额 42.6 万元；剩余期限 6.4 年，对应阈值 0.50%。",
      actual: "0.62", limit: "0.50", unit: "%",
      suggestion: "核查买入定价依据、询价记录与对手方情况，说明是否属于被动成交；评估执行质量。",
      evidence: ["成交单与上一工作日估值净价", "询价记录及定价说明", "对手方信息与市场行情"]
    },
    {
      key: "C07", dimension: "操作风险", model: "C07", title: "一级买入后短期卖出且亏损",
      severity: "高", scope: "trader",
      detail: "一级申购买入 24附息国债17 2.00 亿元，持有 5 个交易日后二级卖出，实现亏损 18.6 万元（观察窗口 10 个交易日，亏损阈值 5 万元）。",
      actual: "18.6", limit: "5.0", unit: "万元",
      suggestion: "逐笔核查买入定价依据、卖出原因与对手方关联关系；排查是否存在约定安排或利益让渡。",
      evidence: ["一级申购配售明细与缴款凭证", "二级卖出成交单及损益计算", "对手方信息与关联关系核查"]
    },
    {
      key: "C08", dimension: "操作风险", model: "C08", title: "交易对手集中度（证券公司）超预警值",
      severity: "中", scope: "institution",
      detail: "近 20 个交易日证券公司类交易对手成交金额占比 31.4%，超过预警值 30.0%，高于同规模机构 88 分位。",
      actual: "31.4", limit: "30.0", unit: "%",
      suggestion: "排查对手方类型同质化原因，拓展银行与资管类交易对手；评估风险传染与议价能力影响。",
      evidence: ["按机构类型统计的成交明细", "交易对手分类与统一标识", "集中度阈值与历史分位"]
    },
    {
      key: "M14", dimension: "操作风险", model: "M14", title: "单一债券高频交易",
      severity: "中", scope: "trader",
      detail: "单一债券 10 个工作日成交 52 笔，超过国债/政金债 50 笔阈值；日内成交 11 笔。",
      actual: "52", limit: "50", unit: "笔",
      suggestion: "核查交易目的、策略安排与考核时点关系；结合交易留痕判断是否存在异常高频行为。",
      evidence: ["单一债券成交明细与笔数统计", "交易策略说明", "考核时点及交易权限记录"]
    },
    {
      key: "M07", dimension: "操作风险", model: "M07", title: "买断式回购定价差为负",
      severity: "高", scope: "trader",
      detail: "买断式回购到期全价减首次全价为 −0.38 元/百元面值，折合亏损 12.6 万元。",
      actual: "−0.38", limit: "0", unit: "元/百元",
      suggestion: "核实首期与到期结算价格、估值取值与合同条款；排查定价错误或利益输送风险。",
      evidence: ["买断式回购首期/到期结算明细", "中债估值与现金流计算", "交易合同及对手方信息"]
    },
    {
      key: "C10", dimension: "操作风险", model: "C10", title: "同业业务敞口集中度超预警值",
      severity: "中", scope: "institution",
      detail: "同业业务对手方敞口余额占比 39.4%，高于卖出回购预警值 36.0%；融资渠道集中度上升。",
      actual: "39.4", limit: "36.0", unit: "%",
      suggestion: "核查同业拆借、同业存放、卖出回购等品种的对手方敞口，制定渠道分散方案。",
      evidence: ["同业业务对手方敞口明细", "业务品种与期限交叉统计", "集中度历史分位测算"]
    },
    {
      key: "C28", dimension: "合规风险", model: "C28", title: "AC 类债券售出占比达到关注水平",
      severity: "低", scope: "institution",
      detail: "年内累计卖出 AC 类债券券面余额占 AC 年日均余额 4.1%，位于近三年历史 82 分位，达到预警关注水平。",
      actual: "4.1", limit: "3.8", unit: "%",
      suggestion: "分析 AC 类债券出售成因，区分正常流动性安排与规避会计约束行为；关注后续出售节奏。",
      evidence: ["AC 类债券出售明细及损益", "AC 年日均余额与售出占比底稿", "出售决策与审批记录"]
    },
    {
      key: "C29", dimension: "合规风险", model: "C29", title: "使用结算性账户办理投融资",
      severity: "中", scope: "institution",
      detail: "结算性账户余额 1,286 万元、执行利率 2.15%（高于活期）、存续 11 天，触发逐笔预警。",
      actual: "1,286", limit: "1,000", unit: "万元",
      suggestion: "限期清理结算性账户余额，核查资金往来与业务实质；严禁使用结算性账户办理投融资业务。",
      evidence: ["结算性账户余额与利率记录", "账户开立、存续期限及交易流水", "资金来源与去向说明"]
    },
    {
      key: "C20", dimension: "合规风险", model: "C20", title: "回购余额接近监管报告线",
      severity: "中", scope: "institution",
      detail: "卖出回购余额占上季度末净资产 78.4%，接近 80% 报告线，距报告线 1.6 个百分点。",
      actual: "78.4", limit: "80.0", unit: "%",
      suggestion: "达到报告线即启动报告程序，提前评估压降安排；控制新增卖出回购规模。",
      evidence: ["买入返售、卖出回购余额统计", "上季度末净资产取值", "报告程序与压降计划"]
    },
    {
      key: "C31", dimension: "合规风险", model: "C31", title: "超限说明提交率低于100%",
      severity: "低", scope: "institution",
      detail: "本月超限事项 12 笔，已提交说明 11 笔，超限说明提交率 92%，未达 100% 要求。",
      actual: "92", limit: "100", unit: "%",
      suggestion: "督促未提交说明的岗位及时补交，跟踪超限处置进展；将提交率纳入月度通报。",
      evidence: ["超限事项台账与非空说明记录", "超限说明提交时间统计", "未提交事项责任岗位清单"]
    },
    {
      key: "C14", dimension: "信用风险", model: "C14", title: "持仓主体命中观察名单",
      severity: "中", scope: "trader",
      detail: "持仓主体“某城投平台”命中观察名单，涉及持仓余额 0.86 亿元，已归因至交易员。",
      actual: "0.86", limit: null, limitText: "观察名单", unit: "亿元",
      suggestion: "持续跟踪主体信用变化，审慎新增持仓；如评级继续下调，及时转入禁投名单并限期处置。",
      evidence: ["观察名单及命中记录", "持仓明细与主体统一标识", "交易员持仓归因结果"]
    },
    {
      key: "C13", dimension: "信用风险", model: "C13", title: "隐含评级下调、隐含违约率快速上升",
      severity: "中", scope: "institution",
      detail: "持仓主体“某产业集团”隐含评级由 AA 下调至 AA−，隐含违约率 30 日内上升 62BP 至 1.86%。",
      actual: "+62", limit: "+30", unit: "BP",
      suggestion: "核查主体经营与融资变化，评估持仓减值与退出安排；按持仓余额分级推送并留痕。",
      evidence: ["隐含评级与隐含违约率时序数据", "持仓主体明细与余额", "负面信息核查记录"]
    },
    {
      key: "C16", dimension: "交易对手风险", model: "C16", title: "交易对手名单维护不及时",
      severity: "中", scope: "institution",
      detail: "交易对手“某城商行”白名单已过期 18 天，期间仍发生同业业务 1 笔、金额 0.6 亿元。",
      actual: "18", limit: "0", unit: "天",
      suggestion: "立即更新白名单与授信名单，排查名单外交易原因；举一反三核查有效期管理机制。",
      evidence: ["白名单/授信名单更新记录及有效期", "名单外交易明细", "交易对手准入与授信审批"]
    },
    {
      key: "C25", dimension: "流动性风险", model: "C25", title: "30 天净现金流缺口超预警值",
      severity: "高", scope: "institution",
      detail: "未来 30 天到期资产 214.3 亿元、到期负债 220.5 亿元，净现金流缺口 6.2 亿元，占优质流动性资产 6.8%，超过预警值 4.0 亿元。",
      actual: "−6.2", limit: "−4.0", unit: "亿元",
      suggestion: "提前安排融资续作或资产变现，补充优质流动性资产；评估缺口对流动性监管指标的影响。",
      evidence: ["到期资产与到期负债窗口统计", "优质流动性资产明细", "融资计划与缺口弥补方案"]
    },
    {
      key: "C26", dimension: "流动性风险", model: "C26", title: "单一窗口集中到期",
      severity: "中", scope: "institution",
      detail: "30 天内到期负债 220.5 亿元，占该机构资金业务资产 12.6%，超过集中到期预警值 10.0%。",
      actual: "12.6", limit: "10.0", unit: "%",
      suggestion: "排查集中到期负债的品种与对手方分布，提前锁定续作渠道；避免依赖单一融资来源。",
      evidence: ["到期负债窗口与品种结构", "资金业务资产余额", "融资续作安排"]
    }
  ];

  const templateByKey = Object.fromEntries(signalTemplates.map((t) => [t.key, t]));

  const templatesByCategory = {
    market: signalTemplates.filter((t) => t.dimension === "市场风险"),
    operation: signalTemplates.filter((t) => t.dimension === "操作风险"),
    compliance: signalTemplates.filter((t) => t.dimension === "合规风险"),
    extension: signalTemplates.filter((t) => ["信用风险", "交易对手风险", "流动性风险"].includes(t.dimension))
  };

  const choose = (list) => list[Math.floor(rand() * list.length)];

  function chooseTemplate() {
    const r = rand();
    if (r < 0.26) return choose(templatesByCategory.market);
    if (r < 0.65) return choose(templatesByCategory.operation);
    if (r < 0.78) return choose(templatesByCategory.compliance);
    return choose(templatesByCategory.extension);
  }

  function minutesToTime(minutes) {
    return pad(Math.floor(minutes / 60)) + ":" + pad(minutes % 60);
  }

  function makeSignal(template, opts) {
    const options = opts || {};
    let trader = null;
    let institution;

    if (template.scope === "institution") {
      institution = options.institution || choose(institutions).name;
    } else {
      trader = options.trader || traderById[options.traderId] || choose(traders);
      institution = trader ? trader.institution : choose(institutions).name;
    }

    return {
      dimension: template.dimension,
      model: template.model,
      templateKey: template.key,
      title: template.title,
      severity: template.severity,
      scope: template.scope,
      detail: template.detail,
      actual: template.actual,
      limit: template.limit,
      limitText: template.limitText || null,
      unit: template.unit,
      suggestion: template.suggestion,
      evidence: template.evidence.slice(),
      traderId: trader ? trader.id : null,
      traderName: trader ? trader.name : null,
      institution: institution,
      businessType: trader ? trader.type : "机构级",
      stage: typeof options.stage === "number" ? options.stage : 0,
      time: options.time || "09:00",
      overdue: !!options.overdue,
      conclusion: options.conclusion || null,
      id: ""
    };
  }

  const prioritySignals = [
    makeSignal(templateByKey.C07, { traderId: "T0281", time: "17:42", stage: 6 }),
    makeSignal(templateByKey.C16, { traderId: "T0652", time: "16:58", stage: 4, overdue: true }),
    makeSignal(templateByKey.C01, { traderId: "T0416", time: "16:28", stage: 2 }),
    makeSignal(templateByKey.C06, { traderId: "T0523", time: "16:02", stage: 1 }),
    makeSignal(templateByKey.C28, { institution: "锦官农商银行", time: "15:36", stage: 0 }),
    makeSignal(templateByKey.C25, { traderId: "T0611", time: "15:08", stage: 0 }),
    makeSignal(templateByKey.C02, { traderId: "T0338", time: "14:58", stage: 7, conclusion: "正常业务" })
  ];

  /* 生成121条：待审核2、待分配1、处理中10、待解除4、已闭环104 */
  const generatedStages = [];
  const addStages = (stage, count) => {
    for (let i = 0; i < count; i += 1) generatedStages.push(stage);
  };
  addStages(0, 2);
  addStages(1, 1);
  addStages(2, 4);
  addStages(3, 3);
  addStages(4, 3);
  addStages(5, 2);
  addStages(6, 2);
  addStages(7, 104);

  // Fisher-Yates 洗牌，保证状态分布精确且顺序随机
  for (let i = generatedStages.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = generatedStages[i];
    generatedStages[i] = generatedStages[j];
    generatedStages[j] = tmp;
  }

  const conclusions = ["正常业务", "正常业务", "正常业务", "操作不规范", "操作不规范", "制度执行不到位", "疑似违规", "确认违规"];
  const generatedSignals = generatedStages.map((stage) => {
    const template = chooseTemplate();
    const signal = makeSignal(template, {
      time: minutesToTime(510 + Math.floor(rand() * 370)),
      stage: stage
    });
    if (stage === 7) {
      signal.conclusion = conclusions[Math.floor(rand() * conclusions.length)];
    }
    return signal;
  });

  const generatedProcessing = generatedSignals.filter((s) => s.stage === 4 && !s.overdue);
  if (generatedProcessing.length > 0) {
    generatedProcessing[0].overdue = true;
  }

  const signals = prioritySignals.concat(generatedSignals);
  signals.sort((a, b) => (a.time < b.time ? 1 : a.time > b.time ? -1 : 0));
  signals.forEach((s, index) => {
    s.id = "SIG-20261215-" + String(index + 1).padStart(4, "0");
    s.date = "2026-12-15";
  });

  traders.forEach((trader) => {
    trader.signalsToday = signals.filter((s) => s.traderId === trader.id).length;
    trader.weightedScore = Math.round(
      trader.dims.market * 0.35 +
      trader.dims.execution * 0.25 +
      trader.dims.behavior * 0.25 +
      trader.dims.concentration * 0.15
    );
    trader.riskLevel = trader.weightedScore < 75 ? "focus" : trader.weightedScore < 85 ? "watch" : "normal";
    trader.riskLabel = trader.weightedScore < 75 ? "重点关注" : trader.weightedScore < 85 ? "持续关注" : "正常";
  });

  const statusMeta = {
    pending_review: { label: "待审核", group: "pending_review" },
    pending_assign: { label: "待分配", group: "pending_assign" },
    processing: { label: "处理中", group: "processing" },
    pending_release: { label: "待解除", group: "pending_release" },
    closed: { label: "已闭环", group: "closed" }
  };

  function statusOf(signal) {
    if (signal.stage >= 7) return "closed";
    if (signal.stage >= 5) return "pending_release";
    if (signal.stage >= 2) return "processing";
    if (signal.stage === 1) return "pending_assign";
    return "pending_review";
  }

  function statusLabel(signal) {
    if (signal.stage >= 7) return "已闭环";
    if (signal.stage === 6) return "待归档";
    if (signal.stage === 5) return "待解除";
    return statusMeta[statusOf(signal)].label;
  }

  /* ---------- 信号聚合 ---------- */
  const statusCounts = { all: signals.length, pending_review: 0, pending_assign: 0, processing: 0, pending_release: 0, closed: 0 };
  const mainCounts = { "市场风险": 0, "操作风险": 0, "合规风险": 0 };
  const extCounts = { "信用风险": 0, "交易对手风险": 0, "流动性风险": 0 };
  signals.forEach((s) => {
    statusCounts[statusOf(s)] += 1;
    if (s.dimension in mainCounts) mainCounts[s.dimension] += 1;
    else extCounts[s.dimension] += 1;
  });

  const openSignals = statusCounts.pending_review + statusCounts.pending_assign + statusCounts.processing + statusCounts.pending_release;
  const overdueSignals = signals.filter((s) => s.overdue).length;

  const donutSegments = [
    { label: "市场风险", value: mainCounts["市场风险"], color: "#2563eb" },
    { label: "操作风险", value: mainCounts["操作风险"], color: "#d97706" },
    { label: "合规风险", value: mainCounts["合规风险"], color: "#0e9488" },
    {
      label: "延伸监测",
      value: extCounts["信用风险"] + extCounts["交易对手风险"] + extCounts["流动性风险"],
      color: "#7c6bd8"
    }
  ];

  /* ---------- 90日趋势 ---------- */
  const trendEnd = new Date(2026, 11, 15);
  const trendLabels = [];
  const trend = { market: [], operation: [], compliance: [] };
  const todayCounts = {
    market: mainCounts["市场风险"],
    operation: mainCounts["操作风险"],
    compliance: mainCounts["合规风险"]
  };
  const baseCounts = {
    market: Math.max(12, Math.round(todayCounts.market * 0.84)),
    operation: Math.max(16, Math.round(todayCounts.operation * 0.84)),
    compliance: Math.max(4, Math.round(todayCounts.compliance * 0.84))
  };
  const trendRand = mulberry32(9091);
  for (let i = 89; i >= 0; i -= 1) {
    const d = new Date(trendEnd);
    d.setDate(trendEnd.getDate() - i);
    trendLabels.push(pad(d.getMonth() + 1) + "-" + pad(d.getDate()));
    const weekday = d.getDay();
    const dayFactor = weekday === 0 || weekday === 6 ? 0.62 : 1;
    ["market", "operation", "compliance"].forEach((key) => {
      if (i === 0) {
        trend[key].push(todayCounts[key]);
      } else {
        const noise = 0.78 + trendRand() * 0.44;
        trend[key].push(Math.max(0, Math.round(baseCounts[key] * dayFactor * noise)));
      }
    });
  }

  /* ---------- 市场风险 ---------- */
  const limitsMarket = [
    { name: "类交易性债券占比", value: 6.82, unit: "%", warning: 6.40, tolerance: 7.20, limit: 8.00, freq: "日", level: "机构" },
    { name: "交易账簿债券占比", value: 7.94, unit: "%", warning: 8.00, tolerance: 9.00, limit: 10.00, freq: "日", level: "机构" },
    { name: "资金业务营运杠杆", value: 1.06, unit: "倍", warning: 1.10, tolerance: 1.15, limit: 1.20, freq: "日", level: "机构" },
    { name: "资金业务久期", value: 3.72, unit: "年", warning: 4.10, tolerance: null, limit: null, freq: "日", level: "机构" },
    { name: "债券加权久期", value: 4.36, unit: "年", warning: 5.00, tolerance: null, limit: null, freq: "日", level: "机构、组合" },
    { name: "交易账簿 DV01 / 一级资本", value: 0.31, unit: "%", warning: 0.40, tolerance: 0.45, limit: 0.50, freq: "日", level: "机构" },
    { name: "重度压力情景损失占比", value: 1.02, unit: "%", warning: 1.08, tolerance: 1.14, limit: 1.20, freq: "季", level: "机构" }
  ];

  const stressRows = [
    { name: "轻度情景", detail: "收益率曲线平行上移 50BP", value: 0.26 },
    { name: "中度情景", detail: "收益率曲线平行上移 150BP", value: 0.77 },
    { name: "重度情景", detail: "收益率曲线平行上移 200BP", value: 1.02 },
    { name: "曲线熊陡", detail: "短端 +25BP / 长端 +75BP", value: 0.68 },
    { name: "信用利差走阔", detail: "信用债与同业存单 +50BP", value: 0.41 }
  ];

  const marketTenor = [
    { label: "1Y", value: 286, pct: 15.5 },
    { label: "3Y", value: 342, pct: 18.5 },
    { label: "5Y", value: 468, pct: 25.4 },
    { label: "10Y", value: 612, pct: 33.2 },
    { label: "30Y", value: 138, pct: 7.4 }
  ];

  const marketTraderRows = [
    { traderId: "T0281", name: "陈*", institution: "蜀州农商银行", overnight: "2.46", dv01: "18.6", pnl: "-186.4", stopUse: 86, safety: "−12.4", status: "预警" },
    { traderId: "T0416", name: "周*", institution: "三江农商银行", overnight: "1.98", dv01: "13.4", pnl: "-28.6", stopUse: 72, safety: "8.2", status: "正常" },
    { traderId: "T0462", name: "赵*", institution: "锦官农商银行", overnight: "2.76", dv01: "15.2", pnl: "-96.3", stopUse: 91, safety: "3.5", status: "预警" },
    { traderId: "T0523", name: "林*", institution: "蜀州农商银行", overnight: "1.12", dv01: "9.8", pnl: "42.1", stopUse: 58, safety: "18.4", status: "正常" },
    { traderId: "T0338", name: "王*", institution: "锦官农商银行", overnight: "1.04", dv01: "7.6", pnl: "56.8", stopUse: 34, safety: "24.3", status: "正常" },
    { traderId: "T0611", name: "孙*", institution: "巴山农商银行", overnight: "1.46", dv01: "11.2", pnl: "-64.2", stopUse: 77, safety: "6.8", status: "关注" }
  ];

  /* ---------- 操作风险 ---------- */
  const operationTrend = {
    labels: ["12-01", "12-02", "12-03", "12-04", "12-05", "12-06", "12-07", "12-08", "12-09", "12-10", "12-11", "12-12", "12-13", "12-14"],
    values: [18, 26, 12, 34, 22, 29, 31, 19, 27, 16, 36, 44, 48, 38]
  };

  const counterpartyTypes = [
    { label: "银行", value: 46.2, color: "#2563eb", detail: "5类中最高 · 预警线48.0%" },
    { label: "证券公司", value: 24.0, color: "#0b8a9a", detail: "预警线30.0%" },
    { label: "金融租赁", value: 12.1, color: "#10a36f", detail: "占比稳定" },
    { label: "资产管理", value: 10.9, color: "#6d5bd0", detail: "占比稳定" },
    { label: "其他", value: 6.8, color: "#94a3b8", detail: "含信托、保险等" }
  ];

  /* ---------- 合规风险 ---------- */
  const complianceCards = [
    { title: "同业融出净额 / 一级资本", value: 31.2, requirement: "不超过 50%", progress: 62.4, buffer: "缓冲 18.8 pct" },
    { title: "同业融入余额 / 负债总额", value: 21.4, requirement: "不超过 33.3%", progress: 64.3, buffer: "缓冲 11.9 pct" },
    { title: "回购余额 / 上季末净资产", value: 42.6, requirement: "不超过 80%", progress: 53.3, buffer: "缓冲 37.4 pct" },
    { title: "同业单一客户或集团风险暴露 / 一级资本", value: 18.3, requirement: "不超过 25%", progress: 73.2, buffer: "缓冲 6.7 pct" },
    { title: "非同业单一客户风险暴露 / 一级资本", value: 9.1, requirement: "不超过 15%", progress: 60.7, buffer: "缓冲 5.9 pct" },
    { title: "流动性比例", value: 34.8, requirement: "不低于 25%", progress: 69.6, buffer: "高于底线 9.8 pct", min: true }
  ];

  const complianceItems = [
    { name: "单一金融机构同业融出净额占比", requirement: "不超过一级资本 50%", value: "31.2%", type: "监管硬约束", status: "达标" },
    { name: "同业融入余额占比", requirement: "不超过负债总额 1/3", value: "21.4%", type: "监管硬约束", status: "达标" },
    { name: "回购余额占净资产比例", requirement: "超过 80% 触发报告", value: "42.6%", type: "监管硬约束", status: "达标" },
    { name: "同业单一客户或集团风险暴露占比", requirement: "不超过一级资本净额 25%", value: "18.3%", type: "监管硬约束", status: "达标" },
    { name: "非同业单一客户风险暴露占比", requirement: "不超过一级资本净额 15%", value: "9.1%", type: "监管硬约束", status: "达标" },
    { name: "流动性比例", requirement: "不低于 25%", value: "34.8%", type: "监管硬约束", status: "达标" },
    { name: "AC 类债券售出占比", requirement: "按历史分位设定", value: "4.1% · 82 分位", type: "科目与账户", status: "关注" },
    { name: "结算性账户投融资", requirement: "余额不为零且利率高于活期、7天以上、1000万元以上", value: "2 笔预警", type: "科目与账户", status: "预警" },
    { name: "三级限额体系完整性", requirement: "100% 建立且下级不破上级", value: "61 / 61 家", type: "制度执行", status: "完整" },
    { name: "限额调整程序合规", requirement: "逐次履行评估、审议与同步", value: "4 / 4 次", type: "制度执行", status: "合规" },
    { name: "新产品新业务准入", requirement: "逐次履行风险识别、评估与审议", value: "59 / 61 家", type: "制度执行", status: "待完善" },
    { name: "内部审计与整改", requirement: "每年至少一次审计，问题整改到位", value: "覆盖100% · 整改92%", type: "制度执行", status: "落实中" }
  ];

  const acTrend = {
    labels: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
    values: [2.1, 2.4, 2.2, 2.8, 3.0, 2.7, 3.2, 3.4, 3.6, 3.8, 3.9, 4.1]
  };

  /* ---------- 延伸监测 ---------- */
  const creditRatings = [
    { label: "AAA", value: 36.1, amount: "1,547 亿元" },
    { label: "AA+", value: 28.3, amount: "1,213 亿元" },
    { label: "AA", value: 22.6, amount: "969 亿元" },
    { label: "AA-", value: 9.2, amount: "394 亿元" },
    { label: "其他", value: 3.8, amount: "163 亿元" }
  ];

  const creditEvents = [
    { title: "某城投平台隐含评级下调", sub: "AAA → AA+ · 持仓 1.80 亿元 · 交易员 陈*", severity: "高", tone: "red", icon: "i-alert" },
    { title: "某产业集团隐含违约率快速上升", sub: "30 日内 +62BP 至 1.86% · 持仓 0.64 亿元", severity: "中", tone: "yellow", icon: "i-pulse" },
    { title: "外部评级下调至 AA−", sub: "持仓 0.92 亿元 · 已触发观察名单复评", severity: "中", tone: "yellow", icon: "i-flag" },
    { title: "主体涉及重大诉讼事项", sub: "持仓 1.26 亿元 · 已推送风险管理岗核查", severity: "中", tone: "blue", icon: "i-file" }
  ];

  const creditWatchlist = [
    { subject: "某城投平台 A", rating: "AA+", defaultRate: "0.86%", balance: "0.86 亿元", list: "观察名单", trader: "陈*", status: "持续跟踪" },
    { subject: "某产业集团 B", rating: "AA", defaultRate: "1.92%", balance: "0.64 亿元", list: "观察名单", trader: "何*", status: "持续跟踪" },
    { subject: "某租赁公司 C", rating: "AA−", defaultRate: "3.84%", balance: "0.42 亿元", list: "禁投名单", trader: "周*", status: "限期处置" },
    { subject: "某文旅集团 D", rating: "AA", defaultRate: "2.16%", balance: "0.38 亿元", list: "观察名单", trader: "赵*", status: "持续跟踪" },
    { subject: "某城投平台 E", rating: "AA+", defaultRate: "1.04%", balance: "1.26 亿元", list: "观察名单", trader: "林*", status: "持续跟踪" },
    { subject: "某地产公司 F", rating: "BBB+", defaultRate: "6.82%", balance: "0.21 亿元", list: "禁投名单", trader: "孙*", status: "限期处置" }
  ];

  const cpIssueList = [
    { title: "4 家交易对手白名单过期未更新", sub: "最长滞后 18 天 · 已触发逐项预警", severity: "中", tone: "yellow", icon: "i-clock" },
    { title: "2 笔交易发生在名单外对手方", sub: "涉及金额 1.4 亿元 · 待业务部门说明", severity: "高", tone: "red", icon: "i-alert" },
    { title: "押品不足值 3 笔", sub: "估值取成交前一工作日 · 待补仓跟踪", severity: "高", tone: "red", icon: "i-shield" },
    { title: "名单更新滞后于业务变化 2 家", sub: "授信额度调整后未同步至监测系统", severity: "中", tone: "yellow", icon: "i-refresh" }
  ];

  const cpTop = [
    { name: "某国有大行 A", type: "银行", amount: "128.6", share: "11.2%", exposure: "86.4 亿元", status: "正常" },
    { name: "某股份制银行 B", type: "银行", amount: "102.4", share: "8.9%", exposure: "62.1 亿元", status: "正常" },
    { name: "某城商行 C", type: "银行", amount: "86.3", share: "7.5%", exposure: "45.8 亿元", status: "正常" },
    { name: "某证券公司 D", type: "证券", amount: "74.8", share: "6.5%", exposure: "28.6 亿元", status: "正常" },
    { name: "某金融租赁公司 E", type: "金租", amount: "58.2", share: "5.1%", exposure: "22.3 亿元", status: "正常" },
    { name: "某国有大行 F", type: "银行", amount: "51.6", share: "4.5%", exposure: "38.9 亿元", status: "正常" },
    { name: "某股份制银行 G", type: "银行", amount: "47.3", share: "4.1%", exposure: "25.4 亿元", status: "正常" },
    { name: "某资产管理公司 H", type: "资管", amount: "43.9", share: "3.8%", exposure: "18.2 亿元", status: "正常" },
    { name: "某证券公司 I", type: "证券", amount: "41.5", share: "3.6%", exposure: "13.8 亿元", status: "关注" },
    { name: "某城商行 J", type: "银行", amount: "39.2", share: "3.2%", exposure: "19.5 亿元", status: "正常" }
  ];

  const maturityLadder = [
    { window: "7 天内", assets: 128.6, liabilities: 110.2, gap: 18.4, ratio: "20.2%", status: "正常" },
    { window: "30 天内", assets: 214.3, liabilities: 220.5, gap: -6.2, ratio: "6.8%", status: "预警" },
    { window: "90 天内", assets: 386.4, liabilities: 401.2, gap: -14.8, ratio: "16.2%", status: "关注" },
    { window: "180 天内", assets: 581.8, liabilities: 560.3, gap: 21.5, ratio: "23.6%", status: "正常" }
  ];

  /* ---------- 模型（18 个保留 + 33 个新增） ---------- */
  const existingModels = [
    { id: "M01", name: "债券交易限额", dimension: "市场风险", level: "机构", freq: "日", threshold: "类交易性债券占比 8%；交易账簿债券占比 10%" },
    { id: "M02", name: "杠杆限额", dimension: "市场风险", level: "机构", freq: "日", threshold: "资金业务营运杠杆水平 1.1 倍" },
    { id: "M03", name: "久期限额", dimension: "市场风险", level: "机构、组合", freq: "日", threshold: "资金业务久期 4.1；债券久期 5 年" },
    { id: "M04", name: "损失限额", dimension: "市场风险", level: "交易", freq: "日", threshold: "T-1 日估值低于买入净价 98%" },
    { id: "M05", name: "利率风险压力测试", dimension: "市场风险", level: "机构", freq: "日/季", threshold: "浮盈亏安全垫小于 0 预警；重度情景损失占比限额" },
    { id: "M06", name: "买断式回购与中债估值偏离", dimension: "操作风险", level: "交易", freq: "日", threshold: "首期净价与中债估值向下偏离 3%" },
    { id: "M07", name: "买断式回购定价差", dimension: "操作风险", level: "交易", freq: "日", threshold: "到期全价 − 首次全价小于 0" },
    { id: "M08", name: "质押式逆回购押品不足值", dimension: "交易对手风险", level: "交易", freq: "日", threshold: "质押券估值总额小于首期结算金额" },
    { id: "M09", name: "质押式回购利率偏离", dimension: "操作风险", level: "交易", freq: "日", threshold: "正回购高于市场利率 30BP；逆回购低于 30BP" },
    { id: "M10", name: "回购业务余额预警", dimension: "合规风险", level: "机构", freq: "日", threshold: "回购余额不超过上季度末净资产 80%" },
    { id: "M11", name: "同业拆借利率偏离", dimension: "操作风险", level: "交易", freq: "日", threshold: "与同期限 Shibor 比较，仅监测不利己方向" },
    { id: "M12", name: "债券交易净价与中债估值偏离", dimension: "操作风险", level: "交易", freq: "日", threshold: "5年以内 0.25%；5–10年 0.5%；10年以上 1%" },
    { id: "M14", name: "单一债券高频交易", dimension: "操作风险", level: "交易员", freq: "日", threshold: "国债/政金债单日10笔、10日50笔；其他2笔与10笔" },
    { id: "M15", name: "债券高频交易", dimension: "操作风险", level: "交易员", freq: "日", threshold: "按资产规模分档的笔数、金额与单笔金额" },
    { id: "M17", name: "现券交易对手监测", dimension: "交易对手风险", level: "机构、交易员", freq: "日", threshold: "前十大对手方笔数与金额占比（已升级为集中度监测）" },
    { id: "M19", name: "AC 科目资产出售情况", dimension: "合规风险", level: "机构", freq: "月", threshold: "出售金额、收益、价格与 AC 售出占比" },
    { id: "M21", name: "存放同业或同业存放利率偏离", dimension: "操作风险", level: "交易", freq: "日", threshold: "1000 万元以上、7 天以上；与省行约期利率、Shibor 比较" },
    { id: "M22", name: "使用结算性账户办理投融资", dimension: "合规风险", level: "机构", freq: "日", threshold: "余额不为零且利率高于活期、7 天以上、1000 万元以上" }
  ].map((m) => ({ ...m, priority: "保留", status: "运行中" }));

  const newModels = [
    { id: "C01", name: "交易员日间与隔夜头寸限额", dimension: "市场风险", level: "交易员", freq: "日", threshold: "日间/隔夜头寸超过交易员限额", priority: "高" },
    { id: "C02", name: "交易员分档 DV01", dimension: "市场风险", level: "交易员", freq: "日", threshold: "1Y/3Y/5Y/10Y/30Y 关键期限基点价值超过限额", priority: "高" },
    { id: "C03", name: "单笔头寸 DV01 限额", dimension: "市场风险", level: "交易", freq: "日", threshold: "单笔交易基点价值超过限额", priority: "高" },
    { id: "C04", name: "交易员日止损与年累计止损", dimension: "市场风险", level: "交易员", freq: "日", threshold: "当日或年内累计亏损超过交易员限额", priority: "高" },
    { id: "C05", name: "交易员浮盈亏安全垫", dimension: "市场风险", level: "交易员", freq: "日", threshold: "个人持仓浮盈亏安全垫小于 0", priority: "高" },
    { id: "C06", name: "不利己价格偏离", dimension: "操作风险", level: "交易、交易员", freq: "日", threshold: "现券、回购、拆借、存放的不利己偏离超过分档阈值", priority: "高" },
    { id: "C07", name: "一级买入后短期卖出且亏损", dimension: "操作风险", level: "交易、交易员", freq: "日", threshold: "观察窗口内卖出且实现亏损", priority: "高" },
    { id: "C08", name: "交易对手集中度（按机构类型）", dimension: "操作风险", level: "机构、交易员", freq: "日", threshold: "银行、证券、金租、资管、其他五类成交占比超过阈值", priority: "高" },
    { id: "C09", name: "单一交易对手集中度", dimension: "操作风险", level: "机构、交易员", freq: "日", threshold: "单一对手方成交金额占比超过阈值", priority: "高" },
    { id: "C10", name: "同业业务敞口集中度", dimension: "操作风险", level: "机构", freq: "日", threshold: "同业业务对手方敞口余额占比超过阈值", priority: "高" },
    { id: "C11", name: "地区集中度", dimension: "信用风险", level: "机构", freq: "月", threshold: "地区持仓占比超过限额", priority: "中" },
    { id: "C12", name: "发行人集中度", dimension: "信用风险", level: "机构、组合", freq: "日", threshold: "单一发行人持仓余额占比超过限额", priority: "高" },
    { id: "C13", name: "隐含评级与隐含违约率恶化", dimension: "信用风险", level: "机构、组合", freq: "日", threshold: "隐含评级下调或隐含违约率快速上升", priority: "中" },
    { id: "C14", name: "名单命中", dimension: "信用风险", level: "机构、交易员", freq: "日", threshold: "持仓命中观察名单或禁投名单", priority: "高" },
    { id: "C15", name: "负面信息命中", dimension: "信用风险", level: "机构、交易员", freq: "日", threshold: "主体负面舆情、展期、违约、评级下调", priority: "中" },
    { id: "C16", name: "交易对手名单维护及时性", dimension: "交易对手风险", level: "机构", freq: "日", threshold: "名单过期未更新、名单外交易、更新滞后", priority: "高" },
    { id: "C17", name: "押品不足值", dimension: "交易对手风险", level: "交易", freq: "日", threshold: "质押券估值总额小于首期结算金额", priority: "中" },
    { id: "C18", name: "大额风险暴露超限", dimension: "合规风险", level: "机构", freq: "月", threshold: "同业单一客户或集团风险暴露超过 25%", priority: "高" },
    { id: "C19", name: "同业融出与融入规模", dimension: "合规风险", level: "机构", freq: "月", threshold: "融出超一级资本 50%；融入超负债总额三分之一", priority: "高" },
    { id: "C20", name: "回购余额占净资产比例", dimension: "合规风险", level: "机构", freq: "日", threshold: "超过上季度末净资产 80% 触发报告", priority: "高" },
    { id: "C21", name: "流动性比例与指标影响", dimension: "合规风险", level: "机构", freq: "月", threshold: "低于监管要求或接近监管要求", priority: "中" },
    { id: "C22", name: "营运杠杆水平", dimension: "流动性风险", level: "机构", freq: "日", threshold: "超过 1.1 倍预警值", priority: "高" },
    { id: "C23", name: "回购期限结构", dimension: "流动性风险", level: "机构", freq: "日", threshold: "正逆回购期限错配", priority: "中" },
    { id: "C24", name: "融资期限结构与集中到期", dimension: "流动性风险", level: "机构", freq: "月", threshold: "分档到期分布集中", priority: "中" },
    { id: "C25", name: "到期资产与负债分布", dimension: "流动性风险", level: "机构", freq: "日", threshold: "各窗口到期金额与净现金流缺口超过阈值", priority: "高" },
    { id: "C26", name: "集中到期识别", dimension: "流动性风险", level: "机构", freq: "日", threshold: "单一窗口到期占比超过阈值", priority: "中" },
    { id: "C27", name: "优质流动性资产占比", dimension: "流动性风险", level: "机构", freq: "月", threshold: "低于设定比例", priority: "中" },
    { id: "C28", name: "AC 类债券售出占比", dimension: "合规风险", level: "机构", freq: "月", threshold: "超过历史分位阈值", priority: "中" },
    { id: "C29", name: "结算性账户投融资", dimension: "合规风险", level: "机构", freq: "日", threshold: "余额不为零且利率高于活期、7天以上、1000万元以上", priority: "中" },
    { id: "C30", name: "三级限额体系完整性", dimension: "合规风险", level: "机构", freq: "季", threshold: "未建立三级限额或下级突破上级", priority: "中" },
    { id: "C31", name: "超限说明提交率", dimension: "合规风险", level: "机构、交易员", freq: "日", threshold: "低于 100%", priority: "中" },
    { id: "C32", name: "交易员行为画像", dimension: "操作风险", level: "交易员", freq: "月", threshold: "按月生成，识别趋势变化", priority: "高" },
    { id: "C33", name: "异常行为识别", dimension: "操作风险", level: "交易员", freq: "月", threshold: "组合特征触发", priority: "高" }
  ].map((m) => ({ ...m, priority: m.priority + "优先级", status: ["C13", "C32", "C33"].includes(m.id) ? "影子运行" : "运行中" }));

  const modelRand = mulberry32(7712);
  const models = existingModels.concat(newModels).map((m) => {
    const seed = m.id.split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
    let hitRate = 78 + ((seed * 37) % 170) / 10;
    let accuracy = 86 + ((seed * 53) % 120) / 10;
    if (m.id === "C33") { hitRate = 64.2; accuracy = 81.6; }
    if (m.id === "C31") { hitRate = 72.5; accuracy = 86.4; }
    if (m.id === "M17") { hitRate = 69.8; accuracy = 84.2; }
    hitRate = Math.min(97.6, Math.max(62, Math.round((hitRate + modelRand() * 2) * 10) / 10));
    accuracy = Math.min(98.4, Math.max(80, Math.round((accuracy + modelRand() * 2) * 10) / 10));
    const dim = m.dimension;
    let method = "资本锚定法";
    if (/监管|比例|余额|融出|融入|大额|流动性|限额体系/.test(m.name)) method = "监管与对标法";
    else if (/集中度|偏离|高频|售出|名单|行为|到期/.test(m.name)) method = "历史分位法";
    else if (/DV01|头寸|止损|久期|杠杆/.test(m.name)) method = "压力倒推法";
    return {
      ...m,
      hitRate,
      accuracy,
      method,
      source: ["逐笔交易明细", "持仓与估值", "限额与名单配置", "主体与信用信息"].filter((_, i) => (seed + i) % 2 === 0).join(" / ") || "逐笔交易明细",
      owner: "省行模型管理岗",
      version: "V2026.12",
      goLive: m.status === "影子运行" ? "2026-12-01（影子）" : "2026-06-30",
      rule: "当【" + m.threshold + "】时触发信号；责任岗位：" + (dim === "合规风险" ? "风险与合规部" : "风险管理岗") + "。"
    };
  });

  const modelStats = {
    total: models.length,
    shadow: models.filter((m) => m.status === "影子运行").length,
    avgHit: Math.round(models.reduce((sum, m) => sum + m.hitRate, 0) / models.length * 10) / 10,
    avgAccuracy: Math.round(models.reduce((sum, m) => sum + m.accuracy, 0) / models.length * 10) / 10
  };

  /* ---------- 报告目录 ---------- */
  const reports = [
    {
      id: "daily", title: "交易员风险日报", freq: "日", icon: "i-bell", tone: "blue",
      status: "已生成", latest: "2026-12-15 06:40",
      desc: "交易员头寸、损益、偏离、超限与信号情况，每日推送至交易员、交易主管和风险管理岗。",
      recipient: "交易员、交易主管、风险管理岗"
    },
    {
      id: "weekly", title: "交易台监测周报", freq: "周", icon: "i-operation", tone: "green",
      status: "已生成", latest: "2026-12-14 18:00",
      desc: "本周信号、偏离、超限、对手方集中度与处置进展，面向金融市场业务部与风险合规条线。",
      recipient: "金融市场业务部、风险与合规部"
    },
    {
      id: "instMonthly", title: "法人行风险月报", freq: "月", icon: "i-layers", tone: "amber",
      status: "待审阅", latest: "2026-12-01 09:00",
      desc: "机构层限额执行、结构变化、信号闭环、模型命中率与交易员画像。",
      recipient: "法人行管理层、省行对口部门"
    },
    {
      id: "provinceMonthly", title: "全省监测月报", freq: "月", icon: "i-grid", tone: "navy",
      status: "待审阅", latest: "2026-12-02 10:00",
      desc: "全省汇总、机构排名与分位、跨机构异常、重大信号与整改情况。",
      recipient: "省行管理层"
    },
    {
      id: "quarterly", title: "季度风险报告", freq: "季", icon: "i-file", tone: "blue",
      status: "已生成", latest: "2026-09-30 16:00",
      desc: "分类别头寸与风险水平、结构分析、盈亏、限额遵守、压力测试与资本分配。",
      recipient: "高级管理层、董事会（按制度）"
    },
    {
      id: "major", title: "重大事项报告", freq: "即时", icon: "i-alert", tone: "amber",
      status: "待触发", latest: "触发后即时生成",
      desc: "严重超限、重大亏损、市场剧烈波动、违规行为等重大事项，即时报送并同步风险与合规部。",
      recipient: "按规定向监管报告，并同步风险与合规部"
    },
    {
      id: "special", title: "专题报告", freq: "不定期", icon: "i-target", tone: "green",
      status: "按需生成", latest: "按需选择主题",
      desc: "针对特定产品、特定市场、特定风险类别或特定风险事件开展专题分析。",
      recipient: "高级管理层"
    }
  ];

  window.DEMO = {
    dimensionMeta,
    institutions,
    traders,
    traderById,
    signals,
    statusMeta,
    statusOf,
    statusLabel,
    statusCounts,
    openSignals,
    overdueSignals,
    mainCounts,
    extCounts,
    donutSegments,
    trend: { labels: trendLabels, ...trend },
    limitsMarket,
    stressRows,
    marketTenor,
    marketTraderRows,
    operationTrend,
    counterpartyTypes,
    complianceCards,
    complianceItems,
    acTrend,
    creditRatings,
    creditEvents,
    creditWatchlist,
    cpIssueList,
    cpTop,
    maturityLadder,
    models,
    modelStats,
    reports
  };
})();
