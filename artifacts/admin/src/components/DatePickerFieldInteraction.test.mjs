import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const component = readFileSync(join(__dirname, "DatePickerField.tsx"), "utf8");

assert.match(
  component,
  /<input[\s\S]*?onPointerDown=\{\(e\) => e\.stopPropagation\(\)\}[\s\S]*?onClick=\{\(e\) => e\.stopPropagation\(\)\}[\s\S]*?data-testid=\{testId\}/,
  "DatePickerField input should stop pointer events from toggling the popover closed",
);

assert.match(
  component,
  /<CalendarIcon[\s\S]*?onPointerDown=\{\(e\) => e\.stopPropagation\(\)\}[\s\S]*?onClick=\{\(e\) => \{[\s\S]*?e\.stopPropagation\(\);[\s\S]*?setOpen\(\(v\) => !v\)/,
  "DatePickerField calendar icon should toggle the popover without bubbling to PopoverTrigger",
);

console.log("DatePickerField interaction source checks passed");
