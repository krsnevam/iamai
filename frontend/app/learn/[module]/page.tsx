import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { ModuleView } from "./ModuleView";

export default function Page({ params }: PageProps<"/learn/[module]">) {
  return (
    <Suspense fallback={<Loading label="Loading the module" />}>
      {params.then(({ module }) => <ModuleView moduleId={module} />)}
    </Suspense>
  );
}
