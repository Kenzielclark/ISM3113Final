# Stockroom Inventory Management Demo

A browser-based prototype combining the Stockroom order, invoice, and reporting workflows with InvenTree inventory management and storefront billing. Open `index.html` in a desktop or mobile browser; there is no build step or backend.

**[Open the live prototype](https://kenzielclark.github.io/ISM3113Final/)**

## Demo logins

- Manager: `admin` / `admin` or `manager@stockroom.demo` / `manager123`
- Storefront employee: `store1` / `store123`
- Store Manager: `storemanager` / `store123`

Login and role checks are simulated in client-side JavaScript, not production authentication. Do not enter real credentials or sensitive customer information.

## Included workflows

- **Inventory:** search by item name, ID, or barcode; receive stock; add and edit items; and review end-of-life alerts. Managers can add new items, remove stock, and apply end-of-life actions. Storefront employees can receive stock and edit non-price details, but cannot add new items, see prices, remove stock, or access manager order/report pages.
- **Take orders:** managers can create an order for an in-stock item. The app checks availability, reduces the shared inventory quantity, and creates a matching invoice.
- **Invoices:** managers can view and print invoices in the browser. The prototype does not send email or collect payment.
- **Summary reports:** managers can review sales, order count, units sold, and current inventory quantity and estimated value for all time, the last 30 days, or the last 7 days.
- **Billing counter and receipts:** storefront employees can build a sale with quantity discounts, demo promo codes, and simulated 7.5% tax; select a recorded payment method; and generate, search, view, or print receipts. Store Managers can cancel receipts; storefront roles can process eligible replacements within 30 days.
- **Customer requests:** storefront staff can log requests for unavailable items. Inventory managers can mark requests ordered or decline them, and storefront staff can mark ordered requests fulfilled or withdraw open ones.

The shared catalog includes the sample Stockroom and InvenTree products. Warehouse orders and storefront sales update the same inventory record while maintaining separate warehouse and storefront quantities. Changes are stored in this browser's local storage; there is no server synchronization or cross-device sharing. Existing Stockroom demo data is retained when the added sample items are loaded.

Tax, discounts, refunds, replacements, and supplier ordering are simulated demo workflows; no payment is processed and no supplier is contacted. Email delivery and shared multi-user storage are not implemented. See [TRACEABILITY.md](./TRACEABILITY.md), [PROTOTYPE_DECISIONS.md](./PROTOTYPE_DECISIONS.md), [GENAI_LOG.md](./GENAI_LOG.md), [TESTING.md](./TESTING.md), and [TEAM_WALKTHROUGH.md](./TEAM_WALKTHROUGH.md) for project evidence and limitations. Deployment and team-specific evidence must be completed by the group; this workspace does not claim that the site has been published.
