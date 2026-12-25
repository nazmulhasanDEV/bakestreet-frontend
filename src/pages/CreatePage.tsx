import { useEffect, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import * as Tooltip from "@radix-ui/react-tooltip";
import { ArrowLeft, Pencil, Plus, ShoppingBag } from "lucide-react";
import { ItemOptions } from "@/components/invoice/ItemOptions";
import { ItemPicker } from "@/components/invoice/ItemPicker";
import {
  CustomerSection,
  PaymentSummary,
  PaymentTabs,
  ShippingSection,
} from "@/components/invoice/InvoiceForm";
import {
  CUSTOM_ITEM_ID,
  draftTotals,
  EMPTY_NOTES,
  emptyDraft,
  newLineId,
  sameChoices,
  unitPrice,
  useCreateDraft,
  validateInvoice,
  type InvoiceDraft,
  type InvoiceLine,
  type LineOption,
  type LastPick,
} from "@/components/invoice/draft";
import { CustomItemScreen } from "@/components/invoice/CustomItemScreen";
import { useCreateOrder } from "@/components/invoice/useCreateOrder";
import { useCatalogCategories } from "@/components/invoice/useCatalog";
import { QuickChargeDone } from "@/components/quick-charge/QuickChargeDone";
import {
  EMPTY_CUSTOMER,
  parseFee,
  phoneE164,
  type CustomerChoice,
} from "@/components/quick-charge/types";
import { Skeleton } from "@/components/ui/Skeleton";
import { bakeryDay } from "@/lib/time";
import { ApiError } from "@/services/http";
import { quoteService } from "@/services/quoteService";
import type { QuoteRequest } from "@/types/quotes";
import type { CreateOrderRequest } from "@/types/itemizedOrders";
import type { QuickChargeResponse } from "@/types/quickCharge";
import { OrderItemLine } from "@/components/orders/OrderItemLine";
import { iconButton } from "@/components/ui/DetailSection";
import { cn } from "@/lib/cn";
import { needsOptions, type CatalogItem } from "@/types/catalog";
import type { OrderItem } from "@/types/orders";

const addButton =
  "flex h-11 items-center justify-center gap-2 rounded text-xs font-medium tracking-wide uppercase transition-colors duration-150 aria-disabled:cursor-default lg:h-9";
// Filled while the invoice is empty, outlined once it has items (as in the design).
const addFilled = cn(
  addButton,
  "bg-accent text-sm text-white shadow-md not-aria-disabled:active:shadow-sm lg:not-aria-disabled:hover:bg-accent-hover",
);
const addOutlined = cn(
  addButton,
  "border border-accent/50 bg-surface text-text not-aria-disabled:active:bg-accent-tint lg:not-aria-disabled:hover:bg-accent-tint",
);

const MODES = {
  invoice: {
    title: "Send Invoice",
    subtitle:
      "Use this for quotes requested via phone, email, social media, or in-store. Includes automated follow-ups, balance payment, reviews and more!",
  },
  order: {
    title: "Create Order",
    subtitle: "Accept payment for in-store & phone orders",
  },
} as const;

export type CreateMode = keyof typeof MODES;

/** One row per option group, as the saved order has them: a double cake's flavors read "Layer-1: Carrot, Layer-2: Lemon". */
function choiceRows(
  options: LineOption[],
): { label: string; value: string; priceDelta: number }[] {
  const rows = new Map<
    string,
    { label: string; value: string; priceDelta: number }
  >();
  for (const o of options) {
    const value = o.part ? `${o.part}: ${o.name}` : o.name;
    const row = rows.get(o.groupId);
    if (row)
      rows.set(o.groupId, {
        ...row,
        value: `${row.value}, ${value}`,
        priceDelta: row.priceDelta + o.price,
      });
    else
      rows.set(o.groupId, { label: o.groupName, value, priceDelta: o.price });
  }
  return [...rows.values()];
}

/** A cart line in the shape the order item row already renders. */
function asOrderItem(line: InvoiceLine): OrderItem {
  return {
    id: line.id,
    name: line.name,
    quantity: line.quantity,
    unitPrice: unitPrice(line),
    imageUrl: line.imageUrl,
    options: [
      ...choiceRows(line.options),
      // Custom items call it "Notes" (shown to the customer) and carry tags.
      ...(line.notes.specialRequest
        ? [
            {
              label: line.custom ? "Notes" : "Special Request",
              value: line.notes.specialRequest,
            },
          ]
        : []),
      ...(line.custom?.tags.length
        ? [{ label: "Tags", value: line.custom.tags.join(", ") }]
        : []),
      ...(line.notes.inscription
        ? [{ label: "Inscription", value: line.notes.inscription }]
        : []),
      ...(line.photos.length
        ? [
            {
              label: line.photos[0]!.label,
              value: line.photos.map((ph) => ph.name).join(", "),
              ...(line.photoSurcharge
                ? { priceDelta: line.photoSurcharge }
                : {}),
            },
          ]
        : []),
    ],
  };
}

/** The draft as the API takes it. Call after validateInvoice() passes. */
function orderRequest(
  source: CreateOrderRequest["source"],
  d: InvoiceDraft,
  payment: CreateOrderRequest["payment"],
): CreateOrderRequest {
  const s = d.shipping;
  const c = d.customer;
  const window = { date: s.date, startHour: s.startHour!, endHour: s.endHour! };
  const anyCustomer =
    c.phone || c.firstName.trim() || c.lastName.trim() || c.email.trim();
  return {
    source,
    lines: d.lines.map((l) => ({
      itemId: l.itemId,
      quantity: l.quantity,
      options: l.options.map((o) => ({
        groupId: o.groupId,
        choiceId: o.choiceId,
        name: o.name,
        price: o.price,
      })),
      notes: l.notes,
      photoIds: l.photos.map((p) => p.id),
      taxable: l.taxable,
      ...(l.custom
        ? {
            custom: {
              name: l.name,
              price: l.custom.price,
              tags: l.custom.tags,
              variants: l.options.map((o) => ({
                name: o.groupName,
                value: o.name,
                amount: o.price,
              })),
            },
          }
        : {}),
    })),
    fulfillment:
      s.type === "pickup"
        ? { type: "pickup", storeId: s.storeId, ...window }
        : {
            type: "delivery",
            address: s.address.trim(),
            unit: s.unit.trim() || null,
            instructions: s.instructions.trim() || null,
            provider: s.provider,
            fee: parseFee(s.fee) ?? 0,
            ...window,
          },
    customer: anyCustomer
      ? {
          phone: phoneE164(c) ?? "",
          firstName: c.firstName.trim(),
          lastName: c.lastName.trim(),
          email: c.email.trim(),
        }
      : null,
    ccEmail: d.ccEmail?.trim() || null,
    paymentType: "full",
    payment,
  };
}

/** The quote's customer in the form's fields: "+16105550142" → US, "6105550142". */
function customerOf(quote: QuoteRequest): CustomerChoice {
  const c = quote.customer;
  const parsed = c.phone ? parsePhoneNumberFromString(c.phone) : undefined;
  const [firstName = "", ...rest] = c.name.trim().split(/\s+/);
  return {
    ...EMPTY_CUSTOMER,
    ...(parsed?.country
      ? { country: parsed.country, phone: parsed.nationalNumber }
      : {}),
    firstName,
    lastName: rest.join(" "),
    email: c.email ?? "",
  };
}

/** "Create order" on a sent quote: its items (at the quoted prices), its customer and its day. */
function draftFromQuote(d: InvoiceDraft, quote: QuoteRequest): InvoiceDraft {
  const sent = quote.quote!;
  const day = bakeryDay(quote.eventDate);
  return {
    ...d,
    lines: sent.items.map((item) => ({
      id: newLineId(),
      itemId: CUSTOM_ITEM_ID,
      name: item.name,
      imageUrl: item.imageUrl,
      quantity: item.quantity,
      options: [],
      notes: EMPTY_NOTES,
      photos: [],
      custom: { price: item.unitPrice, tags: [] },
      taxable: false,
    })),
    customer: customerOf(quote),
    shipping: {
      ...d.shipping,
      type: sent.pickup || !sent.delivery ? "pickup" : "delivery",
      date: day >= bakeryDay() ? day : "",
    },
  };
}

/** Why a quote can't become an order (null when it can). */
function notOrderable(quote: QuoteRequest): string | null {
  if (quote.order)
    return `This quote has already been ordered (order #${quote.order.number}).`;
  if (quote.status !== "sent" || !quote.quote)
    return "Only a sent quote can become an order.";
  if (new Date(quote.quote.expiresAt) <= new Date())
    return "This quote has expired. Edit it to give it a new expiry date first.";
  return null;
}

/** "← Back to Breakfast": reopens Pick an Item where the last item came from. */
function BackToPicker({
  from,
  onClick,
}: {
  from: LastPick;
  onClick: () => void;
}) {
  const { data } = useCatalogCategories("");
  const name = from.categoryId
    ? data?.categories.find((c) => c.id === from.categoryId)?.name
    : null;
  const label = from.query
    ? `Back to results for “${from.query}”`
    : from.categoryId
      ? `Back to ${name ?? "category"}`
      : "Back to categories";
  return (
    <button
      type="button"
      onClick={onClick}
      className="-ml-2 flex min-h-11 items-center gap-1.5 rounded px-2 text-sm font-medium text-accent transition-colors duration-150 active:bg-accent-tint lg:min-h-9 lg:hover:bg-accent-tint"
    >
      <ArrowLeft size={18} aria-hidden />
      {label}
    </button>
  );
}

/** /create?type=invoice|order — same builder, different purpose. Plain /create is an invoice. */
export function CreatePage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  // ?quote=…: "Create order" on a sent quote (always an order).
  const quoteId = params.get("quote");
  const mode: CreateMode =
    quoteId || params.get("type") === "order" ? "order" : "invoice";
  const { title, subtitle } = MODES[mode];
  const [draft, update] = useCreateDraft(
    mode,
    (location.state as { newDraft?: string } | null)?.newDraft ?? null,
    quoteId ? `quote.${quoteId}` : undefined,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const createOrder = useCreateOrder();
  const [done, setDone] = useState<QuickChargeResponse | null>(null);
  const quoteQuery = useQuery({
    queryKey: ["quotes", "detail", quoteId],
    queryFn: () => quoteService.get(quoteId!),
    enabled: Boolean(quoteId),
  });
  const quote = quoteId ? quoteQuery.data?.quote : undefined;
  const blocked = quote ? notOrderable(quote) : null;
  // Fill the draft from the quote the first time (a refresh keeps what was typed since).
  const fillFromQuote = Boolean(
    quote && !blocked && !done && draft.lines.length === 0,
  );
  useEffect(() => {
    if (fillFromQuote && quote) update((d) => draftFromQuote(d, quote));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fillFromQuote]);

  // Item screens live in the URL so Back steps out of them one at a time:
  // ?pick=standard (&cat=…) → &item=… (options for a new line) · ?line=… (editing a line).
  const pickerOpen = params.get("pick") === "standard";
  const itemId = params.get("item");
  const editLine = draft.lines.find((l) => l.id === params.get("line"));
  const SCREEN_PARAMS = ["pick", "cat", "q", "item", "line", "custom"];
  const navState = location.state as {
    pickerDepth?: number;
    fromPage?: boolean;
  } | null;
  const depth = navState?.pickerDepth ?? 0;
  // Did these screens open from the invoice itself? (Not when the page loaded on a picker link.)
  const fromPage =
    depth > 0
      ? Boolean(navState?.fromPage)
      : !SCREEN_PARAMS.some((k) => params.has(k));

  function withParams(change: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(params);
    change(next);
    return next;
  }

  function push(change: (next: URLSearchParams) => void) {
    setParams(withParams(change), {
      state: { pickerDepth: depth + 1, fromPage },
    });
  }

  /**
   * Back to the invoice: unwind the item screens' history entries when they were opened from it;
   * after a deep link (or a refresh) there's no invoice entry behind them, so just drop the params.
   */
  function closeAll() {
    if (depth > 0 && fromPage) navigate(-depth);
    else
      setParams(
        withParams((n) => SCREEN_PARAMS.forEach((k) => n.delete(k))),
        { replace: true },
      );
  }

  function changeCategory(categoryId: string | null) {
    if ((params.get("cat") ?? null) === categoryId) return;
    push((n) => (categoryId ? n.set("cat", categoryId) : n.delete("cat")));
  }

  function addLine(line: Omit<InvoiceLine, "id">) {
    update((d) => {
      // The same item with the same choices again just adds to the quantity.
      const same = d.lines.find((l) => sameChoices(l, line));
      const lines = same
        ? d.lines.map((l) =>
            l === same
              ? { ...l, quantity: Math.min(999, l.quantity + line.quantity) }
              : l,
          )
        : [...d.lines, { ...line, id: newLineId() }];
      return { ...d, lines };
    });
    closeAll();
  }

  function pick(item: CatalogItem, query: string) {
    // Remember where it came from, for "← Back to …" on the invoice.
    const from = query
      ? { categoryId: null, query }
      : { categoryId: params.get("cat"), query: "" };
    update((d) => ({ ...d, lastPick: from }));
    if (needsOptions(item)) return push((n) => n.set("item", item.id));
    const options = item.optionGroups.map((g) => {
      const c = g.choices[0]!;
      return {
        groupId: g.id,
        groupName: g.name,
        choiceId: c.id,
        name: c.name,
        price: c.price,
      };
    });
    addLine({
      itemId: item.id,
      name: item.name,
      imageUrl: item.imageUrl,
      quantity: 1,
      options,
      notes: EMPTY_NOTES,
      photos: [],
      taxable: item.taxable,
    });
  }

  /** ← on the item screen: back to the picker it was opened from (one history step), else to the invoice. */
  function closeOptions() {
    // From the page the picker is at least one step behind; after a picker deep link it's exactly one.
    const pickerBehind = fromPage ? depth >= 2 : depth >= 1;
    if (pickerBehind) navigate(-1);
    else closeAll();
  }

  function charge(payment: CreateOrderRequest["payment"]) {
    if (!validate({ forCharge: true })) return;
    const request = orderRequest(mode, draft, payment);
    createOrder.mutate(quoteId ? { ...request, quoteId } : request, {
      onSuccess: (result) => {
        setDone(result);
        // Charged: this draft is finished, so a refresh can't charge it twice.
        update(() => emptyDraft(mode === "order" ? "charge" : "send"));
      },
      onError: () =>
        requestAnimationFrame(() =>
          document
            .querySelector<HTMLElement>('main [role="alert"]')
            ?.scrollIntoView({ block: "center" }),
        ),
    });
  }

  function onSend(): boolean {
    return validate({ forCharge: false });
  }

  function validate(options: { forCharge: boolean }): boolean {
    const next = validateInvoice(draft, options);
    setErrors(next);
    const valid = Object.keys(next).length === 0;
    // Take the cashier to the first thing to fix.
    if (!valid) {
      requestAnimationFrame(() => {
        const first = next.contact
          ? document.getElementById("qc-phone")
          : document.querySelector<HTMLElement>('main [aria-invalid="true"]');
        first?.focus();
      });
    }
    return valid;
  }

  const clearError = (key: string) =>
    setErrors((e) => (e[key] ? { ...e, [key]: "" } : e));
  const formProps = { draft, update, errors, clearError };
  const hasItems = draft.lines.length > 0;

  const addButtons = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <button
        type="button"
        onClick={() => push((n) => n.set("custom", "new"))}
        className={hasItems ? addOutlined : addFilled}
      >
        <Plus size={hasItems ? 16 : 18} /> Custom item
      </button>
      <button
        type="button"
        onClick={() => push((n) => n.set("pick", "standard"))}
        className={hasItems ? addOutlined : addFilled}
      >
        <Plus size={hasItems ? 16 : 18} /> Standard item
      </button>
    </div>
  );

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full space-y-4">
        <header>
          <h1 className="text-[clamp(1.5rem,1.3rem+0.8vw,2rem)] font-bold text-text">
            {title}
          </h1>
          <p className="mt-2 text-[15px] leading-6 text-text-muted">
            {quoteId ? (
              <>
                From{" "}
                <Link
                  to={`/quotes/${encodeURIComponent(quoteId)}`}
                  className="font-medium text-accent underline-offset-2 lg:hover:underline"
                >
                  {quote
                    ? `quote #${quote.number} for ${quote.customer.name}`
                    : "a quote"}
                </Link>
                . Take a payment to confirm it.
              </>
            ) : (
              subtitle
            )}
          </p>
        </header>

        {quoteId &&
        !done &&
        (quoteQuery.isPending || quoteQuery.error || blocked) ? (
          quoteQuery.isPending ? (
            <div
              className="space-y-3"
              aria-busy="true"
              aria-label="Loading the quote"
            >
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : (
            <section
              role="alert"
              className="rounded bg-surface px-6 py-8 text-center"
            >
              <p className="text-base text-text">
                {blocked ??
                  (quoteQuery.error instanceof ApiError
                    ? quoteQuery.error.message
                    : "Couldn't load the quote. Try again.")}
              </p>
              <Link
                to={
                  quote?.order
                    ? `/orders/${quote.order.id}`
                    : `/quotes/${encodeURIComponent(quoteId)}`
                }
                className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-accent"
              >
                {quote?.order
                  ? `View order #${quote.order.number}`
                  : "Back to the quote"}
              </Link>
            </section>
          )
        ) : null}

        {!quoteId && draft.lastPick ? (
          <BackToPicker
            from={draft.lastPick}
            onClick={() =>
              push((n) => {
                n.set("pick", "standard");
                if (draft.lastPick!.categoryId)
                  n.set("cat", draft.lastPick!.categoryId);
                if (draft.lastPick!.query) n.set("q", draft.lastPick!.query);
              })
            }
          />
        ) : null}

        {quoteId && (!quote || blocked) ? null : hasItems ? (
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[repeat(2,minmax(0,1fr))]">
            <div className="space-y-6">
              <div className="space-y-4">
                <ul
                  aria-label={`${mode === "order" ? "Order" : "Invoice"} items`}
                  className="rounded bg-surface py-1"
                >
                  {/* From a quote: the quoted items as they are (change them with Edit quote). */}
                  {quote?.quote
                    ? quote.quote.items.map((item) => (
                        <OrderItemLine key={item.id} item={item} />
                      ))
                    : draft.lines.map((line) => (
                        <OrderItemLine
                          key={line.id}
                          item={asOrderItem(line)}
                          action={
                            <button
                              type="button"
                              onClick={() =>
                                push((n) => n.set("line", line.id))
                              }
                              aria-label={`Edit ${line.name}`}
                              className={cn(
                                iconButton,
                                "-my-2 text-accent lg:-my-1 lg:text-accent",
                              )}
                            >
                              <Pencil size={16} />
                            </button>
                          }
                        />
                      ))}
                </ul>
                {quoteId ? null : addButtons}
              </div>
              <CustomerSection {...formProps} />
            </div>
            <div className="space-y-6">
              <ShippingSection {...formProps} />
              <PaymentSummary draft={draft} />
              <PaymentTabs
                draft={draft}
                update={update}
                onSend={onSend}
                charge={{
                  amount: draftTotals(draft).total,
                  pending: createOrder.isPending,
                  error: createOrder.error,
                  onCharge: charge,
                }}
              />
            </div>
          </div>
        ) : (
          <>
            <section
              aria-label={`${mode === "order" ? "Order" : "Invoice"} items`}
              className="flex flex-col items-center rounded bg-surface px-6 py-9 text-center"
            >
              <ShoppingBag
                size={36}
                strokeWidth={1.5}
                className="text-text-muted"
                aria-hidden
              />
              <p className="mt-3 text-base font-semibold text-text">
                No items yet!
              </p>
              <p className="mt-1 text-[15px] text-text-muted">
                Click the button below to add items
              </p>
            </section>
            {/* The custom item form isn't designed yet (same as on Edit Order). */}
            {addButtons}
          </>
        )}
      </div>

      {pickerOpen && !itemId ? (
        <ItemPicker
          categoryId={params.get("cat")}
          onCategoryChange={changeCategory}
          onClose={closeAll}
          onPick={pick}
          initialQuery={params.get("q") ?? ""}
        />
      ) : null}
      {pickerOpen && itemId ? (
        <ItemOptions
          key={itemId}
          itemId={itemId}
          onClose={closeOptions}
          onSave={addLine}
        />
      ) : null}
      {params.get("custom") === "new" ? (
        <CustomItemScreen onClose={closeAll} onSave={addLine} />
      ) : null}
      {editLine?.itemId === CUSTOM_ITEM_ID ? (
        <CustomItemScreen
          key={editLine.id}
          line={editLine}
          onClose={closeAll}
          onSave={(changed) => {
            update((d) => ({
              ...d,
              lines: d.lines.map((l) =>
                l.id === editLine.id ? { ...changed, id: l.id } : l,
              ),
            }));
            closeAll();
          }}
          onRemove={() => {
            update((d) => ({
              ...d,
              lines: d.lines.filter((l) => l.id !== editLine.id),
            }));
            closeAll();
          }}
        />
      ) : editLine ? (
        <ItemOptions
          key={editLine.id}
          itemId={editLine.itemId}
          line={editLine}
          onClose={closeAll}
          onSave={(changed) => {
            update((d) => ({
              ...d,
              lines: d.lines.map((l) =>
                l.id === editLine.id ? { ...changed, id: l.id } : l,
              ),
            }));
            closeAll();
          }}
          onRemove={() => {
            update((d) => ({
              ...d,
              lines: d.lines.filter((l) => l.id !== editLine.id),
            }));
            closeAll();
          }}
        />
      ) : null}
      {done ? (
        <QuickChargeDone
          result={done}
          label="Payment complete"
          newLabel={
            quoteId
              ? "View order"
              : mode === "order"
                ? "New order"
                : "New invoice"
          }
          onNewSale={() => {
            if (quoteId)
              return navigate(`/orders/${done.order.id}`, { replace: true });
            setDone(null);
            createOrder.reset();
            navigate(`/create?type=${mode}`, {
              state: { newDraft: `${Date.now()}` },
            });
          }}
        />
      ) : null}
    </Tooltip.Provider>
  );
}
