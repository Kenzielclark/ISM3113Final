# Team Walkthrough Outline

Use this outline for the group's recorded or live walkthrough. Add the actual repository and published-site links after setup; do not claim a deployment until it has been checked.

1. **Introduce the unified prototype.** Explain that Stockroom orders, invoices, and reports share catalog stock with InvenTree inventory, storefront billing, receipts, and customer requests.
2. **Show all three demo roles.** Sign in as Inventory Manager (`admin / admin`), Storefront Employee (`store1 / store123`), and Store Manager (`storemanager / store123`). Explain that logins and role checks are simulated.
3. **Manage shared inventory.** Search a `WH-` item, receive stock as warehouse manager, and show the separate warehouse/storefront counts and combined quantity.
4. **Place a warehouse order and view the invoice.** As Inventory Manager, create an order for an in-stock item, then open its invoice and demonstrate the browser print action.
5. **Complete a storefront sale.** Add an in-stock item, apply an eligible demo promo code, select a recorded payment method, and show the receipt's discount and simulated tax.
6. **Review receipt actions.** Search for the receipt, view it, demonstrate a recent replacement, and show that cancellation is available only as Store Manager.
7. **Route a customer request.** As a storefront role, log an unavailable item; switch to Inventory Manager to mark it ordered or decline it.
8. **Review reports and end-of-life stock.** Show that warehouse orders, storefront sales, and inventory use the shared product records.
9. **Describe validation and limitations.** Demonstrate rejected invalid input and disclose local-only storage, simulated roles/payment/tax/supplier actions, and any tests not performed.

## Team completion fields

- Team members and contributions: **To be completed by the group**
- Repository URL: **Not provided**
- Published application URL: **Not published / not verified**
- Final test evidence: **To be completed after running the checklist in `TESTING.md`**
