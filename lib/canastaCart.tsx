"use client";

/**
 * Carrito de la campaña de canastas (independiente del carrito de abarrotes).
 * Cada línea es una canasta configurada (modelo o personalizada) con sus
 * items y una cantidad. Precio dinámico = Σ(item.cantidad × precio) + ajuste
 * de canasta; si algún item no tiene precio, la línea pasa a "cotización".
 * Persistido en localStorage.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type CanastaLineItem = {
  productoId: string | null;
  nombre: string;
  marca: string | null;
  presentacion: string | null;
  cantidad: number;
  precioUnitario: number | null;
};

export type CanastaCartLine = {
  lineId: string;
  canastaId: string | null;
  slug: string | null;
  nombre: string;
  imagenUrl: string | null;
  precioCanasta: number;
  items: CanastaLineItem[];
  cantidad: number;
  personalizada: boolean;
};

export type PrecioResultado = { cotizacion: boolean; total: number | null };

/** Precio de UNA canasta (sin multiplicar por la cantidad de la línea). */
export function precioUnitarioCanasta(
  items: CanastaLineItem[],
  precioCanasta: number,
): PrecioResultado {
  let suma = 0;
  for (const it of items) {
    if (it.precioUnitario == null || Number.isNaN(it.precioUnitario)) {
      return { cotizacion: true, total: null };
    }
    suma += it.cantidad * it.precioUnitario;
  }
  return { cotizacion: false, total: suma + (precioCanasta || 0) };
}

/** Precio total de la línea (canasta × cantidad). */
export function precioLinea(line: CanastaCartLine): PrecioResultado {
  const unit = precioUnitarioCanasta(line.items, line.precioCanasta);
  if (unit.cotizacion) return unit;
  return { cotizacion: false, total: (unit.total ?? 0) * line.cantidad };
}

type CartValue = {
  lines: CanastaCartLine[];
  /** Total de canastas (suma de cantidades). */
  count: number;
  /** Total en soles de las líneas con precio. */
  total: number;
  /** true si alguna línea requiere cotización. */
  hayCotizacion: boolean;
  addLine: (line: Omit<CanastaCartLine, "lineId">) => void;
  setLineQty: (lineId: string, cantidad: number) => void;
  removeLine: (lineId: string) => void;
  clear: () => void;
};

const STORAGE_KEY = "sa_canasta_cart_v1";
const CartCtx = createContext<CartValue | null>(null);

function readStored(): CanastaCartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CanastaCartLine[];
    return Array.isArray(parsed) ? parsed.filter((l) => l && l.lineId) : [];
  } catch {
    return [];
  }
}

export function CanastaCartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CanastaCartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setLines(readStored());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // ignore
    }
  }, [lines, hydrated]);

  const addLine = useCallback((line: Omit<CanastaCartLine, "lineId">) => {
    setLines((prev) => [
      ...prev,
      { ...line, lineId: `l-${Date.now()}-${Math.random().toString(36).slice(2)}` },
    ]);
  }, []);

  const setLineQty = useCallback((lineId: string, cantidad: number) => {
    setLines((prev) => {
      if (cantidad <= 0) return prev.filter((l) => l.lineId !== lineId);
      return prev.map((l) => (l.lineId === lineId ? { ...l, cantidad } : l));
    });
  }, []);

  const removeLine = useCallback((lineId: string) => {
    setLines((prev) => prev.filter((l) => l.lineId !== lineId));
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<CartValue>(() => {
    let count = 0;
    let total = 0;
    let hayCotizacion = false;
    for (const l of lines) {
      count += l.cantidad;
      const p = precioLinea(l);
      if (p.cotizacion) hayCotizacion = true;
      else total += p.total ?? 0;
    }
    return { lines, count, total, hayCotizacion, addLine, setLineQty, removeLine, clear };
  }, [lines, addLine, setLineQty, removeLine, clear]);

  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}

export function useCanastaCart() {
  const ctx = useContext(CartCtx);
  if (!ctx) throw new Error("useCanastaCart debe usarse dentro de <CanastaCartProvider>");
  return ctx;
}
