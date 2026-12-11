"use client";

import { Layout } from "@/components/Layout";
import { PedidosNavidadAdmin } from "@/components/canastas/PedidosNavidadAdmin";

export default function PedidosNavidadPage() {
  return (
    <Layout
      title="Pedidos navideños"
      description="Solicitudes de canastas: revisa el detalle, contacta por WhatsApp y cambia el estado."
      wide
    >
      <PedidosNavidadAdmin />
    </Layout>
  );
}
