import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { isLocale, LOCALES, type Locale } from "@/lib/i18n";
import { getTerminalDict } from "@/lib/terminal-dictionaries";
import { getInitialAnalysis } from "@/lib/terminal-data";
import Terminal from "@/components/terminal/Terminal";
import "../../terminal.css";

// Live market data is fetched at request time; a blocking route is correct here.
export const instant = false;

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : "en";
  const t = getTerminalDict(locale);
  return {
    title: t.meta.title,
    description: t.meta.description,
    robots: { index: false },
  };
}

export default async function TerminalPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const locale: Locale = lang;
  const dict = getTerminalDict(locale);

  // Server-render with a real payload so the first paint already has numbers.
  await connection();
  const initial = await getInitialAnalysis("1h");

  return <Terminal locale={locale} dict={dict} initial={initial} />;
}
