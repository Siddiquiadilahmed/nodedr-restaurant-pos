import { z } from "zod";

export const orderTypeSchema = z.enum([
  "DINE_IN",
  "TAKEAWAY",
  "DELIVERY",
  "DRIVE_THRU",
  "QR_ORDER",
  "KIOSK",
  "PHONE",
]);
export type OrderTypeDto = z.infer<typeof orderTypeSchema>;

export const kotStatusSchema = z.enum([
  "NEW",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "SERVED",
  "CANCELLED",
  "REJECTED",
]);
export type KotStatusDto = z.infer<typeof kotStatusSchema>;

export const paymentMethodSchema = z.enum([
  "CASH",
  "CARD",
  "UPI",
  "WALLET",
  "BANK_TRANSFER",
  "GIFT_CARD",
  "STORE_CREDIT",
  "OTHER",
]);
export type PaymentMethodDto = z.infer<typeof paymentMethodSchema>;

export const cartItemModifierSchema = z.object({
  modifierId: z.string(),
});

export const cartItemSchema = z.object({
  menuItemId: z.string(),
  quantity: z.number().int().positive(),
  kitchenNote: z.string().optional(),
  modifierIds: z.array(z.string()).default([]),
  portion: z.enum(["HALF", "FULL", "CUSTOM"]).optional(),
  customPrice: z.number().nonnegative().max(1_000_000).optional(),
  customLabel: z.string().trim().max(40).optional(),
});
export type CartItemDto = z.infer<typeof cartItemSchema>;

export const deliveryStatusSchema = z.enum([
  "UNASSIGNED",
  "ASSIGNED",
  "PICKED_UP",
  "DELIVERED",
  "FAILED",
]);
export type DeliveryStatusDto = z.infer<typeof deliveryStatusSchema>;

export const deliveryInfoSchema = z.object({
  address: z.string().trim().min(5).max(300),
  pincode: z.string().trim().min(3).max(12),
  phone: z.string().trim().min(6).max(20),
});
export type DeliveryInfoDto = z.infer<typeof deliveryInfoSchema>;

export const deliveryZoneSchema = z.object({
  name: z.string().trim().min(1).max(60),
  fee: z.coerce.number().min(0).default(0),
  minOrderAmount: z.coerce.number().min(0).default(0),
  etaMinutes: z.coerce.number().int().min(5).max(240).default(45),
  pincodes: z.array(z.string().trim().min(3).max(12)).min(1),
  isActive: z.boolean().default(true),
});
export type DeliveryZoneDto = z.infer<typeof deliveryZoneSchema>;
export const deliveryZoneUpdateSchema = deliveryZoneSchema.partial();
export type DeliveryZoneUpdateDto = z.infer<typeof deliveryZoneUpdateSchema>;

export const assignDriverSchema = z.object({ driverId: z.string().min(1) });
export const deliveryStatusUpdateSchema = z.object({
  status: deliveryStatusSchema,
});

export const createOrderSchema = z.object({
  type: orderTypeSchema.default("DINE_IN"),
  tableId: z.string().optional(),
  guestCount: z.number().int().positive().optional(),
  customerId: z.string().optional(),
  guestName: z.string().trim().min(1).max(60).optional(),
  notes: z.string().optional(),
  delivery: deliveryInfoSchema.optional(),
  scheduledFor: z.string().datetime().optional(),
  items: z.array(cartItemSchema).min(1),
});
export type CreateOrderDto = z.infer<typeof createOrderSchema>;

export const addOrderItemsSchema = z.object({
  items: z.array(cartItemSchema).min(1),
});
export type AddOrderItemsDto = z.infer<typeof addOrderItemsSchema>;

const optionalPublicEmailSchema = z.preprocess(
  (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
  z.string().trim().email("Please enter a valid email").max(120).optional(),
);

export const qrOrderModeSchema = z.enum(["TABLE", "TAKEAWAY", "DELIVERY"]);
export type QrOrderMode = z.infer<typeof qrOrderModeSchema>;

export const deliveryPaymentMethodSchema = z.enum(["COD", "UPI"]);
export type DeliveryPaymentMethod = z.infer<typeof deliveryPaymentMethodSchema>;

export const publicOrderSchema = z
  .object({
    guestName: z.string().trim().min(1, "Please enter your name").max(80),
    customerPhone: z
      .string()
      .trim()
      .regex(/^\d{10}$/, "Mobile number must be exactly 10 digits"),
    customerEmail: optionalPublicEmailSchema,
    orderMode: qrOrderModeSchema.optional(),
    deliveryAddress: z.string().trim().max(300).optional(),
    deliveryPincode: z.string().trim().min(3).max(12).optional(),
    paymentMethod: deliveryPaymentMethodSchema.optional(),
    items: z.array(cartItemSchema).min(1),
  })
  .superRefine((data, ctx) => {
    if (data.orderMode === "DELIVERY") {
      if (!data.deliveryAddress || data.deliveryAddress.trim().length < 5) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["deliveryAddress"],
          message: "Delivery address is required",
        });
      }
    }
    if (data.orderMode === "DELIVERY" || data.orderMode === "TAKEAWAY") {
      if (!data.paymentMethod || !["COD", "UPI"].includes(data.paymentMethod)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["paymentMethod"],
          message: "Please select COD or UPI",
        });
      }
    }
  });
export type PublicOrderDto = z.infer<typeof publicOrderSchema>;

export const kioskServiceTypeSchema = z.enum(["DINE_IN", "TAKEAWAY"]);
export type KioskServiceType = z.infer<typeof kioskServiceTypeSchema>;

const optionalKioskEmailSchema = z.preprocess(
  (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
  z.string().trim().email("Please enter a valid email").max(120).optional(),
);

export const kioskOrderSchema = z.object({
  requestId: z.string().uuid(),
  serviceType: kioskServiceTypeSchema,
  customerName: z.string().trim().min(1, "Name is required").max(80),
  customerPhone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Mobile number must be exactly 10 digits"),
  customerEmail: optionalKioskEmailSchema,
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1).max(64),
        quantity: z.number().int().positive().max(20),
        modifierIds: z.array(z.string().max(64)).max(30).default([]),
        kitchenNote: z.string().trim().max(120).optional(),
      }),
    )
    .min(1)
    .max(50),
});
export type KioskOrderDto = z.infer<typeof kioskOrderSchema>;

const billAdjustmentFields = {
  discountPercent: z.coerce.number().min(0).max(100).optional(),
  discountFlat: z.coerce.number().min(0).optional(),
  tipAmount: z.coerce.number().min(0).optional(),
  loyaltyPointsToRedeem: z.coerce.number().int().min(0).optional(),
  couponCode: z.string().trim().min(3).max(24).optional(),
};

export const billPreviewSchema = z.object({
  ...billAdjustmentFields,
});
export type BillPreviewDto = z.infer<typeof billPreviewSchema>;

export const checkoutSchema = z.object({
  ...billAdjustmentFields,
  customerId: z.string().optional(),
  giftCardCode: z.string().optional(),
  payments: z
    .array(
      z.object({
        method: paymentMethodSchema,
        amount: z.coerce.number().positive(),
        tendered: z.coerce.number().positive().optional(),
        reference: z.string().optional(),
      }),
    )
    .default([]),
  allowPartial: z.boolean().optional(),
  requestId: z.string().min(8).max(64).optional(),
});
export type CheckoutDto = z.infer<typeof checkoutSchema>;

export const refundSchema = z.object({
  amount: z.coerce.number().positive(),
  reason: z.string().optional(),
  method: paymentMethodSchema,
  returnedItems: z
    .array(
      z.object({
        orderItemId: z.string().min(1),
        quantity: z.coerce.number().int().positive(),
      }),
    )
    .max(100)
    .optional(),
});
export type RefundDto = z.infer<typeof refundSchema>;

export const deleteOrdersSchema = z.object({
  orderIds: z.array(z.string().min(1)).min(1).max(200),
  password: z.string().min(1),
});
export type DeleteOrdersDto = z.infer<typeof deleteOrdersSchema>;

export const mergeOrdersSchema = z.object({
  sourceOrderId: z.string(),
});
export type MergeOrdersDto = z.infer<typeof mergeOrdersSchema>;

export const updateOrderSchema = z
  .object({
    tableId: z.string().min(1).optional(),
    guestName: z.string().trim().max(80).nullable().optional(),
    guestCount: z.number().int().min(1).max(100).nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
    customerId: z.string().min(1).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to change");
export type UpdateOrderDto = z.infer<typeof updateOrderSchema>;

export const updateOrderItemSchema = z.object({
  quantity: z.number().int().min(1).max(999),
  reason: z.string().trim().max(200).optional(),
});
export type UpdateOrderItemDto = z.infer<typeof updateOrderItemSchema>;

export const removeOrderItemSchema = z.object({
  reason: z.string().trim().min(1, "A reason is required").max(200),
});
export type RemoveOrderItemDto = z.infer<typeof removeOrderItemSchema>;

export const cancelOrderSchema = z.object({
  reason: z.string().trim().min(1, "A reason is required").max(200),
  confirmStarted: z.boolean().optional(),
  source: z.enum(["STAFF", "CUSTOMER"]).optional(),
});
export type CancelOrderDto = z.infer<typeof cancelOrderSchema>;

export const kotItemStatusUpdateSchema = z.object({
  status: z.enum(["ACCEPTED", "PREPARING", "READY", "SERVED"]),
});
export type KotItemStatusUpdateDto = z.infer<typeof kotItemStatusUpdateSchema>;

export const rejectKotSchema = z.object({
  reason: z.string().trim().min(1, "A reason is required").max(200),
  confirmStarted: z.boolean().optional(),
  itemIds: z.array(z.string().min(1)).optional(),
});
export type RejectKotDto = z.infer<typeof rejectKotSchema>;

export const rejectOrderSchema = z.object({
  reason: z.string().trim().min(1, "A reason is required").max(200),
});
export type RejectOrderDto = z.infer<typeof rejectOrderSchema>;

export const publicRequestSchema = z.object({ type: z.enum(["WAITER", "BILL"]) });
export type PublicRequestDto = z.infer<typeof publicRequestSchema>;
