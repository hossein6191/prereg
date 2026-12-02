import type { Metadata } from "next";

import { StudyView } from "@/components/study-view";
import { parseStudyId } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: `Study ${parseStudyId(id) || id}` };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <StudyView id={parseStudyId(id) || "P0"} />;
}
