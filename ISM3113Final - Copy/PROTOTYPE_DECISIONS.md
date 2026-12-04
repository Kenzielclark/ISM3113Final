# Prototype Decision Record

## Scope decisions

- Combine Stockroom's order, invoice, and reporting flows with InvenTree's inventory, storefront billing, receipts, and customer-request workflows in one Stockroom-branded interface.
- Use one shared local inventory. Warehouse operations and Stockroom orders update warehouse stock; storefront sales, cancellations, and replacements update storefront stock. The combined quantity remains visible to Stockroom ordering and reporting.
- Preserve the Stockroom Inventory Manager login and add Storefront Employee and Store Manager demo roles. Storefront users can access inventory, billing, receipts, and customer requests, but not manager order, invoice, report, or item-creation screens. Role checks remain simulated.
- Retain the Stockroom sample catalog and merge the 14-product InvenTree sample catalog. Persist inventory, orders, invoices, receipts, customer requests, and activity in browser local storage while preserving existing Stockroom data.
- Use the supplied billing assumptions: 7.5% simulated sales tax, quantity discounts, demo promo codes, a 30-day replacement window, and manager-only receipt cancellation. Payment and supplier actions are recorded as simulations; no transaction or supplier contact occurs.
- Keep authentication and role checks simulated in the browser. This demonstrates navigation and workflow differences but is not production authentication or authorization.
- Store inventory, orders, and invoices in browser local storage. There is no server synchronization or cross-device sharing.
- Do not implement real payment processing, email delivery, server-side authorization, or shared multi-user storage.

## Inputs and remaining team decisions

The Chapter 3 case and assignment informed the Stockroom workflows. The supplied InvenTree prototype informed inventory fields, stock operations, storefront billing, receipt actions, customer requests, and role behavior. Tax rates, discount rules, and replacement conditions are team assumptions, not externally verified requirements. The group should compare this combined prototype against any additional interview or assignment materials and replace sample data with group-approved presentation data where appropriate.

The demo credentials are intentionally visible and fixed in the client code. They are for demonstration only and must not be used to protect real data.
