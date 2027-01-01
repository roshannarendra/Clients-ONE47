import { staffScope } from "@/lib/session";
import { Frame } from "@/components/frame";
export default async function Layout({ children }: { children: React.ReactNode }) { return <Frame scope={await staffScope()}>{children}</Frame>; }
