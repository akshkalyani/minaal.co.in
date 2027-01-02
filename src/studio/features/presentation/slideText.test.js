import { slideTextShapes } from "./slideText";

test("reads inherited titles across text runs without inventing coordinates or importing slide numbers", () => {
  const doc = new DOMParser().parseFromString(`
    <p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
           xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
      <p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr>
        <p:txBody><a:p><a:r><a:t>30X15 </a:t></a:r><a:r><a:t>NEAR TOLNAKA</a:t></a:r></a:p></p:txBody>
      </p:sp>
      <p:sp><p:spPr><a:xfrm/></p:spPr><p:txBody><a:p><a:t>GONDAL ROAD</a:t></a:p></p:txBody></p:sp>
      <p:sp><p:ph type="sldNum"/><a:p><a:t>21</a:t></a:p></p:sp>
      <p:sp><p:spPr><a:xfrm><a:off x="700" y="150"/></a:xfrm></p:spPr>
        <p:txBody><a:p><a:t>RATE</a:t></a:p></p:txBody>
      </p:sp>
    </p:sld>`, "application/xml");
  expect(slideTextShapes(doc, 1000, 500)).toEqual([
    { text: "30X15 NEAR TOLNAKA" },
    { text: "GONDAL ROAD" },
    { text: "RATE", x: 70, y: 30 },
  ]);
});
