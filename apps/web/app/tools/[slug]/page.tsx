import { notFound } from "next/navigation";
import { MICRO_TOOLS } from "@/lib/recipes";
import { StudioWorkspace } from "@/components/StudioWorkspace";

export function generateStaticParams() {
  return MICRO_TOOLS.map((t) => ({ slug: t.slug }));
}

export default async function ToolPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tool = MICRO_TOOLS.find((t) => t.slug === slug);
  if (!tool) notFound();

  return (
    <StudioWorkspace
      initialSingleNode={tool.nodeType}
      toolHeader={{ title: tool.title, subtitle: tool.subtitle }}
    />
  );
}
