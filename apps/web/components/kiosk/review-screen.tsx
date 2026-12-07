import { ArrowLeft, CheckCircle2, RefreshCw } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { KioskMenu, KioskOrderResult } from "@/lib/kiosk-api";
import { basketCount, basketTotal, type BasketLine } from "@/lib/kiosk-basket";
import type { SubmitState } from "@/lib/kiosk-flow";
import { BasketLines } from "./basket-lines";
import { Banner, KButton } from "./kiosk-ui";

export function ReviewScreen({
  menu,
  basket,
  submit,
  locked,
  online,
  fmt,
  header,
  serviceLabel,
  customerName,
  customerPhone,
  customerEmail,
  customerError,
  onCustomerNameChange,
  onCustomerPhoneChange,
  onCustomerEmailChange,
  onChange,
  onNoteChange,
  onBack,
  onConfirm,
  onStartOver,
}: {
  menu: KioskMenu;
  basket: BasketLine[];
  submit: SubmitState;
  locked: boolean;
  online: boolean;
  fmt: (n: number) => string;
  header: React.ReactNode;
  serviceLabel: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerError: string | null;
  onCustomerNameChange: (val: string) => void;
  onCustomerPhoneChange: (val: string) => void;
  onCustomerEmailChange: (val: string) => void;
  onChange: (key: string, delta: number) => void;
  onNoteChange: (key: string, note: string) => void;
  onBack: () => void;
  onConfirm: () => void;
  onStartOver: () => void;
}) {
  const { t } = useI18n();
  const pending = submit.status === "pending";
  const failed = submit.status === "error" ? submit.kind : null;
  const ambiguous = failed === "network" || failed === "server";
  const taxText =
    menu.taxMode === "INCLUSIVE"
      ? t("kiosk.review.taxIncluded", { tax: menu.taxLabel })
      : t("kiosk.review.taxAdded", { tax: menu.taxLabel });

  return (
    <div className="flex h-full flex-col">
      {header}
      <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 lg:flex-row lg:gap-6 lg:p-6">
        <section className="flex min-h-0 flex-1 flex-col rounded-3xl border-2 border-border bg-card">
          <h1 className="flex items-center justify-between gap-3 border-b border-border p-5 text-[1.9rem] font-bold">
            {t("kiosk.review.title")}
            <span className="rounded-full bg-secondary px-4 py-1 text-[1.1rem] font-semibold">{serviceLabel}</span>
          </h1>
          <div className="min-h-0 flex-1 overflow-y-auto px-5">
            <BasketLines
              lines={basket}
              fmt={fmt}
              locked={locked}
              onChange={onChange}
              onNoteChange={onNoteChange}
            />
          </div>
        </section>

        <section className="flex shrink-0 flex-col justify-between gap-4 rounded-3xl border-2 border-border bg-card p-5 lg:w-[26rem]">
          <div className="space-y-3">
            <div className="flex items-baseline justify-between text-[2rem] font-bold">
              <span>{t("kiosk.basket.total")}</span>
              <span className="tabular-nums">{fmt(basketTotal(basket))}</span>
            </div>
            <p className="text-[1rem] text-muted-foreground">
              {basketCount(basket) === 1 ? t("kiosk.basket.item") : t("kiosk.basket.items", { count: basketCount(basket) })}
              {" · "}
              {taxText}
            </p>
            <p className="text-[1.05rem] font-medium">{t("kiosk.review.payLater")}</p>

            <div className="space-y-2.5 border-t border-border pt-2">
              <div>
                <label htmlFor="kiosk-customer-name" className="block text-sm font-semibold">
                  Name <span className="text-destructive">*</span>
                </label>
                <input
                  id="kiosk-customer-name"
                  type="text"
                  value={customerName}
                  disabled={locked}
                  onChange={(e) => onCustomerNameChange(e.target.value)}
                  placeholder="Enter your name"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base outline-none focus:border-primary disabled:opacity-60"
                />
              </div>

              <div>
                <label htmlFor="kiosk-customer-phone" className="block text-sm font-semibold">
                  Mobile Number <span className="text-destructive">*</span>
                </label>
                <input
                  id="kiosk-customer-phone"
                  type="tel"
                  value={customerPhone}
                  disabled={locked}
                  onChange={(e) => onCustomerPhoneChange(e.target.value)}
                  placeholder="Enter mobile number"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base outline-none focus:border-primary disabled:opacity-60"
                />
              </div>

              <div>
                <label htmlFor="kiosk-customer-email" className="block text-sm font-semibold">
                  Email <span className="text-xs font-normal text-muted-foreground">(Optional)</span>
                </label>
                <input
                  id="kiosk-customer-email"
                  type="email"
                  value={customerEmail}
                  disabled={locked}
                  onChange={(e) => onCustomerEmailChange(e.target.value)}
                  placeholder="Enter email (optional)"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base outline-none focus:border-primary disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {customerError && (
              <Banner tone="error" title="Customer Details">
                {customerError}
              </Banner>
            )}
            {!online && (
              <Banner tone="error" title={t("kiosk.offline.title")}>
                {t("kiosk.offline.body")}
              </Banner>
            )}
            {failed && (
              <Banner tone="error" title={t(`kiosk.err.${failed}.title`)}>
                {failed === "validation" && submit.status === "error" && submit.message
                  ? `${t("kiosk.err.validation.body")} (${submit.message})`
                  : t(`kiosk.err.${failed}.body`)}
              </Banner>
            )}

            <KButton
              large
              className="w-full"
              loading={pending}
              disabled={!online || basket.length === 0}
              onClick={onConfirm}
            >
              {pending ? (
                t("kiosk.review.sending")
              ) : ambiguous ? (
                <>
                  <RefreshCw className="h-6 w-6" aria-hidden />
                  {t("kiosk.review.retry")}
                </>
              ) : (
                t("kiosk.review.confirm")
              )}
            </KButton>
            {ambiguous ? (
              <KButton variant="secondary" className="w-full" disabled={pending} onClick={onStartOver}>
                {t("kiosk.review.startOver")}
              </KButton>
            ) : (
              <KButton variant="secondary" className="w-full" disabled={pending} onClick={onBack}>
                <ArrowLeft className="h-5 w-5" aria-hidden />
                {t("kiosk.review.back")}
              </KButton>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export function DoneScreen({
  menu,
  confirmation,
  secondsLeft,
  fmt,
  localeTag,
  online,
  onNewOrder,
}: {
  menu: KioskMenu;
  confirmation: KioskOrderResult;
  secondsLeft: number;
  fmt: (n: number | string) => string;
  localeTag: string;
  online: boolean;
  onNewOrder: () => void;
}) {
  const { t } = useI18n();
  const timeText = new Date(confirmation.createdAt).toLocaleTimeString(localeTag, {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="flex h-full flex-col items-center justify-center p-6">
      <div className="flex w-full max-w-[36rem] flex-col items-center gap-5 rounded-3xl border-2 border-border bg-card p-8 text-center">
        <CheckCircle2 className="h-16 w-16 text-emerald-600" aria-hidden />
        <h1 className="text-[2.2rem] font-bold">{t("kiosk.done.title")}</h1>
        <p className="text-[1.15rem] text-muted-foreground">{t("kiosk.done.subtitle")}</p>

        <div className="w-full rounded-2xl bg-secondary/60 p-4">
          <p className="text-sm uppercase tracking-wider text-muted-foreground">{t("kiosk.done.orderNumber")}</p>
          <p className="mt-1 text-[2.4rem] font-extrabold tracking-tight tabular-nums">
            #{confirmation.orderNumber}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {menu.branchName} · {timeText}
          </p>
        </div>

        <div className="w-full space-y-2 border-y border-border py-4 text-left">
          {confirmation.items.map((item, idx) => (
            <div key={`${item.name}-${idx}`} className="flex items-baseline justify-between gap-3 text-[1.05rem]">
              <span>
                <strong className="tabular-nums">{item.quantity}×</strong> {item.name}
              </span>
              <span className="font-semibold tabular-nums">{fmt(item.lineTotal)}</span>
            </div>
          ))}
          <div className="flex items-baseline justify-between pt-2 text-[1.35rem] font-bold">
            <span>{t("kiosk.basket.total")}</span>
            <span className="tabular-nums">{fmt(confirmation.totalAmount)}</span>
          </div>
        </div>

        <p className="text-sm font-medium text-muted-foreground">{t("kiosk.done.payAtCounter")}</p>
        {!online && (
          <Banner tone="info" title={t("kiosk.done.offlineNote")}>
            {t("kiosk.offline.body")}
          </Banner>
        )}

        <KButton large className="w-full" onClick={onNewOrder}>
          {t("kiosk.done.newOrder")}
        </KButton>
        <p className="text-xs text-muted-foreground tabular-nums">
          {t("kiosk.done.autoReset", { seconds: secondsLeft })}
        </p>
      </div>
    </div>
  );
}