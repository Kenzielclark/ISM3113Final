"use strict";

/*
 * data.js — shared sample product catalog used by every part of the site.
 * Products are based on the paired group's Stockwise prototype catalog,
 * with a warehouse location (interview DR-01) and a 30-day sales count
 * (interview DR-02) added.
 *
 * Money is stored in cents (priceCents: 8950 = $89.50).
 * lifecycle: "active" | "ending" (end of life approaching) | "discontinued"
 */
(() => {
  const { daysAgoISO } = App.util;
  const dateOnly = (daysAgo) => daysAgoISO(daysAgo).slice(0, 10);

  App.registerSeed("catalog", () => ({
    products: [
      { id: "p-1001", sku: "WH-1001", name: "Wireless Barcode Scanner", category: "Equipment", priceCents: 8950, warehouseStock: 18, storefrontStock: 7, reorderPoint: 12, supplier: "Northstar Supply Co.", location: "Aisle 1 · Bay A · Shelf 2", unitsSold30d: 14, lifecycle: "active", eolDate: null },
      { id: "p-1002", sku: "WH-1002", name: "Thermal Receipt Paper", category: "Supplies", priceCents: 1899, warehouseStock: 9, storefrontStock: 14, reorderPoint: 15, supplier: "Meridian Office Goods", location: "Aisle 3 · Bay C · Shelf 1", unitsSold30d: 41, lifecycle: "active", eolDate: null },
      { id: "p-1003", sku: "WH-1003", name: "Compact Label Printer", category: "Equipment", priceCents: 14900, warehouseStock: 6, storefrontStock: 4, reorderPoint: 10, supplier: "Northstar Supply Co.", location: "Aisle 1 · Bay B · Shelf 1", unitsSold30d: 9, lifecycle: "active", eolDate: null },
      { id: "p-1004", sku: "WH-1004", name: "Packing Tape — Clear", category: "Packaging", priceCents: 475, warehouseStock: 42, storefrontStock: 21, reorderPoint: 18, supplier: "Meridian Office Goods", location: "Aisle 4 · Bay A · Shelf 3", unitsSold30d: 63, lifecycle: "active", eolDate: null },
      { id: "p-1005", sku: "WH-1005", name: "Protective Shipping Mailer", category: "Packaging", priceCents: 1240, warehouseStock: 11, storefrontStock: 18, reorderPoint: 20, supplier: "Evergreen Packaging", location: "Aisle 4 · Bay B · Shelf 2", unitsSold30d: 37, lifecycle: "active", eolDate: null },
      { id: "p-1006", sku: "WH-1006", name: "USB-C Docking Station", category: "Electronics", priceCents: 12999, warehouseStock: 24, storefrontStock: 9, reorderPoint: 8, supplier: "Summit Tech Distribution", location: "Aisle 2 · Bay A · Shelf 3", unitsSold30d: 11, lifecycle: "active", eolDate: null },
      { id: "p-1007", sku: "WH-1007", name: "Adjustable Monitor Stand", category: "Furniture", priceCents: 5400, warehouseStock: 5, storefrontStock: 3, reorderPoint: 8, supplier: "Summit Tech Distribution", location: "Aisle 5 · Bay A · Floor", unitsSold30d: 6, lifecycle: "active", eolDate: null },
      { id: "p-1008", sku: "WH-1008", name: "Inventory Count Sheet Pad", category: "Supplies", priceCents: 725, warehouseStock: 31, storefrontStock: 17, reorderPoint: 10, supplier: "Meridian Office Goods", location: "Aisle 3 · Bay A · Shelf 2", unitsSold30d: 22, lifecycle: "active", eolDate: null },
      { id: "p-1009", sku: "WH-1009", name: "Ergonomic Wireless Mouse", category: "Electronics", priceCents: 3295, warehouseStock: 14, storefrontStock: 11, reorderPoint: 12, supplier: "Summit Tech Distribution", location: "Aisle 2 · Bay B · Shelf 1", unitsSold30d: 18, lifecycle: "active", eolDate: null },
      { id: "p-1010", sku: "WH-1010", name: "Heavy-Duty Carton Cutter", category: "Equipment", priceCents: 1650, warehouseStock: 3, storefrontStock: 8, reorderPoint: 9, supplier: "Evergreen Packaging", location: "Aisle 1 · Bay C · Shelf 3", unitsSold30d: 12, lifecycle: "active", eolDate: null },
      { id: "p-1011", sku: "WH-1011", name: "Bluetooth Handheld Terminal", category: "Electronics", priceCents: 21900, warehouseStock: 7, storefrontStock: 2, reorderPoint: 6, supplier: "Northstar Supply Co.", location: "Aisle 2 · Bay C · Shelf 2", unitsSold30d: 3, lifecycle: "ending", eolDate: dateOnly(-34) },
      { id: "p-1012", sku: "WH-1012", name: "Shelf Label Holder — 50 pack", category: "Supplies", priceCents: 2375, warehouseStock: 0, storefrontStock: 6, reorderPoint: 14, supplier: "Meridian Office Goods", location: "Aisle 3 · Bay B · Shelf 3", unitsSold30d: 16, lifecycle: "active", eolDate: null },
      { id: "p-1013", sku: "WH-1013", name: "Legacy Serial Adapter", category: "Electronics", priceCents: 2800, warehouseStock: 2, storefrontStock: 1, reorderPoint: 5, supplier: "Summit Tech Distribution", location: "Aisle 2 · Bay D · Shelf 1", unitsSold30d: 2, lifecycle: "ending", eolDate: dateOnly(-12) },
      { id: "p-1014", sku: "WH-1014", name: "Desktop Label Roll — 2024 series", category: "Supplies", priceCents: 950, warehouseStock: 0, storefrontStock: 0, reorderPoint: 8, supplier: "Meridian Office Goods", location: "Aisle 3 · Bay D · Shelf 1", unitsSold30d: 0, lifecycle: "discontinued", eolDate: dateOnly(15) }
    ]
  }));

  // Shared lookup helpers any part can use.
  App.data = {
    products: () => App.state.products,
    product: (id) => App.state.products.find((p) => p.id === id)
  };
})();
