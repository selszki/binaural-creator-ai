import { describe, expect, it } from "vitest";
import { parseIntent } from "../parseIntent";

describe("parseIntent", () => {
  it("parses focus prompt with duration and no drums", () => {
    const i = parseIntent("deep work 45 min no drums");
    expect(i.activity).toBe("focus");
    expect(i.durationMinutes).toBe(45);
    expect(i.noDrums).toBe(true);
  });

  it("parses hour format", () => {
    const i = parseIntent("study 1 hour");
    expect(i.durationMinutes).toBe(60);
  });

  it("falls back to custom", () => {
    const i = parseIntent("rainy day vibes 20 min");
    expect(i.activity).toBe("custom");
    expect(i.durationMinutes).toBe(20);
  });
});
