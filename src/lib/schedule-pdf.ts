import "server-only";
import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, setCharacterSpacing, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatRange, latestEstimate, marketEstimate, estimatedTotal, WATCH_SELECT } from "@/lib/collection";
import { formatDate } from "@/lib/format";
import { TIER_LABEL, twelveNumber, type Profile, type WatchWithDetails } from "@/lib/types";

// The Collection Schedule: a private-bank style PDF listing each piece with its photo, details,
// documents on file and the Bureau Twelve Market Estimate. Clients download their own (no serials:
// those are Andy's private record); Andy can download a client's copy with serial numbers added.

const ASSETS = path.join(process.cwd(), "src/assets");
const INK = rgb(0x14 / 255, 0x14 / 255, 0x12 / 255);
const SOFT = rgb(0x5a / 255, 0x56 / 255, 0x50 / 255);
const BRASS = rgb(0xa9 / 255, 0x8e / 255, 0x70 / 255);
const BRASS_DARK = rgb(0x7a / 255, 0x5d / 255, 0x42 / 255);
const CREAM = rgb(0xf7 / 255, 0xf1 / 255, 0xe5 / 255);
const GREEN = rgb(0x12 / 255, 0x32 / 255, 0x2a / 255);

// US Letter, in points.
const W = 612;
const H = 792;
const M = 54; // margin
const PHOTO_W = 96;
const PHOTO_H = 120; // 4:5, like WatchFrame

type Fonts = { serif: PDFFont; italic: PDFFont; sans: PDFFont; medium: PDFFont };

/** Load the client's (or, for Andy, any client's) watches as the signed-in user: RLS decides. */
export async function buildSchedule(supabase: SupabaseClient, client: Profile, opts: { withSerials: boolean }) {
  const { data } = await supabase.from("watches").select(WATCH_SELECT).eq("client_id", client.id).order("created_at", { ascending: true });
  const watches = (data ?? []) as WatchWithDetails[];

  let serials = new Map<string, string>();
  if (opts.withSerials && watches.length) {
    const { data: priv } = await supabase.from("watch_private").select("watch_id, serial").in("watch_id", watches.map((w) => w.id));
    serials = new Map((priv ?? []).filter((p) => p.serial).map((p) => [p.watch_id as string, p.serial as string]));
  }

  // First photo per watch (Andy's crop applied), as JPEG bytes.
  const photos = new Map<string, Uint8Array>();
  await Promise.all(
    watches.map(async (w) => {
      const f = w.watch_files.find((x) => x.kind === "photo");
      if (!f) return;
      const { data: blob } = await supabase.storage.from("watch-files").download(f.storage_path);
      if (!blob) return;
      try {
        photos.set(w.id, await cropToFrame(Buffer.from(await blob.arrayBuffer()), f.focus_x ?? 50, f.focus_y ?? 50, Number(f.zoom ?? 1)));
      } catch {
        // Unreadable image (e.g. an unusual format): the dial placeholder is drawn instead.
      }
    }),
  );

  return render(client, watches, photos, serials, opts.withSerials);
}

/** Crop to 4:5 around Andy's focus point and zoom, as WatchFrame does on screen. */
async function cropToFrame(input: Buffer, fx: number, fy: number, zoom: number) {
  const img = sharp(input, { failOn: "none" }).rotate();
  const meta = await img.metadata();
  const iw = meta.autoOrient?.width ?? meta.width ?? 0;
  const ih = meta.autoOrient?.height ?? meta.height ?? 0;
  if (!iw || !ih) throw new Error("no size");
  // Largest 4:5 window, shrunk by zoom.
  let cw = Math.min(iw, (ih * 4) / 5);
  let ch = (cw * 5) / 4;
  const z = Math.min(Math.max(zoom || 1, 1), 3);
  cw /= z;
  ch /= z;
  const left = Math.round(Math.min(Math.max((fx / 100) * iw - cw / 2, 0), iw - cw));
  const top = Math.round(Math.min(Math.max((fy / 100) * ih - ch / 2, 0), ih - ch));
  return new Uint8Array(
    await sharp(await img.toBuffer(), { failOn: "none" })
      .extract({ left, top, width: Math.round(cw), height: Math.round(ch) })
      .resize(480, 600, { fit: "cover" })
      .flatten({ background: "#f7f1e5" })
      .jpeg({ quality: 82 })
      .toBuffer(),
  );
}

async function render(
  client: Profile,
  watches: WatchWithDetails[],
  photos: Map<string, Uint8Array>,
  serials: Map<string, string>,
  withSerials: boolean,
) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = (f: string) => readFile(path.join(ASSETS, "fonts", f));
  const fonts: Fonts = {
    serif: await pdf.embedFont(await font("LibreBaskerville-Regular.ttf"), { subset: true }),
    italic: await pdf.embedFont(await font("LibreBaskerville-Italic.ttf"), { subset: true }),
    sans: await pdf.embedFont(await font("Inter-Regular.ttf"), { subset: true }),
    medium: await pdf.embedFont(await font("Inter-Medium.ttf"), { subset: true }),
  };
  const logo = await pdf.embedPng(await readFile(path.join(ASSETS, "brand", "wordmark-dark.png")));
  const dial = await pdf.embedPng(await readFile(path.join(ASSETS, "brand", "dial.png")));
  const today = formatDate(new Date().toISOString().slice(0, 10));
  const name = client.full_name || client.email;

  pdf.setTitle(`Collection Schedule: ${name}`);
  pdf.setAuthor("Bureau Twelve Timepieces");
  pdf.setSubject("Private & Confidential");

  let page = pdf.addPage([W, H]);
  let y = H - M;

  // ---- Letterhead ----
  const logoW = 150;
  const logoH = (logo.height / logo.width) * logoW;
  page.drawImage(logo, { x: (W - logoW) / 2, y: y - logoH, width: logoW, height: logoH });
  y -= logoH + 34;
  eyebrow(page, fonts, "Private & Confidential", M, y);
  y -= 30;
  page.drawText("Collection Schedule", { x: M, y, size: 26, font: fonts.serif, color: INK });
  y -= 22;
  const tier = [TIER_LABEL[client.tier], client.tier === "the_twelve" ? twelveNumber(client.member_number) : null].filter(Boolean).join(", ");
  page.drawText(`Prepared for ${name}${tier ? `  ·  ${tier}` : ""}  ·  ${today}`, { x: M, y, size: 9.5, font: fonts.sans, color: SOFT });
  y -= 22;

  // ---- Summary band ----
  const { total, counted, of } = estimatedTotal(watches);
  const lowTotal = watches.reduce((s, w) => s + (marketEstimate(w)?.low ?? 0), 0);
  const highTotal = watches.reduce((s, w) => s + (marketEstimate(w)?.high ?? 0), 0);
  const bandH = 64;
  page.drawRectangle({ x: M, y: y - bandH, width: W - 2 * M, height: bandH, color: GREEN });
  eyebrow(page, fonts, "Pieces", M + 18, y - 22, rgb(0.91, 0.85, 0.76));
  page.drawText(String(watches.length), { x: M + 18, y: y - 46, size: 18, font: fonts.serif, color: rgb(0.99, 0.98, 0.95) });
  eyebrow(page, fonts, "Estimated collection value", M + 110, y - 22, rgb(0.91, 0.85, 0.76));
  page.drawText(counted ? formatRange(lowTotal, highTotal) : "Estimates to come", { x: M + 110, y: y - 46, size: 18, font: fonts.serif, color: rgb(0.99, 0.98, 0.95) });
  if (counted) {
    const basis = counted < of ? `Midpoint ${usd(total)}, for ${counted} of ${of} pieces` : `Midpoint ${usd(total)}`;
    const bw = fonts.sans.widthOfTextAtSize(basis, 8.5);
    page.drawText(basis, { x: W - M - 18 - bw, y: y - 44, size: 8.5, font: fonts.sans, color: rgb(0.91, 0.85, 0.76) });
  }
  y -= bandH + 26;

  // ---- One block per watch ----
  const next = () => {
    page = pdf.addPage([W, H]);
    y = H - M;
    eyebrow(page, fonts, `Collection Schedule  ·  ${name}`, M, y);
    y -= 24;
  };

  if (watches.length === 0) {
    page.drawText("No pieces are recorded yet.", { x: M, y: y - 12, size: 12, font: fonts.italic, color: SOFT });
  }

  for (const w of watches) {
    const rows = detailRows(w, serials, withSerials);
    const textX = M + PHOTO_W + 24;
    const textW = W - M - textX;
    // Measure: brand + model + rows (each may wrap).
    const rowLines = rows.map(([, v]) => wrap(v, fonts.sans, 9, textW - 92));
    const modelLines = wrap(w.model, fonts.serif, 15, textW);
    const textH = 14 + 18 * modelLines.length + 4 + rowLines.reduce((s, l) => s + l.length * 12.5, 0) + 6;
    const blockH = Math.max(PHOTO_H + 16, textH);
    if (y - blockH < M + 16) next();

    // Photo in a cream matte, or the dial on green.
    const px = M;
    const py = y - PHOTO_H - 8;
    page.drawRectangle({ x: px - 6, y: py - 6, width: PHOTO_W + 12, height: PHOTO_H + 12, color: CREAM, borderColor: BRASS, borderWidth: 0.4, borderOpacity: 0.5 });
    const bytes = photos.get(w.id);
    let img: PDFImage | null = null;
    if (bytes) img = await pdf.embedJpg(bytes).catch(() => null);
    if (img) page.drawImage(img, { x: px, y: py, width: PHOTO_W, height: PHOTO_H });
    else {
      page.drawRectangle({ x: px, y: py, width: PHOTO_W, height: PHOTO_H, color: GREEN });
      const dw = PHOTO_W * 0.3;
      const dh = (dial.height / dial.width) * dw;
      page.drawImage(dial, { x: px + (PHOTO_W - dw) / 2, y: py + (PHOTO_H - dh) / 2, width: dw, height: dh, opacity: 0.45 });
    }

    // Text column.
    let ty = y - 6;
    eyebrow(page, fonts, w.brand, textX, ty);
    ty -= 21;
    modelLines.forEach((line, i) => page.drawText(line, { x: textX, y: ty - i * 18, size: 15, font: fonts.serif, color: INK }));
    ty -= 18 * modelLines.length;
    rows.forEach(([label, ], i) => {
      page.drawText(label, { x: textX, y: ty, size: 7.5, font: fonts.medium, color: BRASS_DARK });
      rowLines[i].forEach((line, j) => {
        page.drawText(line, { x: textX + 92, y: ty - j * 12.5, size: 9, font: fonts.sans, color: INK });
      });
      ty -= rowLines[i].length * 12.5;
    });

    y -= blockH + 10;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.4, color: BRASS, opacity: 0.5 });
    y -= 22;
  }

  // ---- Closing note ----
  const note = [
    "Market estimates are Bureau Twelve's conservative retail ranges, drawn from the market or set personally by Bureau Twelve. They are indicative only, are not an offer, and are not a formal insurance appraisal. Your insurer may ask for a formal appraisal or for the original purchase documents.",
    withSerials ? "Serial numbers are included at your request. Please keep this document private." : "Serial numbers are not printed on this copy. We can provide a copy with serial numbers on request.",
  ];
  const noteLines = note.flatMap((p) => [...wrap(p, fonts.sans, 8, W - 2 * M), ""]);
  if (y - noteLines.length * 11 < M + 30) next();
  noteLines.forEach((line) => {
    if (line) page.drawText(line, { x: M, y, size: 8, font: fonts.sans, color: SOFT });
    y -= 11;
  });

  // ---- Footer on every page ----
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    const text = `Bureau Twelve Timepieces  ·  Private & Confidential  ·  Page ${i + 1} of ${pages.length}`;
    const tw = fonts.sans.widthOfTextAtSize(text, 7.5);
    p.drawText(text, { x: (W - tw) / 2, y: M - 24, size: 7.5, font: fonts.sans, color: SOFT });
  });

  return pdf.save();
}

function detailRows(w: WatchWithDetails, serials: Map<string, string>, withSerials: boolean): [string, string][] {
  const rows: [string, string | null | undefined][] = [
    ["REFERENCE", w.reference],
    ["SERIAL", withSerials ? serials.get(w.id) ?? "Not recorded" : null],
    ["YEAR", w.year ? String(w.year) : null],
    ["CONDITION", w.condition],
    ["INCLUDES", w.includes],
    ["PURCHASED", w.purchase_date ? formatDate(w.purchase_date) : null],
  ];
  const m = marketEstimate(w);
  const e = latestEstimate(w.market_estimates);
  rows.push(["MARKET ESTIMATE", m ? `${formatRange(m.low, m.high)} retail, as of ${formatDate(m.date)}` : "Estimate to come"]);
  if (e?.liquidity) rows.push(["LIQUIDITY", e.liquidity[0].toUpperCase() + e.liquidity.slice(1) + (e.time_to_sell ? `, typically ${e.time_to_sell} to sell` : "")]);
  const docs = w.watch_files.filter((f) => f.kind === "document").map((f) => f.label);
  rows.push(["DOCUMENTS ON FILE", docs.length ? docs.join(", ") : "None uploaded yet"]);
  const photos = w.watch_files.filter((f) => f.kind === "photo").length;
  if (photos) rows.push(["PHOTOGRAPHS", `${photos} on file in the Private Client Suite`]);
  return rows.filter((r): r is [string, string] => !!r[1]);
}

function eyebrow(page: PDFPage, fonts: Fonts, text: string, x: number, y: number, color = BRASS_DARK) {
  // Tracked capitals, like the .eyebrow labels on screen.
  page.pushOperators(setCharacterSpacing(1.4));
  page.drawText(text.toUpperCase(), { x, y, size: 7.5, font: fonts.medium, color });
  page.pushOperators(setCharacterSpacing(0));
}

const usd = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

/** Break text into lines that fit the width (no truncation: long words wrap by character). */
function wrap(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.replace(/\s+/g, " ").trim().split(" ")) {
    const tryLine = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(tryLine, size) <= width) {
      line = tryLine;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    while (font.widthOfTextAtSize(line, size) > width && line.length > 1) {
      let cut = line.length - 1;
      while (cut > 1 && font.widthOfTextAtSize(line.slice(0, cut), size) > width) cut--;
      lines.push(line.slice(0, cut));
      line = line.slice(cut);
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

/** The PDF as a download, named for the client and today's date. */
export function pdfResponse(bytes: Uint8Array, name: string) {
  const date = new Date().toISOString().slice(0, 10);
  const slug = name.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-") || "client";
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Bureau-Twelve-Collection-Schedule-${slug}-${date}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
