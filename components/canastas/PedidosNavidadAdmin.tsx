"use client";

/* eslint-disable react-hooks/set-state-in-effect */

/**
 * Admin de pedidos/solicitudes de canastas navideñas. Lista las solicitudes,
 * permite ver el detalle, cambiar el estado y contactar por WhatsApp.
 */

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Toast, type ToastMessage } from "@/components/ui/Toast";
import { supabase, supabaseConfigError } from "@/lib/supabaseClient";
import { formatDate } from "@/lib/dateUtils";
import type {
  CanastaPedido,
  CanastaPedidoEstado,
} from "@/types/database";

const ESTADOS: CanastaPedidoEstado[] = [
  "nuevo",
  "contactado",
  "confirmado",
  "entregado",
  "cancelado",
];

const ESTADO_BADGE: Record<CanastaPedidoEstado, string> = {
  nuevo: "bg-amber-100 text-amber-800",
  contactado: "bg-sky-100 text-sky-800",
  confirmado: "bg-santa-100 text-santa-800",
  entregado: "bg-emerald-100 text-emerald-800",
  cancelado: "bg-slate-100 text-slate-600",
};

function money(v: number | null) {
  return v == null ? "A cotizar" : `S/ ${Number(v).toFixed(2)}`;
}

function waLink(telefono: string) {
  const digits = telefono.replace(/\D/g, "");
  const num = digits.length === 9 ? `51${digits}` : digits;
  return `https://wa.me/${num}`;
}

export function PedidosNavidadAdmin() {
  const [pedidos, setPedidos] = useState<CanastaPedido[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [msg, setMsg] = useState<ToastMessage | null>(null);

  async function load() {
    if (supabaseConfigError || !supabase) {
      setMsg({ type: "error", text: supabaseConfigError ?? "Sin conexión a Supabase." });
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from("canasta_pedidos")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) {
      setMsg({ type: "error", text: `No se pudieron cargar: ${error.message}` });
    }
    setPedidos((data ?? []) as CanastaPedido[]);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function cambiarEstado(id: string, estado: CanastaPedidoEstado) {
    if (!supabase) return;
    setPedidos((prev) => prev.map((p) => (p.id === id ? { ...p, estado } : p)));
    const { error } = await supabase
      .from("canasta_pedidos")
      .update({ estado })
      .eq("id", id);
    if (error) {
      setMsg({ type: "error", text: `No se pudo actualizar: ${error.message}` });
      void load();
    }
  }

  if (loading) {
    return (
      <section className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-500">
        Cargando pedidos...
      </section>
    );
  }

  return (
    <div className="space-y-3">
      <Toast message={msg} onDismiss={() => setMsg(null)} />
      <p className="text-sm text-slate-600">{pedidos.length} solicitud(es).</p>

      {pedidos.length === 0 ? (
        <section className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-500">
          Aún no hay solicitudes de canastas.
        </section>
      ) : (
        pedidos.map((p) => {
          const open = openId === p.id;
          return (
            <section key={p.id} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : p.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-950">
                      {p.cliente_nombre}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        · {p.cantidad_canastas} canasta(s)
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDate(p.created_at)} · {money(p.total)}
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-2">
                  <a
                    href={waLink(p.cliente_telefono)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center rounded-md border border-[#25D366] px-3 text-xs font-semibold text-[#1ba34e] hover:bg-[#25D366]/10"
                  >
                    WhatsApp
                  </a>
                  <span className={`rounded-md px-2 py-1 text-xs font-medium capitalize ${ESTADO_BADGE[p.estado]}`}>
                    {p.estado}
                  </span>
                  <select
                    value={p.estado}
                    onChange={(e) => void cambiarEstado(p.id, e.target.value as CanastaPedidoEstado)}
                    className="h-9 rounded-md border border-slate-300 px-2 text-xs"
                  >
                    {ESTADOS.map((e) => (
                      <option key={e} value={e}>
                        {e}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {open ? (
                <div className="border-t border-slate-200 bg-slate-50 p-4 text-sm">
                  <p className="text-xs text-slate-500">
                    WhatsApp: {p.cliente_telefono}
                    {p.nota ? ` · Nota: ${p.nota}` : ""}
                  </p>
                  <div className="mt-3 space-y-3">
                    {(p.detalle ?? []).map((d, i) => (
                      <div key={i} className="rounded-md border border-slate-200 bg-white p-3">
                        <p className="text-sm font-semibold text-slate-900">
                          {d.cantidad} × {d.nombre}{" "}
                          <span className="font-normal text-slate-500">
                            — {d.cotizacion ? "a cotizar" : money(d.subtotal)}
                          </span>
                        </p>
                        <ul className="mt-1 space-y-0.5 text-xs text-slate-600">
                          {d.items.map((it, j) => (
                            <li key={j}>
                              • {it.cantidad} {it.nombre}
                              {it.marca ? ` · ${it.marca}` : ""}
                              {it.presentacion ? ` · ${it.presentacion}` : ""}
                              {it.precio_unitario != null ? ` · ${money(it.precio_unitario)}` : ""}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </section>
          );
        })
      )}
    </div>
  );
}
