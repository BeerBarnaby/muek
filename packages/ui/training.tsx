import { useEffect, useRef, useState } from "react";
import {
  pen,
  model,
  type Sample,
  type Point,
  type Bank,
  raster,
} from "../handwriting-engine";
import { unique } from "../thai-processing";
import { box, type Profile, download } from "../document-editor";
import { Undo2, Trash2, Check, Download } from "lucide-react";
const sets = ["ในงานนี้", "ยังขาด", "ก–ฮ", "เลขและสัญลักษณ์", "A–Z", "ในคลัง"];
export default function Training({
  profile,
  text,
  update,
  finish,
}: {
  profile: Profile;
  text: string;
  update: (bank: Bank) => void;
  finish: () => void;
}) {
  const lib = profile.bank;
  const wanted = unique(text),
    missing = wanted.filter((k) => !lib[k]?.length);
  const [group, setGroup] = useState(wanted.length ? 0 : 2),
    [key, setKey] = useState(missing[0] || wanted[0] || "ก"),
    [hint, msg] = useState("");
  const pad = useRef<HTMLCanvasElement>(null),
    preview = useRef<HTMLCanvasElement>(null),
    paths = useRef<Sample>([]),
    active = useRef<number | null>(null),
    [dirty, change] = useState(false);
  const lists = [
    wanted,
    missing,
    unique("กขฃคฅฆงจฉชซฌญฎฏฐฑฒณดตถทธนบปผฝพฟภมยรลวศษสหฬอฮ"),
    unique("0123456789๐๑๒๓๔๕๖๗๘๙.,!?()/-ๆฯ"),
    unique("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"),
    Object.keys(lib).filter((k) => lib[k]?.length),
  ];
  const bank = lib[key] || [];
  function paint() {
    let c = pad.current!.getContext("2d")!;
    c.clearRect(0, 0, 720, 460);
    c.fillStyle = "#a9c3df";
    c.fillRect(0, 302, 720, 2);
    c.fillStyle = "#e0dfdc";
    c.font = "180px Mali,sans-serif";
    c.textAlign = "center";
    c.fillText(key, 360, 300);
    c.strokeStyle = c.fillStyle = "#2546a0";
    pen(c, paths.current, 8);
    change(!!paths.current.length);
  }
  function reset() {
    active.current = null;
    paths.current = [];
    paint();
  }
  function pick(k: string) {
    if (dirty && !confirm("ทิ้งเส้นที่ยังไม่ได้เก็บ?")) return;
    setKey(k);
    msg("");
    reset();
  }
  useEffect(() => {
    paint();
    let b = { ...box(key.repeat(5)), fs: 44, width: 680 };
    let a = raster(b, lib),
      c = preview.current!.getContext("2d")!;
    c.clearRect(0, 0, 680, 82);
    c.drawImage(a.canvas, 0, 0, 680, a.h);
  }, [lib, key]);
  function point(e: PointerEvent): Point {
    let r = pad.current!.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * 720) / r.width,
      ((e.clientY - r.top) * 460) / r.height,
      e.pointerType === "pen" && e.pressure ? e.pressure : 0.5,
      e.timeStamp,
      e.tiltX || 0,
      e.tiltY || 0,
    ];
  }
  function keep(next: boolean) {
    let clone = { ...lib, [key]: [...bank, paths.current] };
    update(clone);
    reset();
    let list = lists[group],
      start = list.indexOf(key),
      k = list
        .slice(start + 1)
        .concat(list.slice(0, start))
        .find((v) => !clone[v]?.length);
    msg("เก็บ " + key + " แล้ว " + (bank.length + 1) + " แบบ");
    if (next && k) setKey(k);
  }
  return (
    <div className="training">
      <div className="row">
        <b>{profile.title}</b>
        <small>
          เก็บแล้ว {wanted.length - missing.length} / {wanted.length} กลุ่มในงานนี้
        </small>
      </div>
      <div className="strip">
        {sets.map((s, i) => (
          <button
            key={s}
            className={group === i ? "active" : ""}
            onClick={() => {
              if (dirty && !confirm("ทิ้งเส้นที่ยังไม่ได้เก็บ?")) return;
              reset();
              setGroup(i);
              setKey(lists[i][0] || key);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="glyphs">
        {lists[group].map((k) => (
          <button
            className={key === k ? "primary" : lib[k]?.length ? "done" : ""}
            key={k}
            onClick={() => pick(k)}
          >
            {k}
          </button>
        ))}
        {!lists[group].length && <small>ไม่มีตัวอักษรในชุดนี้</small>}
      </div>
      <div className="row">
        <strong>
          เขียน “{key}” · {bank.length}/6
        </strong>
        <small>
          {bank.length && model(bank)
            ? "PCA พร้อมใช้"
            : bank.length
              ? "ใช้ซ้ำได้แล้ว"
              : "ยังใช้ฟอนต์สำรอง"}
        </small>
      </div>
      <p>
        เขียนตามขนาดตัวจางบนเส้นฟ้า เก็บครั้งเดียวใช้ซ้ำได้ ถ้าต้องการให้โมเดลเรียนรู้
        ให้เขียนต่างกัน 3 แบบขึ้นไป โดยยกปากกาและลากเส้นตามลำดับเดิม
      </p>
      <canvas
        className="pad"
        ref={pad}
        width={720}
        height={460}
        onPointerDown={(e) => {
          if (active.current !== null) return;
          active.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          paths.current.push([point(e.nativeEvent)]);
          paint();
        }}
        onPointerMove={(e) => {
          if (active.current !== e.pointerId) return;
          let events = e.nativeEvent.getCoalescedEvents?.() || [];
          for (let ev of events.length ? events : [e.nativeEvent])
            paths.current.at(-1)!.push(point(ev));
          paint();
        }}
        onLostPointerCapture={(e) => {
          if (active.current === e.pointerId) active.current = null;
        }}
      />
      <div className="strip">
        <button
          aria-label="ย้อนเส้น"
          onClick={() => {
            paths.current.pop();
            paint();
          }}
        >
          <Undo2 />
        </button>
        <button aria-label="ล้างกระดาน" onClick={reset}>
          <Trash2 />
        </button>
        <button
          disabled={!dirty || bank.length >= 6}
          onClick={() => keep(false)}
        >
          เก็บและเขียนซ้ำ
        </button>
        <button
          className="primary"
          disabled={!dirty || bank.length >= 6}
          onClick={() => keep(true)}
        >
          <Check />
          เก็บแล้วไปต่อ
        </button>
      </div>
      <small aria-live="polite">{hint}</small>
      <div className="strip">
        {bank.map((p, i) => (
          <button
            key={i}
            aria-label={"ลบตัวอย่าง " + (i + 1)}
            onClick={() => {
              if (confirm("ลบตัวอย่างนี้?"))
                update({ ...lib, [key]: bank.filter((_, j) => j !== i) });
            }}
          >
            <canvas
              width={720}
              height={460}
              style={{ width: 48 }}
              ref={(a) => {
                if (a) {
                  let c = a.getContext("2d")!;
                  c.clearRect(0, 0, 720, 460);
                  c.strokeStyle = "#2546a0";
                  pen(c, p, 14);
                }
              }}
            />
            ×
          </button>
        ))}
      </div>
      <small>ตัวอย่างเมื่อเขียนซ้ำ</small>
      <canvas width={680} height={82} ref={preview} style={{ width: "100%" }} />
      <div className="row">
        <button
          onClick={() =>
            download(
              new Blob([JSON.stringify(lib)], { type: "application/json" }),
              "muek.json",
            )
          }
        >
          <Download />
          สำรองลายมือ
        </button>
        <button onClick={finish}>เสร็จแล้ว</button>
      </div>
    </div>
  );
}
