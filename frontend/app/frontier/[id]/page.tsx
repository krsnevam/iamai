import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { ProblemView } from "./ProblemView";

export default function Page({ params }: PageProps<"/frontier/[id]">) {
  return (
    <Suspense fallback={<Loading label="Loading the problem" />}>
      {params.then(({ id }) => <ProblemView problemId={id} />)}
    </Suspense>
  );
}
