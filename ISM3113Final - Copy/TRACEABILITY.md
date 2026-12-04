# Scope and Traceability

This prototype combines the Stockroom manager order, invoice, and reporting workflows with the supplied InvenTree inventory, storefront billing, receipts, and customer-request workflows. Both sets of screens use one shared inventory state and the Stockroom visual system.

| Source / requirement | Implemented behavior | Where to verify |
|---|---|---|
| Stockroom: manager access | Manager demo accounts open the order, invoice, and report screens. | Sign in with `admin / admin` or `manager@stockroom.demo / manager123`. |
| InvenTree: storefront access | Storefront demo users can use inventory screens; manager-only navigation and actions are restricted. | Sign in with `store1 / store123`; check inventory and end-of-life review. |
| Inventory search and maintenance | Search the shared catalog by name, ID, or barcode; receive stock; add items; edit details; and review end-of-life items. | Open **Inventory** and exercise its action buttons. |
| Manager stock actions | Managers can remove a quantity from stock and record remove, discount, or outlet actions for end-of-life items. | Sign in as manager; use **Remove stock** or **End-of-life review**. |
| Stockroom: take orders | Managers can place a validated customer order; the selected item's shared inventory quantity is decremented. | **Take orders**; choose an item also visible under **Inventory**. |
| Stockroom: invoices | Each saved order creates a matching invoice with its item and price snapshot. The manager can view and print it. | **Invoices** → **View / print** after creating an order. |
| Stockroom: summary reports | Sales, order count, units sold, available units, and estimated inventory value use the shared local data. | **Summary reports**; change the reporting period after creating orders. |
| InvenTree: storefront billing | Storefront roles create a receipt from in-store stock. Quantity discounts, demo promo codes, and 7.5% tax are calculated and documented as assumptions; payment is recorded but not processed. | Sign in as `store1` or `storemanager`; use **Billing counter**. |
| InvenTree: receipt lookup and adjustments | Storefront staff can find and view receipts, print them, and replace eligible items within 30 days. Only the Store Manager can cancel a receipt and record its simulated refund. | **Receipts**; switch between Storefront Employee and Store Manager roles. |
| InvenTree: customer requests | Storefront staff log requests for unavailable goods; Inventory Managers can mark requests ordered or decline them; storefront roles can fulfill or withdraw requests. | **Customer requests**; switch roles to see the available actions. |
| Unified stock records | Storefront sales and returns adjust storefront stock; warehouse orders/receipts adjust warehouse stock; the combined quantity is shared with Stockroom ordering and reports. | Compare **Billing counter**, **Inventory**, and **Take orders** for a `WH-` item. |
| Browser-based prototype | Responsive HTML, CSS, and JavaScript remain in one standalone page; no backend or build step is required. | Open `index.html` in a browser. |
| Local-only persistence | Inventory changes and orders are stored in this browser and survive refresh; older Stockroom state is enriched with new sample items. | Refresh after a stock/order change in the same browser. |

This map describes the current prototype, not proof of deployment or external evaluation. Authentication is simulated and must not be used to protect real data.
