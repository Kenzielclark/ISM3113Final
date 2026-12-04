"use strict";

/*
 * billing.js — Part 1: Storefront billing counter
 *
 * Case use cases covered (UML Diagramming, Ch. 3 — Inventree):
 *   UC10 Customer Request       -> "Customer requests" page
 *   UC11 Receipt Generation     -> "Billing counter" page
 *   UC12 Discount & Tax         -> totals on the billing counter
 *   UC13 Cancel Receipt         -> "Receipts" page (store manager)
 *   UC14 Replace Item           -> "Receipts" page
 *
 * Interview requirements reflected: FR-02 / SR-02 (separate storefront and
 * warehouse access), FR-07 (storefront sees "being phased out" notice only),
 * BR-01 (storefront cannot order from distributors; customer requests go to
 * the inventory manager), DR-02 (sales counts updated by every sale).
 */
(() => {
  const { money, esc, uid, nowISO, daysAgoISO, fmtDate, fmtDateTime, daysSince, todayISODate } = App.util;
  const icon = App.icon;

  /* ---------- Business rules ----------
   * The case says discount and tax are based on the quantity bought but gives
   * no rates. These values are team assumptions and are shown on screen.
   */
  const RULES = {
    TAX_RATE: 0.075,
    QTY_DISCOUNTS: [
      { minQty: 10, rate: 0.10 },
      { minQty: 5, rate: 0.05 }
    ],
    PROMO_CODES: {
      STORE10: { type: "percent", value: 0.10, minSubtotalCents: 5000, label: "10% off when the subtotal is $50.00 or more" },
      WELCOME5: { type: "amount", value: 500, minSubtotalCents: 2500, label: "$5.00 off when the subtotal is $25.00 or more" }
    },
    REPLACE_WINDOW_DAYS: 30,
    MAX_REQUEST_QTY: 500
  };
  const STORE_ROLES = ["store-employee", "store-manager"];
  const ALL_ROLES = ["store-employee", "store-manager", "inventory-manager"];
  const PAYMENT_METHODS = ["Cash", "Credit/debit card"];
  const REPLACE_REASONS = ["Defective or damaged", "Wrong item", "Customer preference"];

  const isStoreRole = () => STORE_ROLES.includes(App.role);
  const isStoreManager = () => App.role === "store-manager";
  const isInventoryManager = () => App.role === "inventory-manager";
  const product = (id) => App.data.product(id);

  /* ---------- Calculations (UC12 Discount & Tax) ---------- */
  function qtyDiscountRate(qty) {
    const rule = RULES.QTY_DISCOUNTS.find((r) => qty >= r.minQty);
    return rule ? rule.rate : 0;
  }

  // lines: [{ priceCents, qty, ... }]  ->  totals in cents
  function calcTotals(lines, promoCode) {
    let subtotal = 0;
    let qtyDiscount = 0;
    const detailed = lines.map((line) => {
      const gross = line.priceCents * line.qty;
      const rate = qtyDiscountRate(line.qty);
      const discount = Math.round(gross * rate);
      subtotal += gross;
      qtyDiscount += discount;
      return { ...line, grossCents: gross, discountRate: rate, discountCents: discount, netCents: gross - discount };
    });
    const afterQty = subtotal - qtyDiscount;
    let promoDiscount = 0;
    let promoError = "";
    if (promoCode) {
      const promo = RULES.PROMO_CODES[promoCode];
      if (!promo) {
        promoError = `Promo code "${promoCode}" is not valid.`;
      } else if (afterQty < promo.minSubtotalCents) {
        promoError = `${promoCode} needs a subtotal of ${money(promo.minSubtotalCents)} or more after quantity discounts.`;
      } else {
        promoDiscount = promo.type === "percent" ? Math.round(afterQty * promo.value) : Math.min(promo.value, afterQty);
      }
    }
    const taxable = afterQty - promoDiscount;
    const tax = Math.round(taxable * RULES.TAX_RATE);
    return { lines: detailed, subtotalCents: subtotal, qtyDiscountCents: qtyDiscount, promoCode: promoError ? "" : promoCode || "", promoDiscountCents: promoDiscount, promoError, taxableCents: taxable, taxCents: tax, totalCents: taxable + tax };
  }

  /* ---------- Sample data ---------- */
  App.registerSeed("billing", () => {
    const snap = (id, sku, name, priceCents, qty) => ({ productId: id, sku, name, priceCents, qty });
    const makeReceipt = (number, daysAgo, hour, customer, payment, lines, promo, extra = {}) => {
      const t = calcTotals(lines, promo);
      return {
        id: uid("rcpt"), number, createdAt: daysAgoISO(daysAgo, hour, 15), cashier: "Storefront Employee",
        customerName: customer, paymentMethod: payment,
        originalLines: t.lines, lines: lines.map((l) => ({ ...l })),
        totals: { subtotalCents: t.subtotalCents, qtyDiscountCents: t.qtyDiscountCents, promoCode: t.promoCode, promoDiscountCents: t.promoDiscountCents, taxableCents: t.taxableCents, taxCents: t.taxCents, totalCents: t.totalCents, taxRate: RULES.TAX_RATE },
        status: "completed", cancel: null, adjustments: [], ...extra
      };
    };
    return {
      receipts: [
        makeReceipt("R-10041", 38, 11, "Walk-in customer", "Cash", [snap("p-1004", "WH-1004", "Packing Tape — Clear", 475, 2), snap("p-1008", "WH-1008", "Inventory Count Sheet Pad", 725, 1)], ""),
        makeReceipt("R-10042", 6, 14, "Dana Reyes", "Credit/debit card", [snap("p-1004", "WH-1004", "Packing Tape — Clear", 475, 12), snap("p-1005", "WH-1005", "Protective Shipping Mailer", 1240, 5)], ""),
        makeReceipt("R-10043", 3, 16, "Walk-in customer", "Cash", [snap("p-1009", "WH-1009", "Ergonomic Wireless Mouse", 3295, 1)], "", {
          status: "cancelled",
          cancel: { at: daysAgoISO(3, 16, 32), by: "Store Manager", reason: "Customer changed their mind before leaving the counter.", refundCents: 3542 }
        }),
        makeReceipt("R-10044", 1, 12, "Marcus Hill", "Credit/debit card", [snap("p-1006", "WH-1006", "USB-C Docking Station", 12999, 1), snap("p-1002", "WH-1002", "Thermal Receipt Paper", 1899, 3)], "STORE10"),
        makeReceipt("R-10045", 0, 9, "Walk-in customer", "Credit/debit card", [snap("p-1001", "WH-1001", "Wireless Barcode Scanner", 8950, 1)], "")
      ],
      nextReceiptNumber: 10046,
      customerRequests: [
        {
          id: "CR-2001", createdAt: daysAgoISO(2, 13, 5), customerName: "Alicia Moreno", contact: "", productId: null,
          itemDescription: "Thermal transfer ribbon, 110 mm × 300 m", qty: 4, neededBy: daysAgoISO(-7).slice(0, 10), notes: "Uses it with a Zebra desktop printer.",
          status: "open", history: [{ at: daysAgoISO(2, 13, 5), status: "open", by: "Storefront Employee", note: "Logged at the storefront and sent to the inventory manager." }]
        },
        {
          id: "CR-2002", createdAt: daysAgoISO(5, 10, 40), customerName: "Tom Becker", contact: "", productId: null,
          itemDescription: "Stretch wrap film, 18 in roll", qty: 10, neededBy: "", notes: "",
          status: "ordered", history: [
            { at: daysAgoISO(5, 10, 40), status: "open", by: "Store Manager", note: "Logged at the storefront and sent to the inventory manager." },
            { at: daysAgoISO(4, 9, 10), status: "ordered", by: "Inventory Manager (Warehouse)", note: "Added to next Evergreen Packaging order (simulated)." }
          ]
        },
        {
          id: "CR-2003", createdAt: daysAgoISO(9, 15, 0), customerName: "Priya Shah", contact: "", productId: "p-1014",
          itemDescription: "Desktop Label Roll — 2024 series", qty: 6, neededBy: "", notes: "",
          status: "declined", history: [
            { at: daysAgoISO(9, 15, 0), status: "open", by: "Storefront Employee", note: "Logged at the storefront and sent to the inventory manager." },
            { at: daysAgoISO(8, 11, 0), status: "declined", by: "Inventory Manager (Warehouse)", note: "Product discontinued; suggested the current label roll instead." }
          ]
        }
      ],
      nextCustomerRequestNumber: 2004
    };
  });

  /* ---------- Shared display helpers ---------- */
  function availability(p) {
    if (p.lifecycle === "discontinued") return { label: "No longer carried", tone: "danger", sellable: false };
    if (p.storefrontStock <= 0) return { label: "Out of stock in store", tone: "neutral", sellable: false };
    if (p.lifecycle === "ending") return { label: "Being phased out", tone: "warning", sellable: true };
    if (p.storefrontStock <= 3) return { label: `Only ${p.storefrontStock} left`, tone: "warning", sellable: true };
    return { label: "In stock", tone: "", sellable: true };
  }
  const badge = (label, tone = "") => `<span class="status-badge ${tone}">${esc(label)}</span>`;
  const receiptStatusBadge = (r) => r.status === "cancelled" ? badge("Cancelled", "danger") : r.adjustments.length ? badge("Completed · item replaced", "info") : badge("Completed");
  const requestStatus = {
    open: ["Open · with inventory manager", "warning"],
    ordered: ["Ordered from supplier", "info"],
    fulfilled: ["Fulfilled", ""],
    declined: ["Declined", "danger"],
    withdrawn: ["Withdrawn", "neutral"]
  };
  const requestBadge = (s) => badge(...(requestStatus[s] || [s, "neutral"]));
  const adjustmentTotal = (r) => r.adjustments.reduce((sum, a) => sum + a.totalCents, 0);
  const netTotal = (r) => r.totals.totalCents + adjustmentTotal(r);
  const itemCount = (lines) => lines.reduce((sum, l) => sum + l.qty, 0);

  function showFieldErrors(form, errors) {
    form.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
    form.querySelectorAll("[data-error-for]").forEach((el) => { el.textContent = ""; });
    Object.entries(errors).forEach(([name, message]) => {
      const input = form.querySelector(`[name="${name}"]`);
      const slot = form.querySelector(`[data-error-for="${name}"]`);
      if (input) { input.classList.add("is-invalid"); input.setAttribute("aria-invalid", "true"); }
      if (slot) slot.textContent = message;
    });
    const summary = form.querySelector(".form-error-summary");
    if (summary) summary.textContent = Object.keys(errors).length ? `Please fix ${Object.keys(errors).length === 1 ? "the highlighted field" : `${Object.keys(errors).length} highlighted fields`} before continuing.` : "";
    const first = form.querySelector(".is-invalid");
    if (first) first.focus();
  }

  /* =====================================================================
   * PAGE 1 — Billing counter (UC11 Receipt Generation, UC12 Discount & Tax)
   * ===================================================================== */
  const sale = { lines: [], promoCode: "", promoMessage: "", customerName: "", paymentMethod: "", search: "", category: "all", lineErrors: {}, lineRaw: {}, formError: "" };

  function resetSale() {
    Object.assign(sale, { lines: [], promoCode: "", promoMessage: "", customerName: "", paymentMethod: "", lineErrors: {}, lineRaw: {}, formError: "" });
  }

  function renderBilling(container, actions) {
    actions.innerHTML = `<a class="secondary-button" href="#receipts">${icon("receipt")}View receipts</a>`;
    const categories = [...new Set(App.state.products.map((p) => p.category))].sort();
    container.innerHTML = `
      <div class="billing-layout">
        <section class="panel" aria-labelledby="find-items-title">
          <div class="panel-header"><div><h2 id="find-items-title">Find items</h2><p>Search store stock by product name or SKU, then add items to the sale.</p></div></div>
          <div class="toolbar">
            <label class="search-input">${icon("search")}<span class="visually-hidden">Search products</span>
              <input id="billing-search" type="search" placeholder="Search name or SKU (e.g. tape, WH-1006)" value="${esc(sale.search)}" autocomplete="off">
            </label>
            <label class="visually-hidden" for="billing-category">Category</label>
            <select id="billing-category" class="filter-select">
              <option value="all">All categories</option>
              ${categories.map((c) => `<option value="${esc(c)}"${sale.category === c ? " selected" : ""}>${esc(c)}</option>`).join("")}
            </select>
          </div>
          <div id="billing-products" aria-live="polite"></div>
        </section>
        <section class="panel sale-panel" aria-labelledby="sale-title">
          <div class="panel-header"><div><h2 id="sale-title">Current sale</h2><p>Discounts and sales tax are calculated automatically.</p></div></div>
          <div id="billing-cart"></div>
        </section>
      </div>
      <p class="assumption-note"><strong>Team assumptions (not specified in the case or interview):</strong>
        quantity discount of 5% on 5–9 units and 10% on 10 or more units of the same item; one promo code per sale
        (demo codes: <code>STORE10</code> — ${esc(RULES.PROMO_CODES.STORE10.label)}; <code>WELCOME5</code> — ${esc(RULES.PROMO_CODES.WELCOME5.label)});
        sales tax of ${(RULES.TAX_RATE * 100).toFixed(1)}% applied after discounts. Payment is recorded only; no card or cash transaction is processed.</p>`;

    const search = container.querySelector("#billing-search");
    search.addEventListener("input", () => { sale.search = search.value; renderProductList(); });
    search.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const matches = filteredProducts();
      if (matches.length !== 1) {
        App.notify("Search must match exactly one product.", "info");
        return;
      }
      if (!addToSale(matches[0].id)) return;
      sale.search = "";
      search.value = "";
      renderProductList();
    });
    container.querySelector("#billing-category").addEventListener("change", (e) => { sale.category = e.target.value; renderProductList(); });

    container.querySelector("#billing-products").addEventListener("click", (e) => {
      const button = e.target.closest("[data-add]");
      if (button) addToSale(button.dataset.add);
    });
    renderProductList();
    renderCart();
  }

  function qtyInSale(productId) {
    return sale.lines.find((l) => l.productId === productId)?.qty || 0;
  }

  function filteredProducts() {
    const term = sale.search.trim().toLowerCase();
    return App.state.products.filter((p) =>
      (sale.category === "all" || p.category === sale.category) &&
      (!term || p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term)));
  }

  function renderProductList() {
    const host = document.getElementById("billing-products");
    if (!host) return;
    const matches = filteredProducts();
    if (!matches.length) {
      host.innerHTML = `<div class="empty-state">${icon("search")}<strong>No products match "${esc(sale.search.trim())}"</strong>
        <p>Check the spelling or SKU. If the customer wants an item we don't carry, <a class="link-button" href="#customer-requests" data-new-request>log a customer request</a>.</p></div>`;
      host.querySelector("[data-new-request]").addEventListener("click", () => { pendingNewRequest = sale.search.trim(); });
      return;
    }
    host.innerHTML = `<div class="table-wrap"><table class="product-pick-table">
      <thead><tr><th>Product</th><th class="numeric">In store</th><th class="numeric">Price</th><th><span class="visually-hidden">Add</span></th></tr></thead>
      <tbody>${matches.map((p) => {
        const a = availability(p);
        const remaining = p.storefrontStock - qtyInSale(p.id);
        const disabled = !a.sellable || remaining <= 0;
        const title = !a.sellable ? a.label : remaining <= 0 ? "All store stock is already in this sale" : `Add ${p.name}`;
        return `<tr>
          <td><div class="product-cell"><span class="product-thumb">${icon("box")}</span><div><strong>${esc(p.name)}</strong><small>${esc(p.sku)} · ${esc(p.category)}</small><span class="badge-line">${badge(a.label, a.tone)}</span></div></div></td>
          <td class="numeric">${p.storefrontStock}</td>
          <td class="numeric">${money(p.priceCents)}</td>
          <td class="numeric"><button class="small-button" type="button" data-add="${p.id}" ${disabled ? "disabled" : ""} title="${esc(title)}" aria-label="${esc(title)}">${icon("plus")}<span class="hide-sm">Add</span></button></td>
        </tr>`;
      }).join("")}</tbody></table></div>`;
  }

  function addToSale(productId) {
    const p = product(productId);
    const a = availability(p);
    if (!a.sellable) { App.notify(`${p.name} can't be sold: ${a.label.toLowerCase()}.`, "error"); return false; }
    const line = sale.lines.find((l) => l.productId === productId);
    if ((line?.qty || 0) + 1 > p.storefrontStock) {
      App.notify(`Only ${p.storefrontStock} ${p.name} in store stock.`, "error");
      return false;
    }
    if (line) line.qty += 1;
    else sale.lines.push({ productId, qty: 1 });
    delete sale.lineErrors[productId];
    delete sale.lineRaw[productId];
    sale.formError = "";
    renderProductList();
    renderCart();
    return true;
  }

  function currentSaleLines() {
    return sale.lines.map((l) => {
      const p = product(l.productId);
      return { productId: p.id, sku: p.sku, name: p.name, priceCents: p.priceCents, qty: l.qty };
    });
  }

  function renderCart() {
    const host = document.getElementById("billing-cart");
    if (!host) return;
    const totals = calcTotals(currentSaleLines(), sale.promoCode);
    const linesHTML = totals.lines.map((l) => {
      const p = product(l.productId);
      const err = sale.lineErrors[l.productId];
      return `<li class="cart-line">
        <div class="cart-line-main">
          <strong>${esc(l.name)}</strong>
          <small>${esc(l.sku)} · ${money(l.priceCents)} each · ${p.storefrontStock} in store</small>
          ${l.discountRate ? `<span class="discount-chip">${icon("tag")}${Math.round(l.discountRate * 100)}% quantity discount −${money(l.discountCents)}</span>` : ""}
          ${p.lifecycle === "ending" ? `<span class="cart-note">Being phased out — this item will not be restocked.</span>` : ""}
          <span class="field-error" id="err-${l.productId}">${err ? esc(err) : ""}</span>
        </div>
        <div class="qty-stepper" role="group" aria-label="Quantity for ${esc(l.name)}">
          <button type="button" class="icon-button" data-step="-1" data-id="${l.productId}" aria-label="Decrease quantity">${icon("minus")}</button>
          <input class="field-input qty-input${err ? " is-invalid" : ""}" type="number" inputmode="numeric" min="1" max="${p.storefrontStock}" step="1" value="${err && sale.lineRaw[l.productId] !== undefined ? esc(sale.lineRaw[l.productId]) : l.qty}" data-qty="${l.productId}" aria-label="Quantity" aria-describedby="err-${l.productId}">
          <button type="button" class="icon-button" data-step="1" data-id="${l.productId}" aria-label="Increase quantity">${icon("plus")}</button>
        </div>
        <div class="cart-line-total numeric">${money(l.netCents)}${l.discountCents ? `<small><s>${money(l.grossCents)}</s></small>` : ""}</div>
        <button type="button" class="icon-button remove-line" data-remove="${l.productId}" aria-label="Remove ${esc(l.name)}">${icon("trash")}</button>
      </li>`;
    }).join("");

    host.innerHTML = `
      <form id="sale-form" novalidate>
        ${sale.lines.length ? `<ul class="cart-list">${linesHTML}</ul>` : `<div class="empty-state cart-empty">${icon("register")}<strong>No items in this sale</strong><p>Use <em>Add</em> next to a product to start a sale.</p></div>`}
        <div class="sale-fields">
          <div class="field">
            <label for="promo-input">Promo code <span class="muted">(optional)</span></label>
            <div class="inline-field">
              ${sale.promoCode
                ? `<span class="promo-applied">${icon("tag")}<strong>${esc(sale.promoCode)}</strong> applied</span><button type="button" class="small-button" id="remove-promo">Remove</button>`
                : `<input id="promo-input" class="field-input" type="text" autocomplete="off" placeholder="e.g. STORE10" maxlength="20" value=""><button type="button" class="small-button" id="apply-promo">Apply</button>`}
            </div>
            <span class="${totals.promoError || sale.promoMessage.startsWith("!") ? "field-error" : "field-hint"}" id="promo-message">${esc(totals.promoError || sale.promoMessage.replace(/^!/, ""))}</span>
          </div>
          <div class="field">
            <label for="customer-name">Customer name <span class="muted">(optional)</span></label>
            <input id="customer-name" name="customerName" class="field-input" type="text" maxlength="60" placeholder="Walk-in customer" value="${esc(sale.customerName)}">
          </div>
          <div class="field">
            <label for="payment-method">Payment method <span class="required">*</span> <span class="simulated-tag">Simulated</span></label>
            <select id="payment-method" name="paymentMethod" class="field-select${sale.formError && !sale.paymentMethod ? " is-invalid" : ""}">
              <option value="">Select payment method</option>
              ${PAYMENT_METHODS.map((m) => `<option${sale.paymentMethod === m ? " selected" : ""}>${m}</option>`).join("")}
            </select>
            <span class="field-hint">Recorded on the receipt only. No payment is processed.</span>
          </div>
        </div>
        <dl class="totals">
          <div><dt>Subtotal (${itemCount(totals.lines)} item${itemCount(totals.lines) === 1 ? "" : "s"})</dt><dd>${money(totals.subtotalCents)}</dd></div>
          <div class="discount-row"><dt>Quantity discounts</dt><dd>−${money(totals.qtyDiscountCents)}</dd></div>
          <div class="discount-row"><dt>Promo discount${totals.promoCode ? ` (${esc(totals.promoCode)})` : ""}</dt><dd>−${money(totals.promoDiscountCents)}</dd></div>
          <div><dt>Sales tax (${(RULES.TAX_RATE * 100).toFixed(1)}% of ${money(totals.taxableCents)})</dt><dd>${money(totals.taxCents)}</dd></div>
          <div class="grand-total"><dt>Total due</dt><dd>${money(totals.totalCents)}</dd></div>
        </dl>
        <div class="form-error-summary" role="alert">${esc(sale.formError)}</div>
        <div class="form-actions">
          <button type="button" class="secondary-button" id="clear-sale" ${sale.lines.length ? "" : "disabled"}>Clear sale</button>
          <button type="submit" class="primary-button">${icon("receipt")}Generate receipt</button>
        </div>
      </form>`;

    const form = host.querySelector("#sale-form");
    form.addEventListener("submit", (e) => { e.preventDefault(); generateReceipt(); });
    form.querySelector("#customer-name").addEventListener("input", (e) => { sale.customerName = e.target.value; });
    form.querySelector("#payment-method").addEventListener("change", (e) => { sale.paymentMethod = e.target.value; e.target.classList.remove("is-invalid"); });
    form.querySelector("#clear-sale").addEventListener("click", async () => {
      const ok = await App.confirm({ title: "Clear this sale?", message: "All items, the promo code, and the customer details for this sale will be removed.", confirmLabel: "Clear sale", danger: true });
      if (!ok) return;
      resetSale();
      renderProductList();
      renderCart();
      App.notify("Sale cleared.", "info");
    });
    const apply = form.querySelector("#apply-promo");
    if (apply) {
      const input = form.querySelector("#promo-input");
      apply.addEventListener("click", () => applyPromo(input.value));
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyPromo(input.value); } });
    }
    const removePromo = form.querySelector("#remove-promo");
    if (removePromo) removePromo.addEventListener("click", () => { sale.promoCode = ""; sale.promoMessage = "Promo code removed."; renderCart(); });

    form.addEventListener("click", (e) => {
      const step = e.target.closest("[data-step]");
      if (step) setLineQty(step.dataset.id, qtyInSale(step.dataset.id) + Number(step.dataset.step));
      const remove = e.target.closest("[data-remove]");
      if (remove) removeLine(remove.dataset.remove);
    });
    form.querySelectorAll("[data-qty]").forEach((input) => {
      input.addEventListener("change", () => setLineQty(input.dataset.qty, input.value, true));
    });
  }

  function setLineQty(productId, rawValue, typed = false) {
    const p = product(productId);
    const raw = String(rawValue).trim();
    const qty = Number(raw);
    if (!typed && qty < 1) { removeLine(productId); return; }
    if (raw === "" || !Number.isInteger(qty) || qty < 1) {
      sale.lineErrors[productId] = "Enter a whole number of 1 or more (use the trash button to remove the item).";
      sale.lineRaw[productId] = raw;
    } else if (qty > p.storefrontStock) {
      sale.lineErrors[productId] = `Only ${p.storefrontStock} in store stock. Enter ${p.storefrontStock} or fewer.`;
      sale.lineRaw[productId] = raw;
    } else {
      sale.lines.find((l) => l.productId === productId).qty = qty;
      delete sale.lineErrors[productId];
      delete sale.lineRaw[productId];
    }
    sale.formError = "";
    renderProductList();
    renderCart();
    if (typed) document.querySelector(`[data-qty="${productId}"]`)?.focus();
  }

  function removeLine(productId) {
    sale.lines = sale.lines.filter((l) => l.productId !== productId);
    delete sale.lineErrors[productId];
    delete sale.lineRaw[productId];
    renderProductList();
    renderCart();
  }

  function applyPromo(raw) {
    const code = String(raw || "").trim().toUpperCase();
    if (!code) { sale.promoMessage = "!Enter a promo code first."; renderCart(); return; }
    if (!sale.lines.length) { sale.promoMessage = "!Add items to the sale before applying a promo code."; renderCart(); return; }
    const promo = RULES.PROMO_CODES[code];
    if (!promo) { sale.promoMessage = `!"${code}" is not a valid promo code.`; renderCart(); return; }
    const check = calcTotals(currentSaleLines(), code);
    if (check.promoError) { sale.promoMessage = `!${check.promoError}`; renderCart(); return; }
    sale.promoCode = code;
    sale.promoMessage = `${promo.label}.`;
    renderCart();
    App.notify(`Promo ${code} applied: −${money(check.promoDiscountCents)}.`);
  }

  function generateReceipt() {
    // Alternative flow (UC11): the customer may not buy anything.
    if (!sale.lines.length) { sale.formError = "Add at least one item before generating a receipt."; renderCart(); return; }
    if (Object.keys(sale.lineErrors).length) { sale.formError = "Fix the quantity errors shown above before generating a receipt."; renderCart(); return; }
    // Stock may have changed since items were added (e.g. another tab); re-check.
    const short = sale.lines.find((l) => l.qty > product(l.productId).storefrontStock);
    if (short) { sale.formError = `${product(short.productId).name}: only ${product(short.productId).storefrontStock} left in store stock.`; renderCart(); return; }
    const totals = calcTotals(currentSaleLines(), sale.promoCode);
    if (totals.promoError) { sale.formError = `${totals.promoError} Remove the promo code or add items.`; renderCart(); return; }
    if (!sale.paymentMethod) { sale.formError = "Select a payment method."; renderCart(); document.getElementById("payment-method")?.focus(); return; }

    const state = App.state;
    const receipt = {
      id: uid("rcpt"),
      number: `R-${state.nextReceiptNumber}`,
      createdAt: nowISO(),
      cashier: App.roleLabel(),
      customerName: sale.customerName.trim() || "Walk-in customer",
      paymentMethod: sale.paymentMethod,
      originalLines: totals.lines,
      lines: currentSaleLines(),
      totals: { subtotalCents: totals.subtotalCents, qtyDiscountCents: totals.qtyDiscountCents, promoCode: totals.promoCode, promoDiscountCents: totals.promoDiscountCents, taxableCents: totals.taxableCents, taxCents: totals.taxCents, totalCents: totals.totalCents, taxRate: RULES.TAX_RATE },
      status: "completed",
      cancel: null,
      adjustments: []
    };
    // Post-condition: items leave store stock and sales counts go up (DR-02).
    receipt.lines.forEach((l) => {
      const p = product(l.productId);
      p.storefrontStock -= l.qty;
      p.unitsSold30d = (p.unitsSold30d || 0) + l.qty;
    });
    state.receipts.unshift(receipt);
    state.nextReceiptNumber += 1;
    App.logActivity(`Receipt ${receipt.number} generated: ${itemCount(receipt.lines)} item(s), ${money(receipt.totals.totalCents)}`);
    App.save();
    resetSale();
    renderProductList();
    renderCart();
    App.notify(`Receipt ${receipt.number} generated. Total ${money(receipt.totals.totalCents)}.`);
    openReceipt(receipt.id);
  }

  /* ---------- Receipt document (shared by modal and print) ---------- */
  function receiptDocument(r) {
    const t = r.totals;
    return `<article class="receipt-paper${r.status === "cancelled" ? " is-cancelled" : ""}" id="print-target">
      ${r.status === "cancelled" ? `<div class="void-stamp" aria-hidden="true">CANCELLED</div>` : ""}
      <header class="receipt-head">
        <div><strong class="receipt-store">Inventree Demo Store</strong><span>Storefront billing counter</span></div>
        <div class="receipt-meta"><strong>${esc(r.number)}</strong><span>${fmtDateTime(r.createdAt)}</span></div>
      </header>
      <div class="receipt-party">
        <div><span>Customer</span><strong>${esc(r.customerName)}</strong></div>
        <div><span>Served by</span><strong>${esc(r.cashier)}</strong></div>
        <div><span>Payment (simulated)</span><strong>${esc(r.paymentMethod)}</strong></div>
      </div>
      <div class="table-wrap"><table class="receipt-table">
        <thead><tr><th>Item</th><th class="numeric">Qty</th><th class="numeric">Unit price</th><th class="numeric">Discount</th><th class="numeric">Amount</th></tr></thead>
        <tbody>${r.originalLines.map((l) => `<tr>
          <td>${esc(l.name)}<span class="cell-sub">${esc(l.sku)}</span></td>
          <td class="numeric">${l.qty}</td>
          <td class="numeric">${money(l.priceCents)}</td>
          <td class="numeric">${l.discountCents ? `−${money(l.discountCents)} (${Math.round(l.discountRate * 100)}%)` : "—"}</td>
          <td class="numeric">${money(l.netCents)}</td></tr>`).join("")}</tbody>
      </table></div>
      <dl class="totals receipt-totals">
        <div><dt>Subtotal</dt><dd>${money(t.subtotalCents)}</dd></div>
        ${t.qtyDiscountCents ? `<div class="discount-row"><dt>Quantity discounts</dt><dd>−${money(t.qtyDiscountCents)}</dd></div>` : ""}
        ${t.promoDiscountCents ? `<div class="discount-row"><dt>Promo ${esc(t.promoCode)}</dt><dd>−${money(t.promoDiscountCents)}</dd></div>` : ""}
        <div><dt>Sales tax (${(t.taxRate * 100).toFixed(1)}%)</dt><dd>${money(t.taxCents)}</dd></div>
        <div class="grand-total"><dt>Total</dt><dd>${money(t.totalCents)}</dd></div>
      </dl>
      ${r.adjustments.length ? `<section class="receipt-section"><h3>Item replacements</h3>
        <ul class="adjust-list">${r.adjustments.map((a) => `<li>
          <span>${fmtDateTime(a.at)} · ${esc(a.reason)}</span>
          <strong>${a.qty} × ${esc(a.fromName)} → ${a.qty} × ${esc(a.toName)}</strong>
          <span>${a.totalCents > 0 ? `Customer paid ${money(a.totalCents)}` : a.totalCents < 0 ? `Refunded ${money(-a.totalCents)}` : "Even exchange"} (incl. ${money(Math.abs(a.taxCents))} tax) · returned item ${a.restocked ? "put back in store stock" : "not restocked (defective)"}</span>
        </li>`).join("")}</ul>
        <div class="totals receipt-totals"><div class="grand-total"><dt>Net total after replacements</dt><dd>${money(netTotal(r))}</dd></div></div>
      </section>` : ""}
      ${r.status === "cancelled" ? `<section class="receipt-section cancel-box"><h3>Cancelled ${fmtDateTime(r.cancel.at)}</h3>
        <p>By ${esc(r.cancel.by)} · Reason: ${esc(r.cancel.reason)}</p><p>Refund recorded (simulated): <strong>${money(r.cancel.refundCents)}</strong>. Items were returned to store stock.</p></section>` : ""}
      <footer class="receipt-foot">Class demonstration receipt · no real payment was taken</footer>
    </article>`;
  }

  function openReceipt(receiptId) {
    const r = App.state.receipts.find((x) => x.id === receiptId);
    if (!r) return;
    const canReplace = r.status === "completed" && isStoreRole();
    const canCancel = r.status === "completed" && isStoreManager();
    App.openModal({
      title: `Receipt ${r.number}`,
      wide: true,
      body: `${receiptDocument(r)}
        <div class="form-actions no-print">
          ${canCancel ? `<button type="button" class="danger-button" data-act="cancel">${icon("ban")}Cancel receipt</button>` : ""}
          ${canReplace ? `<button type="button" class="secondary-button" data-act="replace">${icon("swap")}Replace an item</button>` : ""}
          <button type="button" class="primary-button" data-act="print">${icon("print")}Print</button>
        </div>`,
      onMount(modal) {
        modal.querySelector('[data-act="print"]').addEventListener("click", () => window.print());
        modal.querySelector('[data-act="cancel"]')?.addEventListener("click", () => openCancel(r.id));
        modal.querySelector('[data-act="replace"]')?.addEventListener("click", () => openReplace(r.id));
      }
    });
  }

  /* =====================================================================
   * PAGE 2 — Receipts (look up, UC13 Cancel Receipt, UC14 Replace Item)
   * ===================================================================== */
  const receiptView = { search: "", status: "all" };

  function renderReceipts(container, actions) {
    actions.innerHTML = `<a class="primary-button" href="#billing">${icon("register")}New sale</a>`;
    const receipts = App.state.receipts;
    const today = todayISODate();
    const todays = receipts.filter((r) => fmtLocalDate(r.createdAt) === today);
    const todaysSales = todays.filter((r) => r.status === "completed").reduce((s, r) => s + netTotal(r), 0);
    container.innerHTML = `
      <div class="stats-grid">
        ${stat("Receipts today", todays.length, "All receipts generated today", "receipt")}
        ${stat("Sales today", money(todaysSales), "Completed receipts, incl. tax", "register")}
        ${stat("Cancelled", receipts.filter((r) => r.status === "cancelled").length, "Items returned to stock", "ban", "red")}
        ${stat("Item replacements", receipts.reduce((s, r) => s + r.adjustments.length, 0), `Allowed within ${RULES.REPLACE_WINDOW_DAYS} days of purchase`, "swap", "blue")}
      </div>
      ${isStoreManager() ? "" : `<div class="notice-banner info">${icon("info")}<div><strong>Cancelling a receipt needs the Store Manager role</strong><p>Storefront employees can look up receipts and replace items. Switch the demo role to Store Manager to cancel a receipt.</p></div></div>`}
      <section class="panel table-panel section-gap">
        <div class="panel-header"><div><h2>Receipt lookup</h2><p>Enter a receipt number (bill number) or customer name.</p></div></div>
        <div class="toolbar table-toolbar">
          <label class="search-input">${icon("search")}<span class="visually-hidden">Search receipts</span>
            <input id="receipt-search" type="search" placeholder="e.g. R-10044 or Hill" value="${esc(receiptView.search)}" autocomplete="off"></label>
          <label class="visually-hidden" for="receipt-status">Status</label>
          <select id="receipt-status" class="filter-select">
            ${[["all", "All statuses"], ["completed", "Completed"], ["cancelled", "Cancelled"], ["adjusted", "Has item replacement"]].map(([v, l]) => `<option value="${v}"${receiptView.status === v ? " selected" : ""}>${l}</option>`).join("")}
          </select>
        </div>
        <div id="receipt-results" aria-live="polite"></div>
      </section>
      <p class="assumption-note"><strong>Team assumptions:</strong> only a Store Manager can cancel a receipt (the interview requires manager approval for removals; we applied the same rule here).
        Cancelling returns all items to store stock and records a simulated refund. Item replacements are allowed within ${RULES.REPLACE_WINDOW_DAYS} days of purchase;
        defective items are not put back into sellable stock; price differences use current list prices plus tax.</p>`;
    const search = container.querySelector("#receipt-search");
    search.addEventListener("input", () => { receiptView.search = search.value; renderReceiptRows(); });
    container.querySelector("#receipt-status").addEventListener("change", (e) => { receiptView.status = e.target.value; renderReceiptRows(); });
    container.querySelector("#receipt-results").addEventListener("click", (e) => {
      const b = e.target.closest("[data-receipt]");
      if (!b) return;
      if (b.dataset.action === "view") openReceipt(b.dataset.receipt);
      if (b.dataset.action === "cancel") openCancel(b.dataset.receipt);
      if (b.dataset.action === "replace") openReplace(b.dataset.receipt);
    });
    renderReceiptRows();
  }

  function fmtLocalDate(iso) {
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function stat(label, value, foot, iconName, tone = "") {
    return `<div class="stat-card"><div class="stat-top"><span>${esc(label)}</span><span class="stat-icon ${tone}">${icon(iconName)}</span></div><strong class="stat-value">${esc(value)}</strong><div class="stat-foot">${esc(foot)}</div></div>`;
  }

  function renderReceiptRows() {
    const host = document.getElementById("receipt-results");
    if (!host) return;
    const term = receiptView.search.trim().toLowerCase();
    const rows = App.state.receipts.filter((r) =>
      (receiptView.status === "all" || (receiptView.status === "adjusted" ? r.adjustments.length > 0 : r.status === receiptView.status)) &&
      (!term || r.number.toLowerCase().includes(term) || r.customerName.toLowerCase().includes(term)));
    if (!rows.length) {
      const looksLikeNumber = /^r-?\d+$/i.test(term);
      host.innerHTML = `<div class="empty-state">${icon("receipt")}<strong>${looksLikeNumber ? `No receipt numbered ${esc(receiptView.search.trim().toUpperCase())}` : "No receipts match"}</strong>
        <p>${looksLikeNumber ? "Check the number printed on the customer's receipt (format R-10045)." : "Try a different receipt number, customer name, or status."}</p></div>`;
      return;
    }
    host.innerHTML = `<div class="table-wrap"><table class="stack-table">
      <thead><tr><th>Receipt</th><th>Date</th><th>Customer</th><th class="numeric">Items</th><th class="numeric">Total</th><th>Status</th><th><span class="visually-hidden">Actions</span></th></tr></thead>
      <tbody>${rows.map((r) => `<tr>
        <td data-label="Receipt"><strong class="mono">${esc(r.number)}</strong></td>
        <td data-label="Date">${fmtDateTime(r.createdAt)}</td>
        <td data-label="Customer">${esc(r.customerName)}</td>
        <td data-label="Items" class="numeric">${itemCount(r.lines)}</td>
        <td data-label="Total" class="numeric">${money(netTotal(r))}</td>
        <td data-label="Status" class="span-2">${receiptStatusBadge(r)}</td>
        <td class="span-2"><div class="button-row row-actions">
          <button class="small-button" type="button" data-action="view" data-receipt="${r.id}">View</button>
          ${r.status === "completed" && isStoreRole() ? `<button class="small-button" type="button" data-action="replace" data-receipt="${r.id}">Replace item</button>` : ""}
          ${r.status === "completed" && isStoreManager() ? `<button class="small-button danger-text" type="button" data-action="cancel" data-receipt="${r.id}">Cancel</button>` : ""}
        </div></td></tr>`).join("")}</tbody></table></div>`;
  }

  /* ---------- UC13 Cancel Receipt ---------- */
  function openCancel(receiptId) {
    const r = App.state.receipts.find((x) => x.id === receiptId);
    if (!r) return;
    if (!isStoreManager()) { App.notify("Only a Store Manager can cancel a receipt.", "error"); return; }
    if (r.status !== "completed") { App.notify(`${r.number} is already cancelled.`, "error"); return; }
    const refund = netTotal(r);
    App.openModal({
      title: `Cancel receipt ${r.number}?`,
      description: `${itemCount(r.lines)} item(s) will go back to store stock and a refund of <strong>${money(refund)}</strong> will be recorded (simulated). This can't be undone.`,
      body: `<form id="cancel-form" novalidate>
          <div class="form-error-summary" role="alert"></div>
          <ul class="mini-lines">${r.lines.map((l) => `<li><span>${l.qty} × ${esc(l.name)}</span><span>${esc(l.sku)}</span></li>`).join("")}</ul>
          <div class="field">
            <label for="cancel-reason">Reason for cancelling <span class="required">*</span></label>
            <textarea id="cancel-reason" name="reason" class="field-textarea" maxlength="200" placeholder="e.g. Rang up the wrong items; customer did not complete the purchase"></textarea>
            <span class="field-error" data-error-for="reason"></span>
          </div>
          <div class="form-actions">
            <button type="button" class="secondary-button" data-close>Keep receipt</button>
            <button type="submit" class="danger-solid-button">${icon("ban")}Cancel ${esc(r.number)}</button>
          </div>
        </form>`,
      onMount(modal) {
        const form = modal.querySelector("#cancel-form");
        modal.querySelector("[data-close]").addEventListener("click", App.closeModal);
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const reason = form.reason.value.trim();
          if (reason.length < 5) { showFieldErrors(form, { reason: "Enter a reason of at least 5 characters." }); return; }
          // Post-condition: receipt cancelled and items added back to inventory.
          r.lines.forEach((l) => {
            const p = product(l.productId);
            if (!p) return;
            p.storefrontStock += l.qty;
            p.unitsSold30d = Math.max(0, (p.unitsSold30d || 0) - l.qty);
          });
          r.status = "cancelled";
          r.cancel = { at: nowISO(), by: App.roleLabel(), reason, refundCents: refund };
          App.logActivity(`Receipt ${r.number} cancelled; ${itemCount(r.lines)} item(s) returned to store stock`, "amber");
          App.save();
          App.closeModal();
          App.refresh();
          App.notify(`Receipt ${r.number} cancelled. ${itemCount(r.lines)} item(s) returned to stock; refund ${money(refund)} recorded.`);
        });
      }
    });
  }

  /* ---------- UC14 Replace Item ---------- */
  function openReplace(receiptId) {
    const r = App.state.receipts.find((x) => x.id === receiptId);
    if (!r) return;
    if (!isStoreRole()) { App.notify("Item replacements are done at the storefront.", "error"); return; }
    if (r.status !== "completed") { App.notify(`${r.number} is cancelled, so its items can't be replaced.`, "error"); return; }
    const age = daysSince(r.createdAt);
    if (age > RULES.REPLACE_WINDOW_DAYS) {
      App.openModal({
        title: `Can't replace items on ${r.number}`,
        body: `<div class="notice-banner">${icon("alert")}<div><strong>Outside the ${RULES.REPLACE_WINDOW_DAYS}-day replacement window</strong>
          <p>This receipt is from ${fmtDate(r.createdAt)} (${Math.floor(age)} days ago). Replacements are allowed within ${RULES.REPLACE_WINDOW_DAYS} days of purchase.
          Ask a Store Manager how to handle the customer.</p></div></div>
          <div class="form-actions"><button type="button" class="primary-button" data-close>OK</button></div>`,
        onMount(modal) { modal.querySelector("[data-close]").addEventListener("click", App.closeModal); }
      });
      return;
    }
    const sellable = App.state.products.filter((p) => availability(p).sellable);
    App.openModal({
      title: `Replace an item on ${r.number}`,
      description: `Purchased ${fmtDate(r.createdAt)} · ${Math.max(0, RULES.REPLACE_WINDOW_DAYS - Math.floor(age))} day(s) left in the replacement window.`,
      wide: true,
      body: `<form id="replace-form" novalidate>
          <div class="form-error-summary" role="alert"></div>
          <div class="form-grid">
            <div class="field full">
              <label for="rep-line">Item being returned <span class="required">*</span></label>
              <select id="rep-line" name="line" class="field-select">
                <option value="">Select an item from this receipt</option>
                ${r.lines.map((l, i) => `<option value="${i}">${esc(l.name)} (${esc(l.sku)}) — ${l.qty} on receipt</option>`).join("")}
              </select>
              <span class="field-error" data-error-for="line"></span>
            </div>
            <div class="field">
              <label for="rep-qty">Quantity to replace <span class="required">*</span></label>
              <input id="rep-qty" name="qty" class="field-input" type="number" min="1" step="1" value="1" inputmode="numeric">
              <span class="field-error" data-error-for="qty"></span>
            </div>
            <div class="field">
              <label for="rep-reason">Reason <span class="required">*</span></label>
              <select id="rep-reason" name="reason" class="field-select">
                <option value="">Select a reason</option>
                ${REPLACE_REASONS.map((x) => `<option>${x}</option>`).join("")}
              </select>
              <span class="field-error" data-error-for="reason"></span>
            </div>
            <div class="field full">
              <label for="rep-product">Replacement item <span class="required">*</span></label>
              <select id="rep-product" name="product" class="field-select">
                <option value="">Select the item the customer is taking</option>
                ${sellable.map((p) => `<option value="${p.id}">${esc(p.name)} (${esc(p.sku)}) — ${money(p.priceCents)} · ${p.storefrontStock} in store</option>`).join("")}
              </select>
              <span class="field-error" data-error-for="product"></span>
            </div>
          </div>
          <div class="replace-preview" id="replace-preview" aria-live="polite"></div>
          <div class="form-actions">
            <button type="button" class="secondary-button" data-close>Go back</button>
            <button type="submit" class="primary-button">${icon("swap")}Confirm replacement</button>
          </div>
        </form>`,
      onMount(modal) {
        const form = modal.querySelector("#replace-form");
        modal.querySelector("[data-close]").addEventListener("click", App.closeModal);
        const preview = () => {
          const out = modal.querySelector("#replace-preview");
          const line = r.lines[form.line.value];
          const p = product(form.product.value);
          const qty = Number(form.qty.value);
          if (line) form.qty.max = line.qty;
          if (!line || !p || !Number.isInteger(qty) || qty < 1) { out.innerHTML = ""; return; }
          const diff = (p.priceCents - line.priceCents) * qty;
          const tax = Math.round(diff * RULES.TAX_RATE);
          out.innerHTML = `<div class="notice-banner info">${icon("info")}<div><strong>${diff + tax > 0 ? `Customer pays ${money(diff + tax)}` : diff + tax < 0 ? `Refund customer ${money(-(diff + tax))}` : "Even exchange — nothing to pay"} <span class="simulated-tag">Simulated</span></strong>
            <p>${qty} × ${esc(line.name)} at ${money(line.priceCents)} → ${qty} × ${esc(p.name)} at ${money(p.priceCents)}; price difference ${money(diff)} plus ${money(tax)} tax.</p></div></div>`;
        };
        form.addEventListener("change", preview);
        form.addEventListener("input", preview);
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const errors = {};
          const lineIndex = form.line.value;
          const line = r.lines[lineIndex];
          const qty = Number(form.qty.value);
          const reason = form.reason.value;
          const newProduct = product(form.product.value);
          if (!line) errors.line = "Choose the item the customer is returning.";
          if (!form.qty.value.trim() || !Number.isInteger(qty) || qty < 1) errors.qty = "Enter a whole number of 1 or more.";
          else if (line && qty > line.qty) errors.qty = `The receipt only has ${line.qty} of this item.`;
          if (!reason) errors.reason = "Choose a reason.";
          if (!newProduct) errors.product = "Choose the replacement item.";
          else if (Number.isInteger(qty) && qty > newProduct.storefrontStock) errors.product = `Only ${newProduct.storefrontStock} ${newProduct.name} in store stock.`;
          else if (line && newProduct.id === line.productId && reason && reason !== "Defective or damaged") errors.product = "Same item selected. Choose a different item, or pick “Defective or damaged” to swap for a new unit of the same item.";
          if (Object.keys(errors).length) { showFieldErrors(form, errors); return; }
          applyReplacement(r, Number(lineIndex), qty, newProduct, reason);
        });
      }
    });
  }

  function applyReplacement(r, lineIndex, qty, newProduct, reason) {
    const line = r.lines[lineIndex];
    const oldProduct = product(line.productId);
    const restock = reason !== "Defective or damaged";
    const diff = (newProduct.priceCents - line.priceCents) * qty;
    const tax = Math.round(diff * RULES.TAX_RATE);
    // Stock: returned item back on the shelf unless defective; replacement leaves stock.
    if (oldProduct) {
      if (restock) oldProduct.storefrontStock += qty;
      oldProduct.unitsSold30d = Math.max(0, (oldProduct.unitsSold30d || 0) - qty);
    }
    newProduct.storefrontStock -= qty;
    newProduct.unitsSold30d = (newProduct.unitsSold30d || 0) + qty;
    // Receipt now holds the replacement item instead of the returned one.
    line.qty -= qty;
    if (line.qty === 0) r.lines.splice(lineIndex, 1);
    const existing = r.lines.find((l) => l.productId === newProduct.id && l.priceCents === newProduct.priceCents);
    if (existing) existing.qty += qty;
    else r.lines.push({ productId: newProduct.id, sku: newProduct.sku, name: newProduct.name, priceCents: newProduct.priceCents, qty });
    r.adjustments.push({
      id: uid("adj"), at: nowISO(), by: App.roleLabel(), reason, qty, restocked: restock,
      fromName: line.name, fromSku: line.sku, toName: newProduct.name, toSku: newProduct.sku,
      diffCents: diff, taxCents: tax, totalCents: diff + tax
    });
    App.logActivity(`Item replaced on ${r.number}: ${qty} × ${line.name} → ${newProduct.name}`, "blue");
    App.save();
    App.closeModal();
    App.refresh();
    const money2 = diff + tax > 0 ? `Customer pays ${money(diff + tax)}` : diff + tax < 0 ? `Refund ${money(-(diff + tax))}` : "Even exchange";
    App.notify(`Replaced ${qty} × ${line.name} with ${newProduct.name} on ${r.number}. ${money2} (simulated).`);
  }

  /* =====================================================================
   * PAGE 3 — Customer requests (UC10 Customer Request)
   * Storefront logs the request; it goes to the inventory manager, who
   * orders from the supplier (BR-01: storefront never orders directly).
   * ===================================================================== */
  const requestView = { status: "active", search: "" };
  let pendingNewRequest = null; // text carried over from an empty billing search

  function renderCustomerRequests(container, actions) {
    actions.innerHTML = isStoreRole() ? `<button class="primary-button" type="button" id="new-request">${icon("plus")}New customer request</button>` : "";
    actions.querySelector("#new-request")?.addEventListener("click", () => openNewRequest());
    const list = App.state.customerRequests;
    const count = (s) => list.filter((x) => x.status === s).length;
    container.innerHTML = `
      ${isInventoryManager()
        ? `<div class="notice-banner info">${icon("info")}<div><strong>Requests sent from the storefront</strong><p>Review open requests. Mark a request as ordered once you add it to a supplier order, or decline it with a reason the store can give the customer. Supplier contact is simulated.</p></div></div>`
        : `<div class="notice-banner info">${icon("info")}<div><strong>For items we don't have in stock</strong><p>Log what the customer is asking for. The request goes to the warehouse inventory manager, who decides whether to order it from the supplier. Storefront staff do not contact suppliers directly.</p></div></div>`}
      <div class="stats-grid section-gap">
        ${stat("Open", count("open"), "Waiting for the inventory manager", "clock", "amber")}
        ${stat("Ordered", count("ordered"), "On order with a supplier", "truck", "blue")}
        ${stat("Fulfilled", count("fulfilled"), "Customer received the item", "check")}
        ${stat("Declined or withdrawn", count("declined") + count("withdrawn"), "Closed without ordering", "ban", "red")}
      </div>
      <section class="panel table-panel">
        <div class="panel-header"><div><h2>Request log</h2><p>Every request keeps a history of who changed it and when.</p></div></div>
        <div class="toolbar table-toolbar">
          <label class="search-input">${icon("search")}<span class="visually-hidden">Search requests</span>
            <input id="request-search" type="search" placeholder="Search item, customer, or request # (CR-2001)" value="${esc(requestView.search)}" autocomplete="off"></label>
          <label class="visually-hidden" for="request-status">Status</label>
          <select id="request-status" class="filter-select">
            ${[["active", "Open and ordered"], ["all", "All requests"], ["open", "Open"], ["ordered", "Ordered"], ["fulfilled", "Fulfilled"], ["declined", "Declined"], ["withdrawn", "Withdrawn"]].map(([v, l]) => `<option value="${v}"${requestView.status === v ? " selected" : ""}>${l}</option>`).join("")}
          </select>
        </div>
        <div id="request-results" aria-live="polite"></div>
      </section>
      <p class="assumption-note"><strong>Team assumptions:</strong> following the case precondition, a request is only accepted for items the store can't supply now. If the item is in store stock, staff sell it at the billing counter; if the warehouse has enough, staff use a stock request instead.
        Discontinued products can't be requested. Quantities are limited to 1–${RULES.MAX_REQUEST_QTY}. Customer contact details are optional; use made-up details in this public demo.</p>`;
    const search = container.querySelector("#request-search");
    search.addEventListener("input", () => { requestView.search = search.value; renderRequestRows(); });
    container.querySelector("#request-status").addEventListener("change", (e) => { requestView.status = e.target.value; renderRequestRows(); });
    container.querySelector("#request-results").addEventListener("click", (e) => {
      const b = e.target.closest("[data-req]");
      if (!b) return;
      const req = App.state.customerRequests.find((x) => x.id === b.dataset.req);
      ({ view: openRequestDetails, ordered: openMarkOrdered, decline: openDecline, fulfilled: markFulfilled, withdraw: withdrawRequest })[b.dataset.action]?.(req);
    });
    renderRequestRows();
    if (pendingNewRequest !== null && isStoreRole()) {
      const text = pendingNewRequest;
      pendingNewRequest = null;
      openNewRequest(text);
    }
  }

  function renderRequestRows() {
    const host = document.getElementById("request-results");
    if (!host) return;
    const term = requestView.search.trim().toLowerCase();
    const rows = App.state.customerRequests
      .filter((r) => requestView.status === "all" || (requestView.status === "active" ? ["open", "ordered"].includes(r.status) : r.status === requestView.status))
      .filter((r) => !term || [r.id, r.itemDescription, r.customerName].some((v) => v.toLowerCase().includes(term)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (!rows.length) {
      host.innerHTML = `<div class="empty-state">${icon("request")}<strong>No requests to show</strong><p>${term ? "No requests match your search." : "Nothing with this status right now."}${isStoreRole() ? " Use <em>New customer request</em> to log one." : ""}</p></div>`;
      return;
    }
    host.innerHTML = `<div class="table-wrap"><table class="stack-table">
      <thead><tr><th>Request</th><th>Item requested</th><th class="numeric">Qty</th><th>Customer</th><th>Needed by</th><th>Status</th><th><span class="visually-hidden">Actions</span></th></tr></thead>
      <tbody>${rows.map((r) => {
        const p = r.productId ? product(r.productId) : null;
        const buttons = [`<button class="small-button" type="button" data-action="view" data-req="${r.id}">Details</button>`];
        if (isInventoryManager() && r.status === "open") {
          buttons.push(`<button class="small-button" type="button" data-action="ordered" data-req="${r.id}">Mark ordered</button>`);
          buttons.push(`<button class="small-button danger-text" type="button" data-action="decline" data-req="${r.id}">Decline</button>`);
        }
        if (isStoreRole() && r.status === "ordered") buttons.push(`<button class="small-button" type="button" data-action="fulfilled" data-req="${r.id}">Mark fulfilled</button>`);
        if (isStoreRole() && r.status === "open") buttons.push(`<button class="small-button danger-text" type="button" data-action="withdraw" data-req="${r.id}">Withdraw</button>`);
        return `<tr>
          <td data-label="Request"><strong class="mono">${esc(r.id)}</strong><span class="cell-sub">${fmtDate(r.createdAt)}</span></td>
          <td data-label="Item requested" class="span-2">${esc(r.itemDescription)}<span class="cell-sub">${p ? `Catalog item ${esc(p.sku)}` : "Not in our catalog"}</span></td>
          <td data-label="Qty" class="numeric">${r.qty}</td>
          <td data-label="Customer">${esc(r.customerName)}</td>
          <td data-label="Needed by">${r.neededBy ? fmtDate(r.neededBy) : '<span class="muted">No date</span>'}</td>
          <td data-label="Status" class="span-2">${requestBadge(r.status)}</td>
          <td class="span-2"><div class="button-row row-actions">${buttons.join("")}</div></td></tr>`;
      }).join("")}</tbody></table></div>`;
  }

  function openNewRequest(prefill = "") {
    if (!isStoreRole()) { App.notify("Customer requests are logged by storefront staff.", "error"); return; }
    const products = [...App.state.products].sort((a, b) => a.name.localeCompare(b.name));
    App.openModal({
      title: "New customer request",
      description: "Log an item a customer wants that the store can't supply right now. It will be sent to the inventory manager.",
      wide: true,
      body: `<form id="request-form" novalidate>
          <div class="form-error-summary" role="alert"></div>
          <div class="form-grid">
            <div class="field full">
              <label for="req-product">Catalog product <span class="muted">(if we normally carry it)</span></label>
              <select id="req-product" name="productId" class="field-select">
                <option value="">Not in our catalog — describe it below</option>
                ${products.map((p) => `<option value="${p.id}">${esc(p.name)} (${esc(p.sku)})</option>`).join("")}
              </select>
              <span class="field-error" data-error-for="productId"></span>
            </div>
            <div class="field full">
              <label for="req-item">Item description <span class="required">*</span></label>
              <input id="req-item" name="itemDescription" class="field-input" type="text" maxlength="100" placeholder="Brand, size, model, or color the customer asked for" value="${esc(prefill)}">
              <span class="field-error" data-error-for="itemDescription"></span>
            </div>
            <div class="field">
              <label for="req-qty">Quantity <span class="required">*</span></label>
              <input id="req-qty" name="qty" class="field-input" type="number" min="1" max="${RULES.MAX_REQUEST_QTY}" step="1" inputmode="numeric" value="1">
              <span class="field-error" data-error-for="qty"></span>
            </div>
            <div class="field">
              <label for="req-needed">Needed by <span class="muted">(optional)</span></label>
              <input id="req-needed" name="neededBy" class="field-input" type="date" min="${todayISODate()}">
              <span class="field-error" data-error-for="neededBy"></span>
            </div>
            <div class="field">
              <label for="req-customer">Customer name <span class="required">*</span></label>
              <input id="req-customer" name="customerName" class="field-input" type="text" maxlength="60" autocomplete="off">
              <span class="field-error" data-error-for="customerName"></span>
            </div>
            <div class="field">
              <label for="req-contact">Customer phone or email <span class="muted">(optional)</span></label>
              <input id="req-contact" name="contact" class="field-input" type="text" maxlength="80" autocomplete="off" placeholder="e.g. 813-555-0142">
              <span class="field-hint">Demo site: please use made-up contact details.</span>
              <span class="field-error" data-error-for="contact"></span>
            </div>
            <div class="field full">
              <label for="req-notes">Notes <span class="muted">(optional)</span></label>
              <textarea id="req-notes" name="notes" class="field-textarea" maxlength="200" placeholder="Anything the inventory manager should know"></textarea>
            </div>
          </div>
          <div class="form-actions">
            <button type="button" class="secondary-button" data-close>Cancel</button>
            <button type="submit" class="primary-button">${icon("request")}Send request</button>
          </div>
        </form>`,
      onMount(modal) {
        const form = modal.querySelector("#request-form");
        modal.querySelector("[data-close]").addEventListener("click", App.closeModal);
        form.productId.addEventListener("change", () => {
          const p = product(form.productId.value);
          if (p) form.itemDescription.value = p.name;
        });
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(form).entries());
          const errors = validateRequest(values);
          if (Object.keys(errors).length) { showFieldErrors(form, errors); return; }
          createRequest(values);
        });
      }
    });
  }

  function validateRequest(v) {
    const errors = {};
    const qty = Number(v.qty);
    let p = v.productId ? product(v.productId) : null;
    // If the typed description is exactly a catalog product name, treat it as that product.
    if (!p) p = App.state.products.find((x) => x.name.toLowerCase() === v.itemDescription.trim().toLowerCase()) || null;
    if (v.itemDescription.trim().length < 3) errors.itemDescription = "Describe the item (at least 3 characters).";
    if (!v.qty.trim() || !Number.isInteger(qty) || qty < 1 || qty > RULES.MAX_REQUEST_QTY) errors.qty = `Enter a whole number from 1 to ${RULES.MAX_REQUEST_QTY}.`;
    if (v.customerName.trim().length < 2) errors.customerName = "Enter the customer's name.";
    const contact = v.contact.trim();
    if (contact && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) && !/^\+?[\d\s().-]{7,20}$/.test(contact)) errors.contact = "Enter a valid phone number or email, or leave it blank.";
    if (v.neededBy && v.neededBy < todayISODate()) errors.neededBy = "The date can't be in the past.";
    // Case pre-condition: the requested item should not already be available.
    if (p && !errors.qty) {
      const key = v.productId ? "productId" : "itemDescription";
      if (p.lifecycle === "discontinued") errors[key] = `${p.name} is no longer carried, so it can't be ordered. Suggest a current alternative.`;
      else if (p.storefrontStock >= qty) errors[key] = `${p.name} is in store stock (${p.storefrontStock} available). Sell it at the billing counter instead.`;
      else if (p.warehouseStock >= qty) errors[key] = `The warehouse has ${p.warehouseStock} ${p.name}. Send a stock request to the warehouse instead of a customer request.`;
    }
    return errors;
  }

  function createRequest(v) {
    const state = App.state;
    const p = v.productId ? product(v.productId) : App.state.products.find((x) => x.name.toLowerCase() === v.itemDescription.trim().toLowerCase());
    const req = {
      id: `CR-${state.nextCustomerRequestNumber}`,
      createdAt: nowISO(),
      customerName: v.customerName.trim(),
      contact: v.contact.trim(),
      productId: p ? p.id : null,
      itemDescription: v.itemDescription.trim(),
      qty: Number(v.qty),
      neededBy: v.neededBy || "",
      notes: v.notes.trim(),
      status: "open",
      history: [{ at: nowISO(), status: "open", by: App.roleLabel(), note: "Logged at the storefront and sent to the inventory manager." }]
    };
    state.customerRequests.unshift(req);
    state.nextCustomerRequestNumber += 1;
    App.logActivity(`Customer request ${req.id} logged: ${req.qty} × ${req.itemDescription}`, "blue");
    App.save();
    App.closeModal();
    requestView.status = "active";
    if (window.location.hash !== "#customer-requests") App.go("customer-requests");
    else App.refresh();
    App.notify(`Request ${req.id} sent to the inventory manager.`);
  }

  function changeStatus(req, status, note) {
    req.status = status;
    req.history.push({ at: nowISO(), status, by: App.roleLabel(), note });
    App.logActivity(`Customer request ${req.id} ${status}`, status === "declined" || status === "withdrawn" ? "amber" : "green");
    App.save();
    App.closeModal();
    App.refresh();
  }

  function reasonDialog({ req, title, description, label, placeholder, submitLabel, danger, minLength, extraFields = "", onSubmit }) {
    App.openModal({
      title, description,
      body: `<form id="reason-form" novalidate>
        <div class="form-error-summary" role="alert"></div>
        <p class="modal-text"><strong>${esc(req.id)}</strong> · ${req.qty} × ${esc(req.itemDescription)} for ${esc(req.customerName)}</p>
        ${extraFields}
        <div class="field section-gap">
          <label for="reason-text">${label}${minLength ? ' <span class="required">*</span>' : ' <span class="muted">(optional)</span>'}</label>
          <textarea id="reason-text" name="note" class="field-textarea" maxlength="200" placeholder="${esc(placeholder)}"></textarea>
          <span class="field-error" data-error-for="note"></span>
        </div>
        <div class="form-actions">
          <button type="button" class="secondary-button" data-close>Go back</button>
          <button type="submit" class="${danger ? "danger-solid-button" : "primary-button"}">${esc(submitLabel)}</button>
        </div></form>`,
      onMount(modal) {
        const form = modal.querySelector("#reason-form");
        modal.querySelector("[data-close]").addEventListener("click", App.closeModal);
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const note = form.note.value.trim();
          if (minLength && note.length < minLength) { showFieldErrors(form, { note: `Enter at least ${minLength} characters.` }); return; }
          onSubmit(note, form);
        });
      }
    });
  }

  function openMarkOrdered(req) {
    if (!isInventoryManager() || req.status !== "open") return;
    const suppliers = [...new Set(App.state.products.map((p) => p.supplier))].sort();
    const suggested = req.productId ? product(req.productId)?.supplier : "";
    reasonDialog({
      req, title: "Mark request as ordered",
      description: 'Record which supplier the item was ordered from. <span class="simulated-tag">Simulated</span> No message is sent to the supplier.',
      label: "Order note", placeholder: "e.g. Added to Friday order", submitLabel: "Mark ordered", minLength: 0,
      extraFields: `<div class="field section-gap"><label for="req-supplier">Supplier <span class="required">*</span></label>
        <select id="req-supplier" name="supplier" class="field-select"><option value="">Select supplier</option>${suppliers.map((s) => `<option${s === suggested ? " selected" : ""}>${esc(s)}</option>`).join("")}</select>
        <span class="field-error" data-error-for="supplier"></span></div>`,
      onSubmit(note, form) {
        if (!form.supplier.value) { showFieldErrors(form, { supplier: "Choose the supplier." }); return; }
        changeStatus(req, "ordered", `Ordered from ${form.supplier.value} (simulated).${note ? ` ${note}` : ""}`);
        App.notify(`${req.id} marked as ordered from ${form.supplier.value}. The storefront can now see it's on order.`);
      }
    });
  }

  function openDecline(req) {
    if (!isInventoryManager() || req.status !== "open") return;
    reasonDialog({
      req, title: "Decline request", description: "The store will see this reason and can pass it on to the customer.",
      label: "Reason", placeholder: "e.g. Supplier no longer makes this item; suggest WH-1002 instead", submitLabel: "Decline request", danger: true, minLength: 5,
      onSubmit(note) { changeStatus(req, "declined", note); App.notify(`${req.id} declined.`, "info"); }
    });
  }

  async function markFulfilled(req) {
    if (!isStoreRole() || req.status !== "ordered") return;
    const ok = await App.confirm({ title: `Mark ${req.id} fulfilled?`, message: `Confirm that ${esc(req.customerName)} has received ${req.qty} × ${esc(req.itemDescription)}.`, confirmLabel: "Mark fulfilled" });
    if (!ok) return;
    changeStatus(req, "fulfilled", "Customer received the item.");
    App.notify(`${req.id} marked fulfilled.`);
  }

  async function withdrawRequest(req) {
    if (!isStoreRole() || req.status !== "open") return;
    const ok = await App.confirm({ title: `Withdraw ${req.id}?`, message: "Use this if the customer no longer needs the item. The inventory manager will see it as withdrawn.", confirmLabel: "Withdraw request", danger: true });
    if (!ok) return;
    changeStatus(req, "withdrawn", "Customer no longer needs the item.");
    App.notify(`${req.id} withdrawn.`, "info");
  }

  function openRequestDetails(req) {
    const p = req.productId ? product(req.productId) : null;
    App.openModal({
      title: `Customer request ${req.id}`,
      description: requestBadge(req.status),
      body: `<dl class="detail-grid">
          <div><dt>Item</dt><dd>${esc(req.itemDescription)}${p ? ` <span class="muted">(${esc(p.sku)})</span>` : ' <span class="muted">(not in catalog)</span>'}</dd></div>
          <div><dt>Quantity</dt><dd>${req.qty}</dd></div>
          <div><dt>Customer</dt><dd>${esc(req.customerName)}</dd></div>
          <div><dt>Contact</dt><dd>${req.contact ? esc(req.contact) : '<span class="muted">Not given</span>'}</dd></div>
          <div><dt>Needed by</dt><dd>${req.neededBy ? fmtDate(req.neededBy) : '<span class="muted">No date</span>'}</dd></div>
          <div><dt>Notes</dt><dd>${req.notes ? esc(req.notes) : '<span class="muted">None</span>'}</dd></div>
        </dl>
        <h3 class="history-title">History</h3>
        <ol class="history-list">${req.history.map((h) => `<li><span class="history-dot ${h.status}"></span><div><strong>${esc((requestStatus[h.status] || [h.status])[0])}</strong><p>${esc(h.note)}</p><small>${fmtDateTime(h.at)} · ${esc(h.by)}</small></div></li>`).join("")}</ol>
        <div class="form-actions"><button type="button" class="primary-button" data-close>Close</button></div>`,
      onMount(modal) { modal.querySelector("[data-close]").addEventListener("click", App.closeModal); }
    });
  }

  /* ---------- Register pages ---------- */
  App.registerPage({
    id: "billing", label: "Billing counter", group: "Storefront", icon: "register", roles: STORE_ROLES,
    eyebrow: "Storefront · billing counter", title: "Billing counter",
    description: "Ring up a customer's items. Quantity discounts, promo codes, and sales tax are calculated automatically, and a receipt is generated.",
    render: renderBilling
  });
  App.registerPage({
    id: "receipts", label: "Receipts", group: "Storefront", icon: "receipt", roles: STORE_ROLES,
    eyebrow: "Storefront · receipts", title: "Receipts",
    description: "Look up a receipt by its number, print it, replace an item, or cancel it.",
    render: renderReceipts
  });
  App.registerPage({
    id: "customer-requests", label: "Customer requests", group: "Storefront", icon: "request", roles: ALL_ROLES,
    eyebrow: "Storefront → warehouse", title: "Customer requests",
    description: "Items customers asked for that the store doesn't have. The storefront logs them; the inventory manager decides whether to order them.",
    count: () => App.state.customerRequests.filter((r) => r.status === "open").length || null,
    render: renderCustomerRequests
  });

  // Read-only helpers other parts can use (e.g. the summary report in Part 3).
  App.billing = {
    receipts: () => App.state.receipts,
    customerRequests: () => App.state.customerRequests,
    netTotalCents: netTotal,
    calcTotals
  };
})();
