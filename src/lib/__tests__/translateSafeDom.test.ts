/** @jest-environment jsdom */
import { installTranslateSafeDom } from "../translateSafeDom";

/** What Chrome's page translation does to a text node. */
function translate(text: Text) {
  const font = document.createElement("font");
  font.textContent = "अनुवाद";
  text.parentNode!.replaceChild(font, text);
  return font;
}

describe("installTranslateSafeDom", () => {
  beforeAll(() => installTranslateSafeDom());
  let box: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = "";
    box = document.body.appendChild(document.createElement("div"));
  });

  it("removes the translated text when the original is removed", () => {
    const text = box.appendChild(document.createTextNode("Hello"));
    translate(text);
    expect(() => box.removeChild(text)).not.toThrow();
    expect(box.childNodes).toHaveLength(0);
  });

  it("inserts before the translated text, keeping the order", () => {
    const text = box.appendChild(document.createTextNode("Hello"));
    const font = translate(text);
    const icon = document.createElement("i");
    box.insertBefore(icon, text);
    expect(Array.from(box.childNodes)).toEqual([icon, font]);
  });

  it("handles neighbouring texts separately", () => {
    const a = box.appendChild(document.createTextNode("A"));
    const b = box.appendChild(document.createTextNode("B"));
    translate(a);
    const fontB = translate(b);
    box.removeChild(a);
    expect(Array.from(box.childNodes)).toEqual([fontB]);
  });

  it("leaves untranslated pages alone", () => {
    const a = box.appendChild(document.createElement("a"));
    const b = document.createElement("b");
    box.insertBefore(b, a);
    box.removeChild(a);
    expect(Array.from(box.childNodes)).toEqual([b]);
  });
});
