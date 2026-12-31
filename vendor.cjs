const fs = require("fs");
fs.mkdirSync("apps/web/public/vendor", { recursive: true });
for (const f of [
  "pdfjs-dist/build/pdf.min.mjs",
  "pdfjs-dist/build/pdf.worker.min.mjs",
  "jspdf/dist/jspdf.umd.min.js",
  "pdfjs-dist/LICENSE",
  "jspdf/LICENSE",
])
  fs.copyFileSync(
    "node_modules/" + f,
    "apps/web/public/vendor/" +
      (f.endsWith("LICENSE") ? f.split("/")[0] + ".txt" : f.split("/").at(-1)),
  );
for (const name of ["react", "react-dom", "dexie", "lucide-react"]) {
  fs.copyFileSync(
    "node_modules/" + name + "/LICENSE",
    "apps/web/public/vendor/" + name + ".txt",
  );
}
const notices = [];
for (const family of [
  "playpen-sans-thai",
  "kodchasan",
  "charmonman",
  "srisakdi",
  "itim",
  "sriracha",
  "charm",
  "pattaya",
  "mali",
]) {
  const root = "node_modules/@fontsource/" + family;
  const meta = JSON.parse(fs.readFileSync(root + "/package.json", "utf8"));
  const license = fs.readFileSync(root + "/LICENSE", "utf8");
  if (
    meta.license !== "OFL-1.1" ||
    !/copyright/i.test(license) ||
    !/SIL OPEN FONT LICENSE Version 1.1/i.test(license) ||
    !/DISCLAIMER/.test(license)
  )
    throw Error("Review font licensing before publishing " + family);
  notices.push(
    `<li><a href="/vendor/${family}-LICENSE.txt">${family
      .split("-")
      .map((x) => x[0].toUpperCase() + x.slice(1))
      .join(" ")}</a> · Fontsource ${meta.version} · OFL 1.1</li>`,
  );
  fs.copyFileSync(
    root + "/LICENSE",
    "apps/web/public/vendor/" + family + "-LICENSE.txt",
  );
  for (const lang of ["latin", "thai"]) {
    const name = family + "-" + lang + "-400-normal.woff2";
    fs.copyFileSync(root + "/files/" + name, "apps/web/public/" + name);
  }
}

fs.writeFileSync(
  "apps/web/public/font-licenses.html",
  `<!doctype html>
<html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>สิทธิ์การใช้ฟอนต์ · หมึก</title>
<style>body{max-width:42rem;margin:4vh auto;padding:0 6%;font:17px/1.75 system-ui;color:#193456}a{color:#2055bc}li{margin:.5em 0}h1{font-size:1.6em}h2{font-size:1.2em}</style>
<main><h1>สิทธิ์การใช้ฟอนต์ในหมึก</h1>
<p>ใช้ฟอนต์เหล่านี้สร้างเอกสารและภาพได้ รวมถึงงานเชิงพาณิชย์ โดยเอกสารไม่ต้องใช้สัญญา OFL หากแจกไฟล์ฟอนต์ต่อ ต้องแนบประกาศลิขสิทธิ์และใบอนุญาตเดิม ห้ามขายไฟล์ฟอนต์เดี่ยว ๆ และต้องตรวจชื่อสงวนก่อนดัดแปลง</p>
<h2>เลือกชื่อเพื่ออ่านประกาศของเจ้าของฟอนต์</h2><ul>${notices.join("")}</ul>
<p>ใบอนุญาตของ Pattaya ระบุชื่อสงวน Lobster</p>
<h2>ลายมือจากเส้นปากกา</h2>
<p>หลังห้อง รีบจด ตัวป้อม ดินสอเบา สมุดเรียน หวัดปลายปากกา ปากกาหัวตัด และขอบสมุด วาดจากชุดพิกัดในโปรแกรม ลายมือส่วนตัวเก็บเฉพาะเส้นที่คุณเขียน ตัวที่ยังไม่มีตัวอย่างจะใช้ Mali หรือฟอนต์สำรองของเครื่อง</p>
<p>ไฟล์ JSON เป็นข้อมูลลายมือสำหรับหมึก โปรดใช้เฉพาะลายมือของตนเองหรือที่ได้รับอนุญาต สิทธิ์ในข้อความ รูปภาพ และเอกสารที่นำเข้าเป็นเรื่องแยกจากใบอนุญาตฟอนต์</p>
<a href="https://openfontlicense.org/open-font-license-official-text/">SIL Open Font License 1.1</a></main></html>`,
);
