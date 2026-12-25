import { useEffect, useState } from "react";
import { collection, limit, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import type { WebOrder } from "@/types";

// =============================================================================
// Shared singleton Firestore badge listeners
// Mencegah duplikasi onSnapshot antara DesktopSidebar, BottomNav,
// WebOrderLiveNotifier, dan Beranda.
// =============================================================================

let unpaidState = false;
let unpaidUnsub: (() => void) | null = null;
let unpaidRefCount = 0;
let unpaidUid: string | null = null;
const unpaidSubs = new Set<(val: boolean) => void>();

const notifyUnpaid = (val: boolean) => {
  unpaidState = val;
  unpaidSubs.forEach((cb) => cb(val));
};

const cleanupUnpaid = () => {
  if (unpaidUnsub) {
    unpaidUnsub();
    unpaidUnsub = null;
  }
  unpaidUid = null;
};

export const useUnpaidInvoiceBadge = (): boolean => {
  const { currentUser } = useAuth();
  const [hasUnpaid, setHasUnpaid] = useState(unpaidState);

  useEffect(() => {
    const uid = currentUser?.uid || null;
    if (!uid) {
      cleanupUnpaid();
      notifyUnpaid(false);
      return;
    }

    unpaidSubs.add(setHasUnpaid);
    unpaidRefCount += 1;

    if (!unpaidUnsub || unpaidUid !== uid) {
      cleanupUnpaid();
      unpaidUid = uid;
      const q = query(
        collection(db, "invoices"),
        where("status", "in", ["BELUM LUNAS", "DRAFT", "Pending"]),
        limit(1)
      );
      unpaidUnsub = onSnapshot(
        q,
        (snapshot) => notifyUnpaid(!snapshot.empty),
        (error) => console.warn("Unpaid badge listener notice", error)
      );
    } else {
      setHasUnpaid(unpaidState);
    }

    return () => {
      unpaidSubs.delete(setHasUnpaid);
      unpaidRefCount = Math.max(0, unpaidRefCount - 1);
      if (unpaidRefCount === 0) {
        cleanupUnpaid();
      }
    };
  }, [currentUser?.uid]);

  return hasUnpaid;
};

let webOrdersState: WebOrder[] = [];
let webOrdersUnsub: (() => void) | null = null;
let webOrdersRefCount = 0;
let webOrdersUid: string | null = null;
const webOrdersSubs = new Set<(orders: WebOrder[]) => void>();

const notifyWebOrders = (orders: WebOrder[]) => {
  webOrdersState = orders;
  webOrdersSubs.forEach((cb) => cb(orders));
};

const cleanupWebOrders = () => {
  if (webOrdersUnsub) {
    webOrdersUnsub();
    webOrdersUnsub = null;
  }
  webOrdersUid = null;
};

export const useNewWebOrdersBadge = (): WebOrder[] => {
  const { currentUser } = useAuth();
  const [orders, setOrders] = useState<WebOrder[]>(webOrdersState);

  useEffect(() => {
    const uid = currentUser?.uid || null;
    if (!uid) {
      cleanupWebOrders();
      notifyWebOrders([]);
      return;
    }

    webOrdersSubs.add(setOrders);
    webOrdersRefCount += 1;

    if (!webOrdersUnsub || webOrdersUid !== uid) {
      cleanupWebOrders();
      webOrdersUid = uid;
      const q = query(
        collection(db, "web_orders"),
        where("status", "==", "BARU"),
        limit(20)
      );
      webOrdersUnsub = onSnapshot(
        q,
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as WebOrder));
          notifyWebOrders(list);
        },
        () => notifyWebOrders([])
      );
    } else {
      setOrders(webOrdersState);
    }

    return () => {
      webOrdersSubs.delete(setOrders);
      webOrdersRefCount = Math.max(0, webOrdersRefCount - 1);
      if (webOrdersRefCount === 0) {
        cleanupWebOrders();
      }
    };
  }, [currentUser?.uid]);

  return orders;
};
