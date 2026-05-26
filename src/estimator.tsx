"use client";

import { useState, useMemo, useRef } from "react";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/analytics";
import { NextStep } from "@/app/[locale]/_components/NextStep";
import { LeadCapture } from "@/app/[locale]/_components/LeadCapture";

// ── pricing (May 2026) ────────────────────────────────────────────────

// Claude API pricing per 1M tokens
const CLAUDE_API = {
  "sonnet-4-5": { input: 3, output: 15, label: "Sonnet 4.6" },
  "opus-4-7": { input: 15, output: 75, label: "Opus 4.7" },
  "haiku-4-5": { input: 0.8, output: 4, label: "Haiku 4.5" },
};

// Subscription plans (Anthropic + competitors)
// ⚠️ apiEquivalent 是估值，Anthropic 等厂商没明确公布 token cap
// 估值依据：社区实测 + 官方公告里 "5x/20x of Pro" 等表述线性推算
interface Plan {
  id: string;
  name: string;
  provider: string;
  price: number; // monthly USD
  desc: { zh: string; en: string };
  apiEquivalent: number; // 估值，USD value of included API-equivalent usage
  sourceUrl: string; // 官方定价页
  highlight?: string;
}

const PLANS: Plan[] = [
  {
    id: "claude-free",
    name: "Claude Free",
    provider: "Anthropic",
    price: 0,
    desc: {
      zh: "免费层，每 5h 几十条消息，仅 Sonnet",
      en: "Free tier, ~30 msgs / 5h, Sonnet only",
    },
    apiEquivalent: 5,
    sourceUrl: "https://www.anthropic.com/pricing",
  },
  {
    id: "claude-pro",
    name: "Claude Pro",
    provider: "Anthropic",
    price: 20,
    desc: {
      zh: "每 5h ~45 条消息，含 Claude Code 限额",
      en: "~45 msgs / 5h, includes limited Claude Code",
    },
    apiEquivalent: 50,
    sourceUrl: "https://www.anthropic.com/pricing",
  },
  {
    id: "claude-max-5x",
    name: "Claude Max 5x",
    provider: "Anthropic",
    price: 100,
    desc: {
      zh: "Pro 的 5 倍用量，重度 Claude Code 用户",
      en: "5x Pro usage, heavy Claude Code use",
    },
    apiEquivalent: 250,
    sourceUrl: "https://www.anthropic.com/pricing",
    highlight: "popular",
  },
  {
    id: "claude-max-20x",
    name: "Claude Max 20x",
    provider: "Anthropic",
    price: 200,
    desc: {
      zh: "Pro 的 20 倍用量，专业开发者",
      en: "20x Pro usage, pro developers",
    },
    apiEquivalent: 1000,
    sourceUrl: "https://www.anthropic.com/pricing",
  },
  {
    id: "cursor-pro",
    name: "Cursor Pro",
    provider: "Cursor",
    price: 20,
    desc: {
      zh: "500 次 fast premium 请求 + 无限 slow",
      en: "500 fast premium reqs + unlimited slow",
    },
    apiEquivalent: 60,
    sourceUrl: "https://cursor.com/pricing",
  },
  {
    id: "copilot-pro",
    name: "GitHub Copilot Pro",
    provider: "GitHub",
    price: 10,
    desc: {
      zh: "无限自动补全 + 一定数量 chat",
      en: "Unlimited completions + limited chat",
    },
    apiEquivalent: 30,
    sourceUrl: "https://github.com/features/copilot/plans",
  },
  {
    id: "codeium",
    name: "Codeium / Windsurf",
    provider: "Codeium",
    price: 0,
    desc: {
      zh: "免费层无限自动补全",
      en: "Free unlimited completions",
    },
    apiEquivalent: 20,
    sourceUrl: "https://codeium.com/pricing",
  },
];

// 价格更新日期 — 改 PLANS 或 CLAUDE_API 时必改这个
const PRICE_LAST_UPDATED = "2026-05-22";

// ── FAQ data (also used to generate FAQPage JSON-LD for SEO) ──────

interface FAQ {
  q: { zh: string; en: string };
  a: { zh: string; en: string };
}

const FAQS: FAQ[] = [
  {
    q: {
      zh: "Claude Pro $20/月含多少 Claude Code 用量？",
      en: "How much Claude Code does Claude Pro $20/mo include?",
    },
    a: {
      zh: "Anthropic 未公开真实 token cap。社区实测大约 = 每 5 小时窗口 45 条消息，按 prompt caching 命中率高的轻度使用估约等于 $50 API 等价。重度使用很快超额，建议看 Max 5x。",
      en: "Anthropic doesn't publish real token caps. Community testing suggests ~45 messages per 5h window, roughly $50 API-equivalent with good prompt caching. Heavy users hit limits fast — consider Max 5x.",
    },
  },
  {
    q: {
      zh: "Claude Max 5x 和 20x 怎么选？",
      en: "How to choose between Claude Max 5x and 20x?",
    },
    a: {
      zh: "按 API 等价用量大致估算：5x ≈ $250、20x ≈ $1000。如果你 API 价月成本在 $100-300 之间，5x 划算；超过 $500 才考虑 20x；不到 $100 用 Pro 即可。",
      en: "Rough API-equivalent estimates: 5x ≈ $250, 20x ≈ $1000. If your API-priced monthly cost is $100-300, pick 5x. Only go 20x above $500. Under $100, Pro is enough.",
    },
  },
  {
    q: {
      zh: "Claude Code 和 Cursor 谁更便宜？",
      en: "Which is cheaper: Claude Code or Cursor?",
    },
    a: {
      zh: "$20 同价位下 Cursor Pro 提供 500 次 fast premium + 无限 slow 请求，Claude Pro 限制更严但模型质量在 Sonnet 4.6 / Opus 4.7 上有优势。轻度用 Cursor Pro，重度依赖 Opus 用 Claude Max 5x。",
      en: "At $20, Cursor Pro gives 500 fast premium reqs + unlimited slow. Claude Pro is stricter but with Sonnet 4.6/Opus 4.7 advantage. Light use → Cursor Pro. Heavy Opus-dependent work → Claude Max 5x.",
    },
  },
  {
    q: {
      zh: "Prompt caching 真的能省 90% 吗？",
      en: "Does prompt caching really save 90%?",
    },
    a: {
      zh: "是的，Claude API 缓存命中的 input tokens 只按 10% 计费（90% 折扣）。但 caching 只对**重复出现的 input**生效——同项目代码反复访问命中率高（50-70%），全新对话命中率为 0。Claude Code 重度用户实际命中率通常 40-70%。",
      en: "Yes — cached input tokens are billed at 10% (90% off). But caching only applies to **repeated input** — revisiting the same project has 50-70% hit rate; fresh chats hit 0. Heavy Claude Code users typically see 40-70% hit rate.",
    },
  },
  {
    q: {
      zh: "Sonnet 还是 Opus 划算？",
      en: "Should I use Sonnet or Opus?",
    },
    a: {
      zh: "Opus 比 Sonnet 贵 5x（input $15 vs $3，output $75 vs $15）。日常代码编辑/解释/debug 用 Sonnet 完全够用；只有架构设计、复杂重构、推理密集任务才用 Opus。混合 70% Sonnet + 30% Opus 是合理基线。",
      en: "Opus is 5x more than Sonnet ($15/$75 vs $3/$15). Daily editing/explain/debug works fine on Sonnet. Reserve Opus for architecture, complex refactors, reasoning-heavy work. 70% Sonnet + 30% Opus is a sane baseline.",
    },
  },
  {
    q: {
      zh: "什么时候 API 直连比订阅划算？",
      en: "When does pure API beat subscriptions?",
    },
    a: {
      zh: "用量极轻（< $20/月 API）或极重（> $1000/月）时。轻度用户订阅没用完会浪费；重度用户超出 Max 20x 后纯 API 更可控（可以做配额管理 / 多 API key 分流）。中等用量（$50-$500）订阅几乎一定更划算。",
      en: "When usage is very light (<$20/mo API) or very heavy (>$1000/mo). Light users waste unused subscription. Heavy users past Max 20x get better control with pure API (quota management, multiple keys). Mid-range ($50-500) subscriptions almost always win.",
    },
  },
  {
    q: {
      zh: "这个工具的价格数据多久更新？",
      en: "How often is pricing data updated?",
    },
    a: {
      zh: `当前价格更新于 ${PRICE_LAST_UPDATED}。各厂商调价后我会尽快更新，但请以官方页（每个 plan 卡片有"官方页 →"链接）为准。发现过时可在 GitHub 提 issue。`,
      en: `Pricing as of ${PRICE_LAST_UPDATED}. I update after vendor announcements, but check official sources (each plan card has "Official →" link). Open a GitHub issue if outdated.`,
    },
  },
  {
    q: {
      zh: "「估值」标签是什么意思？",
      en: "What does the 'est.' label mean?",
    },
    a: {
      zh: "Anthropic、Cursor 等厂商**没有公开**订阅 plan 包含的真实 token cap。卡片上的 API 等价用量数字是基于：1) 官方文案的倍数关系（如 Max 5x = Pro × 5）2) 社区实测分享。仅作为决策参考，实际你的体验可能有差异。",
      en: "Anthropic, Cursor, etc don't publish actual token caps per plan. API-equivalent numbers are based on: 1) official multipliers (Max 5x = Pro × 5), 2) community testing. Use as a guide — your actual experience may vary.",
    },
  },
  {
    q: {
      zh: "我应该选哪个 plan？",
      en: "Which plan should I pick?",
    },
    a: {
      zh: "调整上面的滑块到你的真实用量（每天 prompt 数、任务类型、Opus 比例、caching 命中率），第 3 段「Plan cost for you」会排序展示，最划算的标「最划算」绿色高亮。一般规律：轻度 Free/Pro、中度 Cursor Pro 或 Claude Pro、重度 Max 5x、超重度 Max 20x。",
      en: "Adjust sliders above to your real usage. Section 3 sorts plans for you — best one is highlighted. Rule of thumb: light → Free/Pro, mid → Cursor Pro or Claude Pro, heavy → Max 5x, super-heavy → Max 20x.",
    },
  },
];

// 生成 FAQPage JSON-LD (schema.org)
function faqJsonLd(locale: string) {
  const zh = locale === "zh";
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.q[zh ? "zh" : "en"],
      acceptedAnswer: {
        "@type": "Answer",
        text: f.a[zh ? "zh" : "en"],
      },
    })),
  };
}

// ── task profile presets ─────────────────────────────────────────────

interface TaskProfile {
  id: string;
  label: { zh: string; en: string };
  // tokens per prompt: input avg / output avg
  inputAvg: number;
  outputAvg: number;
  // 偏向哪种模型（Sonnet vs Opus 比例）
  opusRatio: number; // 0-1
}

const PROFILES: TaskProfile[] = [
  {
    id: "code-review",
    label: { zh: "代码审查 / 解释", en: "Code review / explain" },
    inputAvg: 8000,
    outputAvg: 1500,
    opusRatio: 0.1,
  },
  {
    id: "debugging",
    label: { zh: "Debug / 排错（来回多）", en: "Debug / troubleshoot" },
    inputAvg: 15000,
    outputAvg: 3000,
    opusRatio: 0.2,
  },
  {
    id: "new-feature",
    label: { zh: "写新功能（中等复杂）", en: "Build new feature" },
    inputAvg: 20000,
    outputAvg: 5000,
    opusRatio: 0.3,
  },
  {
    id: "refactor",
    label: { zh: "重构 / 架构（重）", en: "Refactor / architect" },
    inputAvg: 40000,
    outputAvg: 8000,
    opusRatio: 0.5,
  },
  {
    id: "vibe-coding",
    label: { zh: "Vibe coding（全自动）", en: "Vibe coding (full auto)" },
    inputAvg: 50000,
    outputAvg: 15000,
    opusRatio: 0.4,
  },
];

// ── helpers ──────────────────────────────────────────────────────────

function fmtUSD(n: number) {
  if (n >= 1000) return `$${n.toLocaleString("en", { maximumFractionDigits: 0 })}`;
  if (n >= 10) return `$${n.toFixed(0)}`;
  return `$${n.toFixed(2)}`;
}

function fmtTokens(n: number) {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return `${n}`;
}

// ── component ────────────────────────────────────────────────────────

export default function Estimator() {
  const locale = useLocale();
  const zh = locale === "zh";

  const [promptsPerDay, setPromptsPerDay] = useState(40);
  const [workDays, setWorkDays] = useState(22);
  const [profileId, setProfileId] = useState("new-feature");
  const [opusRatio, setOpusRatio] = useState(0.3);
  const [cacheHitRate, setCacheHitRate] = useState(50); // 0-90%, Claude prompt caching

  const profile = PROFILES.find((p) => p.id === profileId) || PROFILES[0];

  const apiCost = useMemo(() => {
    const promptsPerMonth = promptsPerDay * workDays;
    const totalInput = promptsPerMonth * profile.inputAvg;
    const totalOutput = promptsPerMonth * profile.outputAvg;
    const opusInput = totalInput * opusRatio;
    const opusOutput = totalOutput * opusRatio;
    const sonnetInput = totalInput * (1 - opusRatio);
    const sonnetOutput = totalOutput * (1 - opusRatio);
    // Claude prompt caching: cached input tokens cost 10% of normal (90% discount)
    // effective input multiplier = (1 - hit) + hit * 0.1 = 1 - hit * 0.9
    const inputMul = 1 - (cacheHitRate / 100) * 0.9;
    const cost =
      (opusInput / 1_000_000) * CLAUDE_API["opus-4-7"].input * inputMul +
      (opusOutput / 1_000_000) * CLAUDE_API["opus-4-7"].output +
      (sonnetInput / 1_000_000) * CLAUDE_API["sonnet-4-5"].input * inputMul +
      (sonnetOutput / 1_000_000) * CLAUDE_API["sonnet-4-5"].output;
    // 不带 caching 的对照成本（用于显示节省了多少）
    const costNoCache =
      (opusInput / 1_000_000) * CLAUDE_API["opus-4-7"].input +
      (opusOutput / 1_000_000) * CLAUDE_API["opus-4-7"].output +
      (sonnetInput / 1_000_000) * CLAUDE_API["sonnet-4-5"].input +
      (sonnetOutput / 1_000_000) * CLAUDE_API["sonnet-4-5"].output;
    return {
      cost,
      costNoCache,
      saved: costNoCache - cost,
      totalInput,
      totalOutput,
      promptsPerMonth,
    };
  }, [promptsPerDay, workDays, profile, opusRatio, cacheHitRate]);

  // 给每个 plan 算 "净成本"：max(订阅价, 超额按 API 价补)
  const planResults = useMemo(() => {
    return PLANS.map((plan) => {
      const overage = Math.max(0, apiCost.cost - plan.apiEquivalent);
      const total = plan.price + overage;
      const valueRatio = plan.apiEquivalent > 0 ? apiCost.cost / plan.apiEquivalent : 0;
      return {
        ...plan,
        overage,
        total,
        valueRatio,
        fits: apiCost.cost <= plan.apiEquivalent,
      };
    }).sort((a, b) => a.total - b.total);
  }, [apiCost.cost]);

  const cheapest = planResults[0];
  const onApiBilling = { id: "api-only", name: "Pure API", total: apiCost.cost };
  const allOptions = [...planResults, onApiBilling].sort((a: any, b: any) => a.total - b.total);
  const maxTotal = Math.max(...allOptions.map((o: any) => o.total), 1);
  const minTotal = Math.min(...allOptions.map((o: any) => o.total));

  const shareCardRef = useRef<HTMLDivElement>(null);
  const [generating, setGenerating] = useState(false);

  function shareResult() {
    const text = zh
      ? `我用 Claude Code 每月烧 ${fmtUSD(apiCost.cost)}（API 价）。最划算的方案是 ${cheapest.name} (${fmtUSD(cheapest.total)}/月)。\n\n试试: muzi.studio/zh/tools/claude-code-cost-estimator?utm_source=share&utm_medium=copy`
      : `My Claude Code costs ${fmtUSD(apiCost.cost)}/mo on API. Best plan: ${cheapest.name} (${fmtUSD(cheapest.total)}/mo).\n\nTry it: muzi.studio/tools/claude-code-cost-estimator?utm_source=share&utm_medium=copy`;
    navigator.clipboard.writeText(text);
    track("cost_estimator_share_clicked");
    alert(zh ? "已复制，去 X / Reddit 发吧" : "Copied, paste it on X / Reddit");
  }

  const [uploadHint, setUploadHint] = useState<string | null>(null);

  function classifyModel(model: string): "opus" | "sonnet" | "other" {
    const m = model.toLowerCase();
    if (m.includes("opus")) return "opus";
    if (m.includes("sonnet") || m.includes("claude-3.5") || m.includes("claude-3-5")) return "sonnet";
    return "other";
  }

  async function handleUploadCosts(file: File) {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const calls = data.calls || data.events || data;
      if (!Array.isArray(calls) || calls.length === 0) {
        setUploadHint(zh ? "❌ 文件格式不识别（需要 calls 数组）" : "❌ Format not recognized (need calls array)");
        return;
      }
      // 找含 token / model / date 字段的项
      const valid = calls.filter((c: any) => c && (c.tokens_in || c.input_tokens) && (c.tokens_out || c.output_tokens));
      if (valid.length === 0) {
        setUploadHint(zh ? "❌ 未发现 tokens 字段" : "❌ No token fields found");
        return;
      }
      // 算唯一日期数
      const days = new Set(
        valid.map((c: any) => (c.date || c.ts || c.time || "").slice(0, 10)).filter(Boolean)
      );
      const dayCount = Math.max(days.size, 1);
      // 总 tokens
      let totalIn = 0, totalOut = 0;
      let opusCalls = 0, sonnetCalls = 0;
      for (const c of valid) {
        const ti = c.tokens_in || c.input_tokens || 0;
        const to = c.tokens_out || c.output_tokens || 0;
        totalIn += ti; totalOut += to;
        const cls = classifyModel(c.model || "");
        if (cls === "opus") opusCalls++;
        else if (cls === "sonnet") sonnetCalls++;
      }
      const totalCalls = valid.length;
      // 平均
      const avgPromptsPerDay = Math.round(totalCalls / dayCount);
      const avgIn  = Math.round(totalIn / totalCalls);
      const avgOut = Math.round(totalOut / totalCalls);
      const detectedOpusRatio =
        opusCalls + sonnetCalls > 0
          ? opusCalls / (opusCalls + sonnetCalls)
          : 0;
      // 选最接近的 profile
      let bestProfile = PROFILES[0];
      let bestDiff = Infinity;
      for (const p of PROFILES) {
        const diff = Math.abs(p.inputAvg - avgIn) + Math.abs(p.outputAvg - avgOut) * 3;
        if (diff < bestDiff) { bestDiff = diff; bestProfile = p; }
      }
      // 填进 state
      setPromptsPerDay(Math.min(Math.max(avgPromptsPerDay, 5), 300));
      setWorkDays(Math.min(Math.max(dayCount, 1), 31));
      setProfileId(bestProfile.id);
      setOpusRatio(detectedOpusRatio);
      track("cost_estimator_upload_used");
      setUploadHint(
        zh
          ? `✅ 已识别 ${totalCalls.toLocaleString()} calls × ${dayCount} 天｜均 ${avgPromptsPerDay}/天｜${(totalIn/1e6).toFixed(2)}M in / ${(totalOut/1e6).toFixed(2)}M out｜Opus ${Math.round(detectedOpusRatio*100)}%｜匹配画像「${bestProfile.label.zh}」`
          : `✅ Detected ${totalCalls.toLocaleString()} calls × ${dayCount} days｜avg ${avgPromptsPerDay}/day｜${(totalIn/1e6).toFixed(2)}M in / ${(totalOut/1e6).toFixed(2)}M out｜Opus ${Math.round(detectedOpusRatio*100)}%｜profile: "${bestProfile.label.en}"`
      );
    } catch (e: any) {
      setUploadHint(zh ? `❌ 解析失败: ${e.message?.slice(0, 80)}` : `❌ Parse failed: ${e.message?.slice(0, 80)}`);
    }
  }

  async function generateShareCard() {
    if (!shareCardRef.current) return;
    setGenerating(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(shareCardRef.current, {
        backgroundColor: "#0a0a0a",
        scale: 2,
        logging: false,
      });
      track("cost_estimator_card_generated");
      canvas.toBlob(async (blob) => {
        if (!blob) {
          setGenerating(false);
          return;
        }
        // 优先 clipboard 写图（X / Reddit 直接粘）
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ "image/png": blob }),
          ]);
          alert(zh ? "📋 图片已复制到剪贴板，去 X / Reddit 直接粘贴" : "📋 Image copied. Paste on X / Reddit");
        } catch {
          // fallback: 下载
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `claude-code-cost-${Date.now()}.png`;
          a.click();
          URL.revokeObjectURL(url);
        }
        setGenerating(false);
      }, "image/png");
    } catch (e) {
      console.error("share card failed:", e);
      alert(zh ? "生成失败，请用文字复制" : "Failed, use text copy instead");
      setGenerating(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg text-text">
      {/* ── nav ── */}
      <nav className="border-b border-border/80 px-6 py-3.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link href="/" className="text-sm text-muted hover:text-text transition">
            &larr; muzi.studio
          </Link>
          <Link href="/tools" className="text-sm text-muted hover:text-text transition">
            {zh ? "更多工具" : "More tools"}
          </Link>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-10">
        <header className="mb-10">
          <h1 className="text-3xl md:text-4xl font-bold mb-3">
            {zh ? "Claude Code 成本测算器" : "Claude Code Cost Estimator"}
          </h1>
          <p className="text-muted">
            {zh
              ? "按你的真实用量算每月烧多少。订阅（Pro/Max）vs API 按量付费，哪个划算一目了然。"
              : "Calculate your real monthly Claude Code spend. See if subscription (Pro/Max) or pay-per-token API fits you better."}
          </p>
        </header>

        {/* ── 快速通道：上传 api_costs.json ── */}
        <section className="border border-dashed border-accent/40 rounded-lg p-5 mb-6 bg-accent/5">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex-1 min-w-[200px]">
              <h2 className="text-base font-semibold text-accent mb-1">
                {zh ? "⚡ 已经有 API 账单数据？" : "⚡ Have your actual API logs?"}
              </h2>
              <p className="text-xs text-muted">
                {zh
                  ? "上传 api_costs.json（如 ai_client/各种 logger 输出）→ 自动识别用量画像填进滑块。文件只在你浏览器解析，不上传服务器。"
                  : "Upload api_costs.json (from ai_client / loggers) — auto-detect your usage profile. File parsed locally in browser, never uploaded."}
              </p>
            </div>
            <label className="bg-accent text-bg text-sm font-medium px-4 py-2 rounded cursor-pointer hover:opacity-90 transition shrink-0">
              {zh ? "📂 选择文件" : "📂 Choose file"}
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadCosts(f);
                  e.target.value = ""; // reset so same file can re-upload
                }}
              />
            </label>
          </div>
          {uploadHint && (
            <p className="text-xs mt-3 font-mono break-words">
              {uploadHint}
            </p>
          )}
          <details className="mt-3">
            <summary className="text-xs text-muted cursor-pointer hover:text-text">
              {zh ? "支持的格式 / schema" : "Supported schema"}
            </summary>
            <pre className="text-[10px] bg-bg/50 p-3 rounded mt-2 overflow-x-auto">
{`{
  "calls": [
    { "model": "claude-sonnet-4-5", "tokens_in": 1997, "tokens_out": 285, "date": "2026-05-22" },
    { "model": "claude-opus-4-7",   "tokens_in":  443, "tokens_out": 120, "date": "2026-05-22" }
  ]
}`}
            </pre>
          </details>
        </section>

        {/* ── 输入段 ── */}
        <section className="border border-border rounded-lg p-6 mb-8 bg-card">
          <h2 className="text-lg font-semibold mb-5">
            {zh ? "1. 你的用量" : "1. Your usage"}
          </h2>

          {/* prompts per day */}
          <div className="mb-5">
            <label className="flex items-center justify-between text-sm mb-2">
              <span>{zh ? "每天 prompt 数（一次完整对话算 1）" : "Prompts per day"}</span>
              <span className="font-mono text-accent">{promptsPerDay}</span>
            </label>
            <input
              type="range"
              min={5}
              max={300}
              step={5}
              value={promptsPerDay}
              onChange={(e) => setPromptsPerDay(Number(e.target.value))}
              className="w-full accent-accent"
            />
            <div className="text-xs text-muted mt-1 flex justify-between">
              <span>5</span>
              <span>{zh ? "重度: 100+" : "Heavy: 100+"}</span>
              <span>300</span>
            </div>
          </div>

          {/* work days */}
          <div className="mb-5">
            <label className="flex items-center justify-between text-sm mb-2">
              <span>{zh ? "每月工作日数" : "Workdays / month"}</span>
              <span className="font-mono text-accent">{workDays}</span>
            </label>
            <input
              type="range"
              min={1}
              max={31}
              value={workDays}
              onChange={(e) => setWorkDays(Number(e.target.value))}
              className="w-full accent-accent"
            />
          </div>

          {/* task profile */}
          <div className="mb-5">
            <label className="text-sm mb-2 block">
              {zh ? "主要任务类型" : "Primary task type"}
            </label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {PROFILES.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setProfileId(p.id);
                    setOpusRatio(p.opusRatio);
                  }}
                  className={`text-sm border rounded px-3 py-2 transition ${
                    profileId === p.id
                      ? "border-accent bg-accent/10 text-accent"
                      : "border-border hover:border-accent/50"
                  }`}
                >
                  {p.label[zh ? "zh" : "en"]}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted mt-2">
              {zh
                ? `平均: 输入 ${fmtTokens(profile.inputAvg)} / 输出 ${fmtTokens(profile.outputAvg)}`
                : `Avg: ${fmtTokens(profile.inputAvg)} in / ${fmtTokens(profile.outputAvg)} out`}
            </p>
          </div>

          {/* opus ratio */}
          <div className="mb-5">
            <label className="flex items-center justify-between text-sm mb-2">
              <span>{zh ? "Opus 用量占比" : "Opus usage %"}</span>
              <span className="font-mono text-accent">{Math.round(opusRatio * 100)}%</span>
            </label>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(opusRatio * 100)}
              onChange={(e) => setOpusRatio(Number(e.target.value) / 100)}
              className="w-full accent-accent"
            />
            <div className="text-xs text-muted mt-1 flex justify-between">
              <span>{zh ? "全 Sonnet (便宜)" : "All Sonnet (cheap)"}</span>
              <span>{zh ? "全 Opus (5x 贵)" : "All Opus (5x cost)"}</span>
            </div>
          </div>

          {/* prompt caching hit rate */}
          <div>
            <label className="flex items-center justify-between text-sm mb-2">
              <span>
                {zh ? "Prompt Caching 命中率" : "Prompt Caching hit rate"}
                <span className="text-xs text-muted ml-2">
                  {zh ? "(同项目重复访问时高)" : "(higher when reusing same project)"}
                </span>
              </span>
              <span className="font-mono text-accent">{cacheHitRate}%</span>
            </label>
            <input
              type="range"
              min={0}
              max={90}
              value={cacheHitRate}
              onChange={(e) => setCacheHitRate(Number(e.target.value))}
              className="w-full accent-accent"
            />
            <div className="text-xs text-muted mt-1 flex justify-between">
              <span>{zh ? "0% (无缓存)" : "0% (no cache)"}</span>
              <span>{zh ? "90% (cached tokens 仅收 10% 价)" : "90% (cached at 10% price)"}</span>
            </div>
          </div>
        </section>

        {/* ── 输出段：API 成本汇总 ── */}
        <section className="border border-border rounded-lg p-6 mb-8 bg-card">
          <h2 className="text-lg font-semibold mb-3">
            {zh ? "2. 按 API 价你每月烧" : "2. Your monthly API cost"}
          </h2>
          <div className="flex items-baseline gap-3 flex-wrap">
            <span className="text-4xl font-bold text-accent">
              {fmtUSD(apiCost.cost)}
            </span>
            <span className="text-sm text-muted">
              {`${apiCost.promptsPerMonth.toLocaleString()} prompts · ${fmtTokens(apiCost.totalInput)} in · ${fmtTokens(apiCost.totalOutput)} out`}
            </span>
          </div>
          {cacheHitRate > 0 && apiCost.saved > 0.5 && (
            <p className="text-xs text-green-500 mt-2">
              {zh
                ? `💰 Prompt caching 帮你省了 ${fmtUSD(apiCost.saved)}/月（不带缓存是 ${fmtUSD(apiCost.costNoCache)}）`
                : `💰 Prompt caching saves ${fmtUSD(apiCost.saved)}/mo (without cache: ${fmtUSD(apiCost.costNoCache)})`}
            </p>
          )}
        </section>

        {/* ── 对比段：plan 排序 ── */}
        <section className="border border-border rounded-lg p-6 mb-8 bg-card">
          <h2 className="text-lg font-semibold mb-2">
            {zh ? "3. 各 plan 对你的成本（从低到高）" : "3. Plan cost for you (sorted)"}
          </h2>
          <p className="text-xs text-muted mb-4">
            {zh
              ? "⚠️ 订阅 plan 的 API 等价用量是估值（社区实测 + 官方倍数推算），各厂商未公开真实 token cap"
              : "⚠️ Plans' API-equivalent caps are estimates (community-tested + official multipliers). Vendors don't publish real token caps."}
          </p>
          <div className="space-y-3">
            {allOptions.map((opt: any, i: number) => {
              const isApi = opt.id === "api-only";
              const isCheapest = i === 0;
              const barPct = Math.max((opt.total / maxTotal) * 100, 2);
              return (
                <div
                  key={opt.id}
                  className={`border rounded p-3 ${
                    isCheapest ? "border-accent bg-accent/5" : "border-border"
                  }`}
                >
                  <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`font-medium ${isCheapest ? "text-accent" : ""}`}>
                        {isApi ? (zh ? "纯 API 按量付费" : "Pure API pay-as-you-go") : opt.name}
                      </span>
                      {isCheapest && (
                        <span className="text-xs bg-accent text-bg px-2 py-0.5 rounded">
                          {zh ? "最划算" : "Best"}
                        </span>
                      )}
                      {opt.highlight === "popular" && !isCheapest && (
                        <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded">
                          {zh ? "热门" : "Popular"}
                        </span>
                      )}
                      {!isApi && (
                        <span
                          className="text-[10px] border border-border text-muted px-1.5 py-0.5 rounded"
                          title={zh ? "API 等价用量为估值，非厂商官方公布" : "API-equivalent cap is estimated, not official"}
                        >
                          {zh ? "估值" : "est."}
                        </span>
                      )}
                    </div>
                    {!isApi && (
                      <div className="text-xs text-muted mt-0.5 flex items-center gap-2 flex-wrap">
                        <span>{opt.desc?.[zh ? "zh" : "en"]}</span>
                        {opt.sourceUrl && (
                          <a
                            href={opt.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline hover:text-accent transition"
                          >
                            {zh ? "官方页 →" : "Official →"}
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="text-right ml-4">
                    <div className="text-lg font-bold">{fmtUSD(opt.total)}</div>
                    {!isApi && opt.overage > 0 && (
                      <div className="text-xs text-muted">
                        {zh
                          ? `订阅 ${fmtUSD(opt.price)} + 超额 ${fmtUSD(opt.overage)}`
                          : `Sub ${fmtUSD(opt.price)} + over ${fmtUSD(opt.overage)}`}
                      </div>
                    )}
                  </div>
                  </div>
                  {/* progress bar — width by total cost vs max */}
                  <div className="mt-2 h-1 bg-border/40 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: isCheapest ? "#D97706" : isApi ? "#94a3b8" : "#64748b",
                        opacity: isCheapest ? 1 : 0.55,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {/* legend: cheapest vs most expensive savings */}
          {allOptions.length > 1 && maxTotal - minTotal > 1 && (
            <p className="text-xs text-muted mt-4 text-center">
              {zh
                ? `💡 最贵 vs 最划算每月差 ${fmtUSD(maxTotal - minTotal)} = 年度差 ${fmtUSD((maxTotal - minTotal) * 12)}`
                : `💡 Max vs min: ${fmtUSD(maxTotal - minTotal)}/mo difference = ${fmtUSD((maxTotal - minTotal) * 12)}/year`}
            </p>
          )}
        </section>

        {/* ── 建议 ── */}
        <section className="border border-accent/40 rounded-lg p-6 mb-8 bg-accent/5">
          <h2 className="text-lg font-semibold mb-3">
            {zh ? "💡 建议" : "💡 Recommendation"}
          </h2>
          <p className="mb-2">
            {zh
              ? `按你的用量，最划算是 `
              : `Based on your usage, best fit is `}
            <strong className="text-accent">{cheapest.name}</strong>
            {zh ? "，月成本约 " : " at ~"}
            <strong>{fmtUSD(cheapest.total)}</strong>
            {zh ? "。" : "."}
          </p>
          {apiCost.cost > 250 && (
            <p className="text-sm text-muted">
              {zh
                ? "⚠️ 你的用量很大（>$250/月 API 价），建议优先考虑 Max 5x/20x 或者用 API 直接对接 + 配额管理。"
                : "⚠️ Your usage is heavy (>$250/mo API). Consider Max 5x/20x or direct API with quota management."}
            </p>
          )}
          {apiCost.cost < 20 && (
            <p className="text-sm text-muted">
              {zh
                ? "💚 你的用量很轻，Free 层 + 偶尔 API 按量可能足够。"
                : "💚 Light usage. Free tier + occasional API pay-per-use may be enough."}
            </p>
          )}
        </section>

        {/* ── CTA ── */}
        <div className="flex gap-3 mb-10 flex-wrap">
          <button
            onClick={shareResult}
            className="flex-1 min-w-[140px] bg-accent text-bg font-medium py-3 rounded hover:opacity-90 transition"
          >
            {zh ? "📋 复制结果文字" : "📋 Copy text"}
          </button>
          <button
            onClick={generateShareCard}
            disabled={generating}
            className="flex-1 min-w-[140px] border border-accent text-accent font-medium py-3 rounded hover:bg-accent/10 transition disabled:opacity-50"
          >
            {generating
              ? (zh ? "生成中..." : "Generating...")
              : (zh ? "📸 生成分享卡片" : "📸 Make share card")}
          </button>
        </div>

        {/* ── 隐藏的分享卡片 DOM（用于 html2canvas 截图）── */}
        <div
          ref={shareCardRef}
          aria-hidden
          style={{
            position: "fixed",
            left: "-99999px",
            top: 0,
            width: "1200px",
            height: "630px",
            padding: "60px",
            background: "linear-gradient(135deg, #0a0a0a 0%, #1a1a1a 100%)",
            color: "#fff",
            fontFamily: "system-ui, -apple-system, sans-serif",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            boxSizing: "border-box",
          }}
        >
          {/* 顶部：品牌 */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{
              width: "40px",
              height: "40px",
              borderRadius: "8px",
              background: "#D97706",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "24px",
              fontWeight: "bold",
            }}>m</div>
            <div style={{ fontSize: "20px", color: "#D97706", fontWeight: 600 }}>muzi.studio</div>
            <div style={{ marginLeft: "auto", fontSize: "16px", color: "#888" }}>
              {zh ? "Claude Code 成本测算" : "Claude Code Cost Estimator"}
            </div>
          </div>

          {/* 中间：大数字 + 说明 */}
          <div>
            <div style={{ fontSize: "28px", color: "#aaa", marginBottom: "12px" }}>
              {zh ? "我每月烧（API 价）：" : "My monthly Claude Code cost (API):"}
            </div>
            <div style={{
              fontSize: "120px",
              fontWeight: "bold",
              color: "#D97706",
              lineHeight: 1,
              marginBottom: "24px",
            }}>{fmtUSD(apiCost.cost)}</div>
            <div style={{ fontSize: "24px", color: "#ccc" }}>
              {zh ? `最划算：${cheapest.name} → ${fmtUSD(cheapest.total)}/月` : `Best plan: ${cheapest.name} → ${fmtUSD(cheapest.total)}/mo`}
            </div>
          </div>

          {/* 底部：用量摘要 + 链接 */}
          <div>
            <div style={{
              display: "flex",
              gap: "32px",
              fontSize: "16px",
              color: "#888",
              marginBottom: "16px",
            }}>
              <div>{promptsPerDay} prompts/day</div>
              <div>{workDays} workdays</div>
              <div>{Math.round(opusRatio * 100)}% Opus</div>
              <div>{cacheHitRate}% cache</div>
            </div>
            <div style={{ fontSize: "18px", color: "#D97706" }}>
              muzi.studio/tools/claude-code-cost-estimator
            </div>
          </div>
        </div>

        {/* ── Next steps ── */}
        <NextStep
          kind="service"
          eyebrow={zh ? "算完账了？" : "Done estimating?"}
          title={
            zh
              ? "需要更精细的 AI 成本治理 / 调度系统？"
              : "Need granular AI cost governance for your team?"
          }
          description={
            zh
              ? "我自己运营一个 AI 自动化系统每天烧 $20-50，做了完整的预算/熔断/降级架构。$800 起，3 天落地一套你团队能用的 cost guardrail。"
              : "I run my own AI automation at $20-50/day with full budget caps, kill switches, and fallback chains. From $800, 3-day delivery, source code yours."
          }
          ctaText={zh ? "聊聊你的项目" : "Talk to me"}
          ctaUrl="/?utm_source=muzi.studio&utm_medium=tool_funnel&utm_campaign=cost_estimator#booking"
          secondaryText={zh ? "先看 ai-api-calculator" : "Or compare all API prices"}
          secondaryUrl="/tools/ai-api-calculator?utm_source=cost-estimator&utm_medium=nextstep_secondary"
        />

        <LeadCapture
          source="claude-code-cost-estimator"
          title={zh ? "Claude Code 价格变了？" : "Claude Code price changes?"}
          subtitle={zh ? "Anthropic 调价或新出 Plan 时通知你" : "Get notified when plans / prices change"}
          ctaText={zh ? "价格变动通知我" : "Notify me on changes"}
          accent="#D97706"
        />

        {/* ── FAQ ── */}
        <section className="mt-12 mb-10">
          <h2 className="text-2xl font-bold mb-6">
            {zh ? "常见问题" : "FAQ"}
          </h2>
          <div className="space-y-3">
            {FAQS.map((faq, i) => (
              <details
                key={i}
                className="border border-border rounded-lg group"
              >
                <summary className="cursor-pointer list-none p-4 flex items-start justify-between gap-3 hover:bg-card/50 transition">
                  <span className="font-medium pr-2">
                    {faq.q[zh ? "zh" : "en"]}
                  </span>
                  <span className="text-muted text-xl leading-none mt-0.5 group-open:rotate-45 transition-transform">+</span>
                </summary>
                <div className="px-4 pb-4 text-sm text-muted leading-relaxed">
                  {faq.a[zh ? "zh" : "en"]}
                </div>
              </details>
            ))}
          </div>
        </section>

        {/* FAQPage JSON-LD for Google AI Overview / SERP */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(locale)) }}
        />

        {/* ── footer / disclaimer ── */}
        <footer className="mt-10 pt-6 border-t border-border/50 text-xs text-muted space-y-2">
          <p>
            {zh
              ? `📅 价格数据更新于 ${PRICE_LAST_UPDATED}。`
              : `📅 Pricing data updated ${PRICE_LAST_UPDATED}.`}
          </p>
          <p>
            {zh
              ? "本工具非附属 Anthropic / Cursor / GitHub / Codeium。所有数据基于各厂商公开定价 + 社区实测估算，订阅 plan 的 API 等价用量为估值（厂商未公开真实 token cap），仅供参考，请以各平台官方为准。"
              : "Not affiliated with Anthropic / Cursor / GitHub / Codeium. Pricing from public sources + community estimates. Plans' API-equivalent caps are estimates — vendors don't publish actual token caps. For reference only — verify with official sources."}
          </p>
          <p>
            {zh ? "发现数据过时？" : "Spotted outdated data?"}{" "}
            <a
              href="https://github.com/Muzili919"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-accent"
            >
              {zh ? "GitHub 提 issue" : "Open an issue on GitHub"}
            </a>
          </p>
        </footer>
      </div>
    </div>
  );
}
