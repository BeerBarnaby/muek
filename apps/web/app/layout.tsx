import "./style.css";
export const metadata = {
  title: "หมึก • สมุดลายมือ",
  description: "จัดหน้ากระดาษและเอกสารด้วยลายมือของคุณ",
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
