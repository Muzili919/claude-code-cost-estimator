# Claude Code Cost Estimator

> Compare Claude Code Pro / Max 5x / Max 20x vs Cursor Pro vs GitHub Copilot vs raw API — with prompt caching math and real usage upload.

**🔗 Live demo:** [muzi.studio/tools/claude-code-cost-estimator](https://muzi.studio/tools/claude-code-cost-estimator)

---

## Why this exists

Anthropic, Cursor, GitHub Copilot all sell `$20/mo` subscriptions but **none of them publish the actual token caps**. Picking between them is guesswork.

This tool lets you:

1. Adjust 4 sliders to your real usage (prompts/day, workdays, Opus ratio, prompt caching hit rate)
2. See what you'd burn on **pure API pricing**
3. Compare against 7 subscription plans (Claude Free/Pro/Max 5x/20x, Cursor Pro, Copilot Pro, Codeium)
4. **Upload your actual `api_costs.json`** to skip the guessing entirely — parsed client-side, never uploaded
5. Get a recommendation based on your usage tier

## Features

- 📊 **5 task profiles** — code review / debugging / new features / refactoring / vibe coding
- 💾 **Prompt caching math** — Claude API gives 90% discount on cached input tokens, this calc includes it
- 📈 **Bar chart per plan** — instant visual comparison
- 📤 **Upload `api_costs.json`** — auto-detect usage profile from your real logs (100% client-side)
- 🎴 **Share card** — generate a 1200×630 PNG card to post on X / Reddit (via html2canvas)
- ❓ **FAQ section** — 9 common questions with FAQPage JSON-LD for Google AI Overview
- 🌐 **i18n** — English + Chinese (uses next-intl)
- 🏷️ **"Estimated" labels** — honest about what's a guess vs official data, links to each vendor's pricing page

## Math

```
API cost = (input_tokens / 1M) × input_price × (1 − cache_hit_rate × 0.9)
         + (output_tokens / 1M) × output_price

For each plan:
  total = subscription_price + max(0, api_cost − included_api_equivalent)
```

The `included_api_equivalent` for each plan is **estimated** based on:
- Official multiplier statements ("Max 5x = Pro × 5")
- Community testing reports

These are honest guesses, not official caps. Each plan card links to the vendor's pricing page so you can verify.

## How to use this code

This source is what powers the live demo on [muzi.studio](https://muzi.studio). It's two files:

- [`src/page.tsx`](src/page.tsx) — Next.js page component (SEO metadata + JSON-LD)
- [`src/estimator.tsx`](src/estimator.tsx) — the calculator (`"use client"`, ~1000 lines)

To drop into your own Next.js project:

1. Copy both files into `app/[locale]/tools/claude-code-cost-estimator/`
2. Replace the muzi.studio-internal imports with your own equivalents:
   - `@/lib/json-ld` / `@/lib/schema` — your SEO helpers
   - `@/lib/analytics` `track()` — your analytics
   - `@/i18n/navigation` `<Link>` — your i18n router (or plain `next/link`)
   - `next-intl` `useLocale()` — or hard-code a locale
   - `<NextStep>` and `<LeadCapture>` components — your CTA blocks (or remove)
3. Install `html2canvas` if you want the share-card feature: `npm install html2canvas`
4. Update the pricing constants in `estimator.tsx` if vendors have changed since `PRICE_LAST_UPDATED`

## Pricing data freshness

Last updated: **2026-05-22**

If you spot outdated numbers, [open an issue](https://github.com/Muzili919/claude-code-cost-estimator/issues) or send a PR.

## License

MIT — see [LICENSE](LICENSE). Build whatever you want with this.

## About

Built by [Muzi](https://muzi.studio) — indie developer shipping AI products in days, not months.

Other tools on muzi.studio:

- [VoiceBridge](https://muzi.studio/tools/voicebridge) — Chinese ↔ English social posts that don't sound like AI
- [AI API Calculator](https://muzi.studio/tools/ai-api-calculator) — compare all major AI API prices
- [CLAUDE.md Generator](https://muzi.studio/tools/claude-md-generator) — auto-generate your project's `CLAUDE.md` config

Find me: [X @MUZILI28919](https://x.com/MUZILI28919) · [GitHub @Muzili919](https://github.com/Muzili919) · [muzi.studio](https://muzi.studio)
