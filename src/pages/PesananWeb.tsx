import { useEffect, useMemo, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { isAdminRole } from "@/lib/roleUtils";
import type { WebOrder, WebOrderStatus } from "@/types";
import { Skeleton } from "@/components/Skeleton";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Globe, MessageCircle, ArrowLeft, Package, Clock, CheckCircle2, XCircle, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

const STATUS_BADGES: Record<WebOrderStatus, { label: string; className: string }> = {
  BARU: {
    label: "Baru",
    className: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
  },
  DIPROSES: {
    label: "Diproses",
    className: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
  },
  SELESAI: {
    label: "Selesai",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  },
  BATAL: {
    label: "Batal",
    className: "bg-destructive/15 text-destructive border-destructive/25",
  },
};

const fmt = (n: number) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

const formatOrderTime = (ts: unknown): string => {
  if (!ts) return "-";
  try {
    if (typeof (ts as { toDate?: () => Date }).toDate === "function") {
      return new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format((ts as { toDate: () => Date }).toDate());
    }
    return String(ts);
  } catch {
    return "-";
  }
};

const normalizeWaPhone = (raw: string) => {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("62")) return digits;
  return `62${digits}`;
};

const formatGrindLabel = (grind?: string): string => {
  if (!grind) return "";
  const map: Record<string, string> = {
    "biji-utuh": "Biji Utuh",
    kasar: "Giling Kasar",
    sedang: "Giling Sedang",
    halus: "Giling Halus",
  };
  return map[grind] || grind;
};

const formatItemMeta = (item: WebOrder["items"][number]): string => {
  const variant = (item as { variant_label?: string }).variant_label || "";
  const grind = formatGrindLabel(item.grind);
  return [variant, grind].filter(Boolean).join(" · ");
};

const buildCustomerReplyText = (order: WebOrder): string => {
  const header = `Halo Kak ${order.customer_name || ""}, terima kasih sudah memesan di Tanabrew${
    order.order_code ? ` (${order.order_code})` : ""
  }.`;
  const itemLines = (order.items || []).map((item) => {
    const meta = formatItemMeta(item);
    return `- ${item.nama_barang}${meta ? ` (${meta})` : ""} x${item.jumlah} (${fmt(item.subtotal)})`;
  });

  const lines = [
    header,
    "",
    "Kami konfirmasi dulu ya pesanan Anda:",
    ...(itemLines.length > 0 ? itemLines : ["- (Daftar item terlampir)"]),
    "",
    `Estimasi Total: ${fmt(order.total_estimated)} (belum termasuk ongkir)`,
  ];

  if (order.customer_address) {
    lines.push(`Pengiriman/Pengambilan: ${order.customer_address}`);
  }
  if (order.notes) {
    lines.push(`Catatan: ${order.notes}`);
  }

  lines.push(
    "",
    "Admin kami akan segera menginformasikan ongkos kirim dan rincian pembayarannya ya Kak."
  );

  return lines.join("\n");
};

export default function PesananWeb() {
  const navigate = useNavigate();
  const { userProfile, currentUser } = useAuth();
  const { toast } = useToast();
  const canManage = isAdminRole(userProfile?.role, currentUser?.email);

  const [orders, setOrders] = useState<WebOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"SEMUA" | WebOrderStatus>("SEMUA");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [clearingCanceled, setClearingCanceled] = useState(false);
  const [pendingDeleteOrder, setPendingDeleteOrder] = useState<WebOrder | null>(null);
  const [pendingClearCanceled, setPendingClearCanceled] = useState(false);

  const canceledOrders = useMemo(
    () => orders.filter((o) => o.status === "BATAL" && Boolean(o.id)),
    [orders]
  );

  const getDeleteErrorDescription = (err: unknown) => {
    const code = (err as { code?: string } | null)?.code;
    if (code === "permission-denied") {
      return "Akses hapus web_orders masih diblokir Firestore Rules. Ubah rule delete web_orders di Firebase Console.";
    }
    return "Tidak dapat menghapus pesanan website dari database.";
  };

  const handleDeleteOrder = async (order: WebOrder) => {
    if (!order.id || !canManage) return;
    setDeletingId(order.id);
    try {
      await deleteDoc(doc(db, "web_orders", order.id));
      setPendingDeleteOrder(null);
      toast({
        title: "Pesanan Dihapus",
        description: `Pesanan ${order.order_code || order.customer_name || ""} telah dihapus permanen.`,
      });
    } catch (err) {
      toast({
        title: "Gagal Menghapus",
        description: getDeleteErrorDescription(err),
        variant: "destructive",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleClearCanceledOrders = async () => {
    if (!canManage || canceledOrders.length === 0) return;
    setClearingCanceled(true);
    try {
      const batch = writeBatch(db);
      for (const order of canceledOrders) {
        if (order.id) {
          batch.delete(doc(db, "web_orders", order.id));
        }
      }
      await batch.commit();
      setPendingClearCanceled(false);
      toast({
        title: "Pesanan Batal Dibersihkan",
        description: `${canceledOrders.length} pesanan berstatus Batal telah dihapus.`,
      });
    } catch (err) {
      toast({
        title: "Gagal Membersihkan",
        description: getDeleteErrorDescription(err),
        variant: "destructive",
      });
    } finally {
      setClearingCanceled(false);
    }
  };

  useEffect(() => {
    const q = query(
      collection(db, "web_orders"),
      orderBy("created_at", "desc"),
      limit(50)
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as WebOrder));
        setOrders(list);
        setLoadError(null);
        setLoading(false);
      },
      (error) => {
        console.warn("Gagal memuat pesanan web", error);
        setLoadError(
          error?.code === "permission-denied"
            ? "Akses membaca koleksi web_orders ditolak oleh Firestore Rules. Tambahkan rule baca untuk web_orders di Firebase Console."
            : "Gagal memuat daftar pesanan website dari database."
        );
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const filteredOrders = useMemo(() => {
    if (statusFilter === "SEMUA") return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const handleStatusChange = async (order: WebOrder, nextStatus: WebOrderStatus) => {
    if (!order.id || !canManage) return;
    setUpdatingId(order.id);
    try {
      await updateDoc(doc(db, "web_orders", order.id), {
        status: nextStatus,
        updated_at: serverTimestamp(),
        updated_by: userProfile?.name || currentUser?.email || "Admin",
      });
      toast({
        title: "Status Diperbarui",
        description: `Pesanan ${order.order_code || ""} ditandai ${STATUS_BADGES[nextStatus].label}.`,
      });
    } catch {
      toast({
        title: "Gagal",
        description: "Tidak dapat memperbarui status pesanan.",
        variant: "destructive",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-28 lg:pb-10">
      <div className="mx-auto max-w-5xl px-4 pt-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card hover:bg-muted transition-colors"
              aria-label="Kembali ke Beranda"
            >
              <ArrowLeft size={17} aria-hidden="true" />
            </button>
            <div>
              <h1 className="text-lg font-bold tracking-tight flex items-center gap-2">
                <Globe size={18} className="text-primary" />
                Pesanan Website
              </h1>
              <p className="text-xs text-muted-foreground">
                Daftar pesanan dari website jualan. Klik Balas WA untuk konfirmasi ke pembeli.
              </p>
            </div>
          </div>

          {canManage && canceledOrders.length > 0 && (
            <button
              type="button"
              disabled={clearingCanceled}
              onClick={() => setPendingClearCanceled(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive hover:bg-destructive/15 disabled:opacity-50"
            >
              <Trash2 size={14} />
              Bersihkan Batal ({canceledOrders.length})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["SEMUA", "BARU", "DIPROSES", "SELESAI", "BATAL"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                statusFilter === status
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              {status === "SEMUA" ? `Semua (${orders.length})` : STATUS_BADGES[status].label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))}
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-sm text-destructive">
            {loadError}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center space-y-2">
            <Package size={28} className="mx-auto text-muted-foreground/50" />
            <p className="text-sm font-semibold text-foreground">Belum ada pesanan website</p>
            <p className="text-xs text-muted-foreground">
              Pesanan dari pembeli di website jualan Tanabrew akan otomatis muncul di sini.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredOrders.map((order) => {
              const badge = STATUS_BADGES[order.status] || STATUS_BADGES.BARU;
              const waPhone = normalizeWaPhone(order.customer_phone || "");
              const waReplyText = encodeURIComponent(buildCustomerReplyText(order));

              return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-border bg-card p-4 space-y-3 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-bold text-primary">
                          {order.order_code || order.id}
                        </span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-foreground mt-1">
                        {order.customer_name} •{" "}
                        <span className="font-normal text-muted-foreground">{order.customer_phone}</span>
                      </p>
                      {order.customer_address && (
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Alamat: {order.customer_address}
                        </p>
                      )}
                      {order.notes && (
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Catatan: {order.notes}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-foreground">
                        {fmt(order.total_estimated)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatOrderTime(order.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-muted/40 p-2.5 space-y-1">
                    {order.items?.map((item, idx) => {
                      const meta = formatItemMeta(item);
                      return (
                        <div
                          key={`${item.product_id || idx}-${idx}`}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="text-foreground font-medium">
                            {item.nama_barang}
                            {meta ? (
                              <span className="font-normal text-muted-foreground"> ({meta})</span>
                            ) : null}{" "}
                            <span className="text-muted-foreground">x{item.jumlah}</span>
                          </span>
                          <span className="shrink-0 text-muted-foreground">{fmt(item.subtotal)}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {waPhone ? (
                      <a
                        href={`https://wa.me/${waPhone}?text=${waReplyText}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
                      >
                        <MessageCircle size={13} />
                        Balas WA Pelanggan
                      </a>
                    ) : (
                      <span />
                    )}

                    {canManage && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={updatingId === order.id || order.status === "DIPROSES"}
                          onClick={() => handleStatusChange(order, "DIPROSES")}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-40"
                        >
                          <Clock size={12} aria-hidden="true" /> Proses
                        </button>
                        <button
                          type="button"
                          disabled={updatingId === order.id || order.status === "SELESAI"}
                          onClick={() => handleStatusChange(order, "SELESAI")}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary disabled:opacity-40"
                        >
                          <CheckCircle2 size={12} aria-hidden="true" /> Selesai
                        </button>
                        <button
                          type="button"
                          disabled={updatingId === order.id || order.status === "BATAL"}
                          onClick={() => handleStatusChange(order, "BATAL")}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive disabled:opacity-40"
                        >
                          <XCircle size={12} aria-hidden="true" /> Batal
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === order.id}
                          onClick={() => setPendingDeleteOrder(order)}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-destructive/30 bg-card px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-40"
                          aria-label={`Hapus pesanan ${order.order_code || order.customer_name || ""}`}
                        >
                          <Trash2 size={12} aria-hidden="true" /> Hapus
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDeleteOrder)}
        title="Hapus pesanan website ini?"
        description={`Pesanan ${pendingDeleteOrder?.order_code || pendingDeleteOrder?.customer_name || ""} akan dihapus permanen dari database dan tidak dapat dikembalikan.`}
        confirmLabel="Hapus Permanen"
        danger
        loading={Boolean(pendingDeleteOrder?.id && deletingId === pendingDeleteOrder.id)}
        onCancel={() => setPendingDeleteOrder(null)}
        onConfirm={() => pendingDeleteOrder && void handleDeleteOrder(pendingDeleteOrder)}
      />

      <ConfirmDialog
        open={pendingClearCanceled}
        title="Bersihkan semua pesanan Batal?"
        description={`${canceledOrders.length} pesanan berstatus Batal akan dihapus permanen dari database.`}
        confirmLabel="Hapus Semua Batal"
        danger
        loading={clearingCanceled}
        onCancel={() => setPendingClearCanceled(false)}
        onConfirm={() => void handleClearCanceledOrders()}
      />
    </div>
  );
}
