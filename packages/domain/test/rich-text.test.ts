import { describe, expect, it } from "vitest";
import { plainTextOf, richTextForStorage, sanitizeRichText } from "../src/rich-text.js";

describe("rich text sanitiser", () => {
  it("keeps bold, italic, underline, colour, highlight and line breaks", () => {
    expect(sanitizeRichText('<b>Bold</b> <i>italic</i> <u>under</u><br><span style="color: #ff0000">red</span>')).toBe(
      '<b>Bold</b> <i>italic</i> <u>under</u><br><span style="color:#ff0000">red</span>',
    );
  });

  it("keeps a highlight that the browser puts on a bold or italic tag", () => {
    expect(sanitizeRichText('<b style="background-color: rgb(201, 242, 212);">Launch</b>')).toBe(
      '<b style="background-color:#c9f2d4">Launch</b>',
    );
  });

  it("turns browser colour output into the same hex form", () => {
    expect(sanitizeRichText('<span style="background-color: rgb(255, 241, 168);">hi</span>')).toBe(
      '<span style="background-color:#fff1a8">hi</span>',
    );
    expect(sanitizeRichText('<font color="#246B58">green</font>')).toBe('<span style="color:#246b58">green</span>');
    expect(sanitizeRichText('<span style="color: #abc">short</span>')).toBe('<span style="color:#aabbcc">short</span>');
  });

  it("drops scripts, event handlers, links and unknown tags but keeps their text", () => {
    expect(sanitizeRichText("<script>alert(1)</script>hello")).toBe("alert(1)hello");
    expect(sanitizeRichText('<img src=x onerror="alert(1)">ok')).toBe("ok");
    expect(sanitizeRichText('<a href="javascript:alert(1)">link</a>')).toBe("link");
    expect(sanitizeRichText('<span style="background:url(http://x)">x</span>')).toBe("x");
  });

  it("keeps stray angle brackets as text and closes what it opened", () => {
    expect(sanitizeRichText("a < b and <b>bold")).toBe("a &lt; b and <b>bold</b>");
    expect(sanitizeRichText("<b>one <i>two</b> three</i>")).toBe("<b>one <i>two</i></b> three");
  });

  it("gives back an empty value for nothing visible", () => {
    expect(sanitizeRichText("   ")).toBe("");
    expect(sanitizeRichText("<span></span>")).toBe("");
  });

  it("reads the visible text back out, with line breaks", () => {
    expect(plainTextOf("<div>one</div><div>two</div>")).toBe("one\ntwo");
  });

  it("refuses values that are not strings, or are too long once tags are removed", () => {
    expect(() => richTextForStorage(12)).toThrow("must be a string");
    expect(() => richTextForStorage(`<b>${"x".repeat(5001)}</b>`)).toThrow("at most 5000");
  });
});
