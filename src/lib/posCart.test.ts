import { describe, expect, it } from "vitest";
import type { InvoiceItem, Product } from "@/types";
import {
  addProductToCart,
  applyPriceModeToCart,
  decrementProductInCart,
  getCartStockConflicts,
  getEffectiveMaxStock,
  getProductPriceByMode,
  sanitizeInvoiceItemsForSave,
  updateCartItemPrice,
  updateCartItemQuantity,
  type PosEditBaseline,
} from "./posCart";

const sampleProducts: Product[] = [
  {
    id: "prod-aurora",
    nama_barang: "Aurora",
    divisi: "Roastery",
    stok_jogja: 2,
    stok_lombok: 5,
    total_stok: 7,
    harga: 370000,
    harga_b2b: 350000,
  },
  {
    id: "prod-sirup",
    nama_barang: "Sirup - Lemon",
    divisi: "Warehouse",
    stok_jogja: 0,
    stok_lombok: 4,
    total_stok: 4,
    harga: 50000,
  },
];

describe("posCart helpers", () => {
  it("menambah produk ke keranjang dan menahan saat mencapai stok maksimum", () => {
    const aurora = sampleProducts[0];
    const r1 = addProductToCart([], aurora, 2, "retail");
    expect(r1.blockedReason).toBeNull();
    expect(r1.items).toHaveLength(1);
    expect(r1.items[0]).toMatchObject({
      product_id: "prod-aurora",
      nama_barang: "Aurora",
      harga: 370000,
      jumlah: 1,
      subtotal: 370000,
    });

    const r2 = addProductToCart(r1.items, aurora, 2, "retail");
    expect(r2.blockedReason).toBeNull();
    expect(r2.items[0].jumlah).toBe(2);
    expect(r2.items[0].subtotal).toBe(740000);

    const r3 = addProductToCart(r2.items, aurora, 2, "retail");
    expect(r3.blockedReason).toBe("max_stock");
    expect(r3.items[0].jumlah).toBe(2);
  });

  it("menolak produk yang stoknya 0 di gudang terpilih", () => {
    const sirup = sampleProducts[1];
    const res = addProductToCart([], sirup, 0, "retail");
    expect(res.blockedReason).toBe("out_of_stock");
    expect(res.items).toHaveLength(0);
  });

  it("mengurangi jumlah produk dan menghapus saat mencapai 0", () => {
    const aurora = sampleProducts[0];
    const initial: InvoiceItem[] = [
      { product_id: "prod-aurora", nama_barang: "Aurora", harga: 370000, jumlah: 2, subtotal: 740000 },
    ];
    const afterOne = decrementProductInCart(initial, aurora);
    expect(afterOne).toHaveLength(1);
    expect(afterOne[0].jumlah).toBe(1);
    expect(afterOne[0].subtotal).toBe(370000);

    const afterZero = decrementProductInCart(afterOne, aurora);
    expect(afterZero).toHaveLength(0);
  });

  it("memilih harga B2B bila tersedia dan fallback ke retail bila tidak ada", () => {
    expect(getProductPriceByMode(sampleProducts[0], "b2b")).toBe(350000);
    expect(getProductPriceByMode(sampleProducts[1], "b2b")).toBe(50000);

    const cart: InvoiceItem[] = [
      { product_id: "prod-aurora", nama_barang: "Aurora", harga: 370000, jumlah: 2, subtotal: 740000 },
    ];
    const switched = applyPriceModeToCart(cart, sampleProducts, "b2b");
    expect(switched[0].harga).toBe(350000);
    expect(switched[0].subtotal).toBe(700000);
  });

  it("menghitung batas stok edit invoice dengan akurat di lokasi sama vs lokasi berbeda", () => {
    const aurora = sampleProducts[0]; // stok Jogja = 2, Lombok = 5
    const baseline: PosEditBaseline = {
      location: "Jogja",
      qtyByProductId: { "prod-aurora": 3 },
      qtyByName: { Aurora: 3 },
    };

    // Di gudang yang sama (Jogja), stok efektif = 2 + 3 = 5
    expect(getEffectiveMaxStock(aurora, "Jogja", baseline)).toBe(5);
    // Jika user mengganti gudang ke Lombok, stok efektif tetap stok Lombok murni (5)
    expect(getEffectiveMaxStock(aurora, "Lombok", baseline)).toBe(5);
  });

  it("mendeteksi konflik stok saat berpindah gudang", () => {
    const cart: InvoiceItem[] = [
      { product_id: "prod-aurora", nama_barang: "Aurora", harga: 370000, jumlah: 4, subtotal: 1480000 },
    ];
    expect(getCartStockConflicts(cart, sampleProducts, "Lombok")).toHaveLength(0);

    const conflicts = getCartStockConflicts(cart, sampleProducts, "Jogja");
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({
      productName: "Aurora",
      requested: 4,
      available: 2,
      reason: "insufficient_stock",
    });
  });

  it("memperbarui jumlah, harga manual nego, dan membersihkan field undefined sebelum simpan", () => {
    const base: InvoiceItem[] = [
      { nama_barang: "Aurora", harga: 370000, jumlah: 1, subtotal: 370000 },
      { nama_barang: "", harga: 0, jumlah: 1, subtotal: 0 },
    ];
    const withQty = updateCartItemQuantity(base, 0, 5, 3);
    expect(withQty[0].jumlah).toBe(3);

    const withNego = updateCartItemPrice(withQty, 0, 340000);
    expect(withNego[0].subtotal).toBe(1020000);

    const clean = sanitizeInvoiceItemsForSave(withNego, sampleProducts);
    expect(clean).toHaveLength(1);
    expect(clean[0]).toEqual({
      product_id: "prod-aurora",
      nama_barang: "Aurora",
      harga: 340000,
      jumlah: 3,
      subtotal: 1020000,
    });
    expect(Object.values(clean[0]).every((v) => v !== undefined)).toBe(true);
  });
});
