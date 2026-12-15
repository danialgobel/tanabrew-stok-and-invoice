import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { collection, addDoc, doc, updateDoc, deleteDoc, writeBatch, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { addActivityLog } from "@/lib/activityLog";
import { addStockMovement } from "@/lib/stockMovement";
import { useProducts } from "@/hooks/useProducts";
import { useAuth } from "@/context/AuthContext";
import type { Product } from "@/types";
import { Pencil, Printer, RotateCcw, Search, Trash2, Plus, ArrowLeft, X, ArrowRightLeft, AlertTriangle, Tag, Coffee, Package, Upload, Globe, Image as ImageIcon, Loader2 } from "lucide-react";
import { uploadProductImageToCloudinary } from "@/lib/cloudinaryUpload";
import { useToast } from "@/hooks/use-toast";
import { printStockReport } from "@/lib/reportPrint";
import { Skeleton } from "@/components/Skeleton";
import ConfirmDialog from "@/components/ConfirmDialog";
import PullToRefresh from "@/components/PullToRefresh";
import SquareImageCropModal from "@/components/SquareImageCropModal";
import { printPricelist, type PricelistCategory, type PricelistItem } from "@/lib/pricelistPrint";
import { triggerHaptic } from "@/lib/haptics";
import { isOwnerRole, isAdminRole, canPrintDocument, getCleanRoleLabel } from "@/lib/roleUtils";
import {
  getProductDivision,
  isRoasteryCategory,
  ROASTERY_CATEGORIES,
  WAREHOUSE_CATEGORIES,
  type ProductDivision,
} from "@/lib/productDivision";

export const PRODUCT_CATEGORIES = [
  "Kopi Biji (Beans)",
  "Kopi Bubuk / Drip",
  "Sirup & Bahan",
  "Alat & Kemasan",
  "Lainnya"
] as const;

const emptyForm = {
  nama_barang: "",
  kategori: "Kopi Biji (Beans)",
  divisi: "Roastery" as ProductDivision,
  stok_jogja: 0,
  stok_lombok: 0,
  harga: 0,
  harga_b2b: 0,
  image_url: "",
  web_visible: true,
  web_description: "",
  web_weight: "",
  web_variants: [] as { label: string; price: number }[],
  origin_region: "",
  brew_type: "" as "" | "filter" | "espresso" | "both",
  coffee_process: "",
  varietal: "",
  altitude: "",
  tasting_notes: "",
  roast_profile: "",
  roaster_notes: "",
};
type StockFilter = "semua" | "menipis" | "habis";

const stockState = (total: number) => {
  if (total === 0) {
    return {
      rowClass: "bg-destructive/10",
      label: "Stok Habis",
      labelClass: "bg-destructive/15 text-destructive",
    };
  }

  if (total > 0 && total <= 5) {
    return {
      rowClass: "bg-amber-500/10",
      label: "Stok Menipis",
      labelClass: "bg-amber-500/20 text-amber-700 dark:text-amber-400",
    };
  }

  return { rowClass: "", label: "", labelClass: "" };
};

const UpdateStok = () => {
  const { products, loading } = useProducts();
  const { currentUser, userProfile } = useAuth();
  const { toast } = useToast();
  const isOwner = isOwnerRole(userProfile?.role, currentUser?.email);
  const isAdmin = isAdminRole(userProfile?.role, currentUser?.email);
  const canPrint = canPrintDocument(userProfile?.role, currentUser?.email);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("semua");
  const [selectedDivision, setSelectedDivision] = useState<"Semua" | ProductDivision>("Semua");
  const [selectedCategory, setSelectedCategory] = useState<string>("Semua");
  const [editingProductName, setEditingProductName] = useState("");
  const [highlightEditForm, setHighlightEditForm] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [pendingCropFile, setPendingCropFile] = useState<File | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const handleUploadCroppedImage = async (croppedFile: File) => {
    setUploadingImage(true);
    try {
      const url = await uploadProductImageToCloudinary(croppedFile);
      setForm((prev) => ({ ...prev, image_url: url }));
      setPendingCropFile(null);
      toast({
        title: "Foto Berhasil Disimpan",
        description: "Foto produk 1:1 siap tampil di website jualan.",
      });
    } catch (err) {
      toast({
        title: "Gagal Mengunggah Foto",
        description: err instanceof Error ? err.message : "Terjadi kendala saat upload.",
        variant: "destructive",
      });
    } finally {
      setUploadingImage(false);
    }
  };

  // Transfer Stok feature state
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferForm, setTransferForm] = useState<{
    productId: string;
    direction: "jogja_to_lombok" | "lombok_to_jogja";
    qty: number;
  }>({
    productId: "",
    direction: "jogja_to_lombok",
    qty: 1,
  });
  const [transferring, setTransferring] = useState(false);

  // Pricelist feature state
  const [showPricelistModal, setShowPricelistModal] = useState(false);
  const [pricelistMode, setPricelistMode] = useState<"normal" | "b2b">("normal");
  const [pricelistStep, setPricelistStep] = useState<1 | 2>(1);

  const [selectedStockLocation, setSelectedStockLocation] = useState<"Jogja" | "Lombok" | "Semua">("Semua");
  const [pricelistCategories, setPricelistCategories] = useState<PricelistCategory[]>(() => {
    try {
      const saved = localStorage.getItem("tanabrew_pricelist_config");
      return saved ? JSON.parse(saved) : [
        { id: "cat-1", name: "SINGLE ORIGIN FILTER ROAST 150GR", items: [] },
        { id: "cat-2", name: "ROASTED BEANS ESPRESSO 1000GR", items: [] }
      ];
    } catch {
      return [
        { id: "cat-1", name: "SINGLE ORIGIN FILTER ROAST 150GR", items: [] },
        { id: "cat-2", name: "ROASTED BEANS ESPRESSO 1000GR", items: [] }
      ];
    }
  });

  // Automatically save configuration to localStorage
  useEffect(() => {
    localStorage.setItem("tanabrew_pricelist_config", JSON.stringify(pricelistCategories));
  }, [pricelistCategories]);

  // Filter products that have stock in selected location
  const availableProductsForPricelist = useMemo(() => {
    return products.filter(product => {
      if (selectedStockLocation === "Jogja") return (product.stok_jogja || 0) > 0;
      if (selectedStockLocation === "Lombok") return (product.stok_lombok || 0) > 0;
      return (product.total_stok || 0) > 0;
    });
  }, [products, selectedStockLocation]);

  const addPricelistCategory = () => {
    const newCat: PricelistCategory = {
      id: `cat-${Date.now()}`,
      name: "KRITERIA BARU",
      items: []
    };
    setPricelistCategories(prev => [...prev, newCat]);
  };

  const removePricelistCategory = (catId: string) => {
    setPricelistCategories(prev => prev.filter(c => c.id !== catId));
  };

  const updateCategoryName = (catId: string, name: string) => {
    setPricelistCategories(prev => prev.map(c => c.id === catId ? { ...c, name } : c));
  };

  const addProductToCategory = (catId: string, productId: string) => {
    if (!productId) return;
    const prod = products.find(p => p.id === productId);
    if (!prod) return;

    let name = prod.nama_barang;
    let desc = "";
    if (name.includes(" - ")) {
      const parts = name.split(" - ");
      name = parts[0].trim();
      desc = parts.slice(1).join(" - ").trim();
    }

    const newItem: PricelistItem = {
      id: `${productId}-${Date.now()}`, // unique item instance id
      nama_barang: name,
      harga: prod.harga,
      harga_b2b: prod.harga_b2b ?? "",
      deskripsi: desc
    };

    setPricelistCategories(prev => prev.map(c => {
      if (c.id === catId) {
        return {
          ...c,
          items: [...c.items, newItem]
        };
      }
      return c;
    }));
  };

  const addManualProductToCategory = (catId: string) => {
    const newItem: PricelistItem = {
      id: `manual-${Date.now()}`,
      nama_barang: "",
      harga: "",
      harga_b2b: "",
      deskripsi: ""
    };

    setPricelistCategories(prev => prev.map(c => {
      if (c.id === catId) {
        return {
          ...c,
          items: [...c.items, newItem]
        };
      }
      return c;
    }));
  };

  const removeProductFromCategory = (catId: string, itemId: string) => {
    setPricelistCategories(prev => prev.map(c => {
      if (c.id === catId) {
        return {
          ...c,
          items: c.items.filter(i => i.id !== itemId)
        };
      }
      return c;
    }));
  };

  const updateItemField = (catId: string, itemId: string, field: keyof PricelistItem, value: string | number) => {
    setPricelistCategories(prev => prev.map(c => {
      if (c.id === catId) {
        return {
          ...c,
          items: c.items.map(i => i.id === itemId ? { ...i, [field]: value } : i)
        };
      }
      return c;
    }));
  };

  const resetPricelistConfig = () => {
    if (window.confirm("Apakah Anda yakin ingin mereset susunan Price List?")) {
      const defaultConfig = [
        { id: "cat-1", name: "SINGLE ORIGIN FILTER ROAST 150GR", items: [] },
        { id: "cat-2", name: "ROASTED BEANS ESPRESSO 1000GR", items: [] }
      ];
      setPricelistCategories(defaultConfig);
    }
  };

  const handlePrintPricelist = (mode: "normal" | "b2b" = "normal") => {
    if (pricelistCategories.every(c => c.items.length === 0)) {
      toast({
        title: "Perhatian",
        description: "Silakan tambahkan minimal satu produk ke dalam kriteria sebelum mencetak.",
        variant: "destructive"
      });
      return;
    }

    if (!currentUser || !userProfile) {
      toast({ title: "Error", description: "Data user belum siap, silakan coba lagi.", variant: "destructive" });
      return;
    }

    const ok = printPricelist({
      categories: pricelistCategories,
      stockLocation: selectedStockLocation,
      printedBy: userProfile.name || currentUser.email || "-",
      roleLabel: formatRole(userProfile.role),
      priceMode: mode,
    });

    if (!ok) {
      toast({
        title: "Error",
        description: `Gagal membuka jendela cetak Price List${mode === "b2b" ? " B2B" : ""}. Pastikan pop-up browser tidak diblokir.`,
        variant: "destructive"
      });
    }
  };

  const totalStok = (form.stok_jogja || 0) + (form.stok_lombok || 0);

  const lowStockProducts = useMemo(() => {
    return products.filter((p) => (p.total_stok ?? 0) <= 5 || (p.stok_jogja ?? 0) <= 0 || (p.stok_lombok ?? 0) <= 0);
  }, [products]);

  const availableCategories = useMemo(() => {
    if (selectedDivision === "Roastery") {
      return ["Semua", ...ROASTERY_CATEGORIES];
    }
    if (selectedDivision === "Warehouse") {
      return ["Semua", ...WAREHOUSE_CATEGORIES];
    }
    return ["Semua", ...PRODUCT_CATEGORIES];
  }, [selectedDivision]);

  const filteredProducts = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    return products.filter((product) => {
      const total = product.total_stok || 0;
      const matchesSearch = !keyword || product.nama_barang.toLowerCase().includes(keyword);
      const matchesFilter =
        stockFilter === "semua"
        || (stockFilter === "habis" && total === 0)
        || (stockFilter === "menipis" && total > 0 && total <= 5);
      const matchesDivision =
        selectedDivision === "Semua"
        || getProductDivision(product) === selectedDivision;
      const matchesCategory =
        selectedCategory === "Semua"
        || (product.kategori || "Kopi Biji (Beans)") === selectedCategory;

      return matchesSearch && matchesFilter && matchesDivision && matchesCategory;
    });
  }, [products, searchTerm, stockFilter, selectedDivision, selectedCategory]);

  const formHasInput = Boolean(form.nama_barang.trim()) || form.stok_jogja !== 0 || form.stok_lombok !== 0 || form.harga !== 0 || form.harga_b2b !== 0;
  const pullRefreshDisabled = formHasInput || saving || deletingId !== null || pendingDelete !== null || showPricelistModal || showTransferModal;

  const handleSafeRefresh = useCallback(() => {
    window.setTimeout(() => window.location.reload(), 320);
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const handleExecuteTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) {
      toast({ title: "Akses Ditolak", description: "Hanya Owner yang berhak melakukan transfer stok.", variant: "destructive" });
      return;
    }

    const prod = products.find((p) => p.id === transferForm.productId);
    if (!prod || !prod.id) {
      toast({ title: "Pilih Produk", description: "Silakan pilih produk yang akan ditransfer.", variant: "destructive" });
      return;
    }

    const qty = Number(transferForm.qty) || 0;
    if (qty <= 0) {
      toast({ title: "Jumlah Tidak Valid", description: "Jumlah transfer harus lebih dari 0.", variant: "destructive" });
      return;
    }

    const sourceStock = transferForm.direction === "jogja_to_lombok" ? (prod.stok_jogja || 0) : (prod.stok_lombok || 0);
    const sourceName = transferForm.direction === "jogja_to_lombok" ? "Jogja" : "Lombok";
    const destName = transferForm.direction === "jogja_to_lombok" ? "Lombok" : "Jogja";

    if (qty > sourceStock) {
      toast({
        title: "Stok Tidak Cukup",
        description: `Stok ${prod.nama_barang} di Gudang ${sourceName} hanya tersedia ${sourceStock} unit.`,
        variant: "destructive",
      });
      return;
    }

    setTransferring(true);
    triggerHaptic(15);
    try {
      const batch = writeBatch(db);
      const prodRef = doc(db, "products", prod.id);
      const newJogja = transferForm.direction === "jogja_to_lombok" ? (prod.stok_jogja || 0) - qty : (prod.stok_jogja || 0) + qty;
      const newLombok = transferForm.direction === "jogja_to_lombok" ? (prod.stok_lombok || 0) + qty : (prod.stok_lombok || 0) - qty;

      batch.update(prodRef, {
        stok_jogja: newJogja,
        stok_lombok: newLombok,
        updated_at: serverTimestamp(),
        diedit_oleh: userProfile?.name,
        diedit_oleh_uid: currentUser?.uid,
        diedit_oleh_role: userProfile?.role,
      });

      await batch.commit();

      const auditUser = {
        uid: currentUser?.uid || "",
        name: userProfile?.name || "Owner",
        role: userProfile?.role || "owner",
      };

      await addStockMovement({
        productId: prod.id,
        productName: prod.nama_barang,
        movementType: "TRANSFER_STOCK",
        location: "Semua",
        quantityChange: 0,
        stockBefore: prod.total_stok || 0,
        stockAfter: prod.total_stok || 0,
        source: "manual",
        referenceId: prod.id,
        referenceLabel: prod.nama_barang,
        description: `Transfer ${qty} unit ${prod.nama_barang} dari Gudang ${sourceName} ke Gudang ${destName}.`,
        user: auditUser,
      });

      await addActivityLog({
        user: auditUser,
        action: "TRANSFER_STOCK",
        targetType: "product",
        targetId: prod.id,
        targetName: prod.nama_barang,
        description: `${auditUser.name} mentransfer ${qty} unit ${prod.nama_barang} (${sourceName} -> ${destName})`,
      });

      triggerHaptic(25);
      toast({
        title: "Transfer Berhasil",
        description: `${qty} unit ${prod.nama_barang} berhasil dipindahkan dari Gudang ${sourceName} ke Gudang ${destName}.`,
      });
      setShowTransferModal(false);
      setTransferForm({ productId: "", direction: "jogja_to_lombok", qty: 1 });
    } catch (err: any) {
      toast({ title: "Gagal Transfer", description: err.message, variant: "destructive" });
    } finally {
      setTransferring(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama_barang.trim()) return;
    if (!currentUser || !userProfile) {
      toast({ title: "Error", description: "Data user belum siap, silakan coba lagi", variant: "destructive" });
      return;
    }

    if (!isOwner) {
      toast({ title: "Akses Ditolak", description: "Hanya Owner yang berhak menambah atau mengedit stok produk.", variant: "destructive" });
      return;
    }

    if (!editId && form.web_visible && !form.web_weight.trim()) {
      toast({
        title: "Berat Kemasan Wajib Diisi",
        description: "Isi kolom Berat / Kemasan Utama (mis. 200g, 1kg, atau 500ml) jika produk ditampilkan di website.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    triggerHaptic(15);
    try {
      const assignedDivision = form.divisi || getProductDivision({ kategori: form.kategori, nama_barang: form.nama_barang });
      const cleanVariants = (form.web_variants || [])
        .map((v) => ({ label: v.label.trim(), price: Math.max(0, Number(v.price) || 0) }))
        .filter((v) => v.label.length > 0 && v.price > 0);
      const data = {
        nama_barang: form.nama_barang.trim(),
        kategori: form.kategori || "Kopi Biji (Beans)",
        divisi: assignedDivision,
        stok_jogja: Number(form.stok_jogja) || 0,
        stok_lombok: Number(form.stok_lombok) || 0,
        total_stok: totalStok,
        harga: Number(form.harga) || 0,
        harga_b2b: Number(form.harga_b2b) || 0,
        image_url: form.image_url.trim(),
        web_visible: form.web_visible,
        web_description: form.web_description.trim(),
        web_weight: form.web_weight.trim(),
        web_variants: cleanVariants,
        origin_region: form.origin_region.trim(),
        brew_type: form.brew_type,
        coffee_process: form.coffee_process.trim(),
        varietal: form.varietal.trim(),
        altitude: form.altitude.trim(),
        tasting_notes: form.tasting_notes.trim(),
        roast_profile: form.roast_profile.trim(),
        roaster_notes: form.roaster_notes.trim(),
      };
      const auditUser = { uid: currentUser.uid, name: userProfile.name, role: userProfile.role };

      if (editId) {
        const oldProduct = products.find((product) => product.id === editId);
        await updateDoc(doc(db, "products", editId), {
          ...data,
          diedit_oleh: userProfile.name,
          diedit_oleh_uid: currentUser.uid,
          diedit_oleh_role: userProfile.role,
          updated_at: serverTimestamp(),
        });
        await addActivityLog({
          user: auditUser,
          action: "UPDATE_PRODUCT",
          targetType: "product",
          targetId: editId,
          targetName: data.nama_barang,
          description: `${userProfile.name} mengedit stok ${data.nama_barang}`,
        });
        if (oldProduct) {
          const stockChanges = [
            {
              location: "Jogja" as const,
              before: oldProduct.stok_jogja || 0,
              after: data.stok_jogja,
            },
            {
              location: "Lombok" as const,
              before: oldProduct.stok_lombok || 0,
              after: data.stok_lombok,
            },
          ];

          for (const change of stockChanges) {
            if (change.before === change.after) continue;

            await addStockMovement({
              productId: editId,
              productName: data.nama_barang,
              movementType: "STOCK_EDIT",
              location: change.location,
              quantityChange: change.after - change.before,
              stockBefore: change.before,
              stockAfter: change.after,
              source: "product_update",
              referenceId: editId,
              referenceLabel: data.nama_barang,
              description: `Edit stok ${change.location} dari ${change.before} menjadi ${change.after}.`,
              user: auditUser,
            });
          }
        }
        toast({ title: "Berhasil", description: "Produk diperbarui" });
      } else {
        const productRef = await addDoc(collection(db, "products"), {
          ...data,
          dibuat_oleh: userProfile.name,
          dibuat_oleh_uid: currentUser.uid,
          dibuat_oleh_role: userProfile.role,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
        await addActivityLog({
          user: auditUser,
          action: "CREATE_PRODUCT",
          targetType: "product",
          targetId: productRef.id,
          targetName: data.nama_barang,
          description: `${userProfile.name} menambahkan produk ${data.nama_barang}`,
        });
        await addStockMovement({
          productId: productRef.id,
          productName: data.nama_barang,
          movementType: "PRODUCT_CREATE",
          location: "Semua",
          quantityChange: data.total_stok,
          stockBefore: 0,
          stockAfter: data.total_stok,
          source: "product_create",
          referenceId: productRef.id,
          referenceLabel: data.nama_barang,
          description: `Tambah produk baru dengan stok Jogja ${data.stok_jogja} dan stok Lombok ${data.stok_lombok}.`,
          user: auditUser,
        });
        toast({ title: "Berhasil", description: "Produk ditambahkan" });
      }
      setForm(emptyForm);
      setEditId(null);
      setEditingProductName("");
      setHighlightEditForm(false);
    } catch {
      toast({ title: "Error", description: "Gagal menyimpan", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (p: Product) => {
    if (!isOwner) {
      toast({ title: "Akses Ditolak", description: "Hanya Owner yang berhak mengedit stok produk.", variant: "destructive" });
      return;
    }

    setForm({
      nama_barang: p.nama_barang,
      kategori: p.kategori || "Kopi Biji (Beans)",
      divisi: p.divisi || getProductDivision(p),
      stok_jogja: p.stok_jogja,
      stok_lombok: p.stok_lombok,
      harga: p.harga,
      harga_b2b: p.harga_b2b ?? 0,
      image_url: p.image_url ?? "",
      web_visible: p.web_visible !== false,
      web_description: p.web_description ?? "",
      web_weight: p.web_weight ?? "",
      web_variants: Array.isArray(p.web_variants) ? p.web_variants.map((v) => ({ ...v })) : [],
      origin_region: p.origin_region ?? "",
      brew_type: p.brew_type ?? "",
      coffee_process: p.coffee_process ?? "",
      varietal: p.varietal ?? "",
      altitude: p.altitude ?? "",
      tasting_notes: p.tasting_notes ?? "",
      roast_profile: p.roast_profile ?? "",
      roaster_notes: p.roaster_notes ?? "",
    });
    setEditId(p.id!);
    setEditingProductName(p.nama_barang);
    setHighlightEditForm(true);

    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    window.requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    highlightTimerRef.current = window.setTimeout(() => setHighlightEditForm(false), 1400);
  };

  const handleDelete = async (p: Product) => {
    if (!currentUser || !userProfile || !p.id) {
      toast({ title: "Error", description: "Data user belum siap, silakan coba lagi", variant: "destructive" });
      return;
    }

    if (!isOwner) {
      toast({ title: "Akses Ditolak", description: "Hanya Owner yang berhak menghapus produk.", variant: "destructive" });
      return;
    }

    setDeletingId(p.id);
    try {
      await addActivityLog({
        user: { uid: currentUser.uid, name: userProfile.name, role: userProfile.role },
        action: "DELETE_PRODUCT",
        targetType: "product",
        targetId: p.id,
        targetName: p.nama_barang,
        description: `${userProfile.name} menghapus produk ${p.nama_barang}`,
      });
      await addStockMovement({
        productId: p.id,
        productName: p.nama_barang,
        movementType: "PRODUCT_DELETE",
        location: "Semua",
        quantityChange: -(p.total_stok || 0),
        stockBefore: p.total_stok || 0,
        stockAfter: 0,
        source: "product_delete",
        referenceId: p.id,
        referenceLabel: p.nama_barang,
        description: "Produk dihapus oleh admin.",
        user: { uid: currentUser.uid, name: userProfile.name, role: userProfile.role },
      });
      await deleteDoc(doc(db, "products", p.id));
      toast({ title: "Dihapus", description: "Produk berhasil dihapus" });
      setPendingDelete(null);
    } catch {
      toast({ title: "Error", description: "Gagal menghapus", variant: "destructive" });
    } finally {
      setDeletingId(null);
    }
  };

  const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(n);

  const resetFilters = () => {
    setSearchTerm("");
    setStockFilter("semua");
    setSelectedDivision("Semua");
    setSelectedCategory("Semua");
  };

  const formatRole = (role?: string) => {
    return getCleanRoleLabel(role);
  };

  const getStockFilterLabel = () => {
    const labels = [
      selectedDivision !== "Semua" ? `Divisi: ${selectedDivision}` : "",
      searchTerm.trim() ? `Pencarian: ${searchTerm.trim()}` : "",
      stockFilter !== "semua" ? `Filter: ${stockFilter === "habis" ? "Habis" : "Menipis"}` : "",
      selectedCategory !== "Semua" ? `Kategori: ${selectedCategory}` : "",
    ].filter(Boolean);

    return labels.length ? labels.join(" | ") : "Semua stok";
  };

  const handlePrintStockReport = () => {
    if (filteredProducts.length === 0) {
      toast({ title: "Perhatian", description: "Tidak ada stok sesuai filter." });
      return;
    }

    const ok = printStockReport({
      products: filteredProducts,
      filterLabel: getStockFilterLabel(),
      printedBy: userProfile?.name || currentUser?.email || "-",
      roleLabel: formatRole(userProfile?.role),
      division: selectedDivision,
    });

    if (!ok) {
      toast({ title: "Error", description: "Gagal membuka jendela cetak laporan stok.", variant: "destructive" });
    }
  };

  return (
    <>
    <PullToRefresh onRefresh={handleSafeRefresh} disabled={pullRefreshDisabled} />

    <div className="px-4 sm:px-6 lg:px-8 pb-28 sm:pb-32 pt-4 lg:pt-8 max-w-lg lg:max-w-7xl mx-auto">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-primary">Manajemen Stok Inventaris</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Kelola data barang, transfer antar gudang Jogja & Lombok, dan perbarui harga.
          </p>
        </div>
      </div>

      {isOwner ? (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className={`space-y-3 mb-6 bg-card rounded-xl border p-4 transition-colors ${
            editId ? "tanabrew-edit-form-active border-primary/40 bg-primary/5" : "border-border"
          } ${highlightEditForm ? "tanabrew-edit-form-highlight" : ""}`}
        >
          {editId && (
            <p className="rounded-lg bg-primary/10 px-3 py-2 text-xs font-semibold text-primary">
              Sedang mengedit: {editingProductName || form.nama_barang}
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Nama Barang</label>
              <input
                placeholder="Nama Barang"
                value={form.nama_barang}
                onChange={(e) => setForm({ ...form, nama_barang: e.target.value })}
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                required
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Kategori Produk</label>
              <select
                value={form.kategori}
                onChange={(e) => {
                  const newCat = e.target.value;
                  const autoDiv = isRoasteryCategory(newCat) ? "Roastery" : "Warehouse";
                  setForm({ ...form, kategori: newCat, divisi: autoDiv });
                }}
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Divisi Unit</label>
              <select
                value={form.divisi}
                onChange={(e) => setForm({ ...form, divisi: e.target.value as ProductDivision })}
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="Roastery">☕ Divisi Roastery</option>
                <option value="Warehouse">📦 Divisi Warehouse</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Stok Jogja</label>
              <input
                type="number"
                value={form.stok_jogja}
                onChange={(e) => setForm({ ...form, stok_jogja: Number(e.target.value) })}
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Stok Lombok</label>
              <input
                type="number"
                value={form.stok_lombok}
                onChange={(e) => setForm({ ...form, stok_lombok: Number(e.target.value) })}
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Harga Normal</label>
              <input
                type="number"
                value={form.harga}
                onChange={(e) => setForm({ ...form, harga: Number(e.target.value) })}
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Harga B2B</label>
              <input
                type="number"
                value={form.harga_b2b}
                onChange={(e) => setForm({ ...form, harga_b2b: Number(e.target.value) })}
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Total Stok</p>
            <p className="text-lg font-bold text-primary">{totalStok}</p>
          </div>

          {/* Pengaturan Website Jualan */}
          <div className="rounded-xl border border-border/80 bg-muted/25 p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Globe size={14} className="text-primary" />
                <span>Tampilan di Website Jualan</span>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.web_visible}
                  onChange={(e) => setForm({ ...form, web_visible: e.target.checked })}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                <span>Tampilkan di Website</span>
              </label>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
              <div className="relative h-16 w-16 shrink-0 rounded-lg border border-border bg-background overflow-hidden flex items-center justify-center">
                {form.image_url ? (
                  <img
                    src={form.image_url}
                    alt="Preview produk"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImageIcon size={20} className="text-muted-foreground/50" />
                )}
              </div>

              <div className="flex-1 w-full space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      setPendingCropFile(file);
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => imageInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/15 disabled:opacity-50"
                  >
                    {uploadingImage ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        Sedang Mengupload Foto...
                      </>
                    ) : (
                      <>
                        <Upload size={13} />
                        {form.image_url ? "Ganti Foto Produk" : "Pilih Foto Produk"}
                      </>
                    )}
                  </button>
                  {form.image_url && (
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, image_url: "" }))}
                      className="inline-flex items-center gap-1 rounded-lg border border-destructive/25 bg-destructive/10 px-2.5 py-2 text-xs font-semibold text-destructive hover:bg-destructive/15"
                    >
                      <X size={12} /> Hapus Foto
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Foto akan otomatis tampil di katalog website jualan Tanabrew.
                </p>
              </div>
            </div>

            <div>
              <label className="text-[11px] text-muted-foreground mb-1 block">
                Catatan Produk di Website (opsional)
              </label>
              <textarea
                rows={2}
                placeholder="Contoh: Rasa cokelat dan buah segar, cocok untuk kopi susu atau seduh manual."
                value={form.web_description}
                onChange={(e) => setForm({ ...form, web_description: e.target.value })}
                className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="text-[11px] text-muted-foreground mb-1 block">
                  Berat / Kemasan Utama {!editId && form.web_visible ? "*" : "(opsional)"}
                </label>
                <input
                  type="text"
                  placeholder="Contoh: 200g, 1kg, atau 500ml"
                  value={form.web_weight}
                  onChange={(e) => setForm({ ...form, web_weight: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground mb-1 block">
                  Proses Pascapanen (opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Natural, Washed, HSN, Anaerob"
                  value={form.coffee_process}
                  onChange={(e) => setForm({ ...form, coffee_process: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground mb-1 block">
                  Asal / Origin (opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Toraja, Sulawesi Selatan"
                  value={form.origin_region}
                  onChange={(e) => setForm({ ...form, origin_region: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground mb-1 block">
                  Rekomendasi Seduh (opsional)
                </label>
                <select
                  value={form.brew_type}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      brew_type: e.target.value as "" | "filter" | "espresso" | "both",
                    })
                  }
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Otomatis / Tidak diatur</option>
                  <option value="filter">Filter (V60 / Manual Brew)</option>
                  <option value="espresso">Espresso / Kopi Susu</option>
                  <option value="both">Filter &amp; Espresso</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground mb-1 block">
                  Roast Profile (opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Medium / Omni Roast"
                  value={form.roast_profile}
                  onChange={(e) => setForm({ ...form, roast_profile: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground mb-1 block">
                  Varietal (opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Lini S, Kartika, Mix"
                  value={form.varietal}
                  onChange={(e) => setForm({ ...form, varietal: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground mb-1 block">
                  Altitude / Ketinggian (opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: 1.400 - 1.600 mdpl"
                  value={form.altitude}
                  onChange={(e) => setForm({ ...form, altitude: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground mb-1 block">
                  Tasting Notes (pisahkan koma, opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Dark Chocolate, Caramel, Citrus"
                  value={form.tasting_notes}
                  onChange={(e) => setForm({ ...form, tasting_notes: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] text-muted-foreground mb-1 block">
                Catatan Roaster / Story (opsional, tampil di halaman detail website)
              </label>
              <textarea
                rows={2}
                placeholder="Contoh: Cocok diseduh di suhu 91C, rasio 1:15 untuk rasa manis buah yang lebih keluar."
                value={form.roaster_notes}
                onChange={(e) => setForm({ ...form, roaster_notes: e.target.value })}
                className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              />
            </div>

            <div className="rounded-lg border border-border bg-background/70 p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[11px] font-semibold text-foreground">
                  Varian Ukuran &amp; Harga Website (opsional)
                </span>
                <div className="flex flex-wrap gap-1">
                  {["100g", "200g", "500g", "1kg"].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        if (form.web_variants.some((v) => v.label.toLowerCase() === preset.toLowerCase())) return;
                        setForm((prev) => ({
                          ...prev,
                          web_variants: [...prev.web_variants, { label: preset, price: Number(prev.harga) || 0 }],
                        }));
                      }}
                      className="rounded border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary hover:bg-primary/15"
                    >
                      + {preset}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        web_variants: [...prev.web_variants, { label: "", price: Number(prev.harga) || 0 }],
                      }))
                    }
                    className="rounded border border-dashed border-primary px-2 py-0.5 text-[10px] font-semibold text-primary hover:bg-primary/10"
                  >
                    + Ukuran Manual
                  </button>
                </div>
              </div>

              {form.web_variants.length > 0 && (
                <div className="space-y-1.5">
                  {form.web_variants.map((variant, vIdx) => (
                    <div key={vIdx} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Ukuran (mis. 250g)"
                        value={variant.label}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            web_variants: prev.web_variants.map((item, idx) =>
                              idx === vIdx ? { ...item, label: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-28 rounded-lg border border-input bg-background px-2 py-1 text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Harga Rp"
                        value={variant.price || ""}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            web_variants: prev.web_variants.map((item, idx) =>
                              idx === vIdx ? { ...item, price: Number(e.target.value) || 0 } : item
                            ),
                          }))
                        }
                        className="flex-1 rounded-lg border border-input bg-background px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            web_variants: prev.web_variants.filter((_, idx) => idx !== vIdx),
                          }))
                        }
                        className="rounded border border-destructive/25 bg-destructive/10 px-2 py-1 text-[10px] font-semibold text-destructive"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || uploadingImage}
            className="w-full bg-primary text-primary-foreground rounded-lg py-2.5 text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {saving ? (editId ? "Menyimpan Perubahan..." : "Menyimpan...") : editId ? "Simpan Perubahan" : "Simpan"}
          </button>
          {editId && (
            <button
              type="button"
              onClick={() => { setForm(emptyForm); setEditId(null); setEditingProductName(""); setHighlightEditForm(false); }}
              className="w-full bg-muted text-muted-foreground rounded-lg py-2.5 text-sm font-medium"
            >
              Batal
            </button>
          )}
        </form>
      ) : (
        <div className="mb-6 rounded-xl border border-border bg-card p-4 text-center">
          <p className="text-xs font-semibold text-muted-foreground">
            🔒 Mode Lihat Saja: Hanya akun Owner yang dapat menambah atau mengedit stok & harga produk.
          </p>
        </div>
      )}

      {/* Peringatan Stok Rendah */}
      {lowStockProducts.length > 0 && (
        <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
            <AlertTriangle size={15} />
            <span>Peringatan Stok Menipis ({lowStockProducts.length} Produk)</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Beberapa produk memiliki total stok &le; 5 unit atau stok salah satu gudang kosong (0 unit). Segera jadwalkan roasting / restock.
          </p>
        </div>
      )}

      {/* Filter Divisi & Kategori */}
      <div className="mb-4 space-y-2.5">
        {/* Selector Divisi Utama */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-muted/60 border border-border/80 w-fit max-w-full overflow-x-auto text-xs">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              setSelectedDivision("Semua");
              setSelectedCategory("Semua");
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all shrink-0 ${
              selectedDivision === "Semua"
                ? "bg-card text-foreground shadow-sm border border-border/60"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>Semua Divisi</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
              {products.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              setSelectedDivision("Roastery");
              setSelectedCategory("Semua");
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all shrink-0 ${
              selectedDivision === "Roastery"
                ? "bg-amber-500/15 text-amber-800 dark:text-amber-300 shadow-sm border border-amber-500/30"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Coffee size={14} className="text-amber-600 dark:text-amber-400" />
            <span>Divisi Roastery</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 font-semibold">
              {products.filter((p) => getProductDivision(p) === "Roastery").length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              setSelectedDivision("Warehouse");
              setSelectedCategory("Semua");
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all shrink-0 ${
              selectedDivision === "Warehouse"
                ? "bg-blue-500/15 text-blue-800 dark:text-blue-300 shadow-sm border border-blue-500/30"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Package size={14} className="text-blue-600 dark:text-blue-400" />
            <span>Divisi Warehouse</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-500/20 text-blue-800 dark:text-blue-300 font-semibold">
              {products.filter((p) => getProductDivision(p) === "Warehouse").length}
            </span>
          </button>
        </div>

        {/* Filter Sub-Kategori Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 text-xs">
          {availableCategories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => {
                  triggerHaptic(10);
                  setSelectedCategory(cat);
                }}
                className={`shrink-0 rounded-lg px-2.5 py-1.5 font-semibold transition-all border ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-card text-muted-foreground border-border hover:bg-muted"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-4 rounded-xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-2.5">
          <Search size={16} className="text-muted-foreground" />
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama barang..."
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </div>
        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value as StockFilter)}
          className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="semua">Semua Stok</option>
          <option value="menipis">Stok Menipis (&le; 5 unit)</option>
          <option value="habis">Stok Habis (0 unit)</option>
        </select>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-muted px-3 py-2.5 text-sm font-semibold text-muted-foreground sm:col-span-2"
          >
            <RotateCcw size={15} />
            Reset Filter
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(15);
                setShowTransferModal(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2.5 text-sm font-bold text-primary hover:bg-primary/15 sm:col-span-2"
            >
              <ArrowRightLeft size={16} />
              Transfer Stok (Jogja ⇄ Lombok)
            </button>
          )}
          <button
            type="button"
            onClick={handlePrintStockReport}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground sm:col-span-2"
          >
            <Printer size={15} />
            Cetak Laporan Stok
          </button>
          <button
            type="button"
            onClick={() => {
              setPricelistMode("normal");
              setPricelistStep(1);
              setShowPricelistModal(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 transition-colors px-3 py-2.5 text-sm font-semibold text-white"
          >
            <Printer size={15} />
            Cetak Price List
          </button>
          <button
            type="button"
            onClick={() => {
              setPricelistMode("b2b");
              setPricelistStep(1);
              setShowPricelistModal(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 transition-colors px-3 py-2.5 text-sm font-semibold text-white"
          >
            <Printer size={15} />
            Cetak Price List B2B
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-primary text-primary-foreground">
                <th className="px-2 py-2 text-left font-medium">Nama</th>
                <th className="px-2 py-2 text-center font-medium">Jogja</th>
                <th className="px-2 py-2 text-center font-medium">Lombok</th>
                <th className="px-2 py-2 text-center font-medium">Total</th>
                <th className="px-2 py-2 text-right font-medium">Harga</th>
                <th className="px-2 py-2 text-center font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index} className="border-t border-border">
                    <td className="px-2 py-3"><Skeleton className="h-4 w-24" /></td>
                    <td className="px-2 py-3"><Skeleton className="mx-auto h-4 w-8" /></td>
                    <td className="px-2 py-3"><Skeleton className="mx-auto h-4 w-8" /></td>
                    <td className="px-2 py-3"><Skeleton className="mx-auto h-4 w-8" /></td>
                    <td className="px-2 py-3"><Skeleton className="ml-auto h-4 w-14" /></td>
                    <td className="px-2 py-3"><Skeleton className="mx-auto h-6 w-12" /></td>
                  </tr>
                ))
              ) : filteredProducts.length === 0 ? (
                <tr><td colSpan={6} className="px-3 py-4 text-center text-muted-foreground">Tidak ada stok sesuai filter.</td></tr>
              ) : (
                filteredProducts.map((p) => (
                  <tr key={p.id} className={`border-t border-border ${stockState(p.total_stok || 0).rowClass}`}>
                    <td className="px-2 py-2 text-xs">
                      <div className="flex items-start gap-2">
                        {p.image_url && (
                          <img
                            src={p.image_url}
                            alt={p.nama_barang}
                            className="h-9 w-9 shrink-0 rounded-md object-cover border border-border"
                            loading="lazy"
                          />
                        )}
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-medium text-foreground">{p.nama_barang}</span>
                            {p.web_visible === false ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-muted text-muted-foreground border border-border">
                                Tidak Tampil di Web
                              </span>
                            ) : !p.web_weight ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                                Lengkapi Info Web
                              </span>
                            ) : null}
                          {getProductDivision(p) === "Roastery" ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20">
                              <Coffee size={10} /> Roastery
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-500/10 text-blue-800 dark:text-blue-300 border border-blue-500/20">
                              <Package size={10} /> Warehouse
                            </span>
                          )}
                        </div>
                        {stockState(p.total_stok || 0).label && (
                          <span className={`w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold ${stockState(p.total_stok || 0).labelClass}`}>
                            {stockState(p.total_stok || 0).label}
                          </span>
                        )}
                        </div>
                      </div>
                    </td>
                    <td className="px-2 py-2 text-center text-xs">{p.stok_jogja}</td>
                    <td className="px-2 py-2 text-center text-xs">{p.stok_lombok}</td>
                    <td className="px-2 py-2 text-center text-xs font-medium">{p.total_stok}</td>
                    <td className="px-2 py-2 text-right text-xs">
                      <div>{fmt(p.harga)}</div>
                      {(p.harga_b2b ?? 0) > 0 && (
                        <div className="text-[10px] text-blue-600 font-medium">B2B: {fmt(p.harga_b2b!)}</div>
                      )}
                    </td>
                    <td className="px-2 py-2 text-center align-middle">
                      {isOwner ? (
                        <div className="flex flex-col items-stretch justify-center gap-2 sm:flex-row sm:items-center">
                          <button
                            onClick={() => handleEdit(p)}
                            className="inline-flex min-h-10 min-w-10 items-center justify-center gap-1 rounded-lg bg-primary/10 px-2.5 py-2 text-xs font-semibold text-primary hover:bg-primary/15 sm:min-h-9 sm:min-w-9 sm:px-2"
                            aria-label="Edit produk"
                          >
                            <Pencil size={18} />
                            <span className="sm:hidden">Edit</span>
                          </button>
                          <button
                            onClick={() => setPendingDelete(p)}
                            disabled={deletingId === p.id}
                            className="inline-flex min-h-10 min-w-10 items-center justify-center gap-1 rounded-lg bg-destructive/10 px-2.5 py-2 text-xs font-semibold text-destructive hover:bg-destructive/15 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9 sm:min-w-9 sm:px-2"
                            aria-label={deletingId === p.id ? "Menghapus..." : "Hapus produk"}
                          >
                            <Trash2 size={18} />
                            <span className="sm:hidden">{deletingId === p.id ? "Menghapus..." : "Hapus"}</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-muted-foreground italic">Lihat Saja</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus produk ini?"
        description="Data produk yang dihapus tidak dapat dikembalikan. Mutasi stok dan activity log akan tetap dicatat."
        confirmLabel="Hapus"
        danger
        loading={Boolean(pendingDelete?.id && deletingId === pendingDelete.id)}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && void handleDelete(pendingDelete)}
      />

      {showPricelistModal && (
        <div
          className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in"
          onClick={() => setShowPricelistModal(false)}
        >
          <div 
            className="bg-card w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-6 pb-8 sm:pb-6 max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200 flex flex-col shadow-2xl border border-border" 
            style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center sm:hidden pb-1 mb-2">
              <div className="h-1.5 w-12 rounded-full bg-muted-foreground/30" />
            </div>
            <div className="flex items-center justify-between mb-4 border-b border-border pb-2">
              <h3 className="text-lg font-bold text-primary flex items-center gap-2">
                {pricelistStep === 2 && (
                  <button 
                    type="button" 
                    onClick={() => setPricelistStep(1)} 
                    className="p-1 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground"
                    title="Kembali"
                  >
                    <ArrowLeft size={18} />
                  </button>
                )}
                Konfigurasi Price List {pricelistMode === "b2b" && <span className="text-xs font-bold bg-blue-600 text-white px-2 py-0.5 rounded-full">B2B</span>}
              </h3>
              <button onClick={() => setShowPricelistModal(false)} className="p-1 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground" aria-label="Tutup modal">
                <X size={20} />
              </button>
            </div>

            {pricelistStep === 1 ? (
              <div className="space-y-4 py-2">
                <div className="rounded-lg bg-primary/5 p-3 text-xs text-primary leading-relaxed border border-primary/10">
                  <strong>Info:</strong> Price List akan disaring berdasarkan stok yang aktif di lokasi terpilih. Produk dengan stok 0 di lokasi tersebut akan disembunyikan agar Anda dapat mencetak katalog yang relevan dengan cepat.
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-2 block">Pilih Lokasi Stok:</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(["Jogja", "Lombok", "Semua"] as const).map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setSelectedStockLocation(loc)}
                        className={`py-3 rounded-lg border text-sm font-bold text-center transition-all ${
                          selectedStockLocation === loc
                            ? "bg-primary border-primary text-primary-foreground shadow-sm"
                            : "bg-background border-border text-foreground hover:bg-muted"
                        }`}
                      >
                        {loc}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setPricelistStep(2)}
                    className="bg-primary text-primary-foreground rounded-lg px-5 py-2.5 text-sm font-semibold hover:opacity-90 transition-all flex items-center gap-1"
                  >
                    Lanjut ke Susunan
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 py-1 flex-1 flex flex-col min-h-0">
                <div className="flex justify-between items-center bg-muted/50 p-2 rounded-lg text-xs">
                  <span className="font-semibold text-muted-foreground text-[11px]">Lokasi Stok: {selectedStockLocation}</span>
                  <div className="flex gap-2">
                    <button 
                      type="button" 
                      onClick={resetPricelistConfig} 
                      className="text-destructive hover:underline font-semibold text-[11px]"
                    >
                      Reset Kategori
                    </button>
                  </div>
                </div>

                <div className="space-y-4 overflow-y-auto pr-1 flex-1 max-h-[50vh]">
                  {pricelistCategories.map((cat) => (
                    <div key={cat.id} className="border border-border rounded-xl p-3 bg-card space-y-3 relative">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={cat.name}
                          onChange={(e) => updateCategoryName(cat.id, e.target.value)}
                          className="flex-1 bg-transparent text-sm font-bold text-primary border-b border-dashed border-primary/30 focus:border-primary focus:outline-none py-0.5"
                          placeholder="Nama Kriteria/Kategori"
                        />
                        <button
                          type="button"
                          onClick={() => removePricelistCategory(cat.id)}
                          className="p-1 text-destructive hover:bg-destructive/10 rounded"
                          title="Hapus Kategori"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <div className="space-y-2">
                        {cat.items.map((item) => (
                          <div key={item.id} className="p-2.5 rounded-lg bg-muted/40 border border-border/55 text-xs space-y-2">
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={item.nama_barang}
                                onChange={(e) => updateItemField(cat.id, item.id!, "nama_barang", e.target.value)}
                                className="flex-1 bg-background px-2 py-1 rounded border border-input focus:outline-none"
                                placeholder="Nama Barang"
                              />
                              <button
                                type="button"
                                onClick={() => removeProductFromCategory(cat.id, item.id!)}
                                className="text-muted-foreground hover:text-destructive p-1"
                                title="Hapus Barang"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[10px] text-muted-foreground mb-0.5 block">Harga Normal</label>
                                <input
                                  type="text"
                                  value={item.harga}
                                  onChange={(e) => updateItemField(cat.id, item.id!, "harga", e.target.value)}
                                  className="w-full bg-background px-2 py-1 rounded border border-input focus:outline-none text-right"
                                  placeholder="Harga Normal"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] text-blue-600 mb-0.5 block font-semibold">Harga B2B</label>
                                <input
                                  type="text"
                                  value={item.harga_b2b ?? ""}
                                  onChange={(e) => updateItemField(cat.id, item.id!, "harga_b2b", e.target.value)}
                                  className="w-full bg-background px-2 py-1 rounded border border-blue-200 focus:outline-none focus:ring-1 focus:ring-blue-400 text-right text-blue-700"
                                  placeholder="Harga B2B"
                                />
                              </div>
                            </div>
                            <input
                              type="text"
                              value={item.deskripsi || ""}
                              onChange={(e) => updateItemField(cat.id, item.id!, "deskripsi", e.target.value)}
                              className="w-full bg-background px-2 py-1 rounded border border-input focus:outline-none"
                              placeholder="Deskripsi, contoh: Situbondo, Dried Raisin..."
                            />
                          </div>
                        ))}

                        {cat.items.length === 0 && (
                          <p className="text-[11px] text-muted-foreground text-center py-2 bg-muted/10 border border-dashed border-border rounded-lg">
                            Belum ada produk di kriteria ini.
                          </p>
                        )}
                      </div>

                      {/* Dropdown Menu to SELECT saved product */}
                      <div className="pt-1 flex gap-2">
                        <select
                          value=""
                          onChange={(e) => addProductToCategory(cat.id, e.target.value)}
                          className="flex-1 bg-background rounded-lg border border-input px-2 py-1.5 text-xs text-muted-foreground focus:outline-none"
                        >
                          <option value="">+ Pilih Produk dari Database...</option>
                          {availableProductsForPricelist
                            .filter(p => !cat.items.some(existing => existing.id?.startsWith(p.id!))) // avoid duplicates
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.nama_barang} (Stok: {selectedStockLocation === "Jogja" ? p.stok_jogja : selectedStockLocation === "Lombok" ? p.stok_lombok : p.total_stok})
                              </option>
                            ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => addManualProductToCategory(cat.id)}
                          className="px-3 py-1.5 bg-primary/10 hover:bg-primary/15 text-primary text-xs font-semibold rounded-lg transition-colors border border-primary/20 shrink-0"
                        >
                          + Manual
                        </button>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={addPricelistCategory}
                    className="w-full border border-dashed border-primary/40 hover:border-primary text-primary rounded-xl py-2 text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                  >
                    <Plus size={14} /> Tambah Kriteria Baru
                  </button>
                </div>

                <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPricelistStep(1)}
                      className="flex-1 bg-muted hover:bg-accent text-muted-foreground hover:text-accent-foreground rounded-lg py-2.5 text-xs font-semibold"
                    >
                      Kembali
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handlePrintPricelist("normal")}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg py-2.5 text-xs font-bold transition-colors"
                    >
                      Cetak Price List
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrintPricelist("b2b")}
                      className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg py-2.5 text-xs font-bold transition-colors"
                    >
                      Cetak Price List B2B
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL TRANSFER STOK ANTAR GUDANG */}
      {showTransferModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in"
          onClick={() => setShowTransferModal(false)}
        >
          <div
            className="bg-card w-full max-w-md rounded-t-3xl sm:rounded-3xl p-6 border border-border shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto animate-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200"
            style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center sm:hidden pb-1">
              <div className="h-1.5 w-12 rounded-full bg-muted-foreground/30" />
            </div>
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-primary/10 text-primary">
                  <ArrowRightLeft size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">Transfer Stok Gudang</h3>
                  <p className="text-[11px] text-muted-foreground">Pindahkan stok antara Jogja dan Lombok</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTransferModal(false)}
                className="p-1 rounded-full text-muted-foreground hover:bg-muted"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleExecuteTransfer} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Pilih Produk:</label>
                <select
                  value={transferForm.productId}
                  onChange={(e) => setTransferForm({ ...transferForm, productId: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                  required
                >
                  <option value="">-- Pilih Produk --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama_barang} (Jogja: {p.stok_jogja} | Lombok: {p.stok_lombok})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">Arah Pemindahan:</label>
                <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setTransferForm({ ...transferForm, direction: "jogja_to_lombok" })}
                    className={`rounded-xl border p-3 text-center transition-all ${
                      transferForm.direction === "jogja_to_lombok"
                        ? "border-primary bg-primary/10 text-primary shadow-sm"
                        : "border-border bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    Jogja &rarr; Lombok
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransferForm({ ...transferForm, direction: "lombok_to_jogja" })}
                    className={`rounded-xl border p-3 text-center transition-all ${
                      transferForm.direction === "lombok_to_jogja"
                        ? "border-primary bg-primary/10 text-primary shadow-sm"
                        : "border-border bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    Lombok &rarr; Jogja
                  </button>
                </div>
              </div>

              {transferForm.productId && (
                <div className="rounded-xl bg-muted/40 p-3 text-xs space-y-1 border border-border/50">
                  {(() => {
                    const sel = products.find((p) => p.id === transferForm.productId);
                    if (!sel) return null;
                    const srcStock = transferForm.direction === "jogja_to_lombok" ? sel.stok_jogja : sel.stok_lombok;
                    const srcName = transferForm.direction === "jogja_to_lombok" ? "Jogja" : "Lombok";
                    const dstName = transferForm.direction === "jogja_to_lombok" ? "Lombok" : "Jogja";
                    return (
                      <>
                        <p className="font-bold text-foreground">{sel.nama_barang}</p>
                        <p className="text-muted-foreground">
                          Stok asal ({srcName}): <strong className="text-foreground">{srcStock} unit</strong> &rarr; Stok tujuan ({dstName}): <strong className="text-foreground">{transferForm.direction === "jogja_to_lombok" ? sel.stok_lombok : sel.stok_jogja} unit</strong>
                        </p>
                      </>
                    );
                  })()}
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Jumlah Unit yang Ditransfer:</label>
                <input
                  type="number"
                  min="1"
                  value={transferForm.qty}
                  onChange={(e) => setTransferForm({ ...transferForm, qty: Math.max(1, parseInt(e.target.value) || 1) })}
                  className="w-full rounded-lg border border-input bg-background p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowTransferModal(false)}
                  className="rounded-lg bg-muted py-2.5 text-xs font-semibold text-muted-foreground hover:bg-muted/80"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={transferring || !transferForm.productId}
                  className="rounded-lg bg-primary py-2.5 text-xs font-bold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {transferring ? "Memproses..." : "Konfirmasi Transfer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <SquareImageCropModal
        file={pendingCropFile}
        isUploading={uploadingImage}
        onCancel={() => setPendingCropFile(null)}
        onConfirm={handleUploadCroppedImage}
      />
    </div>
    </>
  );
};

export default UpdateStok;

