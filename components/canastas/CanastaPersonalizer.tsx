"use client";

/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @next/next/no-img-element */

/**
 * Modal para ver, personalizar o armar desde cero una canasta: editar
 * cantidades, eliminar ítems y agregar productos del catálogo existente.
 * Calcula el precio en vivo (o "a cotizar" si algún ítem no tiene precio).
 */

import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, ShoppingBasket, Trash2, X } from "lucide-react";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import {
  precioUnitarioCanasta,
  type CanastaCartLine,
  type CanastaLineItem,
} from "@/lib/canastaCart";

export type CatalogProducto = {
  id: string;
  nombre_producto: string;
  precio_venta: number | null;
  presentacion: string | null;
};

export type CanastaBase = {
  canastaId: string | null;
  slug: string | null;
  nombre: string;
  imagenUrl: string | null;
  precioCanasta: number;
};

type Props = {
  open: boolean;
  onClose: () => void;
  base: CanastaBase;
  initialItems: CanastaLineItem[];
  productos: CatalogProducto[];
  onConfirm: (line: Omit<CanastaCartLine, "lineId">) => void;
};

function money(v: number) {
  return `S/ ${Number(v ?? 0).toFixed(2)}`;
}

export function CanastaPersonalizer({
  open,
  onClose,
  base,
  initialItems,
  productos,
  onConfirm,
}: Props) {
  const [items, setItems] = useState<CanastaLineItem[]>(initialItems);
  const [dirty, setDirty] = useState(false);
  const [addId, setAddId] = useState("");

  useEffect(() => {
    if (open) {
      setItems(initialItems);
      setDirty(false);
      setAddId("");
    }
  }, [open, initialItems]);

  const precio = useMemo(
    () => precioUnitarioCanasta(items, base.precioCanasta),
    [items, base.precioCanasta],
  );

  const options = useMemo(
    () =>
      productos.map((p) => ({
        id: p.id,
        label: p.nombre_producto,
        sub: p.precio_venta != null ? money(p.precio_venta) : undefined,
      })),
    [productos],
  );

  if (!open) return null;

  function setQty(index: number, qty: number) {
    setDirty(true);
    setItems((prev) => {
      if (qty <= 0) return prev.filter((_, i) => i !== index);
      return prev.map((it, i) => (i === index ? { ...it, cantidad: qty } : it));
    });
  }

  function remove(index: number) {
    setDirty(true);
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function addProducto(id: string) {
    const p = productos.find((x) => x.id === id);
    if (!p) return;
    setDirty(true);
    setItems((prev) => {
      const idx = prev.findIndex((it) => it.productoId === p.id);
      if (idx >= 0) {
        return prev.map((it, i) =>
          i === idx ? { ...it, cantidad: it.cantidad + 1 } : it,
        );
      }
      return [
        ...prev,
        {
          productoId: p.id,
          nombre: p.nombre_producto,
          marca: null,
          presentacion: p.presentacion,
          cantidad: 1,
          precioUnitario: p.precio_venta,
        },
      ];
    });
    setAddId("");
  }

  function confirm() {
    if (items.length === 0) return;
    onConfirm({
      canastaId: base.canastaId,
      slug: base.slug,
      nombre: base.nombre,
      imagenUrl: base.imagenUrl,
      precioCanasta: base.precioCanasta,
      items,
      cantidad: 1,
      personalizada: dirty || base.canastaId === null,
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-santa-100 text-santa-800">
              <ShoppingBasket className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-slate-950">{base.nombre}</h3>
              <p className="text-xs text-slate-500">Personaliza tu canasta</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-4 text-center text-sm text-slate-500">
              Canasta vacía. Agrega productos del catálogo abajo.
            </p>
          ) : (
            <ul className="space-y-2">
              {items.map((it, i) => (
                <li
                  key={`${it.productoId ?? it.nombre}-${i}`}
                  className="flex items-center gap-3 rounded-lg border border-slate-200 p-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {it.nombre}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {[it.marca, it.presentacion].filter(Boolean).join(" · ") || "—"}
                      {it.precioUnitario != null
                        ? ` · ${money(it.precioUnitario)} c/u`
                        : " · a cotizar"}
                    </p>
                  </div>
                  <div className="inline-flex items-center rounded-md border border-slate-300">
                    <button
                      type="button"
                      onClick={() => setQty(i, it.cantidad - 1)}
                      aria-label="Restar"
                      className="flex h-8 w-8 items-center justify-center text-slate-600 hover:bg-slate-50"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-8 text-center text-sm font-semibold">
                      {it.cantidad}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty(i, it.cantidad + 1)}
                      aria-label="Sumar"
                      className="flex h-8 w-8 items-center justify-center text-slate-600 hover:bg-slate-50"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    aria-label="Quitar"
                    className="text-slate-300 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4">
            <p className="mb-1 text-xs font-medium text-slate-600">Agregar producto del catálogo</p>
            <SearchableSelect
              value={addId}
              options={options}
              onChange={addProducto}
              placeholder="Buscar producto..."
              emptyText="Sin coincidencias"
            />
          </div>
        </div>

        <footer className="border-t border-slate-200 p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Precio de la canasta</span>
            <span className="text-lg font-bold text-santa-900">
              {precio.cotizacion ? "A cotizar" : money(precio.total ?? 0)}
            </span>
          </div>
          <button
            type="button"
            onClick={confirm}
            disabled={items.length === 0}
            className="h-11 w-full rounded-md bg-santa-800 text-sm font-semibold text-white hover:bg-santa-900 disabled:bg-slate-300"
          >
            Agregar al carrito
          </button>
        </footer>
      </div>
    </div>
  );
}
