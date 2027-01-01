"use client";
import { logout } from "@/actions/auth";
export const SignOut = () => <button className="btn" onClick={async () => { await logout(); window.location.assign("/login"); }}>Sign out</button>;
