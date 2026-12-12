"use client";

import { BellRing, CheckCircle2, Leaf, Minus, Plus, Receipt, UtensilsCrossed, X } from "lucide-react";
import { use, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DeliveryPaymentMethod, QrOrderMode } from "@atlantech-pos/types";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ModifierPickerDialog } from "@/components/pos/modifier-picker-dialog";
import { PopBurst } from "@/components/order/pop-burst";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/lib/i18n/context";
import { api, ApiError } from "@/lib/api";
import { playSuccessChime, vibrateSuccess } from "@/lib/celebrate";
import { formatCurrency } from "@/lib/format";

const QUICK_ITEM_NOTES = [
  "Extra spicy",
  "Less spicy",
  "Less salt",
  "No onion",
  "No garlic",
] as const;

interface PublicMenuItem {
  id: string;
  name: string;
  description: string | null;
  price: string;
  isVeg: boolean;
  modifierGroups: {
    modifierGroup: {
      id: string;
      name: string;
      minSelect: number;
      maxSelect: number;
      isRequired: boolean;
      modifiers: { id: string; name: string; priceAdjustment: string; isDefault: boolean }[];
    };
  }[];
}

interface CartLine {
  key: string;
  menuItemId: string;
  modifierIds: string[];
  label: string;
  kitchenNote?: string;
  unitPrice: number;
  quantity: number;
}

interface PublicStatus {
  order: {
    orderNumber: string;
    status: string;
    acceptance: string;
    items: { id: string; nameSnapshot: string; quantity: number; status: string }[];
  } | null;
  openRequests: ("WAITER" | "BILL")[];
}

const ITEM_STATUS_LABEL: Record<string, string> = {
  NEW: "Received",
  ACCEPTED: "Received",
  PREPARING: "Being prepared",
  READY: "Ready",
  SERVED: "Served",
  CANCELLED: "Cancelled",
};

interface PublicMenuCategory {
  id: string;
  name: string;
  items: PublicMenuItem[];
}

interface PublicMenuResponse {
  branchName: string;
  tableName: string;
  orderMode?: QrOrderMode;
  allowedPaymentMethods?: DeliveryPaymentMethod[];
  categories: PublicMenuCategory[];
}

export default function PublicMenuPage({
  params,
}: {
  params: Promise<{ qrToken: string }>;
}) {
  const { qrToken } = use(params);
  const { t } = useI18n();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [pickerItem, setPickerItem] = useState<PublicMenuItem | null>(null);

  const [noteTarget, setNoteTarget] = useState<{
    item: PublicMenuItem;
    modifierIds: string[];
    label: string;
    extra: number;
  } | null>(null);
  const [selectedChips, setSelectedChips] = useState<string[]>([]);
  const [customNote, setCustomNote] = useState("");

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<DeliveryPaymentMethod>("COD");
  const [formError, setFormError] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const [placed, setPlaced] = useState<{ orderNumber: string; guestName: string } | null>(null);

  useEffect(() => {
    if (placed) {
      vibrateSuccess();
      playSuccessChime();
    }
  }, [placed]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["public-menu", qrToken],
    queryFn: () => api.get<PublicMenuResponse>(`/public/menu/${qrToken}`),
    retry: false,
  });

  const isDelivery = data?.orderMode === "DELIVERY";
  const isTakeaway = data?.orderMode === "TAKEAWAY";
  const isBranchOrderMode = isDelivery || isTakeaway;
  const paymentOptions: DeliveryPaymentMethod[] =
    data?.allowedPaymentMethods && data.allowedPaymentMethods.length > 0
      ? data.allowedPaymentMethods
      : ["COD", "UPI"];

  useEffect(() => {
    if (paymentOptions.length > 0 && !paymentOptions.includes(paymentMethod)) {
      setPaymentMethod(paymentOptions[0]);
    }
  }, [paymentOptions, paymentMethod]);

  const { data: status } = useQuery({
    queryKey: ["public-status", qrToken],
    queryFn: () => api.get<PublicStatus>(`/public/menu/${qrToken}/status`),
    refetchInterval: 8000,
    enabled: !!data && !isBranchOrderMode,
  });

  const requestService = useMutation({
    mutationFn: (type: "WAITER" | "BILL") => api.post(`/public/menu/${qrToken}/request`, { type }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["public-status", qrToken] }),
  });

  const placeOrder = useMutation({
    mutationFn: () =>
      api.post<{ orderNumber: string }>(`/public/menu/${qrToken}/order`, {
        guestName: customerName.trim(),
        customerPhone: customerPhone.replace(/\D/g, ""),
        customerEmail: customerEmail.trim() || undefined,
        ...(data?.orderMode ? { orderMode: data.orderMode } : {}),
        ...(isBranchOrderMode
          ? {
              ...(deliveryAddress.trim() ? { deliveryAddress: deliveryAddress.trim() } : {}),
              paymentMethod,
            }
          : {}),
        items: cart.map((l) => ({
          menuItemId: l.menuItemId,
          quantity: l.quantity,
          modifierIds: l.modifierIds,
          ...(l.kitchenNote ? { kitchenNote: l.kitchenNote } : {}),
        })),
      }),
    onSuccess: (order) => {
      const submittedName = customerName.trim();
      setPlaced({ orderNumber: order.orderNumber, guestName: submittedName });
      setCart([]);
      setCheckoutOpen(false);
      setFormError(null);
      if (!isBranchOrderMode) {
        queryClient.invalidateQueries({ queryKey: ["public-status", qrToken] });
      }
    },
  });

  const cartCount = cart.reduce((sum, l) => sum + l.quantity, 0);
  const cartTotal = cart.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const quantityOfItem = (itemId: string) =>
    cart.filter((l) => l.menuItemId === itemId).reduce((sum, l) => sum + l.quantity, 0);

  const addLine = (
    item: PublicMenuItem,
    modifierIds: string[],
    label: string,
    extra: number,
    kitchenNote?: string,
  ) => {
    const cleanNote = kitchenNote?.trim() || undefined;
    const key = `${item.id}:${[...modifierIds].sort().join(",")}:${cleanNote ?? ""}`;
    setCart((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) => (l.key === key ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item.id,
          modifierIds,
          label,
          kitchenNote: cleanNote,
          unitPrice: Number(item.price) + extra,
          quantity: 1,
        },
      ];
    });
    setNoteTarget(null);
  };

  const openNoteModal = (
    item: PublicMenuItem,
    modifierIds: string[],
    label: string,
    extra: number,
  ) => {
    setSelectedChips([]);
    setCustomNote("");
    setNoteTarget({ item, modifierIds, label, extra });
  };

  const confirmNoteAndAdd = () => {
    if (!noteTarget) return;
    const merged = [...selectedChips, customNote.trim()].filter(Boolean).join(", ");
    addLine(
      noteTarget.item,
      noteTarget.modifierIds,
      noteTarget.label,
      noteTarget.extra,
      merged || undefined,
    );
  };

  const toggleChip = (chip: string) => {
    setSelectedChips((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip],
    );
  };

  const handleAdd = (item: PublicMenuItem) => {
    if (item.modifierGroups.length > 0) setPickerItem(item);
    else openNoteModal(item, [], "", 0);
  };

  const removeOne = (itemId: string) =>
    setCart((prev) => {
      const idx = [...prev].reverse().findIndex((l) => l.menuItemId === itemId);
      if (idx < 0) return prev;
      const at = prev.length - 1 - idx;
      return prev
        .map((l, i) => (i === at ? { ...l, quantity: l.quantity - 1 } : l))
        .filter((l) => l.quantity > 0);
    });

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = customerName.trim();
    const digitsPhone = customerPhone.replace(/\D/g, "");
    const trimmedEmail = customerEmail.trim();
    const trimmedAddress = deliveryAddress.trim();

    if (!trimmedName) {
      setFormError("Please enter your name.");
      return;
    }
    if (!/^\d{10}$/.test(digitsPhone)) {
      setFormError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError("Please enter a valid email address or leave it blank.");
      return;
    }
    if (isDelivery && trimmedAddress.length < 5) {
      setFormError("Please enter your delivery address.");
      return;
    }
    if (isBranchOrderMode && !paymentOptions.includes(paymentMethod)) {
      setFormError("Please select COD or UPI.");
      return;
    }

    setFormError(null);
    placeOrder.mutate();
  };

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 bg-background px-6 text-center">
        <UtensilsCrossed className="h-10 w-10 text-muted-foreground" />
        <p className="text-lg font-medium text-foreground">{t("order.qrNotRecognized")}</p>
        <p className="text-sm text-muted-foreground">
          {error instanceof ApiError && error.status !== 404 ? error.message : t("order.askStaffForHelp")}
        </p>
      </div>
    );
  }

  if (placed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-6 text-center">
        <div className="relative flex h-10 w-10 items-center justify-center">
          <PopBurst />
          <CheckCircle2 className="h-10 w-10 text-success" />
        </div>
        <p className="text-lg font-medium text-foreground">
          {t("order.thankYouName", { name: placed.guestName })}
        </p>
        <p className="text-sm text-muted-foreground">
          {t("order.thanksMessage", { branch: data?.branchName ?? t("order.theKitchen") })}
        </p>
        <p className="text-xs text-muted-foreground">
          {t("order.orderNumberSent", { number: placed.orderNumber })}
        </p>
        <Button variant="outline" className="mt-2" onClick={() => setPlaced(null)}>
          {t("order.orderMore")}
        </Button>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-background pb-24">
      <header className="border-b border-border px-5 py-6 text-center">
        <div className="absolute right-4 top-4">
          <LanguageSwitcher compact />
        </div>
        {isLoading ? (
          <Skeleton className="mx-auto h-7 w-40" />
        ) : (
          <>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {data?.branchName}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{data?.tableName}</p>
          </>
        )}
      </header>

      <main className="mx-auto max-w-lg px-5 py-6">
        {isLoading ? (
          <div className="flex flex-col gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            {data?.categories.map((category) => (
              <section key={category.id} className="flex flex-col gap-3">
                <h2 className="text-[13px] font-medium uppercase tracking-wide text-muted-foreground">
                  {category.name}
                </h2>
                <div className="flex flex-col divide-y divide-border">
                  {category.items.map((item) => {
                    const quantity = quantityOfItem(item.id);
                    const itemNotes = cart
                      .filter((l) => l.menuItemId === item.id && l.kitchenNote)
                      .map((l) => l.kitchenNote!);
                    return (
                      <div key={item.id} className="flex items-start justify-between gap-4 py-3">
                        <div className="flex items-start gap-2">
                          <Leaf
                            className={`mt-1 h-3.5 w-3.5 shrink-0 ${item.isVeg ? "text-success" : "text-destructive"}`}
                          />
                          <div>
                            <p className="text-sm font-medium text-foreground">{item.name}</p>
                            {item.description && (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {item.description}
                              </p>
                            )}
                            <span className="mt-1 block text-sm font-medium tabular-nums text-foreground">
                              {formatCurrency(item.price)}
                            </span>
                            {itemNotes.length > 0 && (
                              <p className="mt-1 text-xs text-primary">
                                Note: {itemNotes.join(" · ")}
                              </p>
                            )}
                          </div>
                        </div>
                        {quantity > 0 ? (
                          <div className="flex shrink-0 items-center gap-1">
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => removeOne(item.id)}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="w-5 text-center text-sm tabular-nums">{quantity}</span>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => handleAdd(item)}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            className="shrink-0"
                            onClick={() => handleAdd(item)}
                          >
                            {t("order.add")}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {!isBranchOrderMode && status && (status.order || status.openRequests.length > 0 || data) && (
        <section className="mx-auto max-w-lg px-5 pb-6">
          {status.order && (
            <div className="mb-4 rounded-2xl border border-border p-4">
              <p className="text-sm font-medium text-foreground">
                Your order #{status.order.orderNumber}
                {status.order.acceptance === "PENDING" && " — waiting for the restaurant to confirm"}
              </p>
              <ul className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground">
                {status.order.items.map((i) => (
                  <li key={i.id} className="flex justify-between gap-3">
                    <span>
                      {i.quantity} × {i.nameSnapshot}
                    </span>
                    <span>{ITEM_STATUS_LABEL[i.status] ?? i.status}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="h-11 flex-1"
              disabled={requestService.isPending || status.openRequests.includes("WAITER")}
              onClick={() => requestService.mutate("WAITER")}
            >
              <BellRing className="mr-2 h-4 w-4" />
              {status.openRequests.includes("WAITER") ? "Waiter is coming" : "Call waiter"}
            </Button>
            {status.order && (
              <Button
                variant="outline"
                className="h-11 flex-1"
                disabled={requestService.isPending || status.openRequests.includes("BILL")}
                onClick={() => requestService.mutate("BILL")}
              >
                <Receipt className="mr-2 h-4 w-4" />
                {status.openRequests.includes("BILL") ? "Bill requested" : "Request bill"}
              </Button>
            )}
          </div>
        </section>
      )}

      <ModifierPickerDialog
        item={pickerItem}
        open={!!pickerItem}
        onOpenChange={(open) => !open && setPickerItem(null)}
        onConfirm={(ids, label) => {
          if (!pickerItem) return;
          const extra = ids.reduce((sum, id) => {
            const m = pickerItem.modifierGroups.flatMap((g) => g.modifierGroup.modifiers).find((x) => x.id === id);
            return sum + (m ? Number(m.priceAdjustment) : 0);
          }, 0);
          openNoteModal(pickerItem, ids, label, extra);
        }}
      />

      {noteTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-border bg-background p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-foreground">{noteTarget.item.name}</h3>
                <p className="text-xs text-muted-foreground">
                  Add cooking preference or note (optional)
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setNoteTarget(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {QUICK_ITEM_NOTES.map((chip) => {
                const active = selectedChips.includes(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => toggleChip(chip)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-muted/40 text-foreground hover:bg-muted"
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-col gap-1.5">
              <Label htmlFor="item-custom-note">Custom note</Label>
              <Input
                id="item-custom-note"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="e.g. extra chutney, medium spicy..."
                maxLength={120}
              />
            </div>

            <div className="mt-5 flex gap-2.5">
              <Button
                variant="outline"
                className="h-11 flex-1"
                onClick={() =>
                  addLine(
                    noteTarget.item,
                    noteTarget.modifierIds,
                    noteTarget.label,
                    noteTarget.extra,
                  )
                }
              >
                Skip & Add
              </Button>
              <Button className="h-11 flex-1" onClick={confirmNoteAndAdd}>
                Add to Order
              </Button>
            </div>
          </div>
        </div>
      )}

      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-border bg-background p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-foreground">Your Details</h3>
                <p className="text-xs text-muted-foreground">
                  {cartCount} {cartCount > 1 ? t("order.items") : t("order.item")} ·{" "}
                  {formatCurrency(cartTotal)}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setCheckoutOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form onSubmit={handleCheckoutSubmit} className="mt-4 flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="qr-customer-name">Name *</Label>
                <Input
                  id="qr-customer-name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter your name"
                  maxLength={80}
                  autoFocus
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="qr-customer-phone">Mobile Number *</Label>
                <Input
                  id="qr-customer-phone"
                  type="tel"
                  inputMode="numeric"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  maxLength={10}
                />
              </div>

              {isBranchOrderMode && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="qr-delivery-address">
                      {isDelivery ? "Delivery Address *" : "Delivery Address (optional)"}
                    </Label>
                    <Input
                      id="qr-delivery-address"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="House/flat no., street, area, landmark"
                      maxLength={300}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label>Payment Method *</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {paymentOptions.map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                            paymentMethod === method
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background text-foreground"
                          }`}
                        >
                          {method === "COD" ? "COD (Cash on Delivery)" : "UPI"}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="qr-customer-email">Email (optional)</Label>
                <Input
                  id="qr-customer-email"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  maxLength={120}
                />
              </div>

              {(formError || placeOrder.isError) && (
                <p className="text-xs text-destructive">
                  {formError ??
                    (placeOrder.error instanceof ApiError
                      ? placeOrder.error.message
                      : t("order.couldNotPlace"))}
                </p>
              )}

              <Button type="submit" className="mt-1 h-11" disabled={placeOrder.isPending}>
                {placeOrder.isPending ? t("order.placingOrder") : t("order.placeOrder")}
              </Button>
            </form>
          </div>
        </div>
      )}

      <footer className="border-t border-border px-5 py-6 text-center text-xs text-muted-foreground">
        {t("order.pricesIncludeTax")}
      </footer>

      {cartCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-border bg-background px-5 py-4 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
          <div className="mx-auto flex max-w-lg items-center gap-3">
            <Button
              className="h-12 flex-1"
              disabled={placeOrder.isPending}
              onClick={() => {
                setFormError(null);
                setCheckoutOpen(true);
              }}
            >
              {placeOrder.isPending
                ? t("order.placingOrder")
                : `${t("order.placeOrder")} — ${cartCount} ${cartCount > 1 ? t("order.items") : t("order.item")} · ${formatCurrency(cartTotal)}`}
            </Button>
          </div>
          {placeOrder.isError && (
            <p className="mx-auto mt-2 max-w-lg text-center text-xs text-destructive">
              {placeOrder.error instanceof ApiError
                ? placeOrder.error.message
                : t("order.couldNotPlace")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
