import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { crowdByDay, isClosed, parseForecastJson, points, rank } from "./market.ts";

Deno.test("a sure hit wins 100, a coin flip nothing, a sure miss loses 300", () => {
  assertEquals([points(100, true), points(50, true), points(0, true), points(0, false)], [100, 0, -300, 100]);
});

Deno.test("calls stay open through the last day", () => {
  assertEquals(isClosed("2027-02-05", new Date("2027-02-05T23:00:00Z")), false);
  assertEquals(isClosed("2027-02-05", new Date("2027-02-06T00:00:00Z")), true);
});

Deno.test("an estimate without a number or a reason is dropped, never filled in", () => {
  const found = parseForecastJson(
    'Here: ```json\n[{"id":"a","probability":62,"reason":"Up","reason_es":"Sube"},{"id":"b","probability":null,"reason":"x"},{"id":"c","probability":40},{"id":"d","probability":1,"reason":"Rare"},{"id":"e","probability":140,"reason":"x"}]\n```',
    "now",
  );
  assertEquals([...found.keys()], ["a", "d"]);
  assertEquals(found.get("a")?.probability, 0.62);
  assertEquals(found.get("d")?.probability, 0.01);
  assertEquals(parseForecastJson("no idea", "now").size, 0);
});

Deno.test("one crowd point a day, the last one", () => {
  assertEquals(
    crowdByDay([
      { at: "2026-12-30T01:00:00Z", probability: 40 },
      { at: "2026-12-30T09:00:00Z", probability: 60 },
      { at: "2026-12-31T09:00:00Z", probability: 55 },
    ]),
    [["2026-12-30", 60], ["2026-12-31", 55]],
  );
});

Deno.test("the ranking counts only questions with a result, and ties share a place", () => {
  const table = rank(
    [
      { question_id: "q", user_id: "a", probability: 90 },
      { question_id: "q", user_id: "b", probability: 90 },
      { question_id: "q", user_id: "c", probability: 20 },
      { question_id: "open", user_id: "c", probability: 100 },
    ],
    [{ question_id: "q", outcome: true }],
  );
  assertEquals(table.map((r) => [r.id, r.place, r.points, r.calls, r.right]), [
    ["a", 1, 96, 1, 1],
    ["b", 1, 96, 1, 1],
    ["c", 3, -156, 1, 0],
  ]);
});
