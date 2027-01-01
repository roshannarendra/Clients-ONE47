import { Gate } from "@/components/gate";
import { SignOut } from "./sign-out";
export default function Page() { return <Gate title="Your access is paused" sub="Your account is not active right now. Contact your account manager to turn it back on."><SignOut /></Gate>; }
