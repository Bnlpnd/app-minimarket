import type { Metadata } from "next";
import { CanastaCartProvider } from "@/lib/canastaCart";
import { CanastaNavidad } from "@/components/canastas/CanastaNavidad";

export const metadata: Metadata = {
  title: "Canastas Navideñas – Santa Ana minimarket",
  description:
    "Canastas navideñas personalizables: elige un modelo, ármala a tu gusto y pide por WhatsApp.",
};

export default function CanastaNavidadPage() {
  return (
    <CanastaCartProvider>
      <CanastaNavidad />
    </CanastaCartProvider>
  );
}
