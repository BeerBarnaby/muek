import { Stage, Layer, Image as KImage, Transformer, Line } from "react-konva";
import { useEffect, useRef, useState, useMemo, useLayoutEffect } from "react";
import { raster, type Bank, type Box } from "../handwriting-engine";
import { background, clipped, snap, type Sheet } from "../document-editor";
type Back = Awaited<ReturnType<typeof background>>;
type Props = {
  p: Sheet;
  bank: Bank;
  idx: number;
  choose: (n: number) => void;
  patch: (id: string, u: Partial<Box>) => void;
  zoom: number;
  guides: boolean;
  pan: boolean;
  got: (b: Back) => void;
};
function LayerImage({
  photo,
  ...props
}: React.ComponentProps<typeof KImage> & { photo?: Box["photo"] }) {
  const [picture, display] = useState<HTMLImageElement>();
  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo.data);
    const img = new Image();
    img.onload = () => display(img);
    img.src = url;
    return () => {
      img.onload = null;
      URL.revokeObjectURL(url);
    };
  }, [photo]);
  return <KImage {...props} image={photo ? picture : props.image} />;
}
export function Paper({
  p,
  bank,
  idx,
  choose,
  patch,
  zoom,
  guides,
  pan,
  got,
}: Props) {
  const [bg, setBg] = useState<Back>(),
    [width, resize] = useState(600),
    [error, setError] = useState(""),
    [line, show] = useState<number | null>(null);
  const wrapper = useRef<HTMLDivElement>(null),
    tr = useRef<any>(null),
    stage = useRef<any>(null),
    start = useRef<number[]>([]);
  const name = [p.template, p.asset, p.rotation, p.w, p.h].join("-");
  useEffect(() => {
    let ok = true;
    setError("");
    setBg(undefined);
    background(p)
      .then((a) => {
        if (ok) {
          setBg(a);
          got(a);
        }
      })
      .catch((e) => {
        if (ok) setError(e.message);
      });
    return () => {
      ok = false;
    };
  }, [name]);
  useLayoutEffect(() => {
    let observer = new ResizeObserver((entries) =>
      resize(entries[0].contentRect.width),
    );
    observer.observe(wrapper.current!);
    return () => observer.disconnect();
  }, []);
  const scale = Math.max(
    0.08,
    Math.min((width - (width < 500 ? 26 : 90)) / p.w, 1.05) * zoom,
  );
  const images = useMemo(
    () =>
      p.boxes.map((b) =>
        b.photo
          ? { canvas: undefined, h: b.width * b.photo.ratio, tooWide: false }
          : raster(b, bank),
      ),
    [p.boxes, bank],
  );
  useLayoutEffect(() => {
    let t = tr.current;
    if (!t) return;
    let target = stage.current.findOne(".selected");
    t.nodes(target && !pan ? [target] : []);
    t.getLayer().batchDraw();
  }, [idx, p, scale, pan, images, bg]);
  const bad = p.boxes.some(
    (b, i) =>
      !b.hidden &&
      (b.text || b.photo) &&
      (images[i].tooWide || clipped(p, b, images[i].h)),
  );
  return (
    <div
      ref={wrapper}
      className={"paperArea" + (pan ? " pan" : "")}
      onPointerDown={(e) => {
        if (!pan) return;
        let el = e.currentTarget;
        el.setPointerCapture(e.pointerId);
        start.current = [e.clientX + el.scrollLeft, e.clientY + el.scrollTop];
      }}
      onPointerMove={(e) => {
        if (pan && e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.scrollTo(
            start.current[0] - e.clientX,
            start.current[1] - e.clientY,
          );
        }
      }}
    >
      {error && <div role="alert">{error}</div>}
      {bad && <div className="warning">มีชิ้นงานล้นหน้า ลองย้ายหรือย่อขนาด</div>}
      <div
        className="sheet"
        style={{
          width: p.w * scale,
          height: p.h * scale,
          pointerEvents: pan ? "none" : "auto",
        }}
      >
        <Stage
          ref={stage}
          width={p.w * scale}
          height={p.h * scale}
          scaleX={scale}
          scaleY={scale}
          onPointerDown={(e) => {
            if (e.target === stage.current) choose(-1);
          }}
        >
          <Layer>
            {bg && (
              <KImage listening={false} image={bg.a} width={p.w} height={p.h} />
            )}
            {p.boxes.map((b, i) =>
              b.hidden ? null : (
                <LayerImage
                  photo={b.photo}
                  key={b.id}
                  name={i === idx ? "selected" : ""}
                  image={images[i].canvas}
                  width={b.width}
                  height={images[i].h}
                  x={b.x}
                  y={b.y}
                  rotation={b.angle}
                  opacity={b.alpha / 100}
                  draggable
                  onPointerDown={() => choose(i)}
                  onDragMove={(e) => {
                    if (b.photo || !guides || !bg || b.angle) return;
                    const node = e.target,
                      baseline = node.y() + b.fs * 1.15,
                      y = snap(baseline, bg.lines, 7 / scale);
                    node.y(y - b.fs * 1.15);
                    node.x(
                      snap(
                        node.x(),
                        [
                          0,
                          72,
                          92,
                          (p.w - b.width) / 2,
                          ...p.boxes.filter((v) => v !== b).map((v) => v.x),
                        ],
                        6 / scale,
                      ),
                    );
                    show(y !== baseline ? y : null);
                  }}
                  onDragEnd={(e) => {
                    show(null);
                    patch(b.id, { x: e.target.x(), y: e.target.y() });
                  }}
                  onTransformEnd={(e) => {
                    let n = e.target;
                    let u = {
                      x: n.x(),
                      y: n.y(),
                      width: b.photo
                        ? Math.min(
                            p.w,
                            p.h / b.photo.ratio,
                            Math.max(12, b.width * n.scaleX()),
                          )
                        : Math.min(p.w, Math.max(45, b.width * n.scaleX())),
                      angle: Math.round(n.rotation()),
                    };
                    n.scale({ x: 1, y: 1 });
                    patch(b.id, u);
                  }}
                />
              ),
            )}
            {line !== null && (
              <Line
                points={[0, line, p.w, line]}
                stroke="#168989"
                strokeWidth={1 / scale}
                listening={false}
              />
            )}
            <Transformer
              ref={tr}
              enabledAnchors={
                p.boxes[idx]?.photo
                  ? ["top-left", "top-right", "bottom-left", "bottom-right"]
                  : ["middle-left", "middle-right"]
              }
              keepRatio={!!p.boxes[idx]?.photo}
              flipEnabled={false}
              rotateAnchorOffset={24}
              anchorSize={11}
              anchorCornerRadius={6}
              anchorStroke="#2546a0"
              borderStroke="#4764bc"
              borderDash={[5, 4]}
              rotationSnaps={[-90, 0, 90, 180]}
            />
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
