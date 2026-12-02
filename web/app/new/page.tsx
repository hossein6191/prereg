import type { Metadata } from "next";

import { NewView } from "@/components/new-view";

export const metadata: Metadata = { title: "New entry" };

export default function Page() {
  return <NewView />;
}
