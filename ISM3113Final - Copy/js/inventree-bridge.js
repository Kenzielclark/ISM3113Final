"use strict";

(() => {
  const host = window.StockroomPrototype;
  const seeds = new Map();
  const pages = new Map();
  const roleLabels = {
    "store-employee": "Storefront Employee",
    "store-manager": "Store Manager",
    "inventory-manager": "Inventory Manager (Warehouse)"
  };
  const iconPaths = {
    check: '<path d="m5 12 4 4L19 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    close: '<path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    plus: '<path d="M12 5v14m-7-7h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    minus: '<path d="M5 12h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    alert: '<path d="M12 3 2.8 19h18.4L12 3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9v4m0 3h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    info: '<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/><path d="M12 11v5m0-8h.01" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
    box: '<path d="m4 7 8-4 8 4v10l-8 4-8-4V7Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m4.4 7.2 7.6 3.9 7.6-3.9M12 21v-9.9" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
    register: '<rect x="3" y="10" width="18" height="10" rx="2" stroke="currentColor" stroke-width="1.7"/><path d="M7 10V5h10v5M7 14h2m3 0h2m3 0h0M7 17h10" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 8h6m-6 4h6m-6 4h3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    request: '<path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M14 3v5h5m-9 5h5m-5 4h5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    swap: '<path d="M4 8h13l-3-3M20 16H7l3 3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    ban: '<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.7"/><path d="m6 6 12 12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    print: '<path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M7 14h10v7H7z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" stroke-width="1.7"/><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8L3 12Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="7.5" cy="8.5" r="1.4" fill="currentColor"/>',
    truck: '<path d="M3 6h11v11H3zM14 10h4l3 3v4h-7z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="7" cy="18" r="1.7" stroke="currentColor" stroke-width="1.7"/><circle cx="18" cy="18" r="1.7" stroke="currentColor" stroke-width="1.7"/>',
    clock: '<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.7"/><path d="M12 7v5l3 2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    chart: '<path d="M4 20V10m5 10V4m6 16v-7m5 7V7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M2 20h20" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'
  };

  function attachProductView(state) {
    if (!Object.prototype.hasOwnProperty.call(state, "products")) {
      Object.defineProperty(state, "products", {
        configurable: true,
        enumerable: false,
        get() {
          return this.inventory.filter((item) => typeof item.sku === "string" && item.sku.startsWith("WH-"));
        }
      });
    }
    return state;
  }

  function catalogItem(product) {
    const quantity = product.warehouseStock + product.storefrontStock;
    return {
      ...product,
      price: product.priceCents / 100,
      quantity,
      startingStock: quantity,
      barcode: product.sku,
      manufacturer: product.supplier,
      origin: product.location,
      receivedDate: "",
      expiryDate: product.eolDate || "",
      eolStatus: product.lifecycle === "discontinued" ? "Expired" : product.lifecycle === "ending" ? "Near End-of-Life" : "Active",
      comments: "",
      sourcePart: "storefront"
    };
  }

  function syncInventory(state) {
    state.inventory.forEach((item) => {
      if (!item.sku || !item.sku.startsWith("WH-")) return;
      item.quantity = Math.max(0, item.warehouseStock) + Math.max(0, item.storefrontStock);
      item.price = item.priceCents / 100;
      item.manufacturer = item.supplier || item.manufacturer || "";
      item.origin = item.location || item.origin || "";
      item.lifecycle = item.eolStatus === "Expired" ? "discontinued" : item.eolStatus === "Near End-of-Life" ? "ending" : "active";
    });
  }

  function modalMarkup({ title, description, body, wide }) {
    return `<div class="modal-backdrop" data-modal-backdrop><section class="modal${wide ? " wide" : ""}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <header class="modal-header"><div><h2 id="modal-title">${util.esc(title)}</h2>${description ? `<p>${description}</p>` : ""}</div>
      <button class="modal-close" type="button" data-modal-close aria-label="Close dialog">${App.icon("close")}</button></header>
      <div class="modal-body">${body}</div></section></div>`;
  }

  const util = {
    money(cents) { return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format((cents || 0) / 100); },
    toCents(dollars) { return Math.round(Number(dollars) * 100); },
    esc(value) { return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]); },
    uid(prefix) { return `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`}`; },
    nowISO() { return new Date().toISOString(); },
    daysAgoISO(days, hour = 10, minute = 0) {
      const date = new Date();
      date.setDate(date.getDate() - days);
      date.setHours(hour, minute, 0, 0);
      return date.toISOString();
    },
    todayISODate() {
      const date = new Date();
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    },
    fmtDate(iso) {
      if (!iso) return "—";
      const value = iso.length === 10 ? `${iso}T12:00:00` : iso;
      return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
    },
    fmtDateTime(iso) {
      if (!iso) return "—";
      return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
    },
    daysSince(iso) { return (Date.now() - new Date(iso).getTime()) / 86400000; }
  };

  let lastFocus = null;
  const App = {
    util,
    pages,
    ROLES: [
      { id: "store-employee", label: roleLabels["store-employee"], area: "Storefront" },
      { id: "store-manager", label: roleLabels["store-manager"], area: "Storefront" },
      { id: "inventory-manager", label: roleLabels["inventory-manager"], area: "Warehouse" }
    ],
    icon(name) { return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">${iconPaths[name] || iconPaths.box}</svg>`; },
    notify(message, type) { host.showToast(message); },
    openModal(options) {
      const root = document.getElementById("modal-root");
      this.closeModal();
      lastFocus = document.activeElement;
      root.innerHTML = modalMarkup(options);
      const modal = root.querySelector(".modal");
      root.querySelector("[data-modal-close]").addEventListener("click", () => this.closeModal());
      root.querySelector("[data-modal-backdrop]").addEventListener("mousedown", (event) => {
        if (event.target.hasAttribute("data-modal-backdrop")) this.closeModal();
      });
      if (options.onMount) options.onMount(modal);
      const focusTarget = modal.querySelector("input:not([type=hidden]), select, textarea, button:not(.modal-close)");
      (focusTarget || modal.querySelector(".modal-close")).focus();
      return modal;
    },
    closeModal() {
      const root = document.getElementById("modal-root");
      if (!root || !root.innerHTML) return;
      root.innerHTML = "";
      if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
    },
    confirm({ title, message, confirmLabel = "Confirm", danger = false }) {
      return new Promise((resolve) => {
        let answered = false;
        const modal = this.openModal({
          title,
          body: `<p class="modal-text">${message}</p><div class="form-actions"><button class="secondary-button" type="button" data-answer="no">Cancel</button><button class="${danger ? "danger-solid-button" : "primary-button"}" type="button" data-answer="yes">${util.esc(confirmLabel)}</button></div>`,
          onMount: (dialog) => {
            dialog.querySelectorAll("[data-answer]").forEach((button) => button.addEventListener("click", () => {
              answered = true;
              this.closeModal();
              resolve(button.dataset.answer === "yes");
            }));
          }
        });
        const observer = new MutationObserver(() => {
          if (!document.contains(modal)) {
            observer.disconnect();
            if (!answered) resolve(false);
          }
        });
        observer.observe(document.getElementById("modal-root"), { childList: true });
      });
    },
    registerSeed(key, seedFn) { seeds.set(key, seedFn); },
    registerPage(def) { pages.set(def.id, def); },
    get state() { return attachProductView(host.state); },
    get role() { return host.activeRole; },
    roleLabel(id = host.activeRole) { return roleLabels[id] || id; },
    data: {
      products() { return attachProductView(host.state).products; },
      product(id) { return attachProductView(host.state).products.find((item) => item.id === id); }
    },
    setRole(roleId) {
      if (!roleLabels[roleId]) return;
      host.activeRole = roleId;
      const selector = document.getElementById("demoRoleSelect");
      selector.value = roleId;
      host.render();
      this.save();
    },
    go(pageId) {
      if (!pages.has(pageId)) return;
      const page = pages.get(pageId);
      if (host.activeRole && page.roles && !page.roles.includes(host.activeRole)) {
        host.showToast(`Switch to an authorized demo role to open ${page.label}.`);
        return;
      }
      window.location.hash = pageId;
      host.goToPage(pageId);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    refresh() { host.render(); },
    syncInventory(state = host.state) { syncInventory(state); },
    save() {
      const state = attachProductView(host.state);
      state.role = host.activeRole || state.role;
      syncInventory(state);
      return host.saveState(state);
    },
    logActivity(text, tone = "green") {
      const state = host.state;
      state.activity = state.activity || [];
      state.activity.unshift({ id: util.uid("act"), text, tone, at: util.nowISO() });
      state.activity = state.activity.slice(0, 40);
    },
    initialize() {
      const state = attachProductView(host.state);
      const catalog = seeds.get("catalog")?.();
      if (catalog && Array.isArray(catalog.products)) {
        catalog.products.forEach((product) => {
          const existing = state.inventory.find((item) => item.id === product.id);
          if (existing) {
            const preserved = { ...existing };
            Object.assign(existing, catalogItem(product), preserved);
          }
          else state.inventory.push(catalogItem(product));
        });
      }
      const billing = seeds.get("billing")?.();
      if (billing) {
        Object.entries(billing).forEach(([key, value]) => {
          if (state[key] === undefined) state[key] = value;
        });
      }
      state.role = host.activeRole || state.role || "inventory-manager";
      syncInventory(state);
      host.saveState(state);
    },
    async resetDemo() {
      const confirmed = await this.confirm({
        title: "Reset demo data?",
        message: "This restores the sample inventory, receipts, and customer requests. Changes in this browser will be removed.",
        confirmLabel: "Reset demo data",
        danger: true
      });
      if (!confirmed) return;
      host.setState(host.freshState());
      this.initialize();
      host.render();
      host.showToast("Sample data restored.");
    }
  };

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") App.closeModal();
  });
  window.App = App;
})();
