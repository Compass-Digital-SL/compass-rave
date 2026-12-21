// One-off bulk import of a vendor's products from shop-import/items.csv + photos (owner-run).
//
//   npx tsx scripts/import-products.ts --vendor <shop-slug> [--dir shop-import] [--csv items.csv] [--draft] [--dry-run]
//
// --csv names the CSV inside --dir (default items.csv); photo names are paths under <dir>/photos/.
// --local-photo-base <url-prefix>: local QA only (refused unless DATABASE_URL is on localhost): store
//   `<prefix>/<photo>` as the image URL instead of uploading to Cloudinary (serve the photos at that prefix).
// Demo shops (`isDemo`, no subscription) are limited to DEMO_MAX_LISTINGS listings.
//
// Needs DATABASE_URL, and CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET unless --dry-run.
// Uses the app's own product validation and plan limit. Products whose name the shop already
// has are skipped, so a re-run after a failure only adds what is missing.
import "dotenv/config";
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { productSchema, MAX_PRODUCT_IMAGES } from "../src/lib/products/schemas";
import { nextFreeSlug, productSlugBase } from "../src/lib/products/rules";
import { LIVE_STATUSES, visibilityCutoff } from "../src/lib/subscriptions/rules";
import { ALLOWED_IMAGE_FORMATS, MAX_IMAGE_BYTES, MAX_IMAGE_DIMENSION } from "../src/lib/uploads/limits";

/** Listing limit for a demo shop (same as the Basic plan); demo shops have no subscription. */
const DEMO_MAX_LISTINGS = 20;

const COLUMNS = ["name", "category", "price_lkr", "description", "size", "colour", "variant_price_lkr", "stock", "photos"];

type Row = Record<string, string> & { line: number };
type Planned = { name: string; categoryId: string; data: ReturnType<typeof productSchema.parse>; photos: string[] };

/** Minimal RFC 4180 CSV parser (quoted fields, "" escapes, CRLF, newlines inside quotes). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

function signParams(params: Record<string, string | number>, apiSecret: string): string {
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
  return createHash("sha1").update(toSign + apiSecret).digest("hex");
}

type CloudinaryConfig = { cloudName: string; apiKey: string; apiSecret: string };

async function uploadImage(file: string, folder: string, cfg: CloudinaryConfig): Promise<string> {
  const params = {
    allowed_formats: ALLOWED_IMAGE_FORMATS.join(","),
    folder,
    timestamp: Math.floor(Date.now() / 1000),
    transformation: `c_limit,w_${MAX_IMAGE_DIMENSION},h_${MAX_IMAGE_DIMENSION}`,
  };
  const form = new FormData();
  for (const [k, v] of Object.entries(params)) form.append(k, String(v));
  form.append("api_key", cfg.apiKey);
  form.append("signature", signParams(params, cfg.apiSecret));
  form.append("file", new Blob([await readFile(file)]), path.basename(file));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`, { method: "POST", body: form });
  const body = (await res.json()) as { secure_url?: string; error?: { message: string } };
  if (!res.ok || !body.secure_url) throw new Error(`Upload failed for ${path.basename(file)}: ${body.error?.message ?? res.status}`);
  return body.secure_url;
}

async function main() {
  const { values } = parseArgs({
    options: {
      vendor: { type: "string" },
      dir: { type: "string", default: "shop-import" },
      csv: { type: "string", default: "items.csv" },
      "local-photo-base": { type: "string" },
      draft: { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
      "confirm-db": { type: "string" },
    },
  });
  if (!values.vendor) throw new Error("Pass --vendor <shop-slug> (the shop's URL name).");
  const dir = path.resolve(values.dir ?? "shop-import");
  const dryRun = values["dry-run"] ?? false;
  const csvName = values.csv ?? "items.csv";
  if (path.isAbsolute(csvName) || csvName.includes("..")) throw new Error("--csv must be a file name inside --dir.");
  const status = values.draft ? "DRAFT" : "ACTIVE";

  // Say which database this run targets; writing anywhere but a local one needs --confirm-db <host>/<db>.
  const dbUrl = new URL(process.env.DATABASE_URL ?? "postgresql://unknown");
  const target = dbUrl.hostname + dbUrl.pathname;
  console.log(`Target database: ${target}`);
  const localDb = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(dbUrl.hostname);
  if (!dryRun && !localDb && values["confirm-db"] !== target) {
    throw new Error(`Refusing to write to ${target}: pass --confirm-db ${target} to confirm the target database.`);
  }

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    const vendor = await db.vendor.findUnique({
      where: { slug: values.vendor },
      select: { id: true, userId: true, shopName: true, slug: true, status: true, isDemo: true },
    });
    if (!vendor) throw new Error(`No shop with slug "${values.vendor}".`);
    if (vendor.status !== "APPROVED") throw new Error(`Shop "${vendor.shopName}" is ${vendor.status}, not APPROVED.`);

    // ---- Read + validate everything before touching Cloudinary or the database.
    const [header, ...body] = parseCsv(await readFile(path.join(dir, csvName), "utf8"));
    const cols = header.map((h) => h.trim().toLowerCase());
    const missing = COLUMNS.filter((c) => !cols.includes(c));
    if (missing.length) throw new Error(`${csvName} is missing columns: ${missing.join(", ")}`);
    const rows: Row[] = body.map((r, i) => ({ ...Object.fromEntries(cols.map((c, j) => [c, (r[j] ?? "").trim()])), line: i + 2 }) as Row);

    const categories = await db.category.findMany({ select: { id: true, name: true, slug: true } });
    const findCategory = (v: string) =>
      categories.find((c) => c.name.toLowerCase() === v.toLowerCase() || c.slug === v.toLowerCase());

    const groups = new Map<string, Row[]>();
    const errors: string[] = [];
    for (const r of rows) {
      if (!r.name) { errors.push(`Line ${r.line}: name is empty.`); continue; }
      const key = r.name.toLowerCase();
      groups.set(key, [...(groups.get(key) ?? []), r]);
    }

    const planned: Planned[] = [];
    for (const group of groups.values()) {
      const first = group[0];
      const where = `"${first.name}" (line ${first.line})`;
      const categoryName = group.map((r) => r.category).find(Boolean) ?? "";
      const category = findCategory(categoryName);
      if (!category) errors.push(`${where}: unknown category "${categoryName}". Use one of: ${categories.map((c) => c.name).join(", ")}.`);
      const photos = group.flatMap((r) => r.photos.split(";").map((p) => p.trim()).filter(Boolean));
      if (photos.length > MAX_PRODUCT_IMAGES) errors.push(`${where}: ${photos.length} photos, at most ${MAX_PRODUCT_IMAGES}.`);
      for (const p of photos) {
        const ext = path.extname(p).slice(1).toLowerCase();
        if (!(ALLOWED_IMAGE_FORMATS as readonly string[]).includes(ext)) { errors.push(`${where}: ${p} must be JPG, PNG or WebP.`); continue; }
        const info = await stat(path.join(dir, "photos", p)).catch(() => null);
        if (!info) errors.push(`${where}: photo ${p} not found in photos/.`);
        else if (info.size > MAX_IMAGE_BYTES) errors.push(`${where}: ${p} is over 5 MB.`);
      }
      const parsed = productSchema.safeParse({
        name: first.name,
        description: group.map((r) => r.description).find(Boolean) ?? "",
        categoryId: category?.id ?? "unknown",
        price: group.map((r) => r.price_lkr).find(Boolean) ?? "",
        status,
        variants: group.map((r) => ({ size: r.size, colour: r.colour, price: r.variant_price_lkr, stock: r.stock || "0" })),
        images: [],
      });
      if (!parsed.success) { errors.push(`${where}: ${parsed.error.issues.map((i) => i.message).join(" ")}`); continue; }
      if (!category) continue;
      planned.push({ name: first.name, categoryId: category.id, data: parsed.data, photos });
    }
    if (errors.length) throw new Error(`Fix these in ${csvName} / photos and run again:\n- ${errors.join("\n- ")}`);

    const existing = await db.product.findMany({ where: { vendorId: vendor.id }, select: { name: true, slug: true } });
    const existingNames = new Set(existing.map((p) => p.name.toLowerCase()));
    const todo = planned.filter((p) => !existingNames.has(p.name.toLowerCase()));
    for (const p of planned) if (!todo.includes(p)) console.log(`skip       ${p.name} (already in the shop)`);

    // ---- Plan limit (products + rentals, archived excluded), same rule as the vendor form.
    const now = new Date();
    const live = vendor.isDemo
      ? { plan: { name: "Demo shop", maxProducts: DEMO_MAX_LISTINGS } }
      : await db.subscription.findFirst({
          where: { vendorId: vendor.id, status: { in: [...LIVE_STATUSES] }, currentPeriodEnd: { gt: visibilityCutoff(now) } },
          include: { plan: true },
          orderBy: { currentPeriodEnd: "desc" },
        });
    if (!live) throw new Error(`"${vendor.shopName}" has no active plan, so it can't list products.`);
    const notArchived = { vendorId: vendor.id, status: { not: "ARCHIVED" as const } };
    const used = (await db.product.count({ where: notArchived })) + (await db.rentalItem.count({ where: notArchived }));
    if (used + todo.length > live.plan.maxProducts) {
      throw new Error(`Plan "${live.plan.name}" allows ${live.plan.maxProducts} listings; the shop has ${used} and this adds ${todo.length}.`);
    }

    for (const p of todo) {
      const opts = p.data.variants
        .map((x) => `${[x.size, x.colour].filter(Boolean).join(" / ") || "one option"} ×${x.stock}${x.price ? ` @ LKR ${x.price / 100}` : ""}`)
        .join(", ");
      console.log(`${dryRun ? "would add " : "add       "} ${p.name} · ${categories.find((c) => c.id === p.categoryId)?.name} · LKR ${(p.data.price / 100).toFixed(2)} · ${opts} · ${p.photos.length} photo(s)`);
    }
    if (dryRun) {
      console.log(`\nDry run OK: ${todo.length} product(s) for "${vendor.shopName}" (${status}). Nothing uploaded or saved.`);
      return;
    }
    if (!todo.length) return;

    const cfg: CloudinaryConfig = {
      cloudName: process.env.CLOUDINARY_CLOUD_NAME ?? "",
      apiKey: process.env.CLOUDINARY_API_KEY ?? "",
      apiSecret: process.env.CLOUDINARY_API_SECRET ?? "",
    };
    const localBase = values["local-photo-base"];
    if (localBase) {
      const host = new URL(process.env.DATABASE_URL ?? "postgresql://unknown").hostname;
      if (!["localhost", "127.0.0.1", "::1"].includes(host)) throw new Error("--local-photo-base is for a local database only.");
    }
    const needsUpload = !localBase && todo.some((p) => p.photos.length > 0);
    if (needsUpload && (!cfg.cloudName || !cfg.apiKey || !cfg.apiSecret)) throw new Error("Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.");

    // ---- One product at a time: upload its photos, then create it (plan re-checked under the vendor lock).
    const slugs = existing.map((s) => s.slug);
    for (const p of todo) {
      const urls: string[] = [];
      for (const photo of p.photos) {
        urls.push(localBase ? `${localBase.replace(/\/$/, "")}/${photo}` : await uploadImage(path.join(dir, "photos", photo), `acyncravers/products/${vendor.userId}`, cfg));
      }
      const slug = nextFreeSlug(productSlugBase(p.name), slugs);
      await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Vendor" WHERE id = ${vendor.id} FOR UPDATE`;
        const nowUsed = (await tx.product.count({ where: notArchived })) + (await tx.rentalItem.count({ where: notArchived }));
        if (nowUsed >= live.plan.maxProducts) throw new Error(`Plan limit of ${live.plan.maxProducts} listings reached before "${p.name}".`);
        await tx.product.create({
          data: {
            vendorId: vendor.id,
            categoryId: p.categoryId,
            name: p.data.name,
            slug,
            description: p.data.description,
            priceCents: p.data.price,
            status,
            variants: {
              create: p.data.variants.map((x) => ({ size: x.size, colour: x.colour, sku: x.sku, priceCents: x.price, stock: x.stock })),
            },
            images: { create: urls.map((url, sortOrder) => ({ url, alt: p.data.name, sortOrder })) },
          },
        });
      });
      slugs.push(slug);
      console.log(`saved      ${p.name} (${urls.length} photo(s)) → /shop/${vendor.slug}/${slug}`);
    }
    console.log(`\nDone: ${todo.length} product(s) added to "${vendor.shopName}".`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
