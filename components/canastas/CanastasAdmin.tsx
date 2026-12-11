"use client";

/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @next/next/no-img-element */

/**
 * Gestión admin de canastas: editar nombre, descripción, precio, ajuste,
 * disponibilidad, imagen e ítems (vinculables al catálogo). Crear y eliminar
 * canastas. Reutiliza el bucket 'campanias', SearchableSelect y Toast.
 */

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { Toast, type ToastMessage } from "@/components/ui/Toast";
import { supabase, supabaseConfigError } from "@/lib/supabaseClient";
import { precioUnitarioCanasta } from "@/lib/canastaCart";
import type { Campania, Canasta, CanastaItem } from "@/types/database";

type EditItem = {
  id?: string;
  producto_id: string | null;
  nombre: string;
  marca: string;
  presentacion: string;
  cantidad: string;
  precio_unitario: string;
};

type EditCanasta = Canasta & { items: EditItem[]; imagenFile?: File | null };

type CatalogProducto = {
  id: string;
  nombre_producto: string;
  precio_venta: number | null;
  presentacion: string | null;
};

function money(v: number | null) {
  return v == null ? "—" : `S/ ${Number(v).toFixed(2)}`;
}

function toEditItems(items: CanastaItem[]): EditItem[] {
  return [...items]
    .sort((a, b) => a.orden - b.orden)
    .map((i) => ({
      id: i.id,
      producto_id: i.producto_id,
      nombre: i.nombre,
      marca: i.marca ?? "",
      presentacion: i.presentacion ?? "",
      cantidad: String(Number(i.cantidad)),
      precio_unitario: i.precio_unitario == null ? "" : String(Number(i.precio_unitario)),
    }));
}

export function CanastasAdmin() {
  const [campania, setCampania] = useState<Campania | null>(null);
  const [canastas, setCanastas] = useState<EditCanasta[]>([]);
  const [productos, setProductos] = useState<CatalogProducto[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<ToastMessage | null>(null);

  async function load() {
    if (supabaseConfigError || !supabase) {
      setMsg({ type: "error", text: supabaseConfigError ?? "Sin conexión a Supabase." });
      setLoading(false);
      return;
    }
    const campRes = await supabase
      .from("campanias")
      .select("*")
      .eq("slug", "canasta-navidad")
      .maybeSingle();
    const camp = campRes.data as Campania | null;
    setCampania(camp);
    if (!camp) {
      setLoading(false);
      return;
    }
    const [canRes, prodRes] = await Promise.all([
      supabase
        .from("canastas")
        .select("*, canasta_items(*)")
        .eq("campania_id", camp.id)
        .order("orden"),
      supabase
        .from("productos")
        .select("id,nombre_producto,precio_venta,presentacion")
        .eq("activo", true)
        .is("producto_base_id", null)
        .order("nombre_producto")
        .limit(1000),
    ]);
    const list = ((canRes.data ?? []) as (Canasta & { canasta_items: CanastaItem[] })[]).map(
      (c) => ({ ...c, items: toEditItems(c.canasta_items ?? []), imagenFile: null }),
    );
    setCanastas(list);
    setProductos((prodRes.data ?? []) as CatalogProducto[]);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  const options = useMemo(
    () =>
      productos.map((p) => ({
        id: p.id,
        label: p.nombre_producto,
        sub: p.precio_venta != null ? money(p.precio_venta) : undefined,
      })),
    [productos],
  );

  function patch(id: string, partial: Partial<EditCanasta>) {
    setCanastas((prev) => prev.map((c) => (c.id === id ? { ...c, ...partial } : c)));
  }

  function patchItem(cid: string, idx: number, partial: Partial<EditItem>) {
    setCanastas((prev) =>
      prev.map((c) =>
        c.id === cid
          ? { ...c, items: c.items.map((it, i) => (i === idx ? { ...it, ...partial } : it)) }
          : c,
      ),
    );
  }

  function addItem(cid: string) {
    setCanastas((prev) =>
      prev.map((c) =>
        c.id === cid
          ? {
              ...c,
              items: [
                ...c.items,
                { producto_id: null, nombre: "", marca: "", presentacion: "", cantidad: "1", precio_unitario: "" },
              ],
            }
          : c,
      ),
    );
  }

  function addItemFromCatalog(cid: string, productoId: string) {
    const p = productos.find((x) => x.id === productoId);
    if (!p) return;
    setCanastas((prev) =>
      prev.map((c) =>
        c.id === cid
          ? {
              ...c,
              items: [
                ...c.items,
                {
                  producto_id: p.id,
                  nombre: p.nombre_producto,
                  marca: "",
                  presentacion: p.presentacion ?? "",
                  cantidad: "1",
                  precio_unitario: p.precio_venta == null ? "" : String(p.precio_venta),
                },
              ],
            }
          : c,
      ),
    );
  }

  function removeItem(cid: string, idx: number) {
    setCanastas((prev) =>
      prev.map((c) =>
        c.id === cid ? { ...c, items: c.items.filter((_, i) => i !== idx) } : c,
      ),
    );
  }

  function liveprice(c: EditCanasta) {
    const items = c.items.map((it) => ({
      productoId: it.producto_id,
      nombre: it.nombre,
      marca: it.marca || null,
      presentacion: it.presentacion || null,
      cantidad: Number(it.cantidad) || 0,
      precioUnitario: it.precio_unitario === "" ? null : Number(it.precio_unitario),
    }));
    return precioUnitarioCanasta(items, Number(c.precio_canasta) || 0);
  }

  async function uploadImagen(file: File): Promise<string | null> {
    if (!supabase) return null;
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = `canastas/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage
      .from("campanias")
      .upload(path, file, { upsert: false, contentType: file.type });
    if (error) throw error;
    return supabase.storage.from("campanias").getPublicUrl(path).data.publicUrl;
  }

  async function guardar(c: EditCanasta) {
    if (!supabase) return;
    setSavingId(c.id);
    setMsg(null);
    try {
      let imagenUrl = c.imagen_url;
      if (c.imagenFile) imagenUrl = await uploadImagen(c.imagenFile);

      const precioNum =
        c.precio === null || (c.precio as unknown as string) === "" ? null : Number(c.precio);

      const { error: upErr } = await supabase
        .from("canastas")
        .update({
          nombre: c.nombre.trim() || "Canasta",
          descripcion: c.descripcion,
          precio: precioNum,
          precio_canasta: Number(c.precio_canasta) || 0,
          disponible: c.disponible,
          orden: Number(c.orden) || 0,
          imagen_url: imagenUrl,
        })
        .eq("id", c.id);
      if (upErr) throw upErr;

      // Items: reemplazo completo (idempotente).
      await supabase.from("canasta_items").delete().eq("canasta_id", c.id);
      const payload = c.items
        .filter((it) => it.nombre.trim())
        .map((it, i) => ({
          canasta_id: c.id,
          producto_id: it.producto_id,
          nombre: it.nombre.trim(),
          marca: it.marca.trim() || null,
          presentacion: it.presentacion.trim() || null,
          cantidad: Number(it.cantidad) || 1,
          precio_unitario: it.precio_unitario === "" ? null : Number(it.precio_unitario),
          orden: i + 1,
        }));
      if (payload.length > 0) {
        const { error: insErr } = await supabase.from("canasta_items").insert(payload);
        if (insErr) throw insErr;
      }
      setMsg({ type: "success", text: `"${c.nombre}" guardada correctamente.` });
      await load();
    } catch (e) {
      setMsg({ type: "error", text: `No se pudo guardar: ${(e as Error).message}` });
    } finally {
      setSavingId(null);
    }
  }

  async function nuevaCanasta() {
    if (!supabase || !campania) return;
    const maxOrden = canastas.reduce((m, c) => Math.max(m, c.orden), 0);
    const { data, error } = await supabase
      .from("canastas")
      .insert({
        campania_id: campania.id,
        slug: `nueva-${Date.now().toString(36)}`,
        nombre: "Nueva canasta",
        precio: null,
        precio_canasta: 0,
        disponible: false,
        orden: maxOrden + 1,
      })
      .select("id")
      .single();
    if (error) {
      setMsg({ type: "error", text: `No se pudo crear: ${error.message}` });
      return;
    }
    await load();
    setOpenId((data as { id: string }).id);
  }

  async function eliminarCanasta(c: EditCanasta) {
    if (!supabase) return;
    if (typeof window !== "undefined" && !window.confirm(`¿Eliminar la canasta "${c.nombre}"?`)) {
      return;
    }
    const { error } = await supabase.from("canastas").delete().eq("id", c.id);
    if (error) {
      setMsg({ type: "error", text: `No se pudo eliminar: ${error.message}` });
      return;
    }
    setMsg({ type: "success", text: "Canasta eliminada." });
    await load();
  }

  if (loading) {
    return (
      <section className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-500">
        Cargando canastas...
      </section>
    );
  }

  if (!campania) {
    return (
      <section className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
        No se encontró la campaña navideña.
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <Toast message={msg} onDismiss={() => setMsg(null)} />

      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-600">
          {canastas.length} canasta(s) · precio dinámico = Σ(ítems) + ajuste.
        </p>
        <button
          type="button"
          onClick={() => void nuevaCanasta()}
          className="inline-flex h-10 items-center gap-1.5 rounded-md bg-santa-800 px-4 text-sm font-semibold text-white hover:bg-santa-900"
        >
          <Plus className="h-4 w-4" /> Nueva canasta
        </button>
      </div>

      {canastas.map((c) => {
        const open = openId === c.id;
        const lp = liveprice(c);
        return (
          <section key={c.id} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setOpenId(open ? null : c.id)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950">
                  {c.nombre}{" "}
                  {!c.disponible ? (
                    <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                      Oculta
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-slate-500">
                  Precio: {money(c.precio)} · ajuste {money(Number(c.precio_canasta))} ·{" "}
                  {c.items.length} ítem(s) · calc {lp.cotizacion ? "a cotizar" : money(lp.total)}
                </p>
              </div>
              <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
            </button>

            {open ? (
              <div className="border-t border-slate-200 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-medium text-slate-600">Nombre</span>
                    <input
                      value={c.nombre}
                      onChange={(e) => patch(c.id, { nombre: e.target.value })}
                      className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-santa-600"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-600">Orden</span>
                    <input
                      type="number"
                      value={c.orden}
                      onChange={(e) => patch(c.id, { orden: Number(e.target.value) })}
                      className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-santa-600"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-600">
                      Precio del modelo (vacío = cotizar)
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      value={c.precio ?? ""}
                      onChange={(e) =>
                        patch(c.id, {
                          precio: e.target.value === "" ? null : (Number(e.target.value) as unknown as number),
                        })
                      }
                      className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-santa-600"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-600">
                      Ajuste de canasta (empaque/margen)
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      value={c.precio_canasta}
                      onChange={(e) =>
                        patch(c.id, { precio_canasta: Number(e.target.value) as unknown as number })
                      }
                      className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-santa-600"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-xs font-medium text-slate-600">Descripción</span>
                    <textarea
                      value={c.descripcion ?? ""}
                      onChange={(e) => patch(c.id, { descripcion: e.target.value })}
                      rows={2}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-santa-600"
                    />
                  </label>
                  <div className="flex items-center gap-4 sm:col-span-2">
                    <label className="flex items-center gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={c.disponible}
                        onChange={(e) => patch(c.id, { disponible: e.target.checked })}
                        className="h-4 w-4"
                      />
                      Disponible (visible en la tienda)
                    </label>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-xs font-medium text-slate-600">Imagen</span>
                    <div className="mt-1 flex items-center gap-3">
                      {c.imagen_url ? (
                        <img
                          src={c.imagen_url}
                          alt={c.nombre}
                          className="h-16 w-16 rounded-md object-cover"
                        />
                      ) : (
                        <div className="flex h-16 w-16 items-center justify-center rounded-md bg-slate-100 text-xs text-slate-400">
                          Sin foto
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => patch(c.id, { imagenFile: e.target.files?.[0] ?? null })}
                        className="text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Items */}
                <div className="mt-5">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Productos de la canasta
                  </p>
                  <div className="space-y-2">
                    {c.items.map((it, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-2 gap-2 rounded-md border border-slate-200 p-2 sm:grid-cols-12 sm:items-center"
                      >
                        <input
                          value={it.nombre}
                          onChange={(e) => patchItem(c.id, idx, { nombre: e.target.value })}
                          placeholder="Nombre"
                          className="col-span-2 h-9 rounded border border-slate-300 px-2 text-sm sm:col-span-4"
                        />
                        <input
                          value={it.marca}
                          onChange={(e) => patchItem(c.id, idx, { marca: e.target.value })}
                          placeholder="Marca"
                          className="h-9 rounded border border-slate-300 px-2 text-sm sm:col-span-2"
                        />
                        <input
                          value={it.presentacion}
                          onChange={(e) => patchItem(c.id, idx, { presentacion: e.target.value })}
                          placeholder="Present./peso"
                          className="h-9 rounded border border-slate-300 px-2 text-sm sm:col-span-2"
                        />
                        <input
                          type="number"
                          step="0.01"
                          value={it.cantidad}
                          onChange={(e) => patchItem(c.id, idx, { cantidad: e.target.value })}
                          placeholder="Cant."
                          className="h-9 rounded border border-slate-300 px-2 text-sm sm:col-span-1"
                        />
                        <input
                          type="number"
                          step="0.01"
                          value={it.precio_unitario}
                          onChange={(e) => patchItem(c.id, idx, { precio_unitario: e.target.value })}
                          placeholder="Precio"
                          className="h-9 rounded border border-slate-300 px-2 text-sm sm:col-span-2"
                        />
                        <button
                          type="button"
                          onClick={() => removeItem(c.id, idx)}
                          aria-label="Quitar"
                          className="flex h-9 items-center justify-center text-slate-400 hover:text-rose-600 sm:col-span-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => addItem(c.id)}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Plus className="h-4 w-4" /> Ítem manual
                    </button>
                    <SearchableSelect
                      value=""
                      options={options}
                      onChange={(id) => addItemFromCatalog(c.id, id)}
                      placeholder="Agregar del catálogo..."
                    />
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => void eliminarCanasta(c)}
                    className="text-sm font-medium text-rose-700 hover:underline"
                  >
                    Eliminar canasta
                  </button>
                  <button
                    type="button"
                    onClick={() => void guardar(c)}
                    disabled={savingId === c.id}
                    className="h-10 rounded-md bg-santa-800 px-5 text-sm font-semibold text-white hover:bg-santa-900 disabled:bg-slate-300"
                  >
                    {savingId === c.id ? "Guardando..." : "Guardar canasta"}
                  </button>
                </div>
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
