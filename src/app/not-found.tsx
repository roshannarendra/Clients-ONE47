import Link from "next/link";
import { Gate } from "@/components/gate";
export default function NotFound() { return <Gate title="Page not found" sub="It may have been moved, or you may not have access to it."><Link className="btn btn-main" href="/">Go to my dashboard</Link></Gate>; }
