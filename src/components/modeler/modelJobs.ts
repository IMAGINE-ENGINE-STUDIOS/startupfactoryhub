import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

// Talks to the generate-3d-model function; its CONTRACT.md describes the answers.

export type ModelStep = "queued" | "drawing" | "modeling" | "saving" | "done" | "failed";
export type Tier = "standard" | "high";

export interface ModelJob {
  jobId: string;
  status: ModelStep;
  tier: string;
  prompt: string | null;
  imageUrl: string | null;
  modelUrl: string | null;
  createdAt: number;
}

export const isWorking = (job: ModelJob | null) => !!job && job.status !== "done" && job.status !== "failed";

/** Calls the function; a refusal comes back as `error`, never as an exception. */
export async function askModeler<T>(body: Record<string, unknown>): Promise<T & { error?: string }> {
  const { data, error } = await supabase.functions.invoke("generate-3d-model", { body });
  if (!error) return data;
  if (error instanceof FunctionsHttpError) {
    const said = await error.context.json().catch(() => null);
    if (said?.error) return said;
  }
  return { error: "unreachable" } as T & { error?: string };
}

/** Saves the model as STL for 3D printing: upright, 10 cm on its longest side. */
export async function downloadStl(modelUrl: string, name: string) {
  const [{ Box3, Group, Vector3 }, { GLTFLoader }, { STLExporter }] = await Promise.all([
    import("three"),
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("three/examples/jsm/exporters/STLExporter.js"),
  ]);
  const { scene } = await new GLTFLoader().loadAsync(modelUrl);
  const print = new Group();
  print.add(scene);
  const size = new Box3().setFromObject(scene).getSize(new Vector3());
  print.scale.setScalar(100 / Math.max(size.x, size.y, size.z));
  print.rotation.x = Math.PI / 2; // printers count height on Z
  print.updateMatrixWorld(true);
  const stl = new STLExporter().parse(print, { binary: true });
  saveFile(new Blob([stl.buffer as ArrayBuffer], { type: "model/stl" }), `${name}.stl`);
}

/** The file lives on another address, where the browser ignores `download`. */
export async function downloadGlb(modelUrl: string, name: string) {
  const answer = await fetch(modelUrl);
  if (!answer.ok) throw new Error(String(answer.status));
  saveFile(await answer.blob(), `${name}.glb`);
}

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
