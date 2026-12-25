"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { StudioWorkspace } from "@/components/StudioWorkspace";

function StudioInner() {
  const params = useSearchParams();
  const preset = params.get("preset") ?? undefined;
  return <StudioWorkspace initialPresetId={preset} />;
}

export default function StudioPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#071112]" />}>
      <StudioInner />
    </Suspense>
  );
}
