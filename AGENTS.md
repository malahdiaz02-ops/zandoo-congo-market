<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Security architecture

- Roles live only in `public.user_roles` (enum `app_role`); RLS checks go through `public.is_admin()` / `has_role()`. Never trust `profiles.is_admin` (legacy column, kept to avoid data loss) — it was user-writable.
- Seller approval happens only through the `approve_seller_application` / `reject_seller_application` RPCs (admin-checked, atomic: application + store activation + vendeur role). Do not add direct UPDATE grants on `seller_applications.status`, `stores.is_active` or `profiles.is_admin`.
- `stores.is_active` and product publishing are guarded by BEFORE triggers (`guard_store_activation`, `guard_product_publish`) so the rules hold even if RLS policies are later loosened.
- Signup creates the profile + `client` role via the `on_auth_user_created` trigger; the app must not insert roles itself.
- Product photos live in the private `product-images` bucket (public buckets are blocked by workspace policy); `products.image_url` stores the object path. Public pages use `/api/public/product-image/$id`, which checks the product and shop are active on every uncached request; sellers use signed URLs only for their own `<user_id>/` folder. Storage policies allow approved sellers to upload and read only that folder. Why: hiding, deleting or suspending a product must revoke public photo access without exposing storage paths or listings.
- Public catalog reads go through `listPublishedProducts` (server function, publishable key, RLS as anon) so the home page renders server-side; signed-in seller/admin pages live under `_authenticated` (client-only) and query Supabase directly from the browser under RLS.
- Contacts, orders and Premium are written only through SECURITY DEFINER RPCs (`log_contact`, `place_order`, `advance_order_status`, `activate_premium`) that check the caller; `contacts`/`orders` have SELECT-only grants and `guard_store_activation` blocks non-admin edits of `trial_ends_at`/`premium_until`. Why: buyers, sellers and admins must not be able to forge contacts, skip order statuses or grant themselves Premium.
- The WhatsApp button opens a blank tab on click, awaits `log_contact`, then navigates it to wa.me. Why: the contact must be recorded before WhatsApp opens without the phone blocking the popup.
- Catalog search (name, description, shop name, commune, category keywords) runs inside `listPublishedProducts` with PostgREST `or` filters, then ranks in JS via `src/lib/search.ts`. Why: no extra DB function needed and ranking stays unit-tested.
- The photo scanner never uploads the photo: the buyer picks a category/keywords and results come from the same catalog search (`photo=1`). Why: v1 without AI, and buyer photos stay private.

- Password recovery is public at `/reset-password`; only a recovery hash or PASSWORD_RECOVERY event in the single AuthProvider subscriber enables its form, followed by getUser validation. Why: an ordinary signed-in session is not a recovery authorization.
- Settings stay under the authenticated layout and write only owner profile fields or store commune through RLS; signed-in password changes pass current_password to Supabase Auth. Why: preserve role, approval and Premium protections without extra schema or auth listeners.
- New-password forms share validation from `src/lib/passwords.ts`; login keeps its existing validation. Why: keep signup, recovery and settings consistent without locking out existing accounts.
- Keyboard-sensitive dialogs opt into shared visual-viewport sizing in DialogContent; fields scroll separately from non-shrinking submit areas. Why: keep recovery and ordering usable without covering fields when a mobile keyboard reduces the visible screen.
- Favorites use one owner-only table and a shared user-keyed, paginated browser query under RLS; /favoris uses the existing authenticated layout and published product image endpoint. Why: keep hearts and the private list consistent without exposing another account or hidden products, and never grant UPDATE to handle duplicates.
- Public boutiques use anon reads scoped to an active shop and paginate its active products; name--UUID links avoid duplicate-name collisions, with bare-name aliases only when unique. Why: isolate sellers without changing RLS.
- Store covers reuse owner-only storage under owner/covers/storeId and an uncached active-shop image endpoint; never overwrite or delete existing objects. Why: reuse existing upload protections without exposing other photos.
- Store addresses are persisted only with explicit public consent and physical seller type; withdrawing consent clears only the new address field after confirmation. Why: active store rows are already public under existing RLS.
