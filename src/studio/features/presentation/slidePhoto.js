const relationships = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const child = (node, name) => Array.from(node?.children || []).find(el => el.localName === name);
const number = (node, key) => Number(node?.getAttribute(key) || 0);

function bounds(shape) {
  const transform = child(child(shape, "spPr"), "xfrm");
  const off = child(transform, "off");
  const ext = child(transform, "ext");
  let x = number(off, "x"), y = number(off, "y");
  let w = number(ext, "cx"), h = number(ext, "cy");
  let rotated = !!number(transform, "rot");
  for (let node = shape.parentElement; node; node = node.parentElement) {
    if (node.localName !== "grpSp") continue;
    const group = child(child(node, "grpSpPr"), "xfrm");
    const origin = child(group, "chOff");
    const target = child(group, "off");
    const scale = axis => number(child(group, "ext"), axis) / number(child(group, "chExt"), axis) || 1;
    const sx = scale("cx"), sy = scale("cy");
    x = number(target, "x") + (x - number(origin, "x")) * sx;
    y = number(target, "y") + (y - number(origin, "y")) * sy;
    w *= sx;
    h *= sy;
    rotated ||= !!number(group, "rot");
  }
  return { x, y, w, h, rotated };
}

export function photoLayers(doc, width, height) {
  const photos = [], frames = [];
  const nodes = Array.from(doc.getElementsByTagName("*")).filter(el => ["pic", "sp"].includes(el.localName));
  nodes.forEach((node, order) => {
    const props = child(node, "spPr");
    const fill = child(node, "blipFill") || child(props, "blipFill");
    const id = child(fill, "blip")?.getAttributeNS(relationships, "embed");
    const geometry = child(props, "prstGeom")?.getAttribute("prst");
    if (!id && !["rect", "frame"].includes(geometry)) return;
    const box = bounds(node);
    const { x, y, w, h } = box;
    if (id) {
      const background = x <= width * .01 && y <= height * .01 && w >= width * .98 && h >= height * .98;
      photos.push({ ...box, order, id, background, crop: child(fill, "srcRect") });
      return;
    }
    if (box.rotated || !w || !h) return;
    const line = child(props, "ln");
    const frame = geometry === "frame";
    const color = child(child(frame ? props : line, "solidFill"), "srgbClr");
    const hex = color?.getAttribute("val");
    if (!/^[a-f\d]{6}$/i.test(hex) || child(color, "alpha")?.getAttribute("val") === "0") return;
    const adjustment = child(child(child(props, "prstGeom"), "avLst"), "gd")?.getAttribute("fmla");
    const fraction = Number(adjustment?.match(/^val (\d+)$/)?.[1] ?? 12500) / 100000;
    const thickness = frame ? Math.min(w, h) * fraction : number(line, "w") || 12700;
    if (thickness > 0 && thickness < Math.min(w, h) / 2) {
      frames.push({ ...box, order, color: "#" + hex, thickness, inset: frame ? thickness / 2 : 0 });
    }
  });
  // Prefer the content panel over a full-slide template, and either over a logo.
  const score = p => p.background ? width * height * .08 : p.w * p.h;
  photos.sort((a, b) => score(b) - score(a));
  return { photos, frames };
}

// Reject blank placeholders and sparse transparent artwork before choosing a photo.
function looksLikePhoto(image, background) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0, 32, 32);
  const pixels = ctx.getImageData(0, 0, 32, 32).data;
  const colors = new Set();
  let opaque = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 200) continue;
    const [r, g, b] = pixels.subarray(i, i + 3);
    if (background && Math.min(r, g, b) > 248) continue;
    opaque++;
    colors.add((r << 16) | (g << 8) | b);
  }
  return opaque > 400 && colors.size > 24;
}

function composite(image, photo, frames) {
  const { x, y, w, h, crop } = photo;
  if (!(w > 0 && h > 0) || photo.rotated) return null;
  const highlights = frames.filter(f => f.order > photo.order &&
    f.x >= x && f.y >= y && f.x + f.w <= x + w && f.y + f.h <= y + h);
  const [l, t, r, b] = ["l", "t", "r", "b"].map(key => number(crop, key) / 100000);
  if (!highlights.length && !l && !t && !r && !b) return null;
  if (Math.min(l, t, r, b) < 0 || l + r >= 1 || t + b >= 1) return null;
  const iw = image.naturalWidth, ih = image.naturalHeight;
  const scale = Math.min(2560 / Math.max(w, h), iw / w, ih / h);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  ctx.scale(canvas.width / w, canvas.height / h);
  ctx.drawImage(image, l * iw, t * ih, (1 - l - r) * iw, (1 - t - b) * ih, 0, 0, w, h);
  for (const f of highlights) {
    ctx.strokeStyle = f.color;
    ctx.lineWidth = f.thickness;
    ctx.strokeRect(f.x - x + f.inset, f.y - y + f.inset, f.w - 2 * f.inset, f.h - 2 * f.inset);
  }
  const data = canvas.toDataURL("image/jpeg", .95);
  return data.startsWith("data:image/") ? data : null;
}

export async function importSlidePhoto(layers, read, decode) {
  const { photos, frames } = layers;
  for (const photo of photos) {
    let data, image;
    try {
      data = await read(photo.id);
      if (!data) continue;
      image = await decode(data);
      if (!looksLikePhoto(image, photo.background)) continue;
    } catch {
      continue;
    }
    try {
      return composite(image, photo, frames) || data;
    } catch {
      return data;
    }
  }
  return "";
}
