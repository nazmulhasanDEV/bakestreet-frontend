# The Bakery House — frontend

One app with two areas, chosen by the address (`src/main.tsx`):

| Address | Who | Code |
|---|---|---|
| `/` and everything outside `/admin` | customers, no login | `src/customer/` ([its notes](docs/customer-site.md)) |
| `/admin/…` | staff (owner, manager, staff), behind the login | the rest of `src/` |

```bash
yarn install
npm run dev     # http://localhost:5173 (customer site) · http://localhost:5173/admin (staff)
```

- Each area loads only its own code, styles and mocks; customers never download the admin.
- Styles are separate on purpose (`src/index.css`, `src/customer/index.css`): other colours and breakpoints under the same names. Don't import components from one area into the other; share plain helpers instead (`src/services/http.ts`, `src/lib/cn.ts`).
- Admin links are written without `/admin` (the router adds it). To go from one area to the other use a normal `<a href>`, not a router link.
- Old admin addresses (`/orders`, `/quotes`…) forward to `/admin/…` (`src/lib/areas.ts`). `/login` is the customers' sign-in; staff use `/admin/login`.
- The server must answer every page address with `index.html`, in production too.

## Notes for backend development

- [Order display rules](docs/order-display-rules.md): how walk-ins, to-go, completed, no-photo and needs-reprint orders look, and the data the orders API must send for each.
- [Catalog item page variants](docs/catalog-item-variants.md): the different item screens behind "+ Standard item", what the catalog API must return for each, and open questions.
