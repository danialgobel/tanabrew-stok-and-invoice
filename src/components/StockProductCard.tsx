import { Coffee, Package, Pencil, Trash2 } from "lucide-react";
import type { Product } from "@/types";
import { getProductDivision } from "@/lib/productDivision";

interface StockProductCardProps {
  product: Product;
  isOwner: boolean;
  isDeleting: boolean;
  formatPrice: (amount: number) => string;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}

export default function StockProductCard({
  product,
  isOwner,
  isDeleting,
  formatPrice,
  onEdit,
  onDelete,
}: StockProductCardProps) {
  const jogja = product?.stok_jogja ?? 0;
  const lombok = product?.stok_lombok ?? 0;
  const total = product?.total_stok ?? jogja + lombok;
  const price = product?.harga ?? 0;
  const priceB2b = product?.harga_b2b ?? 0;
  const isRoastery = getProductDivision(product) === "Roastery";

  const isOut = total === 0;
  const isLow = total > 0 && total <= 5;

  const cardSurface = isOut
    ? "bg-destructive/10 border-destructive/25"
    : isLow
    ? "bg-amber-500/10 border-amber-500/25"
    : "bg-card border-border";

  const statusBadge = isOut
    ? { text: "Habis", cls: "bg-destructive text-destructive-foreground" }
    : isLow
    ? { text: "Tipis", cls: "bg-amber-200 text-amber-950 border border-amber-400/60 dark:bg-amber-300 dark:text-amber-950" }
    : { text: "Aman", cls: "bg-primary text-primary-foreground" };

  return (
    <div
      className={`rounded-xl border ${cardSurface} overflow-hidden flex flex-col justify-between shadow-sm transition-shadow hover:shadow-md`}
    >
      {/* 1:1 Square Product Image dengan bingkai gelap tipis & redup lembut di Dark Mode */}
      <button
        type="button"
        disabled={!isOwner}
        onClick={() => isOwner && onEdit(product)}
        className={`w-full p-1.5 bg-muted/25 dark:bg-neutral-900 border-b border-border text-left ${
          isOwner ? "cursor-pointer" : "cursor-default"
        }`}
        aria-label={isOwner ? `Edit ${product?.nama_barang || "produk"}` : product?.nama_barang || "Produk"}
      >
        <div className="relative aspect-square w-full rounded-lg bg-white dark:bg-neutral-800 ring-1 ring-border/50 dark:ring-white/10 flex items-center justify-center overflow-hidden">
          {product?.image_url ? (
            <img
              src={product.image_url}
              alt={product.nama_barang || "Foto produk"}
              width={240}
              height={240}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover dark:brightness-[0.84] dark:contrast-[1.04]"
            />
          ) : (
            <div className="h-full w-full bg-muted/40 flex flex-col items-center justify-center gap-1 text-muted-foreground/50">
              {isRoastery ? <Coffee size={22} aria-hidden="true" /> : <Package size={22} aria-hidden="true" />}
            </div>
          )}

          <span
            className={`absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-bold shadow-sm border ${
              isRoastery
                ? "bg-white/95 text-amber-800 border-amber-500/25 dark:bg-neutral-900/90 dark:text-amber-300 dark:border-amber-400/30"
                : "bg-white/95 text-blue-700 border-blue-500/25 dark:bg-neutral-900/90 dark:text-blue-300 dark:border-blue-400/30"
            }`}
          >
            {isRoastery ? "RST" : "WH"}
          </span>

          <span
            className={`absolute top-1 right-1 px-1.5 py-0.5 rounded text-[9px] font-bold shadow-sm ${statusBadge.cls}`}
          >
            {statusBadge.text}
          </span>

          {product?.web_visible === false ? (
            <span
              title="Tidak Tampil di Web"
              className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-black/75 text-white"
            >
              Hidden
            </span>
          ) : !product?.web_weight ? (
            <span
              title="Lengkapi Info Web"
              className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-amber-200 text-amber-950 border border-amber-400/60 dark:bg-amber-300 dark:text-amber-950"
            >
              Info Web
            </span>
          ) : null}
        </div>
      </button>

      {/* Compact Content Body */}
      <div className="p-1.5 sm:p-2 flex-1 flex flex-col justify-between gap-1.5">
        <h3
          title={product?.nama_barang || ""}
          className="text-[11px] sm:text-xs font-bold text-foreground leading-tight line-clamp-2 min-h-[28px]"
        >
          {isOwner ? (
            <button
              type="button"
              onClick={() => onEdit(product)}
              className="text-left w-full hover:text-primary transition-colors cursor-pointer"
            >
              {product?.nama_barang || "-"}
            </button>
          ) : (
            product?.nama_barang || "-"
          )}
        </h3>

        {/* 3-Column Stock Strip */}
        <div className="grid grid-cols-3 rounded-lg bg-background/80 border border-border/80 py-1 text-center">
          <div>
            <p className="text-[8px] sm:text-[9px] text-muted-foreground leading-none">J</p>
            <p className="text-[10px] sm:text-xs font-bold text-foreground mt-0.5">{jogja}</p>
          </div>
          <div className="border-x border-border/80">
            <p className="text-[8px] sm:text-[9px] text-muted-foreground leading-none">L</p>
            <p className="text-[10px] sm:text-xs font-bold text-foreground mt-0.5">{lombok}</p>
          </div>
          <div>
            <p className="text-[8px] sm:text-[9px] text-muted-foreground leading-none">Tot</p>
            <p
              className={`text-[10px] sm:text-xs font-extrabold mt-0.5 ${
                isOut ? "text-destructive" : isLow ? "text-amber-600 dark:text-amber-400" : "text-primary"
              }`}
            >
              {total}
            </p>
          </div>
        </div>

        {/* Footer: Price & Actions */}
        <div className="flex items-center justify-between gap-1 pt-0.5">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs font-bold text-foreground truncate">
              {formatPrice(price)}
            </p>
            {priceB2b > 0 && (
              <p className="text-[9px] font-medium text-blue-600 dark:text-blue-400 truncate">
                B2B: {formatPrice(priceB2b)}
              </p>
            )}
          </div>

          {isOwner ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onEdit(product)}
                aria-label={`Edit ${product?.nama_barang || "produk"}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors cursor-pointer"
              >
                <Pencil size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => onDelete(product)}
                aria-label={isDeleting ? "Menghapus..." : `Hapus ${product?.nama_barang || "produk"}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <span className="text-[9px] text-muted-foreground italic shrink-0">Lihat</span>
          )}
        </div>
      </div>
    </div>
  );
}
