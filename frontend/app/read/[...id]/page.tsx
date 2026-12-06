import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { ReadView } from "./ReadView";

export const metadata: Metadata = { title: "Read a paper" };

export default function Page({ params }: PageProps<"/read/[...id]">) {
  return (
    <Suspense fallback={<Loading label="Loading the paper" />}>
      {params.then(({ id }) => <ReadView arxivId={id.map(decodeURIComponent).join("/")} />)}
    </Suspense>
  );
}
