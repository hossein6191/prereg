import Link from "next/link";

import { PageHead } from "@/components/notebook";

export default function NotFound() {
  return (
    <>
      <PageHead title="This page was torn out" page="—" />
      <p className="text-[16px]">
        Nothing is written here. <Link className="link" href="/registry">The register</Link> lists every study.
      </p>
    </>
  );
}
