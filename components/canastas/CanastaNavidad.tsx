"use client";

/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @next/next/no-img-element */

/**
 * Sección pública de canastas navideñas (/canasta-navidad). Catálogo de
 * canastas con comparación, personalización, armado desde cero y carrito que
 * registra el pedido en Supabase y redirige a WhatsApp. Mobile-first.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  GitCompareArrows,
  Plus,
  ShoppingBasket,
  Sparkles,
  Store,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import {
  CanastaPersonalizer,
  type CanastaBase,
  type CatalogProducto,
} from "@/components/canastas/CanastaPersonalizer";
import { CanastaCompare, type CanastaFull } from "@/components/canastas/CanastaCompare";
import { CanastaCartDrawer } from "@/components/canastas/CanastaCartDrawer";
import { useCanastaCart, type CanastaLineItem } from "@/lib/canastaCart";
import { supabase, supabaseConfigError } from "@/lib/supabaseClient";
import type { Campania, Canasta, CanastaItem } from "@/types/database";

function money(v: number | null) {
  return v == null ? "Cotizar" : `S/ ${Number(v).toFixed(2)}`;
}

function toLineItems(items: CanastaItem[]): CanastaLineItem[] {
  return items.map((i) => ({
    productoId: i.producto_id,
    nombre: i.nombre,
    marca: i.marca,
    presentacion: i.presentacion,
    cantidad: Number(i.cantidad),
    precioUnitario: i.precio_unitario == null ? null : Number(i.precio_unitario),
  }));
}

export function CanastaNavidad() {
  const { count, addLine } = useCanastaCart();
  const [campania, setCampania] = useState<Campania | null>(null);
  const [canastas, setCanastas] = useState<CanastaFull[]>([]);
  const [productos, setProductos] = useState<CatalogProducto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [personalizer, setPersonalizer] = useState<{
    base: CanastaBase;
    items: CanastaLineItem[];
  } | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (supabaseConfigError || !supabase) {
        setError(supabaseConfigError ?? "Sin conexión a Supabase.");
        setLoading(false);
        return;
      }
      const campRes = await supabase
        .from("campanias")
        .select("*")
        .eq("slug", "canasta-navidad")
        .eq("activa", true)
        .maybeSingle();

      if (!campRes.data) {
        setError("La campaña navideña no está disponible por ahora.");
        setLoading(false);
        return;
      }
      const camp = campRes.data as Campania;
      setCampania(camp);

      const [canRes, prodRes] = await Promise.all([
        supabase
          .from("canastas")
          .select("*, canasta_items(*)")
          .eq("campania_id", camp.id)
          .eq("disponible", true)
          .order("orden"),
        supabase
          .from("productos")
          .select("id,nombre_producto,precio_venta,presentacion")
          .eq("activo", true)
          .is("producto_base_id", null)
          .order("nombre_producto")
          .limit(1000),
      ]);

      if (canRes.error) {
        setError(`No se pudieron cargar las canastas: ${canRes.error.message}`);
        setLoading(false);
        return;
      }

      const list = ((canRes.data ?? []) as (Canasta & { canasta_items: CanastaItem[] })[]).map(
        (c) => ({
          ...c,
          items: [...(c.canasta_items ?? [])].sort((a, b) => a.orden - b.orden),
        }),
      ) as CanastaFull[];
      setCanastas(list);
      setProductos(
        ((prodRes.data ?? []) as CatalogProducto[]).filter(
          (p) => Number(p.precio_venta ?? 0) > 0,
        ),
      );
      setLoading(false);
    }
    void load();
  }, []);

  const baseFrom = (c: CanastaFull): CanastaBase => ({
    canastaId: c.id,
    slug: c.slug,
    nombre: c.nombre,
    imagenUrl: c.imagen_url,
    precioCanasta: Number(c.precio_canasta),
  });

  function agregarDirecto(c: CanastaFull) {
    addLine({
      ...baseFrom(c),
      items: toLineItems(c.items),
      cantidad: 1,
      personalizada: false,
    });
    setAddedId(c.id);
    window.setTimeout(() => setAddedId((v) => (v === c.id ? null : v)), 1600);
  }

  const canastasParaPersonalizar = useMemo(() => canastas, [canastas]);

  return (
    <div className="min-h-screen bg-crema">
      {/* Encabezado */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center">
            <BrandMark variant="horizontal" className="h-9 w-auto" />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="hidden h-10 items-center gap-1.5 rounded-md border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex"
            >
              <Store className="h-4 w-4" />
              Tienda
            </Link>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative inline-flex h-10 items-center gap-2 rounded-md bg-santa-800 px-4 text-sm font-semibold text-white hover:bg-santa-900"
              aria-label="Abrir carrito de canastas"
            >
              <ShoppingBasket className="h-5 w-5" />
              <span className="hidden sm:inline">Mis canastas</span>
              {count > 0 ? (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-halo-500 px-1 text-[10px] font-bold text-white">
                  {count}
                </span>
              ) : null}
            </button>
          </div>
        </div>
      </header>

      {/* Hero festivo */}
      <section className="relative overflow-hidden bg-santa-900 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(circle at 15% 20%, rgba(215,163,58,0.35), transparent 40%), radial-gradient(circle at 85% 10%, rgba(255,255,255,0.18), transparent 35%)",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-halo-400">
            <Sparkles className="h-4 w-4" /> Campaña navideña
          </p>
          <h1 className="font-display mt-3 text-3xl font-semibold leading-tight sm:text-5xl">
            Canastas Navideñas 🎄
          </h1>
          <p className="mt-3 max-w-xl text-sm text-slate-200 sm:text-base">
            Elige un modelo, personalízalo a tu gusto o arma la tuya desde cero.
            Pide por WhatsApp y recíbela para tus fiestas.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex h-11 items-center gap-2 rounded-md bg-white px-4 text-sm font-semibold text-santa-900 hover:bg-slate-100"
            >
              <GitCompareArrows className="h-4 w-4" /> Comparar canastas
            </button>
            <button
              type="button"
              onClick={() =>
                setPersonalizer({
                  base: {
                    canastaId: null,
                    slug: null,
                    nombre: "Canasta personalizada",
                    imagenUrl: null,
                    precioCanasta: 0,
                  },
                  items: [],
                })
              }
              className="inline-flex h-11 items-center gap-2 rounded-md border border-halo-500 px-4 text-sm font-semibold text-halo-300 hover:bg-white/10"
            >
              <Plus className="h-4 w-4" /> Armar desde cero
            </button>
          </div>
        </div>
      </section>

      {/* Grid de canastas */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {error ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            {error}
          </p>
        ) : loading ? (
          <p className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-500">
            Cargando canastas...
          </p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {canastas.map((c) => (
              <article
                key={c.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="relative aspect-[4/3] w-full bg-gradient-to-br from-santa-700 to-santa-900">
                  {c.imagen_url ? (
                    <img
                      src={c.imagen_url}
                      alt={c.nombre}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-white/80">
                      <ShoppingBasket className="h-14 w-14" />
                    </div>
                  )}
                  <span className="absolute left-3 top-3 rounded-full bg-halo-500 px-3 py-1 text-sm font-bold text-white shadow">
                    {money(c.precio)}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h3 className="font-display text-lg font-semibold text-santa-900">
                    {c.nombre}
                  </h3>
                  {c.descripcion ? (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                      {c.descripcion}
                    </p>
                  ) : null}
                  <ul className="mt-3 flex-1 space-y-0.5 text-xs text-slate-600">
                    {c.items.slice(0, 4).map((it) => (
                      <li key={it.id} className="truncate">
                        • {Number(it.cantidad)} {it.nombre}
                      </li>
                    ))}
                    {c.items.length > 4 ? (
                      <li className="text-slate-400">
                        + {c.items.length - 4} producto(s) más
                      </li>
                    ) : null}
                  </ul>
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setPersonalizer({ base: baseFrom(c), items: toLineItems(c.items) })
                      }
                      className="h-10 flex-1 rounded-md border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Personalizar
                    </button>
                    <button
                      type="button"
                      onClick={() => agregarDirecto(c)}
                      className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md bg-santa-800 text-xs font-semibold text-white hover:bg-santa-900"
                    >
                      {addedId === c.id ? (
                        <>
                          <Check className="h-4 w-4" /> Agregado
                        </>
                      ) : (
                        <>
                          <Plus className="h-4 w-4" /> Agregar
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <p className="mt-8 text-center text-xs text-slate-400">
          Todas las canastas son personalizables. Precios referenciales de los
          modelos; la versión final se confirma por WhatsApp.
        </p>
      </main>

      {personalizer ? (
        <CanastaPersonalizer
          open
          onClose={() => setPersonalizer(null)}
          base={personalizer.base}
          initialItems={personalizer.items}
          productos={productos}
          onConfirm={(line) => {
            addLine(line);
            setCartOpen(true);
          }}
        />
      ) : null}

      <CanastaCompare
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        canastas={canastasParaPersonalizar}
        onElegir={(c) =>
          setPersonalizer({ base: baseFrom(c), items: toLineItems(c.items) })
        }
      />

      <CanastaCartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        campaniaId={campania?.id ?? null}
      />
    </div>
  );
}
