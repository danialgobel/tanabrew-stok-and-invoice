import { AlertTriangle, CheckCircle2, Minus, Package, Plus, ShoppingCart, Trash2, X } from "lucide-react";
import type { InvoiceItem, Product } from "@/types";
import {
  getEffectiveMaxStock,
  type CartStockConflict,
  type PosEditBaseline,
  type StockLocation,
} from "@/lib/posCart";
import { MagneticButton } from "@/components/motion/MagneticButton";

interface PosCartPanelProps {
  isEditMode: boolean;
  noInvoice: string;
  tanggal: string;
  customer: string;
  filteredCustomers: string[];
  showSuggestions: boolean;
  stockLocation: StockLocation;
  items: InvoiceItem[];
  products: Product[];
  editBaseline?: PosEditBaseline | null;
  conflicts: CartStockConflict[];
  subtotal: number;
  diskon: number;
  total: number;
  jumlahDibayar: number;
  sisa: number;
  status: string;
  saving: boolean;
  loadingProducts: boolean;
  isSheet?: boolean;
  cartHeaderRef?: React.RefObject<HTMLDivElement>;
  formatPrice: (amount: number) => string;
  onCloseSheet?: () => void;
  onChangeTanggal: (value: string) => void;
  onChangeCustomer: (value: string) => void;
  onFocusCustomer: () => void;
  onBlurCustomer: () => void;
  onSelectCustomerSuggestion: (name: string) => void;
  onChangeItemQty: (index: number, nextQty: number, maxStock?: number) => void;
  onChangeItemPrice: (index: number, nextPrice: number) => void;
  onRemoveItem: (index: number) => void;
  onClearCart: () => void;
  onChangeDiskon: (value: number) => void;
  onChangeJumlahDibayar: (value: number) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export default function PosCartPanel({
  isEditMode,
  noInvoice,
  tanggal,
  customer,
  filteredCustomers,
  showSuggestions,
  stockLocation,
  items,
  products,
  editBaseline,
  conflicts,
  subtotal,
  diskon,
  total,
  jumlahDibayar,
  sisa,
  status,
  saving,
  loadingProducts,
  isSheet = false,
  cartHeaderRef,
  formatPrice,
  onCloseSheet,
  onChangeTanggal,
  onChangeCustomer,
  onFocusCustomer,
  onBlurCustomer,
  onSelectCustomerSuggestion,
  onChangeItemQty,
  onChangeItemPrice,
  onRemoveItem,
  onClearCart,
  onChangeDiskon,
  onChangeJumlahDibayar,
  onSubmit,
}: PosCartPanelProps) {
  const totalUnit = items.reduce((sum, item) => sum + (Number(item.jumlah) || 0), 0);
  const conflictIndexSet = new Set(conflicts.map((c) => c.index));
  const hasConflicts = conflicts.length > 0;
  const canSubmit = !saving && !loadingProducts && items.length > 0 && !hasConflicts;
  const idPrefix = isSheet ? "pos-sheet" : "pos-desktop";

  return (
    <form
      onSubmit={onSubmit}
      className={
        isSheet
          ? "flex flex-col flex-1 min-h-0 w-full min-w-0 max-h-[86dvh] overflow-hidden"
          : "rounded-xl border border-border bg-card shadow-sm flex flex-col w-full min-w-0 overflow-x-hidden lg:sticky lg:top-6"
      }
    >
      {/* Header Keranjang */}
      <div
        ref={cartHeaderRef}
        className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border shrink-0"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ShoppingCart size={16} className="text-primary shrink-0" aria-hidden="true" />
            <h2 className="text-sm font-bold text-foreground truncate">
              {isEditMode ? `Edit ${noInvoice}` : "Keranjang Invoice"}
            </h2>
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1.5">
            <Package size={12} aria-hidden="true" />
            <span>
              Gudang <b className="text-foreground">{stockLocation}</b> · {totalUnit} unit
            </span>
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearCart}
              className="rounded-lg px-2 py-1 text-[11px] font-semibold text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
            >
              Kosongkan
            </button>
          )}
          {isSheet && onCloseSheet && (
            <button
              type="button"
              onClick={onCloseSheet}
              aria-label="Tutup keranjang"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Isi Keranjang Scrollable (dikunci vertikal saja agar tidak geser kanan-kiri di HP) */}
      <div
        className={`flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y p-4 space-y-3.5 ${
          isSheet ? "" : "lg:max-h-[calc(100dvh-11rem)]"
        }`}
      >
        {/* Tanggal & Customer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2.5 min-w-0">
          <div className="min-w-0">
            <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
              Tanggal
            </label>
            <input
              type="date"
              value={tanggal}
              onChange={(e) => onChangeTanggal(e.target.value)}
              className="w-full min-w-0 max-w-full rounded-lg border border-input bg-background px-2.5 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              required
            />
          </div>

          <div className="relative min-w-0">
            <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
              Customer
            </label>
            <input
              type="text"
              placeholder="Nama customer..."
              value={customer}
              onChange={(e) => onChangeCustomer(e.target.value)}
              onFocus={onFocusCustomer}
              onBlur={onBlurCustomer}
              className="w-full min-w-0 max-w-full rounded-lg border border-input bg-background px-2.5 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              required
            />
            {showSuggestions && filteredCustomers.length > 0 && (
              <div className="absolute left-0 right-0 z-50 mt-1 max-h-44 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-md">
                <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase">
                  Customer Sering Ditulis
                </div>
                {filteredCustomers.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSelectCustomerSuggestion(name);
                    }}
                    className="flex w-full items-center rounded-md px-2 py-1.5 text-xs text-foreground hover:bg-accent hover:text-accent-foreground text-left cursor-pointer"
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Peringatan Konflik Stok */}
        {hasConflicts && (
          <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive space-y-1">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertTriangle size={14} aria-hidden="true" />
              <span>Stok Gudang {stockLocation} Tidak Mencukupi</span>
            </div>
            <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
              {conflicts.map((c) => (
                <li key={`${c.index}-${c.productName}`}>
                  <b>{c.productName}</b>: diminta {c.requested}, tersedia{" "}
                  {c.reason === "missing_product" ? "tidak ditemukan" : c.available}.
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Daftar Item */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
            <span>Item Dipilih ({items.length})</span>
            {!isEditMode && <span className="text-primary">No. INV Otomatis</span>}
          </div>

          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/25 px-4 py-6 text-center space-y-1">
              <p className="text-xs font-semibold text-foreground">Keranjang masih kosong</p>
              <p className="text-[11px] text-muted-foreground">
                Klik kartu produk di katalog untuk langsung menambahkan barang.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((item, idx) => {
                const product = item.product_id
                  ? products.find((p) => p.id === item.product_id)
                  : products.find((p) => p.nama_barang === item.nama_barang);
                const maxStock = product
                  ? getEffectiveMaxStock(product, stockLocation, editBaseline)
                  : undefined;
                const isConflict = conflictIndexSet.has(idx);

                return (
                  <div
                    key={`${item.product_id || item.nama_barang}-${idx}`}
                    className={`rounded-xl border p-2.5 space-y-2 ${
                      isConflict
                        ? "border-destructive/60 bg-destructive/5"
                        : "border-border bg-background/60"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {product?.image_url ? (
                        <img
                          src={product.image_url}
                          alt={item.nama_barang}
                          width={36}
                          height={36}
                          className="h-9 w-9 rounded-lg object-cover border border-border bg-white dark:bg-neutral-800 shrink-0 dark:brightness-[0.86]"
                        />
                      ) : (
                        <div className="h-9 w-9 rounded-lg border border-border bg-muted/50 flex items-center justify-center text-muted-foreground shrink-0">
                          <Package size={15} aria-hidden="true" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-foreground leading-snug break-words">
                          {item.nama_barang}
                        </p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            isConflict ? "text-destructive font-semibold" : "text-muted-foreground"
                          }`}
                        >
                          {typeof maxStock === "number"
                            ? isConflict
                              ? `Stok ${stockLocation} hanya ${maxStock} unit`
                              : `Sisa ${stockLocation}: ${maxStock} · Subtotal Rp ${formatPrice(item.subtotal)}`
                            : `Subtotal Rp ${formatPrice(item.subtotal)}`}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(idx)}
                        aria-label={`Hapus ${item.nama_barang}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60">
                      {/* Kontrol Jumlah */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onChangeItemQty(idx, (Number(item.jumlah) || 1) - 1, maxStock)}
                          aria-label={`Kurangi jumlah ${item.nama_barang}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-card hover:bg-muted text-foreground cursor-pointer"
                        >
                          <Minus size={13} aria-hidden="true" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={typeof maxStock === "number" && maxStock > 0 ? maxStock : undefined}
                          value={item.jumlah || ""}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (val >= 1) onChangeItemQty(idx, val, maxStock);
                          }}
                          aria-label={`Jumlah ${item.nama_barang}`}
                          className="w-12 rounded-lg border border-input bg-background px-1.5 py-1 text-center text-base sm:text-xs font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                        <button
                          type="button"
                          disabled={typeof maxStock === "number" && (Number(item.jumlah) || 0) >= maxStock}
                          onClick={() => onChangeItemQty(idx, (Number(item.jumlah) || 0) + 1, maxStock)}
                          aria-label={`Tambah jumlah ${item.nama_barang}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Plus size={13} aria-hidden="true" />
                        </button>
                      </div>

                      {/* Edit Harga Satuan Manual (Nego) */}
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-semibold text-muted-foreground">Rp</span>
                        <input
                          type="number"
                          min={0}
                          value={item.harga || ""}
                          onChange={(e) => onChangeItemPrice(idx, Number(e.target.value))}
                          aria-label={`Harga satuan ${item.nama_barang}`}
                          title="Harga satuan (bisa diedit manual jika ada harga nego)"
                          className="w-24 sm:w-24 rounded-lg border border-input bg-background px-2 py-1 text-right text-base sm:text-xs font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Ringkasan & Pembayaran */}
        <div className="rounded-xl border border-border bg-muted/25 p-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="font-bold text-foreground tabular-nums">Rp {formatPrice(subtotal)}</span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <label htmlFor={`${idPrefix}-diskon`} className="text-muted-foreground">
              Diskon (Rp)
            </label>
            <input
              id={`${idPrefix}-diskon`}
              type="number"
              min={0}
              value={diskon || ""}
              placeholder="0"
              onChange={(e) => onChangeDiskon(Math.max(0, Number(e.target.value) || 0))}
              className="w-32 rounded-lg border border-input bg-background px-2.5 py-1.5 text-right text-base sm:text-xs font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="flex items-center justify-between border-t border-border pt-2 text-sm">
            <span className="font-bold text-foreground">Total</span>
            <span className="font-extrabold text-primary tabular-nums">Rp {formatPrice(total)}</span>
          </div>

          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={`${idPrefix}-dibayar`} className="text-muted-foreground">
                Jumlah Dibayar
              </label>
              <input
                id={`${idPrefix}-dibayar`}
                type="number"
                min={0}
                value={jumlahDibayar || ""}
                placeholder="0"
                onChange={(e) => onChangeJumlahDibayar(Math.max(0, Number(e.target.value) || 0))}
                className="w-32 rounded-lg border border-input bg-background px-2.5 py-1.5 text-right text-base sm:text-xs font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={total <= 0}
                onClick={() => onChangeJumlahDibayar(Math.max(0, total))}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/15 disabled:opacity-40 cursor-pointer transition-colors"
              >
                <CheckCircle2 size={13} aria-hidden="true" />
                <span>Uang Pas (Lunas)</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeJumlahDibayar(0)}
                className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer transition-colors"
              >
                Belum Bayar (0)
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-muted-foreground">Sisa Pembayaran</span>
            <span className="font-bold text-foreground tabular-nums">Rp {formatPrice(sisa)}</span>
          </div>

          {jumlahDibayar > total && total > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Kembalian</span>
              <span className="font-bold text-primary tabular-nums">
                Rp {formatPrice(jumlahDibayar - total)}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Status</span>
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                status === "LUNAS"
                  ? "bg-primary/15 text-primary"
                  : "bg-destructive/15 text-destructive"
              }`}
            >
              {status}
            </span>
          </div>
        </div>
      </div>

      {/* Footer Submit Sticky */}
      <div
        className="border-t border-border bg-card px-4 py-3 shrink-0"
        style={isSheet ? { paddingBottom: "calc(0.9rem + env(safe-area-inset-bottom, 0px))" } : undefined}
      >
        <MagneticButton
          type="submit"
          disabled={!canSubmit}
          className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {saving
            ? "Menyimpan Invoice..."
            : loadingProducts
            ? "Memuat Produk..."
            : hasConflicts
            ? `Sesuaikan Stok Gudang ${stockLocation}`
            : isEditMode
            ? "Simpan Perubahan Invoice"
            : "Simpan & Lihat Invoice"}
        </MagneticButton>
      </div>
    </form>
  );
}
