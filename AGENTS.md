<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Book ordering availability is stored separately from price in the books table and shared across catalog, details, cart and order validation, so upcoming titles cannot be purchased accidentally.
- New-book announcements use the live catalog and session-scoped dismissal, so they stop appearing when the book becomes orderable or hidden.
- Restore and validate the cart before enabling localStorage writes; this prevents the initial empty SSR state from overwriting saved purchases.
- Share checkout validation and payment formatting between the browser and order function, and return a catalog-verified payment summary after Telegram delivery; this keeps the displayed amount and notification consistent.
- Generate payment QR images locally from the same NBU link used by the payment button; this avoids disclosing order details to third-party QR services.
- Public catalog reads exclude hidden books; authenticated administrators retain full reads so unpublished books remain editable.
- Private book photos are served only after matching a visible catalog cover or gallery; administrators use temporary signed previews so drafts and unreferenced uploads stay private.
- External deployments without private storage credentials relay catalog-authorized photos through the fixed published image endpoint; a relay marker prevents loops and credentials are never forwarded.
