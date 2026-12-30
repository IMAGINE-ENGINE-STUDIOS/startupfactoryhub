import { useEffect, useRef } from "react";
import { startCodeField, type CodeField } from "./codeField";
import type { ShapeName } from "./codeShapes";

/** One 3D model made of code. Changing `active` turns it into another of `shapes` (a constant). */
export default function CodeModel({
  shapes,
  active,
  className = "",
}: {
  shapes: readonly ShapeName[];
  active: ShapeName;
  className?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<CodeField | null>(null);

  useEffect(() => {
    if (!boxRef.current || !stageRef.current) return;
    const field = startCodeField(stageRef.current, boxRef.current, {
      shapes,
      playing: !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
    });
    fieldRef.current = field;
    return () => {
      fieldRef.current = null;
      field.destroy();
    };
  }, [shapes]);

  useEffect(() => fieldRef.current?.select(shapes.indexOf(active)), [shapes, active]);

  return (
    <div ref={boxRef} aria-hidden="true" className={`relative cursor-grab touch-pan-y active:cursor-grabbing ${className}`}>
      <div ref={stageRef} className="absolute inset-0" />
    </div>
  );
}
