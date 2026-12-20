# Catalog item page variants — backend notes

Picking a **Standard item** on Send Invoice (`/create`) opens an item screen whose layout depends entirely on the item's data.
The real BakeStreet app has (so far) **6 variants** of that screen. The backend's catalog API must be able to describe all of them.

Every variant comes from one shape: `CatalogItem` in [`src/types/catalog.ts`](../src/types/catalog.ts).
The mock reference items live in [`src/mocks/data/catalog.ts`](../src/mocks/data/catalog.ts) (`SPECIALS`, each marked `PAGE VARIANT n`).
Open any of them in the app: **Create → Invoice → + Standard item → search the item name**.

> When a new screenshot shows a different item screen, add a variant here, a marked reference item in the mock data,
> **and** a rule in `itemVariant()` ([`src/lib/itemVariants.ts`](../src/lib/itemVariants.ts)).

### Seeing them in the app

In development every item tile in the picker, and the item screen title, carries a blue **V1–V6** badge with the
variant number (hover it for a one-line summary). The number is worked out from the item's data by `itemVariant()`,
so every item is badged, not only the reference ones. Category tiles show every variant found among their items
(e.g. Graduation: **V5 V6**), from the mock-only `GET /api/dev/catalog-variants` — not part of the real API. Turn it off with **Show page variants** in the dev panel; it is
never rendered in a production build. Work through the variants in order: V1 is the simplest.

## The variants

| # | Reference item (mock id) | What's different about the screen | Driven by |
|---|---|---|---|
| 1 | **Donuts** (`itm_breakfast_2`) | No screen at all — added straight to the invoice | one group, one choice, `allowCustom: false`, no `noteFields`, no `photoField` (see `needsOptions()`) |
| 2 | **Croissant** (`itm_breakfast_1`) | One "Select Size" panel with many choices + CUSTOM | one `base` group, `allowCustom: true` |
| 3 | **Quiche** (`itm_savory_1`) | Size **and** Flavor; Flavor adds to the price (Lorraine +$2.25); only upcharges show a price | a `base` group + an `addon` group with `price` > 0 on some choices |
| 4 | **Beautiful Bouquet Cake** (`itm_speciality-cakes_1`) | OPTIONS / NOTES tabs; Filling & Icing preselected ("✓ FILLING \| Chocolate Buttercream"); Settings collapsed; bottom button CONTINUE → SAVE | `noteFields`, `defaultChoiceId` on groups, 4+ groups |
| 5 | **Edible Image Graduation Cake** (`itm_graduation_1`) | Small print under size names; "Edible Image" photo section → photo library, upload (files / camera), gallery | `description` on choices, `photoField` |
| 6 | **Graduation Cake** (`itm_graduation_2`) | OPTIONS / NOTES tabs but nothing preselected; long size names that carry the details; "No Filling" as a normal choice | `noteFields`, every `defaultChoiceId: null` |

How `itemVariant()` decides, first match wins: no screen needed → **1**; has `photoField` → **5**; has `noteFields` → **4** if any
group has a default, else **6**; has an `addon` group → **3**; otherwise **2**. The generated catalog items fall into these
too (e.g. cupcakes → 2, layer cakes → 6); see `SIZE_SETS`, `FLAVOR_CATEGORIES`, `NOTE_CATEGORIES`.

## What the API must return per item

```ts
CatalogItem {
  id, categoryId, name, imageUrl,
  price,                 // lowest possible total ("from" price)
  taxable,               // catalog tax setting; a cart line may override it
  optionGroups: [{
    id, name,            // "Size", "Flavor", "Filling", "Icing"… shown as "Select {name}"
    kind,                // 'base' = choice sets the price (exactly one per item, listed first)
                         // 'addon' = choice adds to it (0 = no extra)
    allowCustom,         // shows "CUSTOM · Enter {name}" (cashier types name + price)
    defaultChoiceId,     // preselected choice or null
    choices: [{ id, name, price, description?,
                bySize?,          // add-ons: { [size choice id]: { price } | { allow: false } }: another price, or not offered
                layers? }],       // sizes: { mode: 'layer' | 'half', flavors, fillings }
    layered?,            // 'flavor' | 'filling': asked once per layer with sizes that have `layers`
  }],
  noteFields: ('specialRequest' | 'inscription')[],   // [] = no NOTES tab
  photoField: { label, hint, maxPhotos, required } | null,
}
```

Rules the frontend relies on:

- One choice is **required from every group**; Save / ✓ / CONTINUE stay disabled until each group is answered (and the photo, when `required`).
- Line price = `base` choice price + every `addon` choice price **with that size** (`bySize` wins over `price` / `percent`; see `src/lib/optionPricing.ts`).
- **Premium flavors, fillings and icings** follow the bakery's price tables (client PDFs, Dec 2026): a single takes 1 flavor and no filling, a double 2 flavors + 1 filling, a triple 3 + 2, each premium one charged; tiered cakes pick once. `bySize`, `layers` and `layered` come from those tables: `backend.app/app/modules/catalog/premiums.py` (rules explained there), mock copy `src/mocks/premiums.ts`.
- A double's two flavors are sent as two `options` entries with the same `groupId`, in layer order.
- **CUSTOM** opens an "Add Custom {group}" dialog: a name plus an optional surcharge ("Add Surcharge" → Amount). No surcharge = $0, for every group — even a custom Size. The custom value then replaces the CUSTOM tile. Reference: **Carrot Cake (Contains Nuts)** in Cakes.
- A group with `required: false` (made with **Add Field** → "Field is Required" off) can be skipped; it is shown as "Select X (optional)" with a Clear link, is never preselected, and is simply missing from the order line. `multiple: true` is stored but the item screen still takes one choice.
- **Catalog → Add Item → Fields** creates: selection fields → `addon` option groups; a Photo field → `photoField`; Inscription / Notes text fields → `noteFields` (Notes = `specialRequest`). See `NewItemField` in `src/types/catalog.ts`.
- `needsOptions(item)` decides between "add straight away" (variant 1) and "open the screen".

## Endpoints the screens call

| Method | Path | Used for |
|---|---|---|
| GET | `/api/catalog/categories?q=` | category tiles + search |
| GET | `/api/catalog/items?categoryId=&q=` | items in a category / search (max 60, alphabetical, word-prefix match) |
| GET | `/api/catalog/item-types` | Item Type list on **+ Custom item** |
| GET | `/api/catalog/items/:id` | the item screen (404 when the item is gone) |
| GET | `/api/photos?tag=&cursor=` | photo library, 24 per page, exact tag match |
| GET | `/api/photos/tags` | "Filter by Tag" list |
| POST | `/api/photos` | upload (JSON with a data URL today; a real backend will probably want multipart) |
| POST | `/api/orders` | **Charge Now**: creates the order from the cart lines and takes payment (types in `src/types/itemizedOrders.ts`). The server reprices every line from the catalog and ignores the browser's totals. Card: only brand / last 4 / expiry are sent; the real backend must use the processor's hosted fields. |

Mock handlers: `src/mocks/handlers/catalog.ts`, `src/mocks/handlers/photos.ts`, `src/mocks/handlers/itemizedOrders.ts`.

## What gets saved on the invoice line

`InvoiceLine` in [`src/components/invoice/draft.ts`](../src/components/invoice/draft.ts): `itemId`, `quantity`, `taxable`,
`options[]` (group + choice id, or `choiceId: null` with name/price for CUSTOM), `notes { specialRequest, inscription }`,
`photos[]` (library photo ids). Custom choices are **not** catalog ids, so the order API must accept free-text name + price.
**+ Custom item** lines use `itemId: "custom"` with `custom: { name, price }` (the item type, typed or picked, and the hand-entered price), no option groups, optional photos.

## Still unconfirmed (ask the client before building)

- **Photos per cake:** one or several? The screenshots disagree; the mock allows up to 10.
- **Product photo in the gallery:** the real app shows "remove" under it; the mock only lets attached photos be removed.
- **Is the edible-image photo required** before saving? The mock says yes.
- **When Settings starts collapsed:** now "items with a Notes tab", which fits every screenshot so far (one Edible Image screenshot shows it open, probably expanded by hand).
- **Graduation Cake** screenshot is cut off after Select Filling — there may be more groups below.
- **Charge a Deposit** is shown greyed out (as in the real app); the API rejects `paymentType: 'deposit'` until it's specified.
- Not built yet anywhere: Send Invoice / Save Draft, Discount, Sales Tax editing, and the size/flavor variants that the Add Custom Item helper text says appear after picking an Item Type (no screenshot yet).
