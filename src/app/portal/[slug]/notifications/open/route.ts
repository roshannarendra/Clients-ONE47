import type { NextRequest } from "next/server";
import { openNote } from "@/lib/open-note";
export const GET = (req: NextRequest) => openNote(req);
