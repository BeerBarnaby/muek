"use client";
import dynamic from "next/dynamic";
const Studio = dynamic(() => import("./studio"), {
  ssr: false,
  loading: () => <p className="loading">กำลังเปิดสมุด…</p>,
});
export default function Page() {
  return <Studio />;
}
