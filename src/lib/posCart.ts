import type { InvoiceItem, Product } from "@/types";

export type StockLocation = "Jogja" | "Lombok";
export type PosPriceMode = "retail" | "b2b";

export interface PosEditBaseline {
  location: StockLocation;
  qtyByProductId: Record<string, number>;
  qtyByName: Record<string, number>;
}

export interface CartStockConflict {
  index: number;
  productName: string;
  requested: number;
  available: number;
  reason: "missing_product" | "insufficient_stock";
}

export const getProductStockAt = (product: Product, location: StockLocation): number => {
  const raw = location === "Jogja" ? product.stok_jogja : product.stok_lombok;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : 0;
};

/**
 * Menghitung batas stok maksimum yang boleh dipesan untuk satu produk.
 * Pada mode Edit Invoice dengan lokasi gudang yang sama, stok tersedia dihitung
 * termasuk jumlah item lama dari invoice tersebut (karena transaksi Firestore
 * mengembalikan stok lama terlebih dahulu sebelum memotong jumlah baru).
 */
export const getEffectiveMaxStock = (
  product: Product,
  location: StockLocation,
  editBaseline?: PosEditBaseline | null,
): number => {
  const currentStock = getProductStockAt(product, location);
  if (!editBaseline || editBaseline.location !== location) {
    return currentStock;
  }

  const oldQtyById = product.id ? editBaseline.qtyByProductId[product.id] ?? 0 : 0;
  const oldQty = oldQtyById > 0 ? oldQtyById : editBaseline.qtyByName[product.nama_barang] ?? 0;
  return currentStock + Math.max(0, Number(oldQty) || 0);
};

export const getProductPriceByMode = (product: Product, priceMode: PosPriceMode): number => {
  const b2b = Number(product.harga_b2b);
  if (priceMode === "b2b" && Number.isFinite(b2b) && b2b > 0) {
    return b2b;
  }
  const retail = Number(product.harga);
  return Number.isFinite(retail) && retail > 0 ? retail : 0;
};

export const findCartIndexForProduct = (items: InvoiceItem[], product: Product): number => {
  return items.findIndex((item) => {
    if (product.id && item.product_id && item.product_id === product.id) {
      return true;
    }
    return Boolean(item.nama_barang) && item.nama_barang === product.nama_barang;
  });
};

export const getCartQuantityForProduct = (items: InvoiceItem[], product: Product): number => {
  return items.reduce((sum, item) => {
    const matchById = Boolean(product.id && item.product_id && item.product_id === product.id);
    const matchByName = !item.product_id && item.nama_barang === product.nama_barang;
    if (matchById || matchByName) {
      return sum + (Number(item.jumlah) || 0);
    }
    return sum;
  }, 0);
};

export const addProductToCart = (
  items: InvoiceItem[],
  product: Product,
  maxStock: number,
  priceMode: PosPriceMode,
): { items: InvoiceItem[]; blockedReason: "out_of_stock" | "max_stock" | null } => {
  if (maxStock <= 0) {
    return { items, blockedReason: "out_of_stock" };
  }

  const currentQty = getCartQuantityForProduct(items, product);
  if (currentQty >= maxStock) {
    return { items, blockedReason: "max_stock" };
  }

  const existingIdx = findCartIndexForProduct(items, product);
  if (existingIdx >= 0) {
    const next = [...items];
    const current = next[existingIdx];
    const nextQty = (Number(current.jumlah) || 0) + 1;
    const unitPrice = Number(current.harga) || 0;
    next[existingIdx] = {
      ...current,
      product_id: current.product_id || product.id || "",
      jumlah: nextQty,
      subtotal: unitPrice * nextQty,
    };
    return { items: next, blockedReason: null };
  }

  const unitPrice = getProductPriceByMode(product, priceMode);
  const newItem: InvoiceItem = {
    product_id: product.id || "",
    nama_barang: product.nama_barang,
    harga: unitPrice,
    jumlah: 1,
    subtotal: unitPrice,
  };
  return { items: [...items, newItem], blockedReason: null };
};

export const decrementProductInCart = (items: InvoiceItem[], product: Product): InvoiceItem[] => {
  const existingIdx = findCartIndexForProduct(items, product);
  if (existingIdx < 0) return items;

  const current = items[existingIdx];
  const nextQty = (Number(current.jumlah) || 0) - 1;
  if (nextQty <= 0) {
    return items.filter((_, idx) => idx !== existingIdx);
  }

  const next = [...items];
  const unitPrice = Number(current.harga) || 0;
  next[existingIdx] = {
    ...current,
    jumlah: nextQty,
    subtotal: unitPrice * nextQty,
  };
  return next;
};

export const updateCartItemQuantity = (
  items: InvoiceItem[],
  index: number,
  nextQty: number,
  maxStock?: number,
): InvoiceItem[] => {
  if (index < 0 || index >= items.length) return items;
  const sanitized = Math.floor(Number(nextQty));
  if (!Number.isFinite(sanitized) || sanitized <= 0) {
    return items.filter((_, idx) => idx !== index);
  }

  const clamped =
    typeof maxStock === "number" && maxStock > 0 ? Math.min(sanitized, maxStock) : sanitized;
  const next = [...items];
  const current = next[index];
  const unitPrice = Number(current.harga) || 0;
  next[index] = {
    ...current,
    jumlah: clamped,
    subtotal: unitPrice * clamped,
  };
  return next;
};

export const updateCartItemPrice = (
  items: InvoiceItem[],
  index: number,
  nextPrice: number,
): InvoiceItem[] => {
  if (index < 0 || index >= items.length) return items;
  const sanitized = Number(nextPrice);
  const safePrice = Number.isFinite(sanitized) && sanitized >= 0 ? sanitized : 0;
  const next = [...items];
  const current = next[index];
  const qty = Number(current.jumlah) || 0;
  next[index] = {
    ...current,
    harga: safePrice,
    subtotal: safePrice * qty,
  };
  return next;
};

export const applyPriceModeToCart = (
  items: InvoiceItem[],
  products: Product[],
  priceMode: PosPriceMode,
): InvoiceItem[] => {
  return items.map((item) => {
    const product = item.product_id
      ? products.find((p) => p.id === item.product_id)
      : products.find((p) => p.nama_barang === item.nama_barang);
    if (!product) return item;

    const unitPrice = getProductPriceByMode(product, priceMode);
    const qty = Number(item.jumlah) || 0;
    return {
      ...item,
      product_id: item.product_id || product.id || "",
      harga: unitPrice,
      subtotal: unitPrice * qty,
    };
  });
};

export const getCartStockConflicts = (
  items: InvoiceItem[],
  products: Product[],
  location: StockLocation,
  editBaseline?: PosEditBaseline | null,
): CartStockConflict[] => {
  const conflicts: CartStockConflict[] = [];
  const totalQtyByKey = new Map<string, number>();

  items.forEach((item) => {
    if (!item.nama_barang || (Number(item.jumlah) || 0) <= 0) return;
    const product = item.product_id
      ? products.find((p) => p.id === item.product_id)
      : products.find((p) => p.nama_barang === item.nama_barang);
    const key = product?.id || item.product_id || item.nama_barang;
    totalQtyByKey.set(key, (totalQtyByKey.get(key) || 0) + (Number(item.jumlah) || 0));
  });

  items.forEach((item, index) => {
    if (!item.nama_barang || (Number(item.jumlah) || 0) <= 0) return;
    const product = item.product_id
      ? products.find((p) => p.id === item.product_id)
      : products.find((p) => p.nama_barang === item.nama_barang);

    if (!product?.id) {
      conflicts.push({
        index,
        productName: item.nama_barang,
        requested: Number(item.jumlah) || 0,
        available: 0,
        reason: "missing_product",
      });
      return;
    }

    const available = getEffectiveMaxStock(product, location, editBaseline);
    const requestedTotal = totalQtyByKey.get(product.id) || Number(item.jumlah) || 0;
    if (requestedTotal > available) {
      conflicts.push({
        index,
        productName: product.nama_barang,
        requested: requestedTotal,
        available,
        reason: "insufficient_stock",
      });
    }
  });

  return conflicts;
};

/**
 * Membersihkan item keranjang sebelum dikirim ke Firestore agar tidak pernah
 * membawa field undefined atau angka NaN.
 */
export const sanitizeInvoiceItemsForSave = (
  items: InvoiceItem[],
  products: Product[],
): InvoiceItem[] => {
  return items
    .filter((item) => Boolean(item.nama_barang?.trim()) && (Number(item.jumlah) || 0) > 0)
    .map((item) => {
      const matched = item.product_id
        ? products.find((p) => p.id === item.product_id)
        : products.find((p) => p.nama_barang === item.nama_barang);
      const harga = Number.isFinite(Number(item.harga)) ? Math.max(0, Number(item.harga)) : 0;
      const jumlah = Math.max(1, Math.floor(Number(item.jumlah) || 1));
      return {
        product_id: item.product_id || matched?.id || "",
        nama_barang: item.nama_barang.trim(),
        harga,
        jumlah,
        subtotal: harga * jumlah,
      };
    });
};
