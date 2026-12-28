import { isOptimizableImage } from "../image";

test.each([
  ["https://img.awasio.com/interiors/gallery/a.webp", true],
  ["https://pub-x.r2.dev/a.jpg", true],
  ["https://images.unsplash.com/photo-1", true],
  ["https://img.awasio.com/advisors/avatars/avatar_amber.svg", false],
  ["https://ui-avatars.com/api/?name=A", false],
  ["https://img.awasio.com.evil.com/a.webp", false],
  ["", false],
])("%s resizable: %s", (src, expected) => {
  expect(isOptimizableImage(src)).toBe(expected);
});
