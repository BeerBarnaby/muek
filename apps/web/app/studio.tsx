"use client";
import Workspace from "./workspace";
import Account from "./account";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { create } from "zustand";
import {
  Undo2,
  Redo2,
  Plus,
  ImagePlus,
  FileUp,
  FolderOpen,
  PenLine,
  Download,
  Trash2,
  Copy,
  Layers,
  Settings,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Hand,
  Eye,
  EyeOff,
  X,
  ArrowUp,
  ArrowDown,
  ScanLine,
  Check,
  RefreshCw,
  FilePlus2,
  NotebookPen,
  SquarePen,
  SlidersHorizontal,
} from "lucide-react";
import { Paper } from "../../../packages/ui/paper";
import Training from "../../../packages/ui/training";
import {
  db,
  project,
  uid,
  background,
  sheet,
  box,
  blob,
  flatten,
  readBatch,
  photoBox,
  pdfExport,
  download,
  type Project,
  type Profile,
  type Sheet,
} from "../../../packages/document-editor";
import {
  raster,
  hands,
  recommended,
  validate,
  type Box,
  type Bank,
} from "../../../packages/handwriting-engine";
import { unique } from "../../../packages/thai-processing";
const ui = create<{ zoom: number; pan: boolean; tab: number; guides: boolean }>(
  () => ({ zoom: 1, pan: false, tab: 0, guides: true }),
);
const set = ui.setState;
const templates = ["บรรทัด", "ตาราง", "จุด", "เปล่า"];
const welcome =
  "ถึงตัวฉันในวันข้างหน้า\n\nวันนี้อาจจะเหนื่อยหน่อยนะ\nแต่ค่อย ๆ เดินไปทีละก้าวก็ได้\nเก่งมากแล้วที่มาไกลขนาดนี้\n\nอย่าลืมยิ้มให้ตัวเองบ่อย ๆ :)\n\nจากฉันในวันนี้";
function InkSample({ font }: { font: NonNullable<Box["font"]> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const dest = ref.current;
    if (!dest) return;
    const { canvas } = raster(
      { ...box("วันดี ๆ"), width: 112, fs: 25, font, seed: 137, flow: 82 },
      {},
    );
    dest.width = canvas.width;
    dest.height = canvas.height;
    dest.getContext("2d")?.drawImage(canvas, 0, 0);
  }, [font]);
  return (
    <canvas
      aria-hidden="true"
      ref={ref}
      style={{
        display: "block",
        width: "100%",
        maxWidth: 112,
        margin: "auto",
        height: "auto",
      }}
    />
  );
}
function range(
  label: string,
  v: number,
  min: number,
  max: number,
  save: (n: number) => void,
  suffix = "",
) {
  return (
    <label className="range">
      <span>{label}</span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        value={v}
        onChange={(e) => save(+e.target.value)}
      />
      <output>
        {v}
        {suffix}
      </output>
    </label>
  );
}
function icon(
  label: string,
  action: () => void,
  child: ReactNode,
  off = false,
  active = false,
) {
  return (
    <button
      className={"icon " + (active ? "active" : "")}
      disabled={off}
      title={label}
      aria-label={label}
      onClick={action}
    >
      {child}
    </button>
  );
}
function remember(id: string) {
  try {
    localStorage.muekCurrent = id;
  } catch {}
}
export default function Studio() {
  const { zoom, pan, tab, guides } = ui();
  const [doc, put] = useState<Project>(),
    [profiles, setProfiles] = useState<Profile[]>([]),
    [home, showHome] = useState(true),
    [folder, selectFolder] = useState(""),
    [all, list] = useState<Project[]>([]),
    [page, go] = useState(0),
    [idx, choose] = useState(0),
    [status, state] = useState("กำลังเปิด…"),
    [err, warn] = useState(""),
    [busy, progress] = useState(""),
    [panel, open] = useState(""),
    [bg, got] = useState<Awaited<ReturnType<typeof background>>>(),
    [title, rename] = useState(""),
    [style, pick] = useState(templates[0]);
  type Snapshot = { doc: Project; page: number; idx: number };
  const [deleted, notice] = useState<{ label: string } | null>(null);
  useEffect(() => {
    if (!deleted) return;
    const id = setTimeout(() => notice(null), 5000);
    return () => clearTimeout(id);
  }, [deleted]);
  const history = useRef<Snapshot[]>([]),
    future = useRef<Snapshot[]>([]),
    dialog = useRef<HTMLDialogElement>(null),
    photoInput = useRef<HTMLInputElement>(null),
    appendInput = useRef<HTMLInputElement>(null),
    source = useRef<HTMLInputElement>(null),
    restore = useRef<HTMLInputElement>(null),
    text = useRef<HTMLTextAreaElement>(null),
    serial = useRef(0),
    last = useRef({ tag: "", at: 0 });
  function problem(e: any) {
    warn(e?.message || "ทำรายการไม่ได้ กรุณาลองอีกครั้ง");
  }
  async function task(label: string, fn: () => Promise<void>) {
    progress(label);
    try {
      await fn();
    } catch (e) {
      problem(e);
    } finally {
      progress("");
    }
  }
  useEffect(() => {
    async function init() {
      await Promise.all([
        document.fonts.load("32px Mali", "กี่น้ำ"),
        document.fonts.load("32px Mali", "Hello"),
      ]);
      await Promise.all(
        recommended.map(async (family) => {
          if (hands.some((name) => name === family)) return;
          try {
            await document.fonts.load(`32px "${family}"`, "กี่น้ำ Hello");
          } catch {
            warn("โหลดฟอนต์ " + family + " ไม่ได้ ลองรีเฟรชหน้าเว็บ");
          }
        }),
      );
      let people = await db.profiles.toArray(),
        active = "";
      try {
        active = localStorage.muekCurrent;
      } catch {}
      const firstRun = !people.length;
      if (!people.length) {
        let bank: Bank = {};
        try {
          bank = validate(JSON.parse(localStorage.muek || "{}"));
        } catch {
          warn("อ่านคลัง V3 ไม่ได้ ข้อมูลเดิมยังอยู่ ลองนำเข้าไฟล์สำรอง");
        }
        let first = { id: uid(), title: "ลายมือของฉัน", bank };
        await db.profiles.put(first);
        people = [first];
      }
      setProfiles(people);
      let d = active ? await db.projects.get(active) : undefined;
      if (!d) d = await db.projects.orderBy("updated").last();
      if (!d && firstRun) {
        d = project("บันทึกถึงตัวเอง", people[0].id, [sheet("บรรทัด", welcome)]);
        await db.projects.put(d);
      }
      await reloadShelf();
      put(d || project("สมุดใหม่", people[0].id));
    }
    init().catch(problem);
  }, []);
  function save(d: Project) {
    let n = ++serial.current;
    state("กำลังบันทึก…");
    db.projects
      .put(d)
      .then(() => {
        if (n === serial.current) state("บันทึกในเครื่องแล้ว");
      })
      .catch((e) => {
        state("บันทึกไม่สำเร็จ");
        problem(e);
      });
  }
  function switchTo(d: Project) {
    showHome(false);
    selectFolder(d.folder || "");
    notice(null);
    history.current = [];
    future.current = [];
    go(0);
    choose(0);
    put(d);
    remember(d.id);
    save(d);
    open("");
    set({ tab: 0, zoom: 1, pan: false });
  }
  useEffect(() => {
    let el = dialog.current;
    if (!el) return;
    if (panel && !el.open) el.showModal();
    if (!panel) el.close();
  }, [panel]);
  function undo(forward = false) {
    if (!doc) return;
    let src = forward ? future : history,
      dst = forward ? history : future,
      snapshot = src.current.pop();
    if (!snapshot) return;
    const d = snapshot.doc;
    notice(null);
    dst.current.push({ doc, page, idx });
    go(snapshot.page);
    choose(snapshot.idx);
    put(d);
    save(d);
    last.current.tag = "";
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (home || panel || busy || !doc) return;
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(
        (e.target as HTMLElement).tagName,
      );
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !typing) {
        e.preventDefault();
        undo(e.shiftKey);
      }
      if (
        !typing &&
        !e.isComposing &&
        !e.repeat &&
        !pan &&
        b &&
        (e.key === "Delete" || e.key === "Backspace")
      ) {
        e.preventDefault();
        removeLayer(idx);
        return;
      }
      if (!typing && b && e.key.startsWith("Arrow")) {
        e.preventDefault();
        let n = e.shiftKey ? 10 : 1;
        patch(b.id, {
          x:
            b.x +
            n *
              (Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft")),
          y:
            b.y +
            n * (Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp")),
        });
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  if (!doc) return <p className="loading">{err || status}</p>;
  const d = doc,
    p = d.pages[page],
    b = p.boxes[idx],
    person = profiles.find((v) => v.id === d.profile) || profiles[0],
    bank = person.bank;
  const content = d.pages.flatMap((a) => a.boxes.map((v) => v.text)).join(" "),
    chars = unique(content),
    missing = chars.filter((g) => !bank[g]?.length);
  const fallback = unique(
    d.pages
      .flatMap((pg) =>
        pg.boxes.filter((v) => !v.hidden && !v.font).map((v) => v.text),
      )
      .join(" "),
  ).filter((g) => !bank[g]?.length);
  function edit(u: Partial<Project>, tag = "") {
    notice(null);
    let now = Date.now();
    if (!tag || tag !== last.current.tag || now - last.current.at > 550) {
      history.current.push({ doc: d, page, idx });
      if (history.current.length > 60) history.current.shift();
    }
    future.current = [];
    last.current = { tag, at: now };
    let next = { ...d, ...u, updated: now };
    put(next);
    save(next);
  }
  function pagePatch(u: Partial<Sheet>, tag = "") {
    edit(
      { pages: d.pages.map((v, i) => (i === page ? { ...v, ...u } : v)) },
      tag,
    );
  }
  function patch(id: string, u: Partial<Box>) {
    pagePatch(
      { boxes: p.boxes.map((a) => (a.id === id ? { ...a, ...u } : a)) },
      id + Object.keys(u).join(),
    );
  }
  function change(u: Partial<Box>) {
    if (b) patch(b.id, u);
  }
  function focusBox(i: number) {
    choose(i);
    set({ tab: 0, pan: false });
    requestAnimationFrame(() => text.current?.focus());
  }
  function removeLayer(index: number) {
    if (!p.boxes[index]) return;
    pagePatch({ boxes: p.boxes.filter((_, i) => i !== index) });
    notice({ label: p.boxes[index].photo ? "ลบรูปแล้ว" : "ลบกล่องข้อความแล้ว" });
    choose(index === idx ? -1 : index < idx ? idx - 1 : idx);
  }
  function insert(file: File) {
    task("กำลังเพิ่มรูป…", async () => {
      const item = await photoBox(file, p);
      pagePatch({ boxes: [...p.boxes, item] });
      choose(p.boxes.length);
      set({ tab: 0, pan: false, zoom: 1 });
    });
  }
  function add(copy = false) {
    let a =
      copy && b
        ? { ...b, id: uid(), x: b.x + 15, y: b.y + 22, hidden: false }
        : { ...box(), font: b?.font };
    a.width = Math.min(a.width, p.w * 0.78);
    a.x = Math.min(a.x, p.w - a.width);
    if (!copy) a.y = Math.min(p.h - 65, 78 + p.boxes.length * 76);
    pagePatch({ boxes: [...p.boxes, a] });
    focusBox(p.boxes.length);
  }
  function paginate() {
    if (b.angle !== 0) {
      warn("ตั้งมุมกล่องเป็น 0° ก่อนแบ่งหน้า");
      return;
    }
    let rest = b.text.normalize("NFC"),
      chunks: string[] = [];
    while (rest) {
      const result = raster({ ...b, text: rest }, bank, p.h - b.y);
      if (result.tooWide || b.y + b.fs * 1.62 > p.h || result.cut === 0) {
        warn("ย้ายกล่องขึ้นหรือขยายความกว้างก่อนแบ่งหน้า");
        return;
      }
      if (result.cut < 0) {
        chunks.push(rest);
        break;
      }
      chunks.push(rest.slice(0, result.cut));
      rest = rest.slice(result.cut).replace(/^\n/, "");
      if (chunks.length >= 100) {
        warn("ข้อความยาวเกิน 100 หน้า ลองย่อขนาดตัวอักษร");
        return;
      }
    }
    if (chunks.length < 2) {
      warn("ข้อความพอดีกับหน้านี้แล้ว");
      return;
    }
    let pages = d.pages.slice();
    pages[page] = {
      ...p,
      boxes: p.boxes.map((v) =>
        v.id === b.id ? { ...v, text: chunks[0] } : v,
      ),
    };
    pages.splice(
      page + 1,
      0,
      ...chunks
        .slice(1)
        .map((t) => ({ ...p, boxes: [{ ...b, id: uid(), text: t }] })),
    );
    edit({ pages });
  }
  function move(delta: number) {
    let a = p.boxes.slice();
    a.splice(idx, 1);
    a.splice(idx + delta, 0, b);
    pagePatch({ boxes: a });
    choose(idx + delta);
  }
  function navigate(i: number) {
    go(i);
    choose(0);
    set({ zoom: 1, pan: false });
  }
  function addPage(copy = false) {
    let pages = d.pages.slice();
    pages.splice(
      page + 1,
      0,
      copy
        ? { ...p, boxes: p.boxes.map((v) => ({ ...v, id: uid() })) }
        : sheet(templates.includes(p.template) ? p.template : "บรรทัด"),
    );
    edit({ pages });
    navigate(page + 1);
  }
  function updateProfile(q: Profile) {
    setProfiles((old) => [...old.filter((v) => v.id !== q.id), q]);
    db.profiles.put(q).catch((e) => {
      alert("เก็บลายมือไม่ได้ กรุณาสำรองก่อนออก");
      problem(e);
    });
  }
  function newPerson(bank: Bank = {}) {
    let name = prompt(
      "ชื่อโปรไฟล์ลายมือ",
      "ลายมือ " + (profiles.length + 1),
    )?.trim();
    if (!name) return;
    let q = { id: uid(), title: name, bank };
    updateProfile(q);
    edit({ profile: q.id });
  }
  function createDoc() {
    pick("บรรทัด");
    rename("");
    open("สมุดใหม่");
  }
  function arrange(blank = false) {
    if (!bg || !b) return;
    if (blank) {
      if (!bg.empty.length || bg.empty[1] - bg.empty[0] < b.fs * 1.7) {
        warn("ไม่พบพื้นที่ว่างที่กว้างพอ");
        return;
      }
      change({ y: bg.empty[0] + 4 });
      return;
    }
    let gaps = bg.lines
      .slice(1)
      .map((v, i) => v - bg.lines[i])
      .filter((n) => n >= 15 && n <= 125)
      .sort((a, b) => a - b);
    let step = gaps[Math.floor(gaps.length / 2)];
    if (!step) {
      warn("ตรวจไม่พบบรรทัดต่อเนื่อง ปรับระยะบรรทัดด้วยตนเองได้");
      return;
    }
    let fs = Math.min(b.fs, Math.floor(step * 0.7)),
      line = bg.lines
        .filter((y) => y > fs * 1.2)
        .sort((a, c) => Math.abs(a - b.y - fs) - Math.abs(c - b.y - fs))[0];
    if (line) change({ fs, step, y: line - fs * 1.15 });
  }

  async function reloadShelf() {
    list(await db.projects.orderBy("updated").reverse().toArray());
  }
  function files() {
    task("กำลังเปิดสมุด…", async () => {
      await db.projects.put(d);
      await reloadShelf();
      notice(null);
      open("");
      showHome(true);
    });
  }
  function batch(files: File[], newDoc: boolean) {
    if (!files.length) return;
    open("");
    task("กำลังนำเข้า…", async () => {
      const extra = await readBatch(files, progress);
      if (newDoc) {
        const q = project(
          files[0].name.replace(/\.[^.]+$/, ""),
          person.id,
          extra,
        );
        q.folder = folder;
        try {
          await db.projects.put(q);
        } catch (e) {
          await db.images.bulkDelete(
            extra.flatMap((p) => (p.asset ? [p.asset] : [])),
          );
          throw e;
        }
        switchTo(q);
      } else {
        const pages = d.pages.slice();
        pages.splice(page + 1, 0, ...extra);
        edit({ pages });
        navigate(page + 1);
        set({ tab: 0 });
      }
    });
  }
  function place(files: File[]) {
    if (!files.length) return;
    if (
      home ||
      files.length > 1 ||
      files[0].type === "application/pdf" ||
      /\.pdf$/i.test(files[0].name)
    )
      batch(files, home);
    else insert(files[0]);
  }
  function exportDoc(pdf: boolean) {
    open("");
    task("กำลังบันทึก…", async () => {
      download(
        pdf
          ? await pdfExport(d, bank, progress)
          : await blob(await flatten(p, bank)),
        d.title + (pdf ? ".pdf" : "-" + (page + 1) + ".png"),
      );
    });
  }
  return (
    <main
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();

        if (!busy && !panel) place(Array.from(e.dataTransfer.files));
      }}
      onPaste={(e) => {
        const items = Array.from(e.clipboardData.files);
        if (items.length && !busy && !panel) {
          e.preventDefault();
          place(items);
        }
      }}
    >
      {home ? (
        <Workspace
          books={all}
          profiles={profiles}
          folder={folder}
          select={selectFolder}
          openBook={switchTo}
          newBook={createDoc}
          upload={() => source.current?.click()}
          settings={() => open("บัญชี")}
          refresh={reloadShelf}
        />
      ) : (
        <>
          <header>
            <button className="brand" onClick={files} aria-label="สมุดของฉัน">
              <svg
                width="42"
                height="34"
                viewBox="0 0 48 38"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.4"
                strokeLinecap="round"
              >
                <path d="M3 28Q28 -9 21 10T14 28Q39 -4 31 15T28 28Q38 18 39 24T46 25" />
              </svg>
              หมึก
            </button>
            <div className="name">
              <input
                aria-label="ชื่อสมุด"
                maxLength={100}
                value={d.title}
                onChange={(e) => edit({ title: e.target.value }, "name")}
              />
              <small role="status">
                <Check />
                {status}
              </small>
            </div>
            <div className="commands">
              {icon("เปิดสมุด", files, <FolderOpen />)}
              {icon("สมุดใหม่", createDoc, <FilePlus2 />)}
              {icon("ตั้งค่า", () => open("ตั้งค่า"), <Settings />)}
              <button className="primary" onClick={() => open("ส่งออก")}>
                <Download />
                ส่งออก
              </button>
            </div>
          </header>
          <div className="desk">
            <section>
              <nav>
                <div>
                  {icon(
                    "เลิกทำ",
                    () => undo(),
                    <Undo2 />,
                    !history.current.length,
                  )}
                  {icon(
                    "ทำซ้ำ",
                    () => undo(true),
                    <Redo2 />,
                    !future.current.length,
                  )}
                </div>
                <div>
                  <button
                    aria-label="เปิดไฟล์"
                    title="เปิดรูปหรือ PDF หลายไฟล์เป็นสมุดใหม่"
                    onClick={() => source.current?.click()}
                  >
                    <FileUp />
                    <span>เปิดไฟล์</span>
                  </button>
                  <button
                    aria-label="ข้อความ"
                    title="เพิ่มข้อความ"
                    onClick={() => add()}
                  >
                    <Plus />
                    <span>ข้อความ</span>
                  </button>
                  <button
                    aria-label="เพิ่มรูป"
                    className="insertPhoto"
                    title="รูปเดียววางบนหน้านี้ หลายรูปแทรกต่อเป็นหน้าใหม่"
                    onClick={() => photoInput.current?.click()}
                  >
                    <ImagePlus />
                    เพิ่มรูป
                  </button>
                  <button
                    className="deleteItem"
                    aria-label="ลบชิ้นที่เลือก"
                    disabled={!b || pan}
                    title="ลบชิ้นที่เลือก (Delete)"
                    onClick={() => removeLayer(idx)}
                  >
                    <Trash2 />
                    <span>ลบ</span>
                  </button>
                </div>
                <div>
                  {icon(
                    "เลื่อนกระดาษ",
                    () => set({ pan: !pan }),
                    <Hand />,
                    false,
                    pan,
                  )}
                  {icon(
                    "ย่อ",
                    () => set({ zoom: Math.max(0.5, zoom - 0.25) }),
                    <ZoomOut />,
                    zoom <= 0.5,
                  )}
                  <button className="zoom" onClick={() => set({ zoom: 1 })}>
                    {Math.round(zoom * 100)}%
                  </button>
                  {icon(
                    "ขยาย",
                    () => set({ zoom: Math.min(3, zoom + 0.25) }),
                    <ZoomIn />,
                    zoom >= 3,
                  )}
                </div>
              </nav>
              <Paper
                p={p}
                bank={bank}
                idx={idx}
                choose={choose}
                patch={patch}
                zoom={zoom}
                pan={pan}
                guides={guides}
                got={got}
              />
              <footer>
                {icon(
                  "หน้าก่อน",
                  () => navigate(page - 1),
                  <ChevronLeft />,
                  !page,
                )}
                <button onClick={() => set({ tab: 1 })}>
                  หน้า {page + 1} / {d.pages.length}
                </button>
                {icon(
                  "หน้าถัดไป",
                  () => navigate(page + 1),
                  <ChevronRight />,
                  page === d.pages.length - 1,
                )}
                <i />
                {icon("เพิ่มหน้า", () => addPage(), <Plus />)}
                {icon("ทำสำเนาหน้า", () => addPage(true), <Copy />)}
                {icon(
                  "ลบหน้า",
                  () => {
                    if (d.pages.length > 1) {
                      edit({ pages: d.pages.filter((_, i) => i !== page) });
                      notice({ label: "ลบหน้า " + (page + 1) + " แล้ว" });
                      navigate(Math.min(page, d.pages.length - 2));
                    }
                  },
                  <Trash2 />,
                  d.pages.length === 1,
                )}
              </footer>
            </section>
            <aside>
              <div className="tabs">
                {[b?.photo ? "รูปภาพ" : "ข้อความ", "กระดาษ", "ชั้นงาน"].map(
                  (s, i) => (
                    <button
                      key={s}
                      className={tab === i ? "here" : ""}
                      onClick={() => set({ tab: i })}
                    >
                      {
                        [
                          <SlidersHorizontal key="a" />,
                          <NotebookPen key="b" />,
                          <Layers key="c" />,
                        ][i]
                      }
                      {s}
                    </button>
                  ),
                )}
              </div>
              <div className="controls">
                {tab === 0 && b?.photo && (
                  <>
                    <div className="row">
                      <b>รูปภาพ {idx + 1}</b>
                      <div>
                        {icon("สำเนารูป", () => add(true), <Copy />)}
                        <button
                          className="deleteItem"
                          onClick={() => removeLayer(idx)}
                        >
                          <Trash2 />
                          ลบรูป
                        </button>
                      </div>
                    </div>
                    <small className="photoName">{b.photo.name}</small>
                    <p>ลากรูปเพื่อย้าย ดึงมุมเพื่อปรับขนาด</p>
                    {range(
                      "ความกว้าง",
                      Math.round(b.width),
                      1,
                      Math.floor(Math.min(p.w, p.h / b.photo.ratio)),
                      (width) =>
                        change({
                          width,
                          x: Math.max(0, Math.min(b.x, p.w - width)),
                          y: Math.max(
                            0,
                            Math.min(b.y, p.h - width * b.photo!.ratio),
                          ),
                        }),
                      "",
                    )}
                    {range(
                      "ความทึบ",
                      b.alpha,
                      0,
                      100,
                      (alpha) => change({ alpha }),
                      "%",
                    )}
                    {range(
                      "หมุน",
                      b.angle,
                      -180,
                      180,
                      (angle) => change({ angle }),
                      "°",
                    )}
                    <div className="strip">
                      <button
                        onClick={() =>
                          change({
                            angle: 0,
                            x: (p.w - b.width) / 2,
                            y: (p.h - b.width * b.photo!.ratio) / 2,
                          })
                        }
                      >
                        จัดกึ่งกลาง
                      </button>
                      <button onClick={() => add()}>
                        <Plus />
                        เพิ่มข้อความ
                      </button>
                    </div>
                  </>
                )}
                {tab === 0 && !b?.photo && (
                  <>
                    {b ? (
                      <>
                        <div className="row">
                          <b>กล่องข้อความ {idx + 1}</b>
                          <div>
                            {icon(
                              "เขียนใหม่",
                              () => change({ seed: (Math.random() * 1e8) | 0 }),
                              <RefreshCw />,
                            )}
                            {icon("สำเนากล่อง", () => add(true), <Copy />)}
                            {icon("ลบกล่อง", () => removeLayer(idx), <Trash2 />)}
                          </div>
                        </div>
                        <textarea
                          ref={text}
                          aria-label="ข้อความ"
                          maxLength={5000}
                          value={b.text}
                          placeholder="พิมพ์หรือวางข้อความที่นี่"
                          onChange={(e) => change({ text: e.target.value })}
                        />
                        <div className="row">
                          <small>
                            {b.hidden
                              ? "กล่องนี้ถูกซ่อน"
                              : b.font
                                ? "ลายมือแนะนำ · " + b.font
                                : unique(b.text).some((g) => !bank[g]?.length)
                                  ? "ใช้ Mali แทนตัวที่ยังไม่ได้สอน"
                                  : "ใช้ลายมือของคุณ"}
                          </small>
                          <small>{b.text.length} / 5000</small>
                        </div>
                        {!p.asset && b.text && (
                          <button className="link" onClick={paginate}>
                            แบ่งข้อความล้นเป็นหน้าใหม่
                          </button>
                        )}
                      </>
                    ) : (
                      <button className="wide active" onClick={() => add()}>
                        <Plus />
                        เพิ่มกล่องข้อความ
                      </button>
                    )}
                    <hr />
                    <div className="row">
                      <b>ลายมือ</b>
                      <button
                        className="link"
                        onClick={() => open("โปรไฟล์ลายมือ")}
                      >
                        จัดการ
                      </button>
                    </div>
                    {b && (
                      <div
                        className="styles"
                        role="group"
                        aria-label="ลายมือสำหรับกล่องนี้"
                      >
                        <button
                          className="personal"
                          aria-pressed={!b.font}
                          onClick={() => change({ font: undefined })}
                        >
                          <PenLine />
                          ใช้ลายมือของฉัน{!b.font && <Check />}
                        </button>
                        <small>ลายมือแนะนำ · {recommended.length} แบบ</small>
                        <div className="typefaces">
                          {recommended.map((font) => (
                            <button
                              key={font}
                              aria-label={font}
                              aria-pressed={b.font === font}
                              onClick={() => change({ font })}
                            >
                              {hands.some((name) => name === font) ? (
                                <InkSample font={font} />
                              ) : (
                                <span style={{ fontFamily: font }}>วันดี ๆ</span>
                              )}
                              <small>
                                {font}
                                {b.font === font && <Check />}
                              </small>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {!b?.font && (
                      <>
                        <select
                          aria-label="โปรไฟล์ลายมือ"
                          value={person.id}
                          onChange={(e) => edit({ profile: e.target.value })}
                        >
                          {profiles.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.title}
                            </option>
                          ))}
                        </select>
                        <button
                          className="wide active"
                          onClick={() => open("ฝึกลายมือ")}
                        >
                          <PenLine />
                          สอนลายมือ
                          <span>
                            {chars.length - missing.length}/{chars.length} กลุ่ม
                          </span>
                        </button>
                      </>
                    )}
                    {b && (
                      <>
                        <hr />
                        <div className="row">
                          <b>ปากกา</b>
                          <select
                            aria-label="ประเภทปากกา"
                            value={b.tool}
                            onChange={(e) => change({ tool: e.target.value })}
                          >
                            {["ลูกลื่น", "เจล", "ดินสอ", "หมึกซึม"].map((t) => (
                              <option key={t}>{t}</option>
                            ))}
                          </select>
                        </div>
                        <div className="swatches">
                          {[
                            "#284ca5",
                            "#20242a",
                            "#b23938",
                            "#266151",
                            "#765495",
                          ].map((color, i) => (
                            <button
                              aria-label={
                                ["น้ำเงิน", "ดำ", "แดง", "เขียว", "ม่วง"][i]
                              }
                              key={color}
                              style={{ background: color }}
                              className={b.ink === color ? "chosen" : ""}
                              onClick={() => change({ ink: color })}
                            />
                          ))}
                          <input
                            aria-label="สีอื่น"
                            type="color"
                            value={b.ink}
                            onChange={(e) => change({ ink: e.target.value })}
                          />
                        </div>
                        {range("ขนาด", b.fs, 10, 76, (fs) => change({ fs }))}
                        {range("ระยะบรรทัด", b.step, 12, 150, (step) =>
                          change({ step }),
                        )}
                        {range(
                          "ความพลิ้ว",
                          b.flow,
                          0,
                          100,
                          (flow) => change({ flow }),
                          "%",
                        )}
                        <details>
                          <summary>ปรับลายเส้น</summary>
                          {range("น้ำหนัก", b.weight, 3, 16, (weight) =>
                            change({ weight }),
                          )}
                          {range(
                            "ความทึบ",
                            b.alpha,
                            10,
                            100,
                            (alpha) => change({ alpha }),
                            "%",
                          )}
                          {range("ช่องไฟ", b.tracking, -3, 20, (tracking) =>
                            change({ tracking }),
                          )}
                          {range("เอียง", b.slant, -30, 30, (slant) =>
                            change({ slant }),
                          )}
                          <label>
                            <input
                              type="checkbox"
                              checked={b.ml}
                              onChange={() => change({ ml: !b.ml })}
                            />{" "}
                            เรียนรู้รูปทรงด้วย PCA
                          </label>
                          <label>
                            <input
                              type="checkbox"
                              checked={b.pressure}
                              onChange={() => change({ pressure: !b.pressure })}
                            />{" "}
                            ใช้แรงกดที่บันทึกไว้
                          </label>
                        </details>
                        <details>
                          <summary>ตำแหน่งและขนาดกล่อง</summary>
                          {range("แนวนอน", Math.round(b.x), 0, p.w, (x) =>
                            change({ x }),
                          )}
                          {range("แนวตั้ง", Math.round(b.y), 0, p.h, (y) =>
                            change({ y }),
                          )}
                          {range(
                            "กว้าง",
                            Math.round(b.width),
                            45,
                            p.w,
                            (width) => change({ width }),
                          )}
                          {range(
                            "หมุน",
                            b.angle,
                            -180,
                            180,
                            (angle) => change({ angle }),
                            "°",
                          )}
                        </details>
                      </>
                    )}
                  </>
                )}
                {tab === 1 && (
                  <>
                    <button
                      className="wide active"
                      onClick={() => appendInput.current?.click()}
                    >
                      <FilePlus2 />
                      แทรกรูปหรือ PDF ต่อจากหน้านี้
                    </button>
                    <hr />
                    <p>เลือกได้หลายไฟล์ ระบบจะเรียงหน้าตามลำดับไฟล์ที่ได้รับ</p>
                    <b>พื้นหลังหน้า {page + 1}</b>
                    <button
                      className="wide active"
                      onClick={() => source.current?.click()}
                    >
                      <FileUp />
                      เปิดภาพหรือ PDF เป็นสมุดใหม่
                    </button>
                    <div className="templates">
                      {templates.map((t) => (
                        <button
                          key={t}
                          className={t === p.template ? "active" : ""}
                          onClick={() =>
                            pagePatch({
                              template: t,
                              asset: undefined,
                              rotation: 0,
                              w: 794,
                              h: 1123,
                              pts: [595.28, 841.89],
                            })
                          }
                        >
                          <span data-paper={t} />
                          {t}
                        </button>
                      ))}
                    </div>
                    <button
                      className="wide"
                      onClick={() =>
                        pagePatch({
                          rotation: (p.rotation + 90) % 360,
                          w: p.h,
                          h: p.w,
                          pts: [p.pts[1], p.pts[0]],
                        })
                      }
                    >
                      <RotateCw />
                      หมุนพื้นหลัง 90°
                    </button>
                    <hr />
                    <b>จัดกล่องที่เลือก</b>
                    <p>
                      ตรวจจากเส้นแนวนอนและแถวที่มีหมึกน้อย
                      อาจคลาดเคลื่อนหากเอกสารมีภาพหรือเงา
                    </p>
                    <button
                      className="wide"
                      disabled={!b || !!b.photo}
                      onClick={() => arrange()}
                    >
                      <ScanLine />
                      วางตามบรรทัด
                    </button>
                    <button
                      className="wide"
                      disabled={!b || !!b.photo}
                      onClick={() => arrange(true)}
                    >
                      ย้ายไปพื้นที่ว่าง
                    </button>
                    <label>
                      <input
                        type="checkbox"
                        checked={guides}
                        onChange={() => set({ guides: !guides })}
                      />{" "}
                      ดูดเข้าหาแนวเมื่อเลื่อนกล่อง
                    </label>
                    <hr />
                    <div className="strip">
                      {d.pages.map((_, i) => (
                        <button
                          className={page === i ? "active" : ""}
                          key={i}
                          onClick={() => navigate(i)}
                        >
                          {i + 1}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {tab === 2 && (
                  <>
                    <div className="row">
                      <b>ชั้นบนสุดอยู่ด้านบน</b>
                      {icon("เพิ่มกล่อง", () => add(), <Plus />)}
                    </div>
                    {p.boxes
                      .map((v, i) => (
                        <div
                          className={"row layer " + (idx === i ? "active" : "")}
                          key={v.id}
                        >
                          <button
                            className="truncate"
                            onClick={() => choose(i)}
                          >
                            {i + 1} ·{" "}
                            {v.photo
                              ? "รูป · " + v.photo.name
                              : v.text || "กล่องว่าง"}
                          </button>
                          {icon(
                            "ซ่อนหรือแสดง",
                            () => patch(v.id, { hidden: !v.hidden }),
                            v.hidden ? <EyeOff /> : <Eye />,
                          )}
                          {icon(
                            "ลบชั้น " + (i + 1),
                            () => removeLayer(i),
                            <Trash2 />,
                          )}
                        </div>
                      ))
                      .reverse()}
                    <div className="strip">
                      <button
                        disabled={!b || idx === p.boxes.length - 1}
                        onClick={() => move(1)}
                      >
                        <ArrowUp />
                        ขึ้น
                      </button>
                      <button disabled={idx <= 0} onClick={() => move(-1)}>
                        <ArrowDown />
                        ลง
                      </button>
                      <button disabled={!b} onClick={() => focusBox(idx)}>
                        <SquarePen />
                        แก้ไข
                      </button>
                    </div>
                  </>
                )}
              </div>
            </aside>
          </div>
        </>
      )}
      <input
        hidden
        type="file"
        multiple
        ref={source}
        accept="application/pdf,image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          batch(files, true);
        }}
      />
      <input
        hidden
        type="file"
        ref={restore}
        accept=".json"
        onChange={(e) => {
          let f = e.target.files?.[0];
          e.target.value = "";
          if (f)
            f.text()
              .then((data) => newPerson(validate(JSON.parse(data))))
              .catch(() => alert("อ่านไฟล์ลายมือไม่ได้"));
        }}
      />
      <input
        hidden
        type="file"
        multiple
        ref={photoInput}
        aria-label="เลือกรูปแทรก"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          place(files);
        }}
      />
      <input
        hidden
        type="file"
        multiple
        ref={appendInput}
        aria-label="เลือกไฟล์แทรกหน้า"
        accept="application/pdf,image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          batch(files, false);
        }}
      />
      <dialog ref={dialog} onCancel={() => open("")}>
        <div className="row dialogTitle">
          <h2>{panel}</h2>
          {icon("ปิด", () => open(""), <X />)}
        </div>
        {panel === "ฝึกลายมือ" && (
          <Training
            profile={person}
            text={content}
            update={(bank) => updateProfile({ ...person, bank })}
            finish={() => open("")}
          />
        )}
        {panel === "โปรไฟล์ลายมือ" && (
          <>
            <p>
              ใช้ร่วมกันได้ทุกสมุดในเบราว์เซอร์นี้ การแก้ลายมือมีผลกับทุกสมุดที่เลือกโปรไฟล์เดียวกัน
            </p>
            {profiles.map((q) => (
              <div key={q.id} className="row entry">
                <button
                  className={q === person ? "active" : ""}
                  onClick={() => edit({ profile: q.id })}
                >
                  {q.title}
                </button>
                <small>
                  {Object.values(q.bank).filter((v) => v.length).length} กลุ่ม
                </small>
                {icon(
                  "เปลี่ยนชื่อ",
                  () => {
                    let name = prompt("เปลี่ยนชื่อ", q.title)?.trim();
                    if (name) updateProfile({ ...q, title: name });
                  },
                  <PenLine />,
                )}
              </div>
            ))}
            <button className="wide active" onClick={() => newPerson()}>
              ＋ สร้างโปรไฟล์
            </button>
            <button className="wide" onClick={() => open("ฝึกลายมือ")}>
              ฝึกลายมือ
            </button>
            <p>
              นำเข้าเฉพาะลายมือของคุณหรือที่ได้รับอนุญาต ไฟล์สำรอง JSON เก็บเส้นปากกาสำหรับใช้ในหมึก
            </p>
            <button className="wide" onClick={() => restore.current?.click()}>
              นำเข้าลายมือจาก JSON
            </button>
            <button
              className="wide"
              onClick={() =>
                download(
                  new Blob([JSON.stringify(bank)], {
                    type: "application/json",
                  }),
                  "muek.json",
                )
              }
            >
              สำรองลายมือที่เลือก
            </button>
          </>
        )}
        {panel === "ส่งออก" && (
          <>
            <p>ส่งออกเฉพาะชั้นงานที่เปิดให้เห็น PDF จะรวมข้อความและพื้นหลังเป็นภาพ</p>
            <a href="/font-licenses.html" target="_blank" rel="noopener" style={{ color: "#2546a0", textDecoration: "underline" }}>
              สิทธิ์การใช้ฟอนต์ในเอกสาร
            </a>
            {!!fallback.length && (
              <p>
                มี {fallback.length} กลุ่มที่ใช้ฟอนต์สำรอง เช่น{" "}
                {fallback.slice(0, 7).join(" · ")}
              </p>
            )}
            <button className="wide primary" onClick={() => exportDoc(true)}>
              PDF · ทั้งหมด {d.pages.length} หน้า
            </button>
            <button className="wide" onClick={() => exportDoc(false)}>
              PNG · หน้า {page + 1}
            </button>
          </>
        )}
        {panel === "บัญชี" && <Account />}
        {panel === "สมุดใหม่" && (
          <>
            <input
              type="text"
              placeholder="ชื่อสมุด"
              value={title}
              onChange={(e) => rename(e.target.value)}
            />
            <div className="templates">
              {templates.map((t) => (
                <button
                  key={t}
                  className={style === t ? "active" : ""}
                  onClick={() => pick(t)}
                >
                  <span data-paper={t} />
                  {t}
                </button>
              ))}
            </div>
            <button
              className="primary wide"
              onClick={() => {
                switchTo({
                  ...project(title.trim() || "สมุดใหม่", person.id, [
                    sheet(style),
                  ]),
                  folder,
                });
                focusBox(0);
              }}
            >
              สร้างสมุด
            </button>
          </>
        )}
        {panel === "ตั้งค่า" && (
          <>
            <Account />
            <button className="wide" onClick={() => open("โปรไฟล์ลายมือ")}>
              จัดการและสำรองลายมือ
            </button>
            <label>
              <input
                type="checkbox"
                checked={guides}
                onChange={() => set({ guides: !guides })}
              />{" "}
              ดูดเข้าหาแนว
            </label>
            <a href="/muek-source.zip" download className="link">
              ดาวน์โหลดซอร์สโค้ด (.zip)
            </a>
            <p>
              เอกสารและลายมือเก็บใน IndexedDB บนเบราว์เซอร์นี้
              การล้างข้อมูลเว็บหรือปิดโหมดส่วนตัวอาจลบงาน
              ควรสำรองลายมือและส่งออกงานก่อนย้ายเครื่อง
            </p>
            <p>
              ลากกรอบเพื่อย้าย ดึงจุดด้านข้างเพื่อปรับความกว้าง หรือใช้ลูกศรเพื่อขยับทีละหน่วย กด
              Shift ร่วมด้วยเพื่อขยับทีละ 10 หน่วย
            </p>
          </>
        )}
      </dialog>
      {err && (
        <button role="alert" className="error" onClick={() => warn("")}>
          {err} ×
        </button>
      )}
      {deleted && !panel && !busy && (
        <div className="removed" role="status">
          {deleted.label}
          <button onClick={() => undo()}>
            <Undo2 />
            กู้คืน
          </button>
        </div>
      )}
      {busy && (
        <div className="wait" role="status">
          {busy}
        </div>
      )}
    </main>
  );
}
