import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { NuanceView } from "./NuanceView";

export default function Page({ params }: PageProps<"/nuance/[id]">) {
  return (
    <Suspense fallback={<Loading label="Loading the lab" />}>
      {params.then(({ id }) => <NuanceView labId={id} />)}
    </Suspense>
  );
}
