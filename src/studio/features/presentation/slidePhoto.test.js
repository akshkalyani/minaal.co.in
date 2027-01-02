import { importSlidePhoto, photoLayers } from "./slidePhoto";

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
  expect(await importSlidePhoto(result, read, decode)).toBe("site");
  expect(read).toHaveBeenCalledTimes(4);
});
