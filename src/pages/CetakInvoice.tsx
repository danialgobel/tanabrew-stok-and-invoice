import { useEffect, useState, useMemo } from "react";
import { doc, getDoc, updateDoc, serverTimestamp, increment, collection, query, orderBy, limit, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { addActivityLog } from "@/lib/activityLog";
import AnimatedNotification from "@/components/AnimatedNotification";
import { createInvoiceWithNumberAndStock, updateInvoiceWithStock } from "@/lib/invoiceNumber";
import { sendTanabrewNotification } from "@/lib/notificationSender";
import { useProducts } from "@/hooks/useProducts";
import { useAuth } from "@/context/AuthContext";
import type { Invoice, InvoiceItem } from "@/types";
import { Plus, Trash2, CheckCircle2, Package, Printer, Smartphone, Loader2, ArrowLeft } from "lucide-react";
import WhatsAppFallbackModal from "@/components/WhatsAppFallbackModal";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/Skeleton";
import { useSearchParams, useNavigate } from "react-router-dom";
import { triggerHaptic } from "@/lib/haptics";
import { todayInputValue, parseDateInput, formatDisplayDate, toValidDateInputValue } from "@/lib/dateUtils";
import { generateInvoicePdfBlob } from "@/lib/invoicePdfGenerator";
import { sendInvoiceToWhatsApp } from "@/lib/whatsappClient";
import { isDeveloperRole, isOwnerRole, isAdminRole, canPrintDocument } from "@/lib/roleUtils";
import { printHtmlViaIframe } from "@/lib/printUtils";
import { MagneticButton } from "@/components/motion/MagneticButton";

type ActionNotice = {
  id: number;
  title: string;
  description?: string;
};
type StockLocation = "Jogja" | "Lombok";

const CetakInvoice = () => {
  const { products, loading: loadingProducts } = useProducts();
  const { currentUser, userProfile } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const editId = searchParams.get("edit");
  const isEditMode = Boolean(editId);

  const isDev = isDeveloperRole(userProfile?.role, currentUser?.email);
  const isOwner = isOwnerRole(userProfile?.role, currentUser?.email);
  const isOwnerOrDev = isOwner;
  const isAdmin = isAdminRole(userProfile?.role, currentUser?.email);
  const canPrint = canPrintDocument(userProfile?.role, currentUser?.email);

  const [tanggal, setTanggal] = useState(() => todayInputValue());
  const [noInvoice, setNoInvoice] = useState("");
  const [customer, setCustomer] = useState("");
  const [stockLocation, setStockLocation] = useState<StockLocation>(() => {
    return (localStorage.getItem("tanabrew_default_warehouse") as StockLocation) || "Jogja";
  });
  
  const [items, setItems] = useState<InvoiceItem[]>([{ nama_barang: "", harga: 0, jumlah: 1, subtotal: 0 }]);
  const [diskon, setDiskon] = useState(0);
  const [jumlahDibayar, setJumlahDibayar] = useState(0);
  const [saving, setSaving] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savedInvoiceId, setSavedInvoiceId] = useState("");
  const [actionNotice, setActionNotice] = useState<ActionNotice | null>(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [waSending, setWaSending] = useState(false);
  const [waSentToGroup, setWaSentToGroup] = useState<string | null>(null);
  const [fallbackModalOpen, setFallbackModalOpen] = useState(false);
  const [fallbackInvoice, setFallbackInvoice] = useState<Invoice | null>(null);
  const [fallbackError, setFallbackError] = useState("");

  const [frequentCustomers, setFrequentCustomers] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    const fetchFrequentCustomers = async () => {
      try {
        const q = query(
          collection(db, "invoices"),
          orderBy("created_at", "desc"),
          limit(120)
        );
        const querySnapshot = await getDocs(q);
        const counts: Record<string, number> = {};
        
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          const name = data.customer ? String(data.customer).trim() : "";
          if (name && name !== "-" && name.toLowerCase() !== "offline" && name.toLowerCase() !== "penjualan offline") {
            counts[name] = (counts[name] || 0) + 1;
          }
        });
        
        const sorted = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
        setFrequentCustomers(sorted.slice(0, 8));
      } catch (error) {
        console.error("Gagal memuat daftar customer sering dihubungi:", error);
      }
    };
    
    void fetchFrequentCustomers();
  }, []);

  const filteredCustomers = useMemo(() => {
    if (!customer.trim()) return frequentCustomers;
    return frequentCustomers.filter((name) =>
      name.toLowerCase().includes(customer.toLowerCase().trim())
    );
  }, [customer, frequentCustomers]);

  useEffect(() => {
    if (!editId) return;

    const fetchInvoiceData = async () => {
      setLoadingInvoice(true);
      try {
        const snap = await getDoc(doc(db, "invoices", editId));
        if (snap.exists()) {
          const data = snap.data();
          const isOwnerOrWebdev = isOwnerRole(userProfile?.role, currentUser?.email);
          if (!isOwnerOrWebdev && (data.is_printed || data.status === "LUNAS")) {
            toast({
              title: "Akses Ditolak",
              description: "Hanya Owner atau Developer yang dapat mengedit invoice yang sudah dicetak atau lunas.",
              variant: "destructive",
            });
            navigate("/riwayat");
            return;
          }

          setTanggal(toValidDateInputValue(data.tanggal || data.created_at));
          setCustomer(data.customer || "");
          setStockLocation(data.stock_location || "Jogja");
          setItems(
            Array.isArray(data.items)
              ? data.items.map((it: any) => ({
                  product_id: it.product_id || "",
                  nama_barang: it.nama_barang || "",
                  harga: Number(it.harga) || 0,
                  jumlah: Number(it.jumlah) || 0,
                  subtotal: Number(it.subtotal) || 0,
                }))
              : [{ nama_barang: "", harga: 0, jumlah: 1, subtotal: 0 }]
          );
          setDiskon(Number(data.diskon) || 0);
          setJumlahDibayar(Number(data.jumlah_dibayar) || 0);
          setNoInvoice(data.no_invoice || "");
          setSavedInvoiceId(editId);
        } else {
          toast({ title: "Error", description: "Invoice tidak ditemukan", variant: "destructive" });
          navigate("/riwayat");
        }
      } catch (err) {
        console.error("Gagal memuat invoice untuk diedit", err);
        toast({ title: "Error", description: "Gagal memuat data invoice", variant: "destructive" });
        navigate("/riwayat");
      } finally {
        setLoadingInvoice(false);
      }
    };

    void fetchInvoiceData();
  }, [editId, navigate, toast, userProfile?.role]);

  const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
  const total = subtotal - (diskon || 0);
  const sisa = total - (jumlahDibayar || 0);
  const status = sisa <= 0 ? "LUNAS" : "BELUM LUNAS";

  const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(n);

  useEffect(() => {
    if (!actionNotice) return;

    const timer = window.setTimeout(() => setActionNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [actionNotice]);

  const showActionNotice = (title: string, description?: string) => {
    setActionNotice({ id: Date.now(), title, description });
  };

  const sendInvoiceNotification = (
    type: "CREATE_INVOICE" | "PRINT_INVOICE" | "UPDATE_PAYMENT_STATUS",
    invoiceId: string,
    invoiceNumber: string,
  ) => {
    if (!currentUser || !userProfile) return;

    void sendTanabrewNotification(
      {
        type,
        invoiceId,
        invoiceNumber,
        customer,
        total,
        actorName: userProfile.name,
        actorRole: isDeveloperRole(userProfile.role, currentUser?.email)
          ? "webdev"
          : isOwnerRole(userProfile.role, currentUser?.email)
            ? "owner"
            : isAdminRole(userProfile.role, currentUser?.email)
              ? "admin"
              : "staff",
      },
      currentUser,
    ).catch((error) => {
      console.error("Gagal mengirim notifikasi invoice", error);
      toast({ title: "Perhatian", description: "Invoice berhasil diproses, tetapi notifikasi gagal dikirim." });
    });
  };

  const updateItem = (idx: number, field: string, value: string | number) => {
    setItems((prev) => {
      const next = [...prev];
      const item = { ...next[idx], [field]: value };
      if (field === "nama_barang") {
        const prod = products.find((p) => p.nama_barang === value);
        if (prod) {
          item.product_id = prod.id;
          item.harga = prod.harga;
        } else {
          item.product_id = "";
        }
      }
      item.subtotal = (item.harga || 0) * (item.jumlah || 0);
      next[idx] = item;
      return next;
    });
  };

  const addItem = () => {
    triggerHaptic(10);
    setItems([...items, { nama_barang: "", harga: 0, jumlah: 1, subtotal: 0 }]);
  };
  const removeItem = (idx: number) => {
    triggerHaptic(10);
    if (items.length > 1) setItems(items.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic(15);
    const invoiceItems = items.filter((i) => i.nama_barang && i.jumlah > 0);
    if (!customer.trim() || invoiceItems.length === 0) return;
    if (!currentUser || !userProfile) {
      toast({ title: "Error", description: "Data user belum siap, silakan coba lagi", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const stockItems = invoiceItems.map((item) => {
        const product = item.product_id
          ? products.find((p) => p.id === item.product_id)
          : products.find((p) => p.nama_barang === item.nama_barang);

        if (!product?.id) {
          throw new Error(`Produk ${item.nama_barang} tidak ditemukan.`);
        }

        return {
          productId: product.id,
          productName: product.nama_barang,
          quantity: Number(item.jumlah) || 0,
        };
      });

      if (isEditMode && savedInvoiceId) {
        await updateInvoiceWithStock({
          invoiceId: savedInvoiceId,
          invoiceData: {
            tanggal,
            customer,
            items: invoiceItems,
            subtotal,
            diskon,
            total,
            jumlah_dibayar: jumlahDibayar,
            sisa,
            status,
            edited_at: serverTimestamp(),
            edited_by: userProfile.name,
            edited_by_uid: currentUser.uid,
            edited_by_role: userProfile.role,
          },
          stockItems,
          stockLocation,
          user: { uid: currentUser.uid, name: userProfile.name, role: userProfile.role },
          customer,
        });

        setSaved(true);
        showActionNotice("Invoice berhasil diperbarui", `No Invoice: ${noInvoice}`);
        toast({ title: "Berhasil", description: "Invoice diperbarui" });
        sendInvoiceNotification("CREATE_INVOICE", savedInvoiceId, noInvoice);
      } else {
        const parsedDate = tanggal ? parseDateInput(tanggal) || new Date() : new Date();
        const { invoiceId, noInvoice: generatedNoInvoice } = await createInvoiceWithNumberAndStock({
          invoiceData: {
            tanggal, customer,
            items: invoiceItems,
            subtotal, diskon, total, jumlah_dibayar: jumlahDibayar, sisa, status,
            dibuat_oleh: userProfile.name,
            dibuat_oleh_uid: currentUser.uid,
            dibuat_oleh_role: userProfile.role,
            created_at: serverTimestamp(),
            is_printed: false,
            printed_at: null,
            printed_by: "",
            printed_by_uid: "",
            printed_by_role: "",
            print_count: 0,
          },
          stockItems,
          stockLocation,
          user: { uid: currentUser.uid, name: userProfile.name, role: userProfile.role },
          customer,
          date: parsedDate,
        });
        setNoInvoice(generatedNoInvoice);
        setSavedInvoiceId(invoiceId);
        setSaved(true);
        showActionNotice("Invoice berhasil dibuat", `No Invoice: ${generatedNoInvoice}`);
        toast({ title: "Berhasil", description: "Invoice tersimpan" });
        sendInvoiceNotification("CREATE_INVOICE", invoiceId, generatedNoInvoice);
      }
    } catch (error) {
      const description = error instanceof Error && error.message ? error.message : "Gagal menyimpan";
      toast({ title: "Error", description, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const updatePrintStatus = async () => {
    if (!currentUser || !userProfile) {
      toast({ title: "Error", description: "Data user belum siap, silakan coba lagi.", variant: "destructive" });
      return;
    }

    if (!canPrint) {
      toast({ title: "Error", description: "Hanya Admin, Owner, atau Developer yang dapat mencetak invoice.", variant: "destructive" });
      return;
    }

    if (!savedInvoiceId) return;

    try {
      await updateDoc(doc(db, "invoices", savedInvoiceId), {
        is_printed: true,
        printed_at: serverTimestamp(),
        printed_by: userProfile.name,
        printed_by_uid: currentUser.uid,
        printed_by_role: userProfile.role,
        print_count: increment(1),
      });
    } catch {
      toast({ title: "Error", description: "Gagal memperbarui status cetak invoice.", variant: "destructive" });
      return;
    }

    try {
      await addActivityLog({
        user: { uid: currentUser.uid, name: userProfile.name, role: userProfile.role },
        action: "PRINT_INVOICE",
        targetType: "invoice",
        targetId: savedInvoiceId,
        targetName: noInvoice,
        description: `${userProfile.name} mencetak invoice ${noInvoice}`,
      });
    } catch {
      toast({ title: "Perhatian", description: "Status cetak tersimpan, tetapi log aktivitas gagal dibuat." });
    }

    showActionNotice("Invoice diproses untuk dicetak", "Status cetak diperbarui");
    sendInvoiceNotification("PRINT_INVOICE", savedInvoiceId, noInvoice);

    // Otomatis kirim PDF invoice ke Grup WhatsApp
    const currentInvoiceData: Invoice = {
      id: savedInvoiceId,
      no_invoice: noInvoice,
      tanggal,
      customer,
      items,
      subtotal,
      diskon,
      total,
      jumlah_dibayar: jumlahDibayar,
      sisa,
      status,
      stock_location: stockLocation,
      dibuat_oleh: userProfile.name,
      dibuat_oleh_role: userProfile.role,
    };

    void sendWhatsAppInvoiceInternal(currentInvoiceData, false);
  };

  const sendWhatsAppInvoiceInternal = async (invoiceData: Invoice, isManualTrigger = false) => {
    if (!currentUser) return;
    setWaSending(true);
    try {
      const { base64, fileName } = await generateInvoicePdfBlob(invoiceData);
      const waRes = await sendInvoiceToWhatsApp(currentUser, {
        invoice: invoiceData,
        pdfBase64: base64,
        fileName,
        forceSend: isManualTrigger,
      });

      setWaSentToGroup(waRes.groupName || "Grup WhatsApp");
      toast({
        title: "WhatsApp Terkirim",
        description: `PDF invoice berhasil dikirim ke grup ${waRes.groupName || "WhatsApp"}.`,
      });
    } catch (waErr: any) {
      console.warn("Gagal mengirim PDF invoice ke WhatsApp:", waErr);
      const errMsg = waErr?.message || "Server WhatsApp belum aktif atau offline.";
      setFallbackInvoice(invoiceData);
      setFallbackError(errMsg);
      setFallbackModalOpen(true);
      toast({
        title: "Server WA Tidak Terhubung",
        description: isManualTrigger
          ? "Server WhatsApp di laptop offline. Membuka opsi kirim manual..."
          : "Invoice dicetak, namun server WA offline. Membuka opsi kirim manual...",
        variant: "destructive",
      });
    } finally {
      setWaSending(false);
    }
  };

  const handleManualSendWhatsApp = () => {
    const currentInvoiceData: Invoice = {
      id: savedInvoiceId,
      no_invoice: noInvoice,
      tanggal,
      customer,
      items,
      subtotal,
      diskon,
      total,
      jumlah_dibayar: jumlahDibayar,
      sisa,
      status,
      stock_location: stockLocation,
      dibuat_oleh: userProfile?.name || "",
      dibuat_oleh_role: userProfile?.role || "",
    };
    void sendWhatsAppInvoiceInternal(currentInvoiceData, true);
  };

  // 1. Opsi Cetak & Kirim Otomatis: Hanya loading dan kirim ke WhatsApp tanpa membuka jendela print
  const handleSendWhatsAppAuto = async () => {
    const currentInvoiceData: Invoice = {
      id: savedInvoiceId,
      no_invoice: noInvoice,
      tanggal,
      customer,
      items,
      subtotal,
      diskon,
      total,
      jumlah_dibayar: jumlahDibayar,
      sisa,
      status,
      stock_location: stockLocation,
      dibuat_oleh: userProfile?.name || "",
      dibuat_oleh_role: userProfile?.role || "",
    };
    await sendWhatsAppInvoiceInternal(currentInvoiceData, true);
  };

  // 2. Opsi Cetak Manual: Membuka dialog print browser untuk cetak struk/kertas fisik
  const handlePrintManual = async () => {
    setPrinting(true);
    const itemsHtml = items.filter((i) => i.nama_barang).map((item) => `
      <tr>
        <td style="padding:8px;border-top:1px solid #ddd;">${item.nama_barang}</td>
        <td style="padding:8px;border-top:1px solid #ddd;text-align:right;">Rp ${fmt(item.harga)}</td>
        <td style="padding:8px;border-top:1px solid #ddd;text-align:center;">${item.jumlah}</td>
        <td style="padding:8px;border-top:1px solid #ddd;text-align:right;">Rp ${fmt(item.subtotal)}</td>
      </tr>
    `).join("");

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${noInvoice}</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, system-ui, sans-serif; color:#111; margin:0; padding:16px; font-size:13px; }
  .print-toolbar { position:sticky; top:0; z-index:20; display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin:-16px -16px 16px; padding:10px 16px; background:#f1f8e9; border-bottom:1px solid #c8e6c9; }
  .back-button { min-height:42px; border:0; border-radius:10px; background:#2E7D32; color:#fff; padding:0 14px; font-size:15px; font-weight:700; cursor:pointer; }
  .back-button:active { transform:translateY(1px); }
  .back-note { display:none; font-size:12px; color:#49624c; }
  .head { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px; }
  .head img { width:140px; height:auto; }
  .info { text-align:right; line-height:1.5; }
  .info span { color:#666; }
  h2 { text-align:center; color:#2E7D32; margin:8px 0 16px; }
  table { width:100%; border-collapse:collapse; margin-bottom:12px; }
  thead th { background:#A5D6A7; padding:8px; text-align:left; font-weight:600; }
  thead th.r { text-align:right; } thead th.c { text-align:center; }
  .sum { border-top:1px solid #ddd; padding-top:8px; }
  .row { display:flex; justify-content:space-between; padding:2px 0; }
  .bold { font-weight:700; }
  .green { color:#2E7D32; }
  .red { color:#c0392b; }
  .foot { border-top:1px solid #ddd; padding-top:8px; margin-top:12px; font-size:11px; color:#555; }
  .foot b { color:#111; display:block; margin-bottom:4px; }
  @media print { .no-print { display:none !important; } }
</style></head><body>
  <div class="print-toolbar no-print">
    <button type="button" class="back-button" onclick="kembaliTanabrew()">&larr; Kembali ke Tanabrew</button>
    <span id="back-note" class="back-note">Gunakan tombol kembali browser untuk kembali ke Tanabrew.</span>
  </div>
  <div class="head">
    <img src="${window.location.origin}/logo-tanabrew-hijau.png" alt="Tanabrew" />
    <div class="info">
      <div><span>No Invoice:</span> ${noInvoice}</div>
      <div><span>Tanggal:</span> ${formatDisplayDate(tanggal)}</div>
      <div><span>Customer:</span> ${customer}</div>
      <div><span>Stok Keluar:</span> ${stockLocation}</div>
    </div>
  </div>
  <h2>INVOICE</h2>
  <table>
    <thead><tr><th>Nama Barang</th><th class="r">Harga</th><th class="c">Jumlah</th><th class="r">Subtotal</th></tr></thead>
    <tbody>${itemsHtml}</tbody>
  </table>
  <div class="sum">
    <div class="row"><span>Subtotal</span><span>Rp ${fmt(subtotal)}</span></div>
    ${diskon > 0 ? `<div class="row"><span>Diskon</span><span>- Rp ${fmt(diskon)}</span></div>` : ""}
    <div class="row bold"><span>Total</span><span>Rp ${fmt(total)}</span></div>
    <div class="row"><span>Jumlah Dibayar</span><span>Rp ${fmt(jumlahDibayar)}</span></div>
    <div class="row"><span>Sisa Pembayaran</span><span>Rp ${fmt(sisa)}</span></div>
    <div class="row bold"><span>Status</span><span class="${status === "LUNAS" ? "green" : "red"}">${status}</span></div>
  </div>
  <div class="foot">
    <b>Instruksi Pembayaran</b>
    <div>Transfer ke Seabank a.n. AHMAD FARID MUSADDAD</div>
    <div>No. Rekening 9011 2193 2420</div>
    <div style="margin-top:6px;">Transfer ke Bank Jago a.n. AHMAD FARID MUSADDAD</div>
    <div>No. Rekening 5021 3576 9162</div>
  </div>
  <script>
    function kembaliTanabrew(){
      var note = document.getElementById('back-note');
      try {
        window.close();
        setTimeout(function(){
          if (window.closed) return;
          if (window.history.length > 1) {
            window.history.back();
            return;
          }
          if (note) note.style.display = 'inline';
        }, 160);
      } catch (error) {
        if (window.history.length > 1) {
          window.history.back();
          return;
        }
        if (note) note.style.display = 'inline';
      }
    }
    window.addEventListener('load', function(){
      setTimeout(function(){ window.focus(); window.print(); }, 300);
    });
  <\/script>
</body></html>`;

    try {
      const w = window.open("", "_blank");
      if (!w) {
        await printHtmlViaIframe(html);
      } else {
        w.document.open();
        w.document.write(html);
        w.document.close();
      }
      await updatePrintStatus();
    } catch (err) {
      console.warn("Print error:", err);
    } finally {
      setPrinting(false);
    }
  };

  if (loadingInvoice) {
    return (
      <div className="mx-auto w-full max-w-lg px-4 pb-28 sm:pb-32 pt-6 space-y-4">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (saved) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 pb-28 sm:pb-32 pt-6 lg:pt-8 max-w-lg lg:max-w-3xl mx-auto">
        {actionNotice && (
          <AnimatedNotification
            key={actionNotice.id}
            title={actionNotice.title}
            description={actionNotice.description}
          />
        )}

        {/* Banner Transparansi Stok Berhasil Dipotong */}
        <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-950 dark:text-emerald-200">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-emerald-500/20 p-2 text-emerald-600 dark:text-emerald-400 shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div className="flex-1 text-sm">
              <div className="flex items-center gap-2 font-semibold">
                <span>Stok Otomatis Terpotong ({stockLocation})</span>
                <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                  Inventaris Berkurang
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-emerald-900/90 dark:text-emerald-300/90">
                Stok seluruh item di bawah ini telah langsung dikurangi dari <b>Gudang {stockLocation}</b> saat invoice disimpan.
                Tombol di bawah untuk mencetak fisik/PDF dan mengirim ke WhatsApp (tidak akan memotong stok ganda).
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                {items.filter((i) => i.nama_barang && i.jumlah > 0).map((it, idx) => (
                  <span key={idx} className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 font-medium">
                    {it.nama_barang}: <b>-{it.jumlah}</b> unit
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Invoice Preview */}
        <div id="invoice" className="tanabrew-page-enter bg-card rounded-xl border border-border p-5">
          <div className="flex justify-between items-start mb-4">
            <img
              src="/logo-tanabrew-hijau.png"
              alt="Tanabrew"
              width={140}
              height={48}
              style={{ width: 140, height: "auto" }}
            />
            <div className="text-right space-y-1 text-sm">
              <p><span className="text-muted-foreground">No Invoice:</span> {noInvoice}</p>
              <p><span className="text-muted-foreground">Tanggal:</span> {formatDisplayDate(tanggal)}</p>
              <p><span className="text-muted-foreground">Customer:</span> {customer}</p>
              <p><span className="text-muted-foreground">Stok Keluar:</span> {stockLocation}</p>
            </div>
          </div>
          <h2 className="text-center text-xl font-bold text-primary mb-4">INVOICE</h2>

          <table className="w-full text-sm mb-4">
            <thead>
              <tr className="bg-primary text-primary-foreground">
                <th className="px-2 py-2 text-left font-medium">Nama Barang</th>
                <th className="px-2 py-2 text-right font-medium">Harga</th>
                <th className="px-2 py-2 text-center font-medium">Jumlah</th>
                <th className="px-2 py-2 text-right font-medium">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {items.filter((i) => i.nama_barang).map((item, idx) => (
                <tr key={idx} className="border-t border-border">
                  <td className="px-2 py-2">{item.nama_barang}</td>
                  <td className="px-2 py-2 text-right">Rp {fmt(item.harga)}</td>
                  <td className="px-2 py-2 text-center">{item.jumlah}</td>
                  <td className="px-2 py-2 text-right">Rp {fmt(item.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="space-y-1 text-sm border-t border-border pt-3 mb-4">
            <div className="flex justify-between">
              <span>Subtotal</span><span>Rp {fmt(subtotal)}</span>
            </div>
            {diskon > 0 && (
              <div className="flex justify-between">
                <span>Diskon</span><span>- Rp {fmt(diskon)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold">
              <span>Total</span><span>Rp {fmt(total)}</span>
            </div>
            <div className="flex justify-between">
              <span>Jumlah Dibayar</span><span>Rp {fmt(jumlahDibayar)}</span>
            </div>
            <div className="flex justify-between">
              <span>Sisa Pembayaran</span><span>Rp {fmt(sisa)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Status</span>
              <span className={status === "LUNAS" ? "text-primary" : "text-destructive"}>{status}</span>
            </div>
          </div>

          <div className="border-t border-border pt-3 text-xs text-muted-foreground">
            <p className="font-semibold text-foreground mb-1">Instruksi Pembayaran</p>
            <p>Transfer ke Seabank a.n. AHMAD FARID MUSADDAD</p>
            <p>No. Rekening 9011 2193 2420</p>
            <p className="mt-2">Transfer ke Bank Jago a.n. AHMAD FARID MUSADDAD</p>
            <p>No. Rekening 5021 3576 9162</p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2.5 print:hidden">
          {waSending && (
            <div className="flex items-center justify-center gap-2 rounded-xl bg-primary/10 border border-primary/20 py-2.5 px-3 text-xs font-semibold text-primary">
              <Loader2 size={15} className="animate-spin text-primary" />
              <span>Server sedang mengirim dokumen ke grup WA...</span>
            </div>
          )}

          {waSentToGroup && !waSending && (
            <div className="flex items-center justify-between rounded-xl bg-primary/10 border border-primary/20 py-2 px-3 text-xs font-semibold text-primary">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={15} className="text-primary" />
                Terkirim ke grup {waSentToGroup}
              </span>
              <button
                type="button"
                onClick={handleManualSendWhatsApp}
                className="text-[11px] underline text-primary hover:opacity-80 cursor-pointer"
              >
                Kirim Ulang
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleSendWhatsAppAuto}
              disabled={waSending}
              className="w-full rounded-xl py-3 px-4 text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {waSending ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>Sedang Mengirim ke WhatsApp...</span>
                </>
              ) : waSentToGroup ? (
                <>
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span>{`Terkirim ke WhatsApp (${waSentToGroup})`}</span>
                </>
              ) : (
                <>
                  <Smartphone size={18} />
                  <span>Cetak & Kirim Otomatis</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePrintManual}
              disabled={printing}
              className="w-full rounded-xl border border-border bg-card hover:bg-muted py-3 px-4 text-sm font-bold transition-ui duration-200 cursor-pointer flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Printer size={18} />
              <span>{printing ? "Membuka Printer..." : "Cetak Manual (Kertas)"}</span>
            </button>
          </div>
          <p className="text-[11px] text-muted-foreground text-center">
            Pencetakan fisik/PDF & kirim WhatsApp (stok sudah aman terpotong saat disimpan).
          </p>

          <button
            onClick={() => {
              setSaved(false);
              setSavedInvoiceId("");
              setItems([{ nama_barang: "", harga: 0, jumlah: 1, subtotal: 0 }]);
              setDiskon(0);
              setJumlahDibayar(0);
              setNoInvoice("");
              setCustomer("");
              setTanggal(todayInputValue());
              setStockLocation("Jogja");
              setWaSentToGroup(null);
              navigate("/cetak-invoice");
            }}
            className="w-full bg-muted hover:bg-muted/80 text-muted-foreground rounded-lg py-2.5 text-sm font-medium cursor-pointer transition-colors"
          >
            Invoice Baru
          </button>
        </div>

        <WhatsAppFallbackModal
          open={fallbackModalOpen}
          onOpenChange={setFallbackModalOpen}
          invoice={fallbackInvoice}
          errorMessage={fallbackError}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-lg lg:max-w-3xl overflow-x-hidden px-4 sm:px-6 lg:px-8 pb-28 sm:pb-32 pt-6 lg:pt-8">
      {actionNotice && (
        <AnimatedNotification
          key={actionNotice.id}
          title={actionNotice.title}
          description={actionNotice.description}
        />
      )}

      <div className="mb-3">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            navigate("/");
          }}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </button>
      </div>

      <h1 className="text-lg font-bold text-primary mb-4">
        {isEditMode ? `Edit Invoice (${noInvoice})` : "Cetak Invoice"}
      </h1>

      <form onSubmit={handleSubmit} className="max-w-full space-y-3">
        <div className="max-w-full bg-card rounded-xl border border-border p-4 space-y-3">
          <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)}
            className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring" required />
          <div className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2">
            <p className="text-xs font-semibold text-primary">No. invoice otomatis (INV/TNB/YYYY/MM/0001)</p>
          </div>
          <div className="relative">
            <input 
              placeholder="Customer" 
              value={customer} 
              onChange={(e) => setCustomer(e.target.value)}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring" 
              required 
            />
            {showSuggestions && filteredCustomers.length > 0 && (
              <div className="absolute left-0 right-0 z-50 mt-1 max-h-48 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-md">
                <div className="px-2 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase">Customer Sering Ditulis</div>
                {filteredCustomers.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setCustomer(name);
                      setShowSuggestions(false);
                    }}
                    className="flex w-full items-center rounded-md px-2 py-2 text-sm text-foreground hover:bg-accent hover:text-accent-foreground text-left"
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-primary flex items-center gap-1.5">
                <Package size={14} />
                Lokasi Stok Keluar (Gudang)
              </label>
              <span className="text-[10px] font-bold text-primary bg-primary/15 px-2 py-0.5 rounded-full uppercase">
                Gudang {stockLocation}
              </span>
            </div>
            <select
              value={stockLocation}
              onChange={(e) => setStockLocation(e.target.value as StockLocation)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="Jogja">Gudang Jogja (Stok dipotong dari inventaris Jogja)</option>
              <option value="Lombok">Gudang Lombok (Stok dipotong dari inventaris Lombok)</option>
            </select>
            <p className="text-[11px] text-muted-foreground">
              Pastikan lokasi sesuai fisik barang. Stok gudang ini akan berkurang otomatis saat invoice disimpan.
            </p>
          </div>
        </div>

        {/* Items */}
        <div className="max-w-full overflow-hidden bg-card rounded-xl border border-border p-4 space-y-4">
          <h2 className="text-sm font-semibold text-primary">Item</h2>
          {loadingProducts && (
            <div className="space-y-2 rounded-lg bg-primary/5 p-3">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-10 w-full" />
            </div>
          )}
          {items.map((item, idx) => (
            <div key={idx} className="max-w-full space-y-2 overflow-hidden border-b border-border pb-3 last:border-0">
              <div className="flex min-w-0 items-start gap-2">
                <div className="min-w-0 flex-1">
                  <select
                    value={item.nama_barang}
                    onChange={(e) => updateItem(idx, "nama_barang", e.target.value)}
                    aria-label={`Pilih barang baris ${idx + 1}`}
                    className="w-full min-w-0 max-w-full truncate rounded-lg border border-input bg-background px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-ring sm:text-sm"
                  >
                    <option value="">Pilih Barang</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.nama_barang}>
                        {p.nama_barang} - Stok {stockLocation}: {stockLocation === "Jogja" ? p.stok_jogja : p.stok_lombok}
                      </option>
                    ))}
                  </select>
                  {item.nama_barang && (
                    <p className="mt-1 break-words text-xs text-muted-foreground">{item.nama_barang}</p>
                  )}
                </div>
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    aria-label={`Hapus barang ${item.nama_barang || idx + 1}`}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-destructive hover:bg-muted rounded-lg"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <div>
                  <label className="text-xs text-muted-foreground">Harga</label>
                  <input type="number" value={item.harga || ""} onChange={(e) => updateItem(idx, "harga", Number(e.target.value))}
                    className="w-full rounded-lg border border-input bg-background px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Jumlah</label>
                  <input type="number" value={item.jumlah || ""} onChange={(e) => updateItem(idx, "jumlah", Number(e.target.value))}
                    className="w-full rounded-lg border border-input bg-background px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring" min={1} />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs text-muted-foreground">Subtotal</label>
                  <p className="break-words rounded-lg bg-primary/5 px-2 py-2 text-sm font-medium text-primary">Rp {fmt(item.subtotal)}</p>
                </div>
              </div>
            </div>
          ))}
          <button type="button" onClick={addItem} className="tanabrew-press flex items-center gap-1 text-sm text-primary font-medium">
            <Plus size={16} /> Tambah Item
          </button>
        </div>

        {/* Payment */}
        <div className="bg-card rounded-xl border border-border p-4 space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="font-bold text-primary">Rp {fmt(subtotal)}</span>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Diskon</label>
            <input type="number" value={diskon || ""} onChange={(e) => setDiskon(Number(e.target.value))}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Total</span>
            <span className="font-bold text-primary">Rp {fmt(total)}</span>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Jumlah Dibayar</label>
            <input type="number" value={jumlahDibayar || ""} onChange={(e) => setJumlahDibayar(Number(e.target.value))}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Sisa</span>
            <span className="font-medium">Rp {fmt(sisa)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Status</span>
            <span className={`font-bold ${status === "LUNAS" ? "text-primary" : "text-destructive"}`}>{status}</span>
          </div>
        </div>

        <MagneticButton
          type="submit"
          disabled={saving || loadingProducts}
          className="w-full bg-primary text-primary-foreground rounded-lg py-3 text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {saving ? "Menyimpan Invoice..." : loadingProducts ? "Memuat Produk..." : "Simpan & Lihat Invoice"}
        </MagneticButton>
      </form>

      <WhatsAppFallbackModal
        open={fallbackModalOpen}
        onOpenChange={setFallbackModalOpen}
        invoice={fallbackInvoice}
        errorMessage={fallbackError}
      />
    </div>
  );
};

export default CetakInvoice;
