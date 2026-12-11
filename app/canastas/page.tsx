"use client";

import { Layout } from "@/components/Layout";
import { CanastasAdmin } from "@/components/canastas/CanastasAdmin";

export default function CanastasAdminPage() {
  return (
    <Layout
      title="Canastas navideñas"
      description="Gestiona las canastas, sus productos, precios, imágenes y disponibilidad."
      wide
    >
      <CanastasAdmin />
    </Layout>
  );
}
