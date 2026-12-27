import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { doc, getDoc, updateDoc, serverTimestamp, increment, collection, query, orderBy, limit, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { addActivityLog } from "@/lib/activityLog";
import AnimatedNotification from "@/components/AnimatedNotification";
import { createInvoiceWithNumberAndStock, updateInvoiceWithStock } from "@/lib/invoiceNumber";
import { sendTanabrewNotification } from "@/lib/notificationSender";
import { useProducts } from "@/hooks/useProducts";
import { useAuth } from "@/context/AuthContext";
import type { Invoice, InvoiceItem, Product } from "@/types";
import { CheckCircle2, Printer, Smartphone, Loader2, ArrowLeft, ShoppingCart, ChevronRight, AlertTriangle } from "lucide-react";
import WhatsAppFallbackModal from "@/components/WhatsAppFallbackModal";
import PosProductCatalog from "@/components/PosProductCatalog";
import PosCartPanel from "@/components/PosCartPanel";
import BottomSheet from "@/components/BottomSheet";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/Skeleton";
import { useSearchParams, useNavigate } from "react-router-dom";
import { triggerHaptic } from "@/lib/haptics";
import { todayInputValue, parseDateInput, formatDisplayDate, toValidDateInputValue } from "@/lib/dateUtils";
import { generateInvoicePdfBlob } from "@/lib/invoicePdfGenerator";
import { sendInvoiceToWhatsApp } from "@/lib/whatsappClient";
import { isDeveloperRole, isOwnerRole, isAdminRole, canPrintDocument } from "@/lib/roleUtils";
import { printHtmlViaIframe } from "@/lib/printUtils";
import {
  addProductToCart,
  applyPriceModeToCart,
  decrementProductInCart,
  getCartStockConflicts,
  getEffectiveMaxStock,
  sanitizeInvoiceItemsForSave,
  updateCartItemPrice,
  updateCartItemQuantity,
  type PosEditBaseline,
  type PosPriceMode,
  type StockLocation,
} from "@/lib/posCart";
import { animateFlyToCart } from "@/lib/posFlyToCart";

type ActionNotice = {
  id: number;
  title: string;
  description?: string;
};

const CetakInvoice = () => {
  const { products, loading: loadingProducts } = useProducts();
  const { currentUser, userProfile } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const editId = searchParams.get("edit");
  const isEditMode = Boolean(editId);

  const canPrint = canPrintDocument(userProfile?.role, currentUser?.email);

  const [tanggal, setTanggal] = useState(() => todayInputValue());
  const [noInvoice, setNoInvoice] = useState("");
  const [customer, setCustomer] = useState("");
  const [stockLocation, setStockLocation] = useState<StockLocation>(() => {
    const savedLoc = localStorage.getItem("tanabrew_default_warehouse");
    return savedLoc === "Lombok" ? "Lombok" : "Jogja";
  });
  const [priceMode, setPriceMode] = useState<PosPriceMode>("retail");
  const [editBaseline, setEditBaseline] = useState<PosEditBaseline | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const [items, setItems] = useState<InvoiceItem[]>([]);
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

  const desktopCartHeaderRef = useRef<HTMLDivElement>(null);
  const mobileCartBarRef = useRef<HTMLButtonElement>(null);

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

          const loadedLocation: StockLocation = data.stock_location === "Lombok" ? "Lombok" : "Jogja";
          const loadedItems: InvoiceItem[] = Array.isArray(data.items)
            ? data.items
                .map((it: Record<string, unknown>) => ({
                  product_id: String(it.product_id || ""),
                  nama_barang: String(it.nama_barang || ""),
                  harga: Number(it.harga) || 0,
                  jumlah: Number(it.jumlah) || 0,
                  subtotal: Number(it.subtotal) || 0,
                }))
                .filter((it: InvoiceItem) => Boolean(it.nama_barang) && it.jumlah > 0)
            : [];

          const qtyByProductId: Record<string, number> = {};
          const qtyByName: Record<string, number> = {};
          loadedItems.forEach((it) => {
            if (it.product_id) {
              qtyByProductId[it.product_id] = (qtyByProductId[it.product_id] || 0) + it.jumlah;
            }
            if (it.nama_barang) {
              qtyByName[it.nama_barang] = (qtyByName[it.nama_barang] || 0) + it.jumlah;
            }
          });

          setTanggal(toValidDateInputValue(data.tanggal || data.created_at));
          setCustomer(data.customer || "");
          setStockLocation(loadedLocation);
          setEditBaseline({
            location: loadedLocation,
            qtyByProductId,
            qtyByName,
          });
          setItems(loadedItems);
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
  }, [editId, navigate, toast, userProfile?.role, currentUser?.email]);

  const subtotal = useMemo(
    () => items.reduce((s, i) => s + (Number(i.subtotal) || 0), 0),
    [items],
  );
  const total = Math.max(0, subtotal - (diskon || 0));
  const sisa = Math.max(0, total - (jumlahDibayar || 0));
  const status = items.length > 0 && total - (jumlahDibayar || 0) <= 0 ? "LUNAS" : "BELUM LUNAS";
  const totalUnit = useMemo(
    () => items.reduce((s, i) => s + (Number(i.jumlah) || 0), 0),
    [items],
  );

  const stockConflicts = useMemo(
    () => getCartStockConflicts(items, products, stockLocation, editBaseline),
    [items, products, stockLocation, editBaseline],
  );

  const fmt = useCallback((n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n || 0)), []);

  useEffect(() => {
    if (!actionNotice) return;

    const timer = window.setTimeout(() => setActionNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [actionNotice]);

  const showActionNotice = (title: string, description?: string) => {
    setActionNotice({ id: Date.now(), title, description });
  };

  const handleChangeStockLocation = (nextLocation: StockLocation) => {
    if (nextLocation === stockLocation) return;
    triggerHaptic(10);
    setStockLocation(nextLocation);

    const nextConflicts = getCartStockConflicts(items, products, nextLocation, editBaseline);
    if (nextConflicts.length > 0) {
      toast({
        title: `Periksa Stok Gudang ${nextLocation}`,
        description: `${nextConflicts.length} item di keranjang melebihi stok ${nextLocation}. Sesuaikan jumlah sebelum menyimpan.`,
        variant: "destructive",
      });
    }
  };

  const handleChangePriceMode = (nextMode: PosPriceMode) => {
    if (nextMode === priceMode) return;
    triggerHaptic(10);
    setPriceMode(nextMode);
    if (items.length > 0) {
      setItems((prev) => applyPriceModeToCart(prev, products, nextMode));
    }
  };

  const handleAddProduct = (product: Product, sourceEl?: HTMLElement | null) => {
    const maxStock = getEffectiveMaxStock(product, stockLocation, editBaseline);
    const result = addProductToCart(items, product, maxStock, priceMode);

    if (result.blockedReason === "out_of_stock") {
      toast({
        title: "Stok Kosong",
        description: `${product.nama_barang} habis di Gudang ${stockLocation}.`,
        variant: "destructive",
      });
      return;
    }

    if (result.blockedReason === "max_stock") {
      toast({
        title: "Stok Maksimal Tercapai",
        description: `Stok ${product.nama_barang} di Gudang ${stockLocation} tersisa ${maxStock} unit.`,
      });
      return;
    }

    triggerHaptic(10);
    setItems(result.items);
    animateFlyToCart({
      sourceEl,
      targets: [mobileCartBarRef.current, desktopCartHeaderRef.current],
      imageUrl: product.image_url,
    });
  };

  const handleDecrementProduct = (product: Product) => {
    triggerHaptic(8);
    setItems((prev) => decrementProductInCart(prev, product));
  };

  const handleChangeItemQty = (index: number, nextQty: number, maxStock?: number) => {
    triggerHaptic(8);
    setItems((prev) => updateCartItemQuantity(prev, index, nextQty, maxStock));
  };

  const handleChangeItemPrice = (index: number, nextPrice: number) => {
    setItems((prev) => updateCartItemPrice(prev, index, nextPrice));
  };

  const handleRemoveItem = (index: number) => {
    triggerHaptic(10);
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleClearCart = () => {
    triggerHaptic(12);
    setItems([]);
    setDiskon(0);
    setJumlahDibayar(0);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic(15);

    const invoiceItems = sanitizeInvoiceItemsForSave(items, products);
    if (!customer.trim()) {
      toast({ title: "Customer Belum Diisi", description: "Masukkan nama customer terlebih dahulu.", variant: "destructive" });
      return;
    }
    if (invoiceItems.length === 0) {
      toast({ title: "Keranjang Kosong", description: "Pilih minimal 1 produk dari katalog.", variant: "destructive" });
      return;
    }

    const latestConflicts = getCartStockConflicts(invoiceItems, products, stockLocation, editBaseline);
    if (latestConflicts.length > 0) {
      const first = latestConflicts[0];
      toast({
        title: `Stok Gudang ${stockLocation} Kurang`,
        description:
          first.reason === "missing_product"
            ? `Produk ${first.productName} tidak ditemukan di database.`
            : `${first.productName} diminta ${first.requested}, tersedia ${first.available} unit.`,
        variant: "destructive",
      });
      return;
    }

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
            customer: customer.trim(),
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
          customer: customer.trim(),
        });

        setItems(invoiceItems);
        setMobileCartOpen(false);
        setSaved(true);
        showActionNotice("Invoice berhasil diperbarui", `No Invoice: ${noInvoice}`);
        toast({ title: "Berhasil", description: "Invoice diperbarui" });
        sendInvoiceNotification("CREATE_INVOICE", savedInvoiceId, noInvoice);
      } else {
        const parsedDate = tanggal ? parseDateInput(tanggal) || new Date() : new Date();
        const { invoiceId, noInvoice: generatedNoInvoice } = await createInvoiceWithNumberAndStock({
          invoiceData: {
            tanggal,
            customer: customer.trim(),
            items: invoiceItems,
            subtotal,
            diskon,
            total,
            jumlah_dibayar: jumlahDibayar,
            sisa,
            status,
            dibuat_oleh: userProfile.name,
            dibuat_oleh_uid: currentUser.uid,
            dibuat_oleh_role: userProfile.role,
            created_at: serverTimestamp(),
            ...(status === "LUNAS"
              ? {
                  paid_at: serverTimestamp(),
                  paid_by: userProfile.name,
                  paid_by_uid: currentUser.uid,
                  paid_by_role: userProfile.role,
                }
              : {}),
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
          customer: customer.trim(),
          date: parsedDate,
        });
        setItems(invoiceItems);
        setNoInvoice(generatedNoInvoice);
        setSavedInvoiceId(invoiceId);
        setMobileCartOpen(false);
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
    } catch (waErr: unknown) {
      console.warn("Gagal mengirim PDF invoice ke WhatsApp:", waErr);
      const errMsg =
        waErr instanceof Error && waErr.message
          ? waErr.message
          : "Server WhatsApp belum aktif atau offline.";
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
  </script>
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
              const defaultLoc = localStorage.getItem("tanabrew_default_warehouse") === "Lombok" ? "Lombok" : "Jogja";
              setSaved(false);
              setSavedInvoiceId("");
              setItems([]);
              setEditBaseline(null);
              setPriceMode("retail");
              setMobileCartOpen(false);
              setDiskon(0);
              setJumlahDibayar(0);
              setNoInvoice("");
              setCustomer("");
              setTanggal(todayInputValue());
              setStockLocation(defaultLoc);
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

  const cartPanelProps = {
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
    conflicts: stockConflicts,
    subtotal,
    diskon,
    total,
    jumlahDibayar,
    sisa,
    status,
    saving,
    loadingProducts,
    formatPrice: fmt,
    onChangeTanggal: setTanggal,
    onChangeCustomer: setCustomer,
    onFocusCustomer: () => setShowSuggestions(true),
    onBlurCustomer: () => window.setTimeout(() => setShowSuggestions(false), 180),
    onSelectCustomerSuggestion: (name: string) => {
      setCustomer(name);
      setShowSuggestions(false);
    },
    onChangeItemQty: handleChangeItemQty,
    onChangeItemPrice: handleChangeItemPrice,
    onRemoveItem: handleRemoveItem,
    onClearCart: handleClearCart,
    onChangeDiskon: setDiskon,
    onChangeJumlahDibayar: setJumlahDibayar,
    onSubmit: handleSubmit,
  };

  return (
    <div className="mx-auto w-full max-w-7xl overflow-x-clip px-3 sm:px-5 lg:px-8 pb-44 sm:pb-48 lg:pb-12 pt-5 lg:pt-7">
      {actionNotice && (
        <AnimatedNotification
          key={actionNotice.id}
          title={actionNotice.title}
          description={actionNotice.description}
        />
      )}

      {/* Header Halaman */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              navigate("/");
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Beranda</span>
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-primary leading-tight">
              {isEditMode ? `Edit Invoice (${noInvoice})` : "Kasir & Cetak Invoice"}
            </h1>
            <p className="text-[11px] text-muted-foreground">
              Pilih produk dari katalog, stok otomatis terpotong dari Gudang {stockLocation}
            </p>
          </div>
        </div>
      </div>

      {/* Split-Screen Desktop (8:4) & Full-Width Catalog di HP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 min-w-0">
          <PosProductCatalog
            products={products}
            loading={loadingProducts}
            items={items}
            stockLocation={stockLocation}
            priceMode={priceMode}
            editBaseline={editBaseline}
            formatPrice={fmt}
            onChangeStockLocation={handleChangeStockLocation}
            onChangePriceMode={handleChangePriceMode}
            onAddProduct={handleAddProduct}
            onDecrementProduct={handleDecrementProduct}
          />
        </div>

        {/* Panel Keranjang Sticky Khusus Desktop */}
        <div className="hidden lg:block lg:col-span-4 min-w-0">
          <PosCartPanel {...cartPanelProps} cartHeaderRef={desktopCartHeaderRef} />
        </div>
      </div>

      {/* Bar Keranjang Melayang Khusus HP & Tablet (tepat di atas BottomNav) */}
      <div className="lg:hidden fixed bottom-[calc(4.9rem+env(safe-area-inset-bottom,0px))] sm:bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.25rem)] max-w-lg print:hidden">
        <button
          ref={mobileCartBarRef}
          type="button"
          onClick={() => {
            triggerHaptic(12);
            setMobileCartOpen(true);
          }}
          className={`w-full rounded-2xl px-4 py-3 shadow-xl border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
            stockConflicts.length > 0
              ? "bg-destructive text-destructive-foreground border-destructive/40"
              : items.length > 0
              ? "bg-primary text-primary-foreground border-primary/30"
              : "bg-card/95 text-foreground border-border"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0 text-left">
            <div
              className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                stockConflicts.length > 0 || items.length > 0
                  ? "bg-black/15"
                  : "bg-primary/10 text-primary"
              }`}
            >
              {stockConflicts.length > 0 ? (
                <AlertTriangle size={18} aria-hidden="true" />
              ) : (
                <ShoppingCart size={18} aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold opacity-90 truncate">
                {items.length > 0
                  ? `${items.length} produk (${totalUnit} unit) · ${stockLocation}`
                  : `Keranjang kosong · Gudang ${stockLocation}`}
              </p>
              <p className="text-sm font-extrabold tabular-nums truncate">
                {items.length > 0 ? `Rp ${fmt(total)}` : "Tap produk untuk mulai"}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold shrink-0 ${
              stockConflicts.length > 0 || items.length > 0
                ? "bg-black/20"
                : "bg-primary/10 text-primary"
            }`}
          >
            <span>
              {stockConflicts.length > 0
                ? "Cek Stok"
                : items.length > 0
                ? "Lanjut Bayar"
                : "Keranjang"}
            </span>
            <ChevronRight size={14} aria-hidden="true" />
          </span>
        </button>
      </div>

      {/* BottomSheet Keranjang untuk HP & Tablet */}
      <BottomSheet
        open={mobileCartOpen}
        onClose={() => setMobileCartOpen(false)}
        ariaLabel="Keranjang Invoice"
        panelClassName="max-w-lg max-h-[86dvh] flex flex-col p-0"
      >
        <PosCartPanel
          {...cartPanelProps}
          isSheet
          onCloseSheet={() => setMobileCartOpen(false)}
        />
      </BottomSheet>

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
