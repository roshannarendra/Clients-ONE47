import { portalScope } from "@/lib/session";
import { Frame } from "@/components/frame";
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) { return <Frame scope={await portalScope((await params).slug)}>{children}</Frame>; }
