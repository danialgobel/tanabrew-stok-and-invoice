import { useMemo, useState } from "react";
import { Coffee, Minus, Package, Plus, Search, X } from "lucide-react";
import type { InvoiceItem, Product } from "@/types";
import { getProductDivision, type ProductDivision } from "@/lib/productDivision";
import {
  getCartQuantityForProduct,
  getEffectiveMaxStock,
  getProductPriceByMode,
  type PosEditBaseline,
  type PosPriceMode,
  type StockLocation,
} from "@/lib/posCart";
import { Skeleton } from "@/components/Skeleton";

interface PosProductCatalogProps {
  products: Product[];
  loading: boolean;
  items: InvoiceItem[];
  stockLocation: StockLocation;
  priceMode: PosPriceMode;
  editBaseline?: PosEditBaseline | null;
  formatPrice: (amount: number) => string;
  onChangeStockLocation: (location: StockLocation) => void;
  onChangePriceMode: (mode: PosPriceMode) => void;
  onAddProduct: (product: Product, sourceEl?: HTMLElement | null) => void;
  onDecrementProduct: (product: Product) => void;
}

export default function PosProductCatalog({
  products,
  loading,
  items,
  stockLocation,
  priceMode,
  editBaseline,
  formatPrice,
  onChangeStockLocation,
  onChangePriceMode,
  onAddProduct,
  onDecrementProduct,
}: PosProductCatalogProps) {
  const [search, setSearch] = useState("");
  const [divisionFilter, setDivisionFilter] = useState<"Semua" | ProductDivision>("Semua");
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const counts = useMemo(() => {
    let roastery = 0;
    let warehouse = 0;
    products.forEach((p) => {
      if (getProductDivision(p) === "Roastery") roastery += 1;
      else warehouse += 1;
    });
    return { all: products.length, roastery, warehouse };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (divisionFilter !== "Semua" && getProductDivision(p) !== divisionFilter) {
          return false;
        }
        if (onlyAvailable && getEffectiveMaxStock(p, stockLocation, editBaseline) <= 0) {
          return false;
        }
        if (q) {
          const name = (p.nama_barang || "").toLowerCase();
          const cat = (p.kategori || "").toLowerCase();
          if (!name.includes(q) && !cat.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aStock = getEffectiveMaxStock(a, stockLocation, editBaseline);
        const bStock = getEffectiveMaxStock(b, stockLocation, editBaseline);
        if (aStock > 0 && bStock <= 0) return -1;
        if (aStock <= 0 && bStock > 0) return 1;
        return (a.nama_barang || "").localeCompare(b.nama_barang || "", "id");
      });
  }, [products, search, divisionFilter, onlyAvailable, stockLocation, editBaseline]);

  return (
    <div className="space-y-3 min-w-0">
      {/* Control Bar: Gudang, Mode Harga, Pencarian & Filter */}
      <div className="rounded-xl border border-border bg-card p-3 sm:p-3.5 space-y-2.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Pilihan Gudang */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-muted-foreground">Gudang:</span>
            <div
              role="group"
              aria-label="Pilih lokasi gudang stok keluar"
              className="inline-flex rounded-lg border border-border bg-muted/60 p-0.5 text-xs font-bold"
            >
              {(["Jogja", "Lombok"] as const).map((loc) => {
                const active = stockLocation === loc;
                return (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => onChangeStockLocation(loc)}
                    className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                      active
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {loc}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pilihan Mode Harga */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-muted-foreground">Harga:</span>
            <div
              role="group"
              aria-label="Pilih mode harga produk"
              className="inline-flex rounded-lg border border-border bg-muted/60 p-0.5 text-xs font-bold"
            >
              <button
                type="button"
                onClick={() => onChangePriceMode("retail")}
                className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                  priceMode === "retail"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Retail
              </button>
              <button
                type="button"
                onClick={() => onChangePriceMode("b2b")}
                className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                  priceMode === "b2b"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                B2B
              </button>
            </div>
          </div>
        </div>

        {/* Pencarian */}
        <div className="flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 focus-within:ring-2 focus-within:ring-ring">
          <Search size={15} className="text-muted-foreground shrink-0" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari produk kopi, sirup, susu..."
            aria-label="Cari produk kasir"
            className="min-w-0 flex-1 bg-transparent text-base sm:text-sm outline-none placeholder:text-muted-foreground"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Hapus pencarian"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Filter Divisi & Stok Tersedia */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setDivisionFilter("Semua")}
            className={`shrink-0 rounded-lg border px-2.5 py-1.5 transition-colors cursor-pointer ${
              divisionFilter === "Semua"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            Semua ({counts.all})
          </button>
          <button
            type="button"
            onClick={() => setDivisionFilter("Roastery")}
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 transition-colors cursor-pointer ${
              divisionFilter === "Roastery"
                ? "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            <Coffee size={13} aria-hidden="true" />
            <span>Roastery ({counts.roastery})</span>
          </button>
          <button
            type="button"
            onClick={() => setDivisionFilter("Warehouse")}
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 transition-colors cursor-pointer ${
              divisionFilter === "Warehouse"
                ? "border-blue-500/40 bg-blue-500/15 text-blue-800 dark:text-blue-300"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            <Package size={13} aria-hidden="true" />
            <span>Warehouse ({counts.warehouse})</span>
          </button>
          <button
            type="button"
            onClick={() => setOnlyAvailable((prev) => !prev)}
            className={`ml-auto shrink-0 rounded-lg border px-2.5 py-1.5 transition-colors cursor-pointer ${
              onlyAvailable
                ? "border-primary/40 bg-primary/15 text-primary"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            {onlyAvailable ? "✓ Tersedia" : "Tersedia"}
          </button>
        </div>
      </div>

      {/* Grid Kartu Produk POS (3 col HP, 4 col Tablet, 4-5 col Desktop Split) */}
      {loading ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2 sm:gap-2.5">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div key={idx} className="rounded-xl border border-border bg-card overflow-hidden p-1.5 space-y-2">
              <Skeleton className="aspect-square w-full rounded-lg" />
              <Skeleton className="h-3.5 w-4/5" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-xl border border-border bg-card px-4 py-10 text-center space-y-2">
          <p className="text-sm font-semibold text-foreground">Produk tidak ditemukan</p>
          <p className="text-xs text-muted-foreground">
            Coba ubah kata kunci pencarian, divisi, atau matikan filter Tersedia.
          </p>
          {(search || divisionFilter !== "Semua" || onlyAvailable) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setDivisionFilter("Semua");
                setOnlyAvailable(false);
              }}
              className="mt-1 inline-flex items-center rounded-lg border border-border bg-muted px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted/80 cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2 sm:gap-2.5">
          {filteredProducts.map((product) => {
            const maxStock = getEffectiveMaxStock(product, stockLocation, editBaseline);
            const isOut = maxStock <= 0;
            const isLow = maxStock > 0 && maxStock <= 5;
            const qtyInCart = getCartQuantityForProduct(items, product);
            const hasConflict = qtyInCart > maxStock;
            const isRoastery = getProductDivision(product) === "Roastery";
            const unitPrice = getProductPriceByMode(product, priceMode);
            const usesB2bPrice = priceMode === "b2b" && Number(product.harga_b2b) > 0;

            return (
              <div
                key={product.id || product.nama_barang}
                data-pos-card
                className={`rounded-xl border overflow-hidden flex flex-col justify-between bg-card shadow-sm transition-ui ${
                  hasConflict
                    ? "border-destructive ring-2 ring-destructive/60"
                    : qtyInCart > 0
                    ? "border-primary ring-2 ring-primary/60"
                    : isOut
                    ? "border-border/60 opacity-60"
                    : "border-border hover:border-primary/50 hover:shadow-md"
                }`}
              >
                {/* Area Klik Utama: Foto 1:1 + Info Produk */}
                <button
                  type="button"
                  disabled={isOut}
                  onClick={(e) => {
                    const imgBox = e.currentTarget.querySelector<HTMLElement>("[data-pos-thumb]");
                    onAddProduct(product, imgBox || e.currentTarget);
                  }}
                  aria-label={
                    isOut
                      ? `${product.nama_barang} stok habis di gudang ${stockLocation}`
                      : `Tambah ${product.nama_barang} ke keranjang`
                  }
                  className={`flex-1 flex flex-col text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isOut ? "cursor-not-allowed" : "cursor-pointer active:scale-[0.985] transition-transform"
                  }`}
                >
                  {/* Bingkai Foto 1:1 selaras dengan StockProductCard */}
                  <div className="w-full p-1.5 bg-muted/25 dark:bg-neutral-900 border-b border-border">
                    <div
                      data-pos-thumb
                      className="relative aspect-square w-full rounded-lg bg-white dark:bg-neutral-800 ring-1 ring-border/50 dark:ring-white/10 flex items-center justify-center overflow-hidden"
                    >
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.nama_barang || "Foto produk"}
                          width={240}
                          height={240}
                          loading="lazy"
                          decoding="async"
                          className={`h-full w-full object-cover dark:brightness-[0.84] dark:contrast-[1.04] ${
                            isOut ? "grayscale opacity-65" : ""
                          }`}
                        />
                      ) : (
                        <div className="h-full w-full bg-muted/40 flex items-center justify-center text-muted-foreground/50">
                          {isRoastery ? (
                            <Coffee size={22} aria-hidden="true" />
                          ) : (
                            <Package size={22} aria-hidden="true" />
                          )}
                        </div>
                      )}

                      {/* Badge Divisi */}
                      <span
                        className={`absolute top-1 left-1 px-1 py-0.5 rounded text-[9px] font-bold shadow-sm border leading-none ${
                          isRoastery
                            ? "bg-white/95 text-amber-800 border-amber-500/25 dark:bg-neutral-900/90 dark:text-amber-300 dark:border-amber-400/30"
                            : "bg-white/95 text-blue-700 border-blue-500/25 dark:bg-neutral-900/90 dark:text-blue-300 dark:border-blue-400/30"
                        }`}
                      >
                        {isRoastery ? "RST" : "WH"}
                      </span>

                      {/* Badge Qty Keranjang (jika terpilih) atau Stok */}
                      {qtyInCart > 0 ? (
                        <span
                          className={`absolute top-1 right-1 min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-extrabold shadow flex items-center justify-center ${
                            hasConflict
                              ? "bg-destructive text-destructive-foreground"
                              : "bg-primary text-primary-foreground"
                          }`}
                        >
                          {qtyInCart}
                        </span>
                      ) : (
                        <span
                          className={`absolute top-1 right-1 px-1.5 py-0.5 rounded text-[9px] font-bold shadow-sm leading-none ${
                            isOut
                              ? "bg-destructive text-destructive-foreground"
                              : isLow
                              ? "bg-amber-200 text-amber-950 border border-amber-400/60 dark:bg-amber-300 dark:text-amber-950"
                              : "bg-black/75 text-white"
                          }`}
                        >
                          {isOut ? "Habis" : maxStock}
                        </span>
                      )}

                      {/* Label Stok saat item sudah ada di keranjang */}
                      {qtyInCart > 0 && (
                        <span
                          className={`absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-bold leading-none shadow-sm ${
                            hasConflict
                              ? "bg-destructive text-destructive-foreground"
                              : "bg-black/75 text-white"
                          }`}
                        >
                          Stok {maxStock}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Nama & Harga */}
                  <div className="p-1.5 sm:p-2 flex-1 flex flex-col justify-between gap-1">
                    <h3
                      title={product.nama_barang}
                      className="text-[11px] sm:text-xs font-bold text-foreground leading-tight line-clamp-2 min-h-[28px]"
                    >
                      {product.nama_barang}
                    </h3>
                    <div className="flex items-baseline justify-between gap-1">
                      <p
                        className={`text-[11px] sm:text-xs font-extrabold truncate ${
                          usesB2bPrice
                            ? "text-blue-600 dark:text-blue-400"
                            : "text-primary"
                        }`}
                      >
                        {formatPrice(unitPrice)}
                      </p>
                      {usesB2bPrice && (
                        <span className="text-[9px] font-bold text-blue-600 dark:text-blue-400 shrink-0">
                          B2B
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                {/* Kontrol Cepat - / + saat sudah di keranjang */}
                {qtyInCart > 0 && (
                  <div className="px-1.5 pb-1.5 sm:px-2 sm:pb-2 pt-1 border-t border-border/70 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDecrementProduct(product)}
                      aria-label={`Kurangi ${product.nama_barang}`}
                      className="flex-1 h-7 sm:h-8 rounded-lg bg-muted hover:bg-muted/80 text-foreground flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Minus size={13} aria-hidden="true" />
                    </button>
                    <span
                      className={`min-w-[22px] text-center text-xs font-extrabold tabular-nums ${
                        hasConflict ? "text-destructive" : "text-foreground"
                      }`}
                    >
                      {qtyInCart}
                    </span>
                    <button
                      type="button"
                      disabled={qtyInCart >= maxStock}
                      onClick={(e) => {
                        const cardRoot = e.currentTarget.closest<HTMLElement>("[data-pos-card]");
                        const imgBox = cardRoot?.querySelector<HTMLElement>("[data-pos-thumb]");
                        onAddProduct(product, imgBox || e.currentTarget);
                      }}
                      aria-label={`Tambah ${product.nama_barang}`}
                      className="flex-1 h-7 sm:h-8 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Plus size={13} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
