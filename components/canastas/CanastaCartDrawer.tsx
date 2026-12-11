"use client";

/**
 * Carrito de canastas + checkout. Permite varios modelos y cantidades.
 * Al enviar: registra la solicitud en Supabase (canasta_pedidos) y abre
 * WhatsApp Business con el resumen precargado.
 */

import { useState } from "react";
import { Minus, Plus, ShoppingBasket, Trash2, X } from "lucide-react";
import {
  precioLinea,
  precioUnitarioCanasta,
  useCanastaCart,
} from "@/lib/canastaCart";
import {
  generarMensajeCanastas,
  linkCanastasWhatsApp,
} from "@/lib/canastaWhatsapp";
import { getStoredAppUser } from "@/lib/authRoles";
import { supabase } from "@/lib/supabaseClient";
import type { CanastaPedidoDetalle } from "@/types/database";

function money(v: number) {
  return `S/ ${Number(v ?? 0).toFixed(2)}`;
}

type Props = {
  open: boolean;
  onClose: () => void;
  campaniaId: string | null;
};

export function CanastaCartDrawer({ open, onClose, campaniaId }: Props) {
  const { lines, count, total, hayCotizacion, setLineQty, removeLine, clear } =
    useCanastaCart();
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [nota, setNota] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function buildDetalle(): CanastaPedidoDetalle[] {
    return lines.map((l) => {
      const t = precioLinea(l);
      const unit = precioUnitarioCanasta(l.items, l.precioCanasta);
      return {
        nombre: l.nombre,
        cantidad: l.cantidad,
        cotizacion: t.cotizacion,
        precio_unitario: unit.total,
        subtotal: t.total,
        items: l.items.map((it) => ({
          nombre: it.nombre,
          marca: it.marca,
          presentacion: it.presentacion,
          cantidad: it.cantidad,
          precio_unitario: it.precioUnitario,
        })),
      };
    });
  }

  async function handleSend() {
    setError(null);
    if (lines.length === 0) return;
    if (!nombre.trim() || !telefono.trim()) {
      setError("Ingresa tu nombre y tu WhatsApp.");
      return;
    }

    const mensaje = generarMensajeCanastas({
      nombre: nombre.trim(),
      telefono: telefono.trim(),
      lines,
      total,
      hayCotizacion,
      nota: nota.trim() || null,
    });

    setSending(true);
    // Registrar la solicitud en Supabase ANTES de ir a WhatsApp.
    if (supabase) {
      const session = getStoredAppUser();
      const { error: insErr } = await supabase.from("canasta_pedidos").insert({
        campania_id: campaniaId,
        cliente_id: session?.cliente_id ?? null,
        cliente_nombre: nombre.trim(),
        cliente_telefono: telefono.trim(),
        tipo: hayCotizacion ? "cotizacion" : "precio",
        total: hayCotizacion ? null : total,
        cantidad_canastas: count,
        detalle: buildDetalle(),
        nota: nota.trim() || null,
        mensaje_whatsapp: mensaje,
      });
      if (insErr) {
        // No bloqueamos la venta: avisamos pero igual abrimos WhatsApp.
        setError(
          "No se pudo guardar la solicitud, pero te llevamos a WhatsApp igual.",
        );
      }
    }
    setSending(false);

    window.open(linkCanastasWhatsApp(mensaje), "_blank", "noopener,noreferrer");
    clear();
    setDone("ok");
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[65]" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Cerrar carrito"
        className="absolute inset-0 bg-slate-950/50"
        onClick={onClose}
      />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-950">
            <ShoppingBasket className="h-5 w-5 text-santa-700" />
            Tus canastas {count > 0 ? `(${count})` : ""}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {done ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-santa-100 text-santa-800">
              <ShoppingBasket className="h-7 w-7" />
            </div>
            <div>
              <p className="text-lg font-semibold text-slate-950">¡Pedido enviado! 🎄</p>
              <p className="mt-1 text-sm text-slate-500">
                Te abrimos WhatsApp para confirmar con el negocio. ¡Felices fiestas!
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDone(null);
                setNombre("");
                setTelefono("");
                setNota("");
                onClose();
              }}
              className="h-11 w-full rounded-md bg-santa-800 text-sm font-semibold text-white hover:bg-santa-900"
            >
              Seguir viendo canastas
            </button>
          </div>
        ) : lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-slate-500">
            <ShoppingBasket className="h-10 w-10 text-slate-300" />
            <p className="text-sm">Aún no agregaste canastas.</p>
            <button
              type="button"
              onClick={onClose}
              className="text-sm font-semibold text-santa-700 hover:underline"
            >
              Ver canastas
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              <ul className="space-y-3">
                {lines.map((l) => {
                  const t = precioLinea(l);
                  return (
                    <li key={l.lineId} className="rounded-lg border border-slate-200 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {l.nombre}
                            {l.personalizada ? (
                              <span className="ml-1 text-xs font-normal text-halo-600">
                                · personalizada
                              </span>
                            ) : null}
                          </p>
                          <p className="text-xs text-slate-500">
                            {l.items.length} producto(s)
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeLine(l.lineId)}
                          aria-label="Quitar"
                          className="text-slate-300 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-md border border-slate-300">
                          <button
                            type="button"
                            onClick={() => setLineQty(l.lineId, l.cantidad - 1)}
                            aria-label="Restar"
                            className="flex h-8 w-8 items-center justify-center text-slate-600 hover:bg-slate-50"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="w-8 text-center text-sm font-semibold">
                            {l.cantidad}
                          </span>
                          <button
                            type="button"
                            onClick={() => setLineQty(l.lineId, l.cantidad + 1)}
                            aria-label="Sumar"
                            className="flex h-8 w-8 items-center justify-center text-slate-600 hover:bg-slate-50"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                        <span className="text-sm font-semibold text-slate-900">
                          {t.cotizacion ? "A cotizar" : money(t.total ?? 0)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-4 space-y-3">
                <input
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Tu nombre *"
                  className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-santa-600 focus:ring-2 focus:ring-santa-100"
                />
                <input
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  inputMode="tel"
                  placeholder="Tu WhatsApp *"
                  className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-santa-600 focus:ring-2 focus:ring-santa-100"
                />
                <textarea
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  rows={2}
                  placeholder="Nota (opcional): fecha de entrega, dirección..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-santa-600 focus:ring-2 focus:ring-santa-100"
                />
                {error ? (
                  <p className="rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
                    {error}
                  </p>
                ) : null}
              </div>
            </div>

            <footer className="border-t border-slate-200 p-5">
              <div className="mb-3 flex items-center justify-between text-base">
                <span className="font-medium text-slate-600">
                  {hayCotizacion ? "Total (con precio)" : "Total"}
                </span>
                <span className="font-bold text-slate-950">
                  {hayCotizacion
                    ? total > 0
                      ? `${money(total)} + a cotizar`
                      : "A cotizar"
                    : money(total)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={sending}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#25D366] text-sm font-semibold text-white hover:brightness-95 disabled:opacity-60"
              >
                {sending ? "Enviando..." : "Enviar pedido por WhatsApp"}
              </button>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
