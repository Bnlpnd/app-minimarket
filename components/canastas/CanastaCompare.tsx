"use client";

/**
 * Comparación lado a lado de las canastas (columnas con scroll horizontal
 * en móvil). Muestra precio e ítems de cada modelo.
 */

import { X } from "lucide-react";
import type { Canasta, CanastaItem } from "@/types/database";

export type CanastaFull = Canasta & { items: CanastaItem[] };

function money(v: number | null) {
  return v == null ? "Cotizar" : `S/ ${Number(v).toFixed(2)}`;
}

type Props = {
  open: boolean;
  onClose: () => void;
  canastas: CanastaFull[];
  onElegir: (c: CanastaFull) => void;
};

export function CanastaCompare({ open, onClose, canastas, onElegir }: Props) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 className="font-display text-lg font-semibold text-santa-900">
            Comparar canastas
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 overflow-auto p-4">
          <div className="flex gap-3">
            {canastas.map((c) => (
              <div
                key={c.id}
                className="flex w-56 shrink-0 flex-col rounded-xl border border-slate-200"
              >
                <div className="rounded-t-xl bg-santa-800 px-4 py-3 text-center text-white">
                  <p className="font-display text-base font-semibold">{c.nombre}</p>
                  <p className="mt-0.5 text-lg font-bold text-halo-400">
                    {money(c.precio)}
                  </p>
                </div>
                <ul className="flex-1 space-y-1 p-3 text-xs text-slate-600">
                  {c.items.map((it) => (
                    <li key={it.id} className="flex justify-between gap-2">
                      <span className="truncate">
                        {Number(it.cantidad)} {it.nombre}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="p-3">
                  <button
                    type="button"
                    onClick={() => {
                      onElegir(c);
                      onClose();
                    }}
                    className="h-10 w-full rounded-md bg-santa-800 text-xs font-semibold text-white hover:bg-santa-900"
                  >
                    Personalizar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
