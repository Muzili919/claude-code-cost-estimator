import type { Metadata } from "next";
import Estimator from "./estimator";
import { JsonLd } from "@/lib/json-ld";
import { toolSchema } from "@/lib/schema";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isZh = locale === "zh";
  return {
    title: isZh
      ? "Claude Code 成本测算器 | 订阅 vs API 哪个划算 | muzi.studio"
      : "Claude Code Cost Estimator | Subscription vs API | muzi.studio",
    description: isZh
      ? "Claude Code 一个月烧多少钱？对比 Pro $20 / Max $100 订阅 vs API 按量付费，看你的用量该选哪个。免登录免费。"
      : "How much does Claude Code cost monthly? Compare Pro $20 / Max $100 subscriptions vs API pay-as-you-go for your actual usage. Free, no signup.",
    openGraph: {
      title: isZh
        ? "Claude Code 成本测算器"
        : "Claude Code Cost Estimator",
      description: isZh
        ? "订阅 vs API 按量，按你的真实用量算每月成本，对比 Cursor / Copilot"
        : "Subscription vs API pay-per-token, see your real monthly cost vs Cursor and Copilot",
      images: [
        `https://muzi.studio/api/og?title=${encodeURIComponent(isZh ? "Claude Code 成本测算" : "Claude Code Cost")}&desc=${encodeURIComponent(isZh ? "订阅 vs API，看哪个划算" : "Subscription vs API, what fits you")}&accent=%23D97706`,
      ],
    },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const isZh = locale === "zh";
  return (
    <>
      <JsonLd
        data={toolSchema({
          slug: "claude-code-cost-estimator",
          name: isZh ? "Claude Code 成本测算器" : "Claude Code Cost Estimator",
          description: isZh
            ? "Claude Code 订阅 vs API 按量付费成本对比"
            : "Claude Code subscription vs API pay-per-token cost comparison",
          locale,
        })}
      />
      <Estimator />
    </>
  );
}
