import { frameLayout, importSlidePhoto, photoLayers, themeColors } from "./slidePhoto";

const transform = (x, y, w, h) =>
  `<xfrm><off x="${x}" y="${y}"/><ext cx="${w}" cy="${h}"/></xfrm>`;
const fill = id => `<blipFill><blip r:embed="${id}"/></blipFill>`;
const pic = (id, w, h) => `<pic>${fill(id)}<spPr>${transform(0, 0, w, h)}</spPr></pic>`;
const layers = xml => photoLayers(new DOMParser().parseFromString(
  `<slide xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${xml}</slide>`,
  "application/xml",
), 1000, 600);

afterEach(() => jest.restoreAllMocks());

test("finds a photo in a grouped shape and maps the frame to slide coordinates", () => {
  const result = layers(`
    ${pic("template", 1000, 600)}
    <grpSp>
      <grpSpPr><xfrm><off x="100" y="80"/><ext cx="600" cy="400"/>
        <chOff x="10" y="20"/><chExt cx="300" cy="200"/></xfrm></grpSpPr>
      <sp><spPr>${transform(10, 20, 300, 200)}${fill("site")}</spPr></sp>
      <sp><spPr>${transform(110, 60, 50, 100)}<prstGeom prst="rect"/>
        <ln w="8"><solidFill><srgbClr val="FFFF00"/></solidFill></ln>
      </spPr></sp>
    </grpSp>
    ${pic("logo", 80, 40)}`);
  expect(result.photos.map(p => p.id)).toEqual(["site", "template", "logo"]);
  expect(result.photos[0]).toMatchObject({ x: 100, y: 80, w: 600, h: 400 });
  expect(result.frames).toEqual([expect.objectContaining({
    x: 300, y: 160, w: 100, h: 200, color: "#FFFF00", thickness: 8,
  })]);
});

test("skips broken, grey and transparent layers and returns only the underlying photo", async () => {
  const result = layers(pic("broken", 950, 500) + pic("grey", 900, 500) +
    pic("transparent", 850, 500) + pic("site", 800, 500) + pic("logo", 40, 40));
  const data = new Uint8ClampedArray(4096);
  jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: id => {
      data.fill(255);
      for (let i = 0; i < data.length; i += 4) {
        data[i] = id === "grey" ? 255 : i % 256;
        if (id === "transparent") data[i + 3] = 0;
      }
    },
    getImageData: () => ({ data }),
  });
  const read = jest.fn(id => id);
  const decode = id => {
    if (id === "broken") throw Error("Unsupported image");
    return id;
  };
  expect(await importSlidePhoto(result, read, decode)).toEqual({ photo: "site" });
  expect(read).toHaveBeenCalledTimes(4);
});

test("keeps several rectangles in different colors editable on a portrait photo", () => {
  const xml = new DOMParser().parseFromString(`
    <slide xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
      <clrScheme><accent1><srgbClr val="FC4321"/></accent1></clrScheme>
      ${pic("portrait", 300, 600)}
      <sp><spPr>${transform(10, 30, 80, 120)}<prstGeom prst="rect"/>
        <ln w="10"><solidFill><srgbClr val="FFFF00"/></solidFill></ln>
      </spPr></sp>
      <sp><spPr>${transform(100, 60, 100, 200)}<prstGeom prst="frame"/>
        <solidFill><schemeClr val="accent1"/></solidFill>
      </spPr></sp>
    </slide>`, "application/xml");
  const { photos, frames } = photoLayers(xml, 1000, 600, themeColors(xml));
  const { highlights } = frameLayout(photos[0], frames, 2);
  expect(highlights).toEqual([
    { x: 455/1200, y: 25/600, w: 90/1200, h: 130/600, stroke: 10/1200, color: "FFFF00" },
    { x: 550/1200, y: 60/600, w: 100/1200, h: 200/600, stroke: 12.5/1200, color: "FC4321" },
  ]);
});

test("ignores frames behind the photo and outside it", () => {
  const photo = { x: 0, y: 0, w: 100, h: 60, order: 1 };
  const frame = { x: 20, y: 10, w: 40, h: 30, inset: 0, thickness: 2, color: "#FFFF00" };
  expect(frameLayout(photo, [{ ...frame, order: 0 }, { ...frame, order: 2, x: 90 }]).highlights).toEqual([]);
});
