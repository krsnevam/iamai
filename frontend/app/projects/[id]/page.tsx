import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { WorkspaceView } from "./WorkspaceView";

export default function Page({ params }: PageProps<"/projects/[id]">) {
  return (
    <Suspense fallback={<Loading label="Loading the workspace" />}>
      {params.then(({ id }) => <WorkspaceView projectId={id} />)}
    </Suspense>
  );
}
