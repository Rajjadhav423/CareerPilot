import Link from "next/link";
import { ExternalLink } from "lucide-react";

import { ROUTES } from "@/lib/routes";
import { RESUME_TEMPLATES, type ResumeTemplate } from "@/lib/resumes/templates";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/** The resume templates as cards; each opens a new resume pre-filled from it. */
export function TemplateGallery() {
  return (
    <div className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-4">
      {RESUME_TEMPLATES.map((template) => (
        <Card key={template.id} className="flex flex-col gap-3 p-4">
          <Sketch template={template} />
          <div className="flex flex-1 flex-col gap-1">
            <h2 className="font-semibold">{template.name}</h2>
            <p className="text-sm text-subtle">{template.description}</p>
            <a href={template.credit.url} target="_blank" rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-xs text-subtlest hover:underline">
              {template.credit.label} <ExternalLink className="size-3" />
            </a>
          </div>
          <Button asChild variant="primary">
            <Link href={`${ROUTES.resumeNew}?template=${template.id}`}>Use this template</Link>
          </Button>
        </Card>
      ))}
    </div>
  );
}

/** A small page outline in the template's colours and section order (the editor shows the real PDF). */
function Sketch({ template }: { template: ResumeTemplate }) {
  return (
    <div aria-hidden className="flex aspect-[1/1.2] flex-col gap-2 overflow-hidden rounded border border-border bg-white p-4 text-[7px] leading-tight text-neutral-700">
      <div className="text-center">
        <div className="text-[11px] font-bold" style={{ color: template.accent }}>Your Name</div>
        <div className="mt-0.5 text-neutral-500">email · phone · LinkedIn · GitHub</div>
      </div>
      {template.sections.slice(0, 5).map((title) => (
        <div key={title}>
          <div className="border-b pb-0.5 font-semibold uppercase" style={{ color: template.accent, borderColor: template.accent }}>{title}</div>
          <div className="mt-1 h-1 w-11/12 rounded bg-neutral-200" />
          <div className="mt-0.5 h-1 w-3/4 rounded bg-neutral-200" />
        </div>
      ))}
    </div>
  );
}
