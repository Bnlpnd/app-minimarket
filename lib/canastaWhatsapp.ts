/**
 * Mensaje de WhatsApp para pedidos de canastas navideñas.
 * Reutiliza generarLinkWhatsApp (que limpia el número a solo dígitos).
 */

import {
  precioLinea,
  type CanastaCartLine,
} from "@/lib/canastaCart";
import { generarLinkWhatsApp } from "@/lib/whatsapp";

/** WhatsApp Business del negocio para esta campaña. */
export const WHATSAPP_CANASTAS = "51942025999";

function money(value: number) {
  return `S/ ${Number(value ?? 0).toFixed(2)}`;
}

export function generarMensajeCanastas(args: {
  nombre: string;
  telefono: string;
  lines: CanastaCartLine[];
  total: number;
  hayCotizacion: boolean;
  nota?: string | null;
}): string {
  const bloques = args.lines
    .map((l, idx) => {
      const t = precioLinea(l);
      const header =
        `${idx + 1}. ${l.nombre} x${l.cantidad}` +
        (l.personalizada ? " (personalizada)" : "") +
        (t.cotizacion ? " — a cotizar" : ` — ${money(t.total ?? 0)}`);
      const items = l.items
        .map((it) => {
          const detalle = [
            `${it.cantidad} ${it.nombre}`,
            it.marca,
            it.presentacion,
          ]
            .filter(Boolean)
            .join(" · ");
          return `   • ${detalle}`;
        })
        .join("\n");
      return `${header}\n${items}`;
    })
    .join("\n\n");

  const totalLinea = args.hayCotizacion
    ? args.total > 0
      ? `Total parcial (con precio): ${money(args.total)} + ítems a cotizar`
      : "Total: a cotizar"
    : `Total: ${money(args.total)}`;

  return [
    "🎄 *Pedido de canastas navideñas – Santa Ana*",
    "",
    `Cliente: ${args.nombre}`,
    `WhatsApp: ${args.telefono}`,
    "",
    bloques,
    "",
    totalLinea,
    args.nota ? `Nota: ${args.nota}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

export function linkCanastasWhatsApp(mensaje: string) {
  return generarLinkWhatsApp(WHATSAPP_CANASTAS, mensaje);
}
