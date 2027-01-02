import { adjustHighlight, initialHighlight, thicknessLimit } from "./PhotoHighlight";

test("moving stays within the photo without changing size", () => {
  expect(adjustHighlight(initialHighlight, "", -1, 1)).toEqual({
    ...initialHighlight, x: 0, y: .5,
  });
});

test.each(["nw", "ne", "sw", "se"])("resizing %s keeps the opposite corner fixed", corner => {
  const { x, y, w, h } = initialHighlight;
  const next = adjustHighlight(initialHighlight, corner, .1, -.1);
  expect(next.x + (corner.includes("w") ? next.w : 0)).toBeCloseTo(x + (corner.includes("w") ? w : 0));
  expect(next.y + (corner.includes("n") ? next.h : 0)).toBeCloseTo(y + (corner.includes("n") ? h : 0));
  expect(next.w).toBeCloseTo(corner.includes("w") ? .2 : .4);
  expect(next.h).toBeCloseTo(corner.includes("n") ? .6 : .4);
});

test("dragging across the opposite corner cannot invert a highlight", () => {
  const box = adjustHighlight(initialHighlight, "nw", 2, 2);
  expect(box.w).toBeCloseTo(.08);
  expect(box.h).toBeCloseTo(.12);
});

test("changing a box preserves its style through resizing and leaves new boxes yellow", () => {
  const custom = { ...initialHighlight, color: "2187FF", stroke: .025 };
  expect(adjustHighlight(custom, "se", -.1, .1)).toMatchObject({ color: "2187FF", stroke: .025 });
  expect(initialHighlight).toMatchObject({ color: "FFFF00", stroke: .016 });
});

test("thickness is limited by the shorter side for small boxes", () => {
  expect(thicknessLimit(initialHighlight, 600, 400)).toBe(30);
  expect(thicknessLimit({ w: .08, h: .5 }, 600, 400)).toBe(14);
  expect(thicknessLimit({ w: .5, h: .12 }, 600, 400)).toBe(14);
});
