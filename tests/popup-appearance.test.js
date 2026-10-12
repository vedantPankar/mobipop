import assert from "node:assert/strict";
import test from "node:test";
import {
  APPEARANCE_DEFAULTS,
  normalizeAppearance,
  parseStoredAppearance,
} from "../app/utils/popup-appearance.js";
import {
  POPUP_TEMPLATES,
  TEMPLATE_CATEGORIES,
  filterTemplates,
  isValidTemplateId,
} from "../app/utils/popup-templates.js";

test("normalizeAppearance keeps only valid known keys", () => {
  assert.deepEqual(
    normalizeAppearance({
      backgroundColor: "#AABBCC",
      textColor: "red",
      borderRadius: "20",
      position: "top-left",
      shadow: "strong",
      imageSize: "huge",
      animation: "fade",
      showClose: false,
      extra: "x",
    }),
    {
      backgroundColor: "#aabbcc",
      borderRadius: 20,
      position: "top-left",
      shadow: "strong",
      animation: "fade",
      showClose: false,
    },
  );
});

test("normalizeAppearance clamps the radius and rejects non-objects", () => {
  assert.equal(normalizeAppearance({ borderRadius: 99 }).borderRadius, 30);
  assert.equal(normalizeAppearance({ borderRadius: -4 }).borderRadius, 0);
  assert.deepEqual(normalizeAppearance("nope"), {});
  assert.deepEqual(normalizeAppearance(null), {});
  assert.deepEqual(normalizeAppearance({ textColor: "#fff" }), { textColor: "#ffffff" });
});

test("parseStoredAppearance tolerates bad JSON", () => {
  assert.deepEqual(parseStoredAppearance("{broken"), {});
  assert.deepEqual(parseStoredAppearance(undefined), {});
  assert.deepEqual(parseStoredAppearance('{"shadow":"none"}'), { shadow: "none" });
});

test("defaults match the Theme Editor defaults", () => {
  assert.equal(APPEARANCE_DEFAULTS.backgroundColor, "#ffffff");
  assert.equal(APPEARANCE_DEFAULTS.textColor, "#111111");
  assert.equal(APPEARANCE_DEFAULTS.borderRadius, 12);
  assert.equal(APPEARANCE_DEFAULTS.position, "bottom-right");
  assert.equal(APPEARANCE_DEFAULTS.showClose, true);
});

test("there are six designs, each with valid categories", () => {
  assert.deepEqual(
    POPUP_TEMPLATES.map((t) => t.id),
    ["default", "valentine", "technology", "halloween", "success", "elegantDark"],
  );
  assert.ok(isValidTemplateId("elegantDark"));
  for (const template of POPUP_TEMPLATES) {
    assert.ok(template.categories.length > 0);
    for (const category of template.categories) assert.ok(TEMPLATE_CATEGORIES.some((c) => c.id === category));
  }
});

test("filterTemplates filters by category", () => {
  assert.equal(filterTemplates("all").length, 6);
  assert.deepEqual(filterTemplates("dark").map((t) => t.id), ["technology", "halloween", "elegantDark"]);
  assert.deepEqual(filterTemplates("minimal").map((t) => t.id), ["default"]);
});
