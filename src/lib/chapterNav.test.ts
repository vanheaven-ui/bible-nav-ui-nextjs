import { describe, expect, it } from "vitest";
import { getAdjacentChapters } from "./chapterNav";

describe("getAdjacentChapters", () => {
  it("returns null prev for Genesis 1", () => {
    const { prev, next } = getAdjacentChapters("Genesis", 1);
    expect(prev).toBeNull();
    expect(next).toEqual({ bookName: "Genesis", chapterNumber: 2 });
  });

  it("returns null next for Revelation 22", () => {
    const { prev, next } = getAdjacentChapters("Revelation", 22);
    expect(prev).toEqual({ bookName: "Revelation", chapterNumber: 21 });
    expect(next).toBeNull();
  });

  it("crosses the Genesis → Exodus boundary", () => {
    const { prev, next } = getAdjacentChapters("Genesis", 50);
    expect(prev).toEqual({ bookName: "Genesis", chapterNumber: 49 });
    expect(next).toEqual({ bookName: "Exodus", chapterNumber: 1 });
  });

  it("crosses the Malachi → Matthew boundary (OT → NT)", () => {
    const { next } = getAdjacentChapters("Malachi", 4);
    expect(next).toEqual({ bookName: "Matthew", chapterNumber: 1 });
  });

  it("crosses book boundaries around Ruth", () => {
    const ruth1 = getAdjacentChapters("Ruth", 1);
    expect(ruth1.prev).toEqual({ bookName: "Judges", chapterNumber: 21 });
    expect(ruth1.next).toEqual({ bookName: "Ruth", chapterNumber: 2 });

    const ruth4 = getAdjacentChapters("Ruth", 4);
    expect(ruth4.prev).toEqual({ bookName: "Ruth", chapterNumber: 3 });
    expect(ruth4.next).toEqual({ bookName: "1 Samuel", chapterNumber: 1 });
  });

  it("handles multi-word book names exactly", () => {
    const { next } = getAdjacentChapters("Song of Solomon", 8);
    expect(next).toEqual({ bookName: "Isaiah", chapterNumber: 1 });

    const isaiah = getAdjacentChapters("Isaiah", 1);
    expect(isaiah.prev).toEqual({
      bookName: "Song of Solomon",
      chapterNumber: 8,
    });
  });

  it("handles numbered multi-word books (1 Corinthians)", () => {
    const { next } = getAdjacentChapters("Romans", 16);
    expect(next).toEqual({ bookName: "1 Corinthians", chapterNumber: 1 });

    const cor = getAdjacentChapters("1 Corinthians", 16);
    expect(cor.prev).toEqual({ bookName: "1 Corinthians", chapterNumber: 15 });
    expect(cor.next).toEqual({ bookName: "2 Corinthians", chapterNumber: 1 });
  });

  it("returns nulls for out-of-range chapters", () => {
    expect(getAdjacentChapters("Genesis", 0)).toEqual({
      prev: null,
      next: null,
    });
    expect(getAdjacentChapters("Genesis", 51)).toEqual({
      prev: null,
      next: null,
    });
    expect(getAdjacentChapters("Revelation", 23)).toEqual({
      prev: null,
      next: null,
    });
    expect(getAdjacentChapters("Genesis", -1)).toEqual({
      prev: null,
      next: null,
    });
  });

  it("returns nulls for unknown books", () => {
    expect(getAdjacentChapters("NotABook", 1)).toEqual({
      prev: null,
      next: null,
    });
  });
});
