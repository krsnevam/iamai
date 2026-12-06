import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { KitView } from "./KitView";

export default function Page({ params }: PageProps<"/kits/[id]">) {
  return (
    <Suspense fallback={<Loading label="Loading the starter kit" />}>
      {params.then(({ id }) => <KitView kitId={id} />)}
    </Suspense>
  );
}
