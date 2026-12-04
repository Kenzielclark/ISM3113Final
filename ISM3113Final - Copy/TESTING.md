# Testing and Limitations

## Validation status

The combined app was exercised in a browser after the three prototype parts were integrated. The added billing and request flows, receipt and request dialogs, role changes, stock synchronization, mobile billing layout, and local-storage persistence were checked alongside the earlier Stockroom inventory, order, invoice, and report checks. Printing, other browsers, deployment, and team acceptance testing have not been verified.

## Manual test checklist

| Check | Expected result | Result |
|---|---|---|
| Sign in as manager (`admin / admin`, `manager@stockroom.demo / manager123`) | Manager navigation and workflows open. | Passed in browser |
| Sign in as storefront (`store1 / store123`) | Inventory, billing, receipts, and customer requests are available; manager-only actions are restricted. | Passed in browser |
| Search, receive stock, then create an order | Receipt and order change the same item's available quantity. | Passed in browser |
| Add a new item, order it, and remove stock | Item creation, ordering, and stock removal complete without leaving the unified workflow. | Passed in browser |
| Review invoices and summary reports | A saved order creates an invoice and appears in summary metrics. | Passed in browser |
| Refresh after a saved order | Updated inventory quantity remains in local browser storage. | Passed in browser |
| Review end-of-life alerts as storefront staff | Alerts display without manager action controls. | Passed in browser |
| Use the page at 375 px viewport width | No horizontal page overflow. | Passed in browser |
| Migrate existing Stockroom data | Existing quantity and order are retained; added sample items appear. | Passed in browser |
| Exercise duplicate IDs, expired-stock receipt, and over-stock orders | Invalid changes are rejected with useful feedback. | Passed in browser |
| View an invoice | Invoice number, customer, and ordered item match the saved order. | Passed in browser |
| Edit an existing item and apply a manager end-of-life action | Details update; discount updates the shared unit price. | Passed in browser |
| Generate a storefront receipt with promo and payment method | Receipt records the sale, quantity discount, simulated tax, and selected payment method. | Passed in browser |
| Generate a receipt with an empty sale | The sale is rejected with a clear validation message. | Passed in browser |
| Generate a receipt without selecting a payment method | The sale is rejected and prompts for a payment method. | Passed in browser |
| Cancel a receipt as Store Manager | Cancellation is role-gated, records a refund, and restores storefront stock; restored quantity remains after refresh. | Passed in browser |
| Replace an item on a recent receipt | Replacement is limited to the configured 30-day window and updates the receipt and both affected stock counts. | Passed in browser |
| Log a customer request as storefront staff | Request appears in the shared request log; Inventory Manager can see ordering actions. | Passed in browser |
| Follow billing counter / receipts navigation links | In-app links route to the matching registered storefront page. | Passed in browser |
| Reset after temporary browser tests | Sample Stockroom and storefront data return without the test receipt/request. | Passed in browser |
| Exercise storefront billing at 375 px viewport width | No horizontal page overflow. | Passed in browser |
| Open the browser print dialog | Print dialog is available and output is correct. | Not verified |

Temporary test changes were removed from the browser after the checks so the demo starts with sample inventory and no prior orders.

## Known limitations

- Manager and storefront roles, passwords, and permissions are simulated in client-side code; they do not provide real security.
- All product, stock, and order data stays in one browser. There is no shared database, server-side authorization, backup, or cross-device synchronization.
- Tax, payment, refunds, replacements, and supplier ordering are simulated; no money is processed and no supplier is contacted.
- Customer email is optional and displayed on the invoice only; no message is sent.
- GitHub Pages publication and live-link verification remain outstanding.
