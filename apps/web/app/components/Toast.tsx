"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Alert, Box, Slide, Stack } from "@mui/material";

type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastCtx = createContext<ToastApi | null>(null);

const AUTO_DISMISS_MS = 4000;
const MAX_VISIBLE = 3;

/**
 * Provider exposes a small `useToast()` API (success / error / info) that
 * renders MUI Alerts in a fixed top-right stack just below the AppBar.
 * The API is intentionally identical to the previous Tailwind version so
 * existing call sites keep working without changes.
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const remove = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (kind: ToastKind, message: string) => {
      idRef.current += 1;
      const id = idRef.current;
      setItems((prev) => {
        const next = [...prev, { id, kind, message }];
        // Cap visible stack - drop oldest if at limit
        return next.length > MAX_VISIBLE ? next.slice(next.length - MAX_VISIBLE) : next;
      });
      window.setTimeout(() => remove(id), AUTO_DISMISS_MS);
    },
    [remove],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (m) => push("success", m),
      error: (m) => push("error", m),
      info: (m) => push("info", m),
    }),
    [push],
  );

  return (
    <ToastCtx.Provider value={api}>
      {children}
      <ToastStack items={items} onDismiss={remove} />
    </ToastCtx.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastCtx);
  if (!ctx) {
    throw new Error("useToast must be used inside <ToastProvider>");
  }
  return ctx;
}

// ---------- view ----------

function ToastStack({
  items,
  onDismiss,
}: {
  items: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  // Mount-gate to dodge any SSR/CSR mismatch from extensions.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted) return null;

  return (
    <Box
      sx={{
        position: "fixed",
        top: 80, // sits just under the 64px AppBar
        right: 16,
        zIndex: (t) => t.zIndex.snackbar,
        pointerEvents: "none",
      }}
    >
      <Stack spacing={1} sx={{ width: 360, maxWidth: "calc(100vw - 32px)" }}>
        {items.map((t) => (
          <Slide key={t.id} in direction="left" mountOnEnter unmountOnExit>
            <Alert
              severity={t.kind}
              variant="filled"
              onClose={() => onDismiss(t.id)}
              sx={{
                pointerEvents: "auto",
                boxShadow: 6,
                alignItems: "flex-start",
                "& .MuiAlert-message": { fontSize: "0.875rem", lineHeight: 1.4 },
              }}
            >
              {t.message}
            </Alert>
          </Slide>
        ))}
      </Stack>
    </Box>
  );
}
