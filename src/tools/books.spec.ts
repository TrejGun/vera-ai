import {books} from "./books";

describe("Books", () => {
  it("should load books", () => {
    expect(books).toHaveLength(103063);
  });
});
