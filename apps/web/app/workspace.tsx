"use client";
import { useEffect, useRef, useState } from "react";
import {
  Plus,
  Search,
  FolderPlus,
  Ellipsis,
  Upload,
  Settings,
  Check,
  ChevronRight,
  X,
  Trash2,
  ArrowDownAZ,
  Clock3,
  FileImage,
} from "lucide-react";
import {
  db,
  flatten,
  uid,
  type Project,
  type Profile,
  type Folder,
} from "../../../packages/document-editor";

const colors = [
  "#5284df",
  "#2aa693",
  "#f1ad35",
  "#e87766",
  "#aa7ed9",
  "#dd729c",
  "#678497",
];
const colorNames = ["น้ำเงิน", "เขียว", "เหลือง", "ส้ม", "ม่วง", "ชมพู", "เทา"];
// Render only visible covers, one page at a time to limit canvas memory on phones.
let queue = Promise.resolve();
function Cover({ book, profile }: { book: Project; profile?: Profile }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    const canvas = ref.current!;
    let active = true;
    fail(false);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        queue = queue
          .then(async () => {
            if (!active) return;
            const page = await flatten(
              book.pages[0],
              profile?.bank || {},
              true,
            );
            try {
              if (!active) return;
              canvas.width = 400;
              canvas.height = Math.round((400 * page.height) / page.width);
              canvas
                .getContext("2d")!
                .drawImage(page, 0, 0, canvas.width, canvas.height);
            } finally {
              page.width = page.height = 1;
            }
          })
          .catch(() => {
            if (active) fail(true);
          });
      },
      { rootMargin: "180px" },
    );
    observer.observe(canvas);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [book, profile]);
  return (
    <span className="bookPaper">
      <canvas ref={ref} aria-label="ตัวอย่างหน้าแรก" />
      {failed && <small>ไม่มีภาพตัวอย่าง</small>}
    </span>
  );
}
type Props = {
  books: Project[];
  profiles: Profile[];
  folder: string;
  select: (id: string) => void;
  openBook: (book: Project) => void;
  newBook: () => void;
  upload: () => void;
  settings: () => void;
  refresh: () => Promise<void>;
};
type Entry = {
  kind: "folder" | "book";
  id: string;
  name: string;
  color: string;
  parent: string;
};
export default function Workspace({
  books,
  profiles,
  folder,
  select,
  openBook,
  newBook,
  upload,
  settings,
  refresh,
}: Props) {
  const [dirs, setDirs] = useState<Folder[]>([]),
    [query, search] = useState(""),
    [az, sort] = useState(false),
    [draft, edit] = useState<Entry>(),
    [error, report] = useState(""),
    [pending, lock] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const current = dirs.find((v) => v.id === folder);
  async function reload() {
    setDirs(await db.folders.toArray());
  }
  useEffect(() => {
    reload().catch(() => report("เปิดโฟลเดอร์ไม่ได้"));
  }, []);
  useEffect(() => {
    if (draft && !modal.current?.open) modal.current?.showModal();
    else if (!draft) modal.current?.close();
  }, [draft]);
  function enter(id: string) {
    select(id);
    search("");
  }
  function manage(entry: Entry) {
    report("");
    edit(entry);
  }
  async function commit(remove = false) {
    if (!draft || pending) return;
    const { kind, id, color, parent } = draft,
      name = draft.name.trim();
    if (!remove && !name) return report("กรุณาใส่ชื่อ");
    if (
      remove &&
      !confirm(
        kind === "folder"
          ? "ลบโฟลเดอร์นี้? สมุดทั้งหมดจะยังอยู่ในหน้ารวม"
          : "ลบสมุดนี้และรูปในสมุดอย่างถาวร?",
      )
    )
      return;
    lock(true);
    report("");
    try {
      await db.transaction(
        "rw",
        db.projects,
        db.folders,
        db.images,
        async () => {
          if (kind === "folder") {
            if (remove) {
              await db.projects
                .where("folder")
                .equals(id)
                .modify({ folder: "" });
              await db.folders.delete(id);
            } else await db.folders.put({ id: id || uid(), name, color });
          } else if (remove) {
            const book = await db.projects.get(id);
            if (book)
              await db.images.bulkDelete(
                book.pages.flatMap((p) => (p.asset ? [p.asset] : [])),
              );
            await db.projects.delete(id);
          } else
            await db.projects.update(id, {
              title: name,
              folder: parent,
              color,
              updated: Date.now(),
            });
        },
      );
      await Promise.all([reload(), refresh()]);
      if (remove && kind === "folder" && id === folder) enter("");
      if (kind === "book" && folder && parent !== folder && !remove)
        enter(parent);
      edit(undefined);
    } catch {
      report("บันทึกไม่ได้ ลองตรวจสอบพื้นที่ว่างแล้วทำอีกครั้ง");
    } finally {
      lock(false);
    }
  }
  const match = (s: string) =>
    s.toLowerCase().includes(query.trim().toLowerCase());
  const shown = books.filter(
    (q) => (!folder || q.folder === folder) && match(q.title || "ไม่มีชื่อ"),
  );
  if (az) shown.sort((a, b) => a.title.localeCompare(b.title, "th"));
  function folderForm(dir?: Folder) {
    manage({
      kind: "folder",
      id: dir?.id || "",
      name: dir?.name || "",
      color: dir?.color || colors[dirs.length % colors.length],
      parent: "",
    });
  }
  return (
    <div className="workspace">
      <div className="shelfBar">
        <div className="shelfInner">
          <button className="muekMark" onClick={() => enter("")}>
            <svg
              viewBox="0 0 48 38"
              width="42"
              height="34"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.4"
              strokeLinecap="round"
            >
              <path d="M3 28Q28 -9 21 10T14 28Q39 -4 31 15T28 28Q38 18 39 24T46 25" />
            </svg>
            หมึก
          </button>
          <label className="shelfSearch">
            <Search />
            <input
              type="search"
              aria-label="ค้นหาสมุด"
              placeholder={folder ? "ค้นหาในโฟลเดอร์" : "ค้นหาสมุดหรือโฟลเดอร์"}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <button className="icon" aria-label="ตั้งค่าบัญชี" onClick={settings}>
            <Settings />
          </button>
        </div>
      </div>
      <div className="shelfInner shelfContent">
        <div className="shelfHeading">
          <div className="shelfTitle">
            {folder && (
              <>
                <button onClick={() => enter("")}>สมุดของฉัน</button>
                <ChevronRight />
              </>
            )}
            <h1>{folder ? current?.name : "สมุดของฉัน"}</h1>
            {current && (
              <button
                className="icon"
                aria-label="แก้ไขโฟลเดอร์"
                onClick={() => folderForm(current)}
              >
                <Ellipsis />
              </button>
            )}
          </div>
          <div className="actions">
            <button onClick={upload}>
              <Upload />
              นำเข้าไฟล์
            </button>
            <button className="primary" onClick={newBook}>
              <Plus />
              สมุดใหม่
            </button>
          </div>
        </div>
        {!folder && (
          <>
            <div className="shelfRow">
              <h2>โฟลเดอร์</h2>
              <button onClick={() => folderForm()}>
                <FolderPlus />
                สร้างโฟลเดอร์
              </button>
            </div>
            <div className="folderGrid">
              {dirs
                .filter((dir) => match(dir.name))
                .map((dir) => (
                  <div className="folderTile" key={dir.id}>
                    <button
                      className="folderOpen"
                      onClick={() => enter(dir.id)}
                    >
                      <span
                        className="tabFolder"
                        style={{ color: dir.color }}
                      />
                      <span>
                        <b>{dir.name}</b>
                        <small>
                          {books.filter((q) => q.folder === dir.id).length} เล่ม
                        </small>
                      </span>
                    </button>
                    <button
                      className="icon"
                      aria-label={"จัดการโฟลเดอร์ " + dir.name}
                      onClick={() => folderForm(dir)}
                    >
                      <Ellipsis />
                    </button>
                  </div>
                ))}
              {!dirs.length && (
                <button className="firstFolder" onClick={() => folderForm()}>
                  <span className="tabFolder" style={{ color: colors[0] }} />
                  <span>
                    จัดสมุดเป็นหมวดหมู่<small>ตั้งชื่อและเลือกสีโฟลเดอร์ได้</small>
                  </span>
                  <Plus />
                </button>
              )}
            </div>
          </>
        )}
        <div className="shelfRow">
          <h2>
            {query ? "ผลการค้นหา" : folder ? "สมุดในโฟลเดอร์" : "สมุดทั้งหมด"}{" "}
            <small>{shown.length}</small>
          </h2>
          <button onClick={() => sort(!az)}>
            {az ? <ArrowDownAZ /> : <Clock3 />}
            {az ? "ชื่อ ก–ฮ" : "แก้ไขล่าสุด"}
          </button>
        </div>
        <div className="bookGrid">
          {!query && (
            <button className="blankBook" onClick={newBook}>
              <span>
                <Plus />
              </span>
              สร้างสมุดใหม่
            </button>
          )}
          {shown.map((q) => {
            const dir = dirs.find((v) => v.id === q.folder),
              title = q.title || "ไม่มีชื่อ";
            const color = q.color || dir?.color || colors[0];
            return (
              <div className="bookCard" key={q.id}>
                <button
                  className="coverButton"
                  aria-label={"เปิด " + title}
                  onClick={() => openBook(q)}
                >
                  <span
                    className="coverScene"
                    style={{ background: color + "18" }}
                  >
                    <Cover
                      book={q}
                      profile={profiles.find((v) => v.id === q.profile)}
                    />
                    <i style={{ background: color }} />
                    <small>{q.pages.length} หน้า</small>
                  </span>
                  <b>{title}</b>
                  <small>
                    {dir ? dir.name + " · " : ""}
                    {new Date(q.updated).toLocaleDateString("th-TH", {
                      day: "numeric",
                      month: "short",
                      year: "2-digit",
                    })}
                  </small>
                </button>
                <button
                  className="icon bookMenu"
                  aria-label={"จัดการสมุด " + title}
                  onClick={() =>
                    manage({
                      kind: "book",
                      name: title,
                      id: q.id,
                      color: q.color || "",
                      parent: q.folder || "",
                    })
                  }
                >
                  <Ellipsis />
                </button>
              </div>
            );
          })}
        </div>
        {!shown.length && query && <p>ไม่พบสมุดที่ตรงกับคำค้น</p>}
        <p className="shelfNote">
          <FileImage />
          เลือกรูปหรือ PDF หลายไฟล์เพื่อต่อหน้าในสมุดเดียวกัน
        </p>
        <small>เก็บสมุดและโฟลเดอร์ไว้ในเบราว์เซอร์นี้</small>
        {error && !draft && <p role="alert">{error}</p>}
      </div>
      <dialog ref={modal} onCancel={() => edit(undefined)}>
        {draft && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              commit();
            }}
          >
            <div className="row dialogTitle">
              <h2>
                {draft.kind === "book"
                  ? "จัดการสมุด"
                  : draft.id
                    ? "แก้ไขโฟลเดอร์"
                    : "สร้างโฟลเดอร์"}
              </h2>
              <button
                type="button"
                className="icon"
                aria-label="ปิด"
                onClick={() => edit(undefined)}
              >
                <X />
              </button>
            </div>
            <label>
              ชื่อ{draft.kind === "book" ? "สมุด" : "โฟลเดอร์"}
              <input
                autoFocus
                required
                type="text"
                maxLength={100}
                value={draft.name}
                onChange={(e) => edit({ ...draft, name: e.target.value })}
              />
            </label>
            {draft.kind === "book" && (
              <label>
                ย้ายไปที่
                <select
                  value={draft.parent}
                  onChange={(e) => edit({ ...draft, parent: e.target.value })}
                >
                  <option value="">นอกโฟลเดอร์</option>
                  {dirs.map((dir) => (
                    <option key={dir.id} value={dir.id}>
                      {dir.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p>{draft.kind === "book" ? "สีสันสมุด" : "สีโฟลเดอร์"}</p>
            <div className="shelfColors">
              {colors.map((color, i) => (
                <button
                  type="button"
                  key={color}
                  aria-label={colorNames[i]}
                  aria-pressed={color === draft.color}
                  style={{ background: color }}
                  onClick={() => edit({ ...draft, color })}
                >
                  {color === draft.color && <Check />}
                </button>
              ))}
            </div>
            {draft.kind === "book" && (
              <button
                type="button"
                aria-pressed={!draft.color}
                onClick={() => edit({ ...draft, color: "" })}
              >
                {!draft.color && <Check />}ใช้สีตามโฟลเดอร์
              </button>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="row shelfEnd">
              {draft.id ? (
                <button
                  type="button"
                  className="deleteItem"
                  disabled={pending}
                  onClick={() => commit(true)}
                >
                  <Trash2 />
                  ลบ{draft.kind === "book" ? "สมุด" : "โฟลเดอร์"}
                </button>
              ) : (
                <span />
              )}
              <button className="primary" disabled={pending}>
                บันทึก
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
