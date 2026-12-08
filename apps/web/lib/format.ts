export function formatCurrency(
  value: number | string,
  currency = "INR",
  locale = "en-IN",
): string {
  const amount = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatReadyDuration(
  orderCreatedAt: string,
  kots?: { status?: string; createdAt?: string; readyAt?: string | null }[],
): string | null {
  if (!kots || kots.length === 0) return null;

  const activeKots = kots.filter((k) => k.status !== "REJECTED");
  if (activeKots.length === 0) return null;

  // Jab tak order ke saare stations ke KOTs ready na hon, null return karo
  if (activeKots.some((k) => !k.readyAt)) return null;

  const readyTimes = activeKots.map((k) => new Date(k.readyAt!).getTime());
  const startMs = new Date(orderCreatedAt).getTime();
  const latestReadyMs = Math.max(...readyTimes);
  const totalSec = Math.max(0, Math.round((latestReadyMs - startMs) / 1000));

  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}