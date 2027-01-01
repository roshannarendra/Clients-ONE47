import { Download, ExternalLink, Eye, File as FileIcon, FileText, Film, Image as ImageIcon, Link2, Palette, Presentation } from "lucide-react";
import type { FileRow } from "@/lib/types";
import { Dialog } from "./ui";

const kind = (f: FileRow) => f.mime?.startsWith("image/") ? "image" : f.mime?.startsWith("video/") ? "video" : f.mime === "application/pdf" ? "pdf" : null;
export const fileType = (f: FileRow) => f.external_url && !f.mime ? "Link" : (f.name.match(/\.([a-z0-9]{1,5})$/i)?.[1] ?? f.mime?.split("/")[1] ?? "File").toUpperCase();
export const FileGlyph = ({ f }: { f: FileRow }) => { const k = kind(f); const I = k === "image" ? ImageIcon : k === "video" ? Film : k === "pdf" ? FileText : f.external_url ? Link2 : f.category === "Design files" ? Palette : f.category === "Presentations" ? Presentation : FileIcon; return <span aria-hidden className="grid size-10 flex-none place-items-center rounded-xl bg-wash text-navy"><I size={19} /></span>; };
export function FileButtons({ f, download }: { f: FileRow; download: boolean }) {
  const k = kind(f), src = `/files/${f.id}`;
  return (
    <span className="flex flex-none">
      {k && <Dialog wide title={f.name} trigger={<Eye size={18} />} label={`Preview ${f.name}`} className="icon-btn">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {k === "image" ? <img src={src} alt={f.description || f.name} className="mx-auto max-h-[70dvh] rounded-xl" /> : k === "video" ? <video src={src} controls className="max-h-[70dvh] w-full rounded-xl bg-ink" /> : <iframe src={src} title={f.name} className="h-[70dvh] w-full rounded-xl border border-line" />}
      </Dialog>}
      {f.external_url && !f.mime ? <a href={src} target="_blank" rel="noreferrer" className="icon-btn" aria-label={`Open ${f.name}`} title={`Open ${f.name}`}><ExternalLink size={18} /></a>
        : download && <a href={`${src}?download=1`} className="icon-btn" aria-label={`Download ${f.name}`} title={`Download ${f.name}`}><Download size={18} /></a>}
    </span>
  );
}
