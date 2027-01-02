const drawing = "http://schemas.openxmlformats.org/drawingml/2006/main";
const presentation = "http://schemas.openxmlformats.org/presentationml/2006/main";

export function slideTextShapes(doc, width, height) {
  const shapes = [];
  for (const shape of doc.getElementsByTagNameNS(presentation, "sp")) {
    const placeholder = shape.getElementsByTagNameNS(presentation, "ph")[0];
    if (["dt", "ftr", "hdr", "sldNum"].includes(placeholder?.getAttribute("type"))) continue;
    const lines = [];
    for (const para of shape.getElementsByTagNameNS(drawing, "p")) {
      const line = Array.from(para.getElementsByTagNameNS(drawing, "t"))
        .map(t => t.textContent).join("").trim();
      if (line) lines.push(line);
    }
    if (!lines.length) continue;
    // Title placeholders can inherit their position from the layout.
    const transform = shape.getElementsByTagNameNS(drawing, "xfrm")[0];
    const offset = transform?.getElementsByTagNameNS(drawing, "off")[0];
    const text = lines.join("\n");
    if (!offset) {
      shapes.push({ text });
      continue;
    }
    shapes.push({
      text,
      x: Math.round(Number(offset.getAttribute("x")) / width * 100),
      y: Math.round(Number(offset.getAttribute("y")) / height * 100),
    });
  }
  return shapes;
}
