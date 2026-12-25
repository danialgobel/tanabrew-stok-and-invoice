import { useCallback } from "react";

/**
 * Fitur Obrolan Tim dinonaktifkan sementara untuk menghemat kuota Firestore
 * dan mengurangi beban polling latar belakang.
 * Hook tetap mempertahankan tanda tangan yang sama agar komponen navigasi tidak berubah.
 */
export const useUnreadChat = () => {
  const markChatAsRead = useCallback(() => {
    // No-op saat fitur obrolan dinonaktifkan sementara
  }, []);

  return { hasUnreadChat: false, markChatAsRead };
};
