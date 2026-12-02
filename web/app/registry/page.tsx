import type { Metadata } from "next";

import { RegistryView } from "@/components/registry-view";

export const metadata: Metadata = { title: "The register" };

export default function Page() {
  return <RegistryView />;
}
