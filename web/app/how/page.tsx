import type { Metadata } from "next";

import { HowView } from "@/components/how-view";

export const metadata: Metadata = { title: "Method" };

export default function Page() {
  return <HowView />;
}
