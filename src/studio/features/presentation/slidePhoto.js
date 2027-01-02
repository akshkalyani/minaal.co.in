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

export function themeColors(doc) {
  const scheme = doc.getElementsByTagNameNS("*", "clrScheme")[0];
  const colors = {};
  for (const slot of scheme?.children || []) {
    colors[slot.localName] = child(slot, "srgbClr")?.getAttribute("val") ||
      child(slot, "sysClr")?.getAttribute("lastClr");
  }
  return { ...colors, tx1: colors.dk1, tx2: colors.dk2, bg1: colors.lt1, bg2: colors.lt2 };
}

export function photoLayers(doc, width, height, theme = {}) {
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
    const solid = child(frame ? props : line, "solidFill");
    const color = solid?.firstElementChild;
    const value = color?.getAttribute("val");
    const hex = color?.localName === "schemeClr" ? theme[value] : value;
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

// Keep the entire source photo visible when its aspect differs from the proposal panel.
export function frameLayout(photo, frames, aspect = photo.w / photo.h) {
  const { x, y, w, h } = photo;
  const width = Math.max(w, h * aspect), height = Math.max(h, w / aspect);
  const dx = (width - w) / 2, dy = (height - h) / 2;
  const highlights = [];
  for (const f of frames) {
    if (f.order <= photo.order || f.x < x || f.y < y || f.x + f.w > x + w || f.y + f.h > y + h) continue;
    const pad = f.thickness / 2 - f.inset;
    const left = Math.max(0, f.x - x - pad), top = Math.max(0, f.y - y - pad);
    highlights.push({
      x: (left + dx) / width, y: (top + dy) / height,
      w: (Math.min(w, f.x - x + f.w + pad) - left) / width,
      h: (Math.min(h, f.y - y + f.h + pad) - top) / height,
      stroke: f.thickness / width, color: f.color.slice(1).toUpperCase(),
    });
  }
  return { width, height, dx, dy, highlights };
}

function composite(image, photo, frames, aspect) {
  const { w, h, crop } = photo;
  if (!(w > 0 && h > 0) || photo.rotated) return null;
  const layout = frameLayout(photo, frames, aspect);
  const { highlights } = layout;
  const [l, t, r, b] = ["l", "t", "r", "b"].map(key => number(crop, key) / 100000);
  if (!highlights.length && !l && !t && !r && !b) return null;
  if (Math.min(l, t, r, b) < 0 || l + r >= 1 || t + b >= 1) return null;
  const iw = image.naturalWidth, ih = image.naturalHeight;
  const { width, height, dx, dy } = highlights.length ? layout : { width: w, height: h, dx: 0, dy: 0 };
  const scale = Math.min(2560 / Math.max(width, height), iw / w, ih / h);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  ctx.scale(canvas.width / width, canvas.height / height);
  ctx.fillStyle = "#f0f0f0";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(image, l * iw, t * ih, (1 - l - r) * iw, (1 - t - b) * ih, dx, dy, w, h);
  const data = canvas.toDataURL("image/jpeg", .95);
  return data.startsWith("data:image/") ? { photo: data, highlights } : null;
}

export async function importSlidePhoto(layers, read, decode, aspect) {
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
      return composite(image, photo, frames, aspect) || { photo: data };
    } catch {
      return { photo: data };
    }
  }
  return { photo: "" };
}
