"use client";

/** The simulation at the top of each lesson in "Go deeper": play first, then read. */
import { Playground } from "@/components/Playground";
import { Downhill, FitLine, Overfit } from "./Basics";
import { AgentLoop, AttentionArcs, Patches, ScalingCurve, Stages, GridRL } from "./Models";

const SIMS: Record<string, () => React.ReactNode> = {
  "data-loss": () => <FitLine />,
  gradients: () => <Downhill />,
  generalization: () => <Overfit />,
  // The playground from chapter 1 already shows this: one neuron draws a line; hidden neurons bend it.
  "neural-nets": () => <Playground title="Add hidden neurons until the shape is solved" dataset="ring" n={120} hidden={0} lr={1} controls={{ hidden: true, datasets: ["ring", "xor", "spiral"], draw: true }} />,
  transformers: () => <AttentionArcs />,
  scaling: () => <ScalingCurve />,
  "training-stages": () => <Stages />,
  "reinforcement-learning": () => <GridRL />,
  agents: () => <AgentLoop />,
  multimodality: () => <Patches />,
};

export const hasSim = (id: string) => id in SIMS;
export function LessonSim({ id }: { id: string }) {
  return SIMS[id]?.() ?? null;
}
