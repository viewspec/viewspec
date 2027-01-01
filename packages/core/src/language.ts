/** How an attribute value is written in a `.vl` document. */
export type AttributeValue =
  | { type: "flag" }
  | { type: "choice"; values: readonly string[] }
  | { type: "integer"; min: number; max: number }
  | { type: "ratio" }
  | { type: "lines" }
  | { type: "text" };

export interface AttributeDefinition {
  name: string;
  summary: string;
  value: AttributeValue;
  /** Attributes with the same group cannot be combined on one element. */
  group?: string;
  /** Values that only some elements take, with the names of those elements. */
  limited?: Readonly<Record<string, readonly string[]>>;
}

export interface ElementDefinition {
  name: string;
  summary: string;
  example: string;
  /** Whether the element is written with double-quoted text after its name. */
  text: "required" | "optional" | "none";
  /** Direction words that must follow the element name, such as `column` or `row`. */
  directions?: readonly string[];
  attributes: readonly string[];
  /** Element names allowed directly inside this element. */
  children: readonly string[];
}

/** What must follow a `.vsp` keyword on the same line. */
export type KeywordArgument =
  | { type: "none" }
  | { type: "text" }
  | { type: "number" }
  | { type: "count" }
  | { type: "camelName" }
  | { type: "pascalName" }
  | { type: "form" }
  | { type: "show" }
  | { type: "disable" }
  | { type: "when" }
  | { type: "update" }
  | { type: "words" }
  | { type: "choice"; values: readonly string[] };

export interface KeywordDefinition {
  name: string;
  /** Keywords this one can be nested in; `document` is the top level. */
  parents: readonly string[];
  summary: string;
  example: string;
  argument: KeywordArgument;
  /** How often the keyword can be written in one parent; once when absent. */
  repeats?: "withOtherName" | "freely";
}

/** Values that `type` takes. */
export const fieldTypes: readonly string[] = ["password", "number", "date", "datetime", "file"];

const scale = ["none", "sm", "md", "lg"] as const;
const widths = ["sm", "md", "lg", "full", "anchor"] as const;

/**
 * Values that `type` took before, which the element in the layout document now says,
 * each with the elements that say it.
 */
export const earlierFieldTypes: ReadonlyMap<string, readonly string[]> = new Map([
  ["text", []],
  ["select", ["Select"]],
  ["checkbox", ["Checkbox", "Switch"]],
  ["radio", ["Radio"]],
  ["textarea", ["TextArea"]],
]);

export const attributes: readonly AttributeDefinition[] = [
  {
    name: "start",
    summary: "Places the content at the reading-start side.",
    value: { type: "flag" },
    group: "alignment",
  },
  {
    name: "center",
    summary: "Places the content in the horizontal center.",
    value: { type: "flag" },
    group: "alignment",
  },
  {
    name: "end",
    summary: "Places the content at the reading-end side.",
    value: { type: "flag" },
    group: "alignment",
  },
  {
    name: "between",
    summary: "Spreads the children so the first and last touch the edges.",
    value: { type: "flag" },
    group: "alignment",
  },
  {
    name: "around",
    summary: "Spreads the children with equal space around each one.",
    value: { type: "flag" },
    group: "alignment",
  },
  {
    name: "gap",
    summary: "Space between children.",
    value: { type: "choice", values: scale },
  },
  {
    name: "padding",
    summary: "Space between the edge and the content.",
    value: { type: "choice", values: scale },
  },
  {
    name: "width",
    summary:
      "Relative width; `full` takes all remaining space. On an Overlay, `anchor` is the width of the element that opened it.",
    value: { type: "choice", values: widths },
    limited: { anchor: ["Overlay"] },
  },
  {
    name: "height",
    summary:
      "`full` takes all available height. A Scroll with `sm`, `md`, or `lg` grows to that relative height, and then its content scrolls.",
    value: { type: "choice", values: ["sm", "md", "lg", "full"] },
    limited: { sm: ["Scroll"], md: ["Scroll"], lg: ["Scroll"] },
  },
  {
    name: "columns",
    summary: "Number of equal columns.",
    value: { type: "integer", min: 1, max: 12 },
  },
  {
    name: "size",
    summary: "Text size relative to body text (`md`).",
    value: { type: "choice", values: ["sm", "md", "lg", "xl"] },
  },
  {
    name: "label",
    summary: "`hidden` does not draw the quoted text and keeps it for assistive technology.",
    value: { type: "choice", values: ["hidden"] },
  },
  {
    name: "placeholder",
    summary: "Example text shown while the control is empty.",
    value: { type: "text" },
  },
  {
    name: "slots",
    summary: "Number of single-character boxes, for one-time codes.",
    value: { type: "integer", min: 1, max: 12 },
  },
  {
    name: "value",
    summary: "Filled share in percent; a Progress without it is still working.",
    value: { type: "integer", min: 0, max: 100 },
  },
  {
    name: "kind",
    summary: "Chart shape; `bar` when omitted.",
    value: { type: "choice", values: ["bar", "line", "area", "pie"] },
  },
  {
    name: "shape",
    summary: "`circle` for avatars and other round media.",
    value: { type: "choice", values: ["circle"] },
  },
  {
    name: "ratio",
    summary: "Width to height, such as `16:9`.",
    value: { type: "ratio" },
  },
  {
    name: "placement",
    summary: "`anchor` appears next to the element that opened it; `center` when omitted.",
    value: {
      type: "choice",
      values: ["center", "top", "right", "bottom", "left", "corner", "anchor"],
    },
  },
  {
    name: "reading",
    summary: "Reading direction of the screen; `ltr` when omitted.",
    value: { type: "choice", values: ["ltr", "rtl"] },
  },
  {
    name: "header",
    summary: "Marks a table row that names the columns.",
    value: { type: "flag" },
  },
  {
    name: "pin",
    summary:
      "Stays at this side while other content moves: of the closest Scroll in that direction, or of the Layer, Input, TextArea, or screen it is in.",
    value: {
      type: "choice",
      values: [
        "top",
        "right",
        "bottom",
        "left",
        "top-left",
        "top-right",
        "bottom-left",
        "bottom-right",
      ],
    },
  },
  {
    name: "lines",
    summary:
      "Most lines of a Text, which then ends in `…`. A TextArea with `3` is always three lines tall; with `1-6` it grows from one line to six. Then its text scrolls.",
    value: { type: "lines" },
  },
  {
    name: "follow",
    summary: "`end` keeps new content in view, until the user scrolls away from the end.",
    value: { type: "choice", values: ["end"] },
  },
  {
    name: "snap",
    summary: "Scrolling stops at the start of an item, never between two.",
    value: { type: "flag" },
  },
  {
    name: "peek",
    summary: "Shows a part of the next item at the edge.",
    value: { type: "flag" },
  },
];

const alignment = ["start", "center", "end", "between", "around"] as const;
const sizing = ["width", "height"] as const;
const inlineContent = ["Text", "Icon", "Image", "Badge"] as const;
const flowContent = [
  "Stack",
  "Grid",
  "Layer",
  "Scroll",
  "Form",
  "Card",
  "List",
  "Section",
  "Tabs",
  "Table",
  "Text",
  "Icon",
  "Image",
  "Badge",
  "Divider",
  "Skeleton",
  "Button",
  "Link",
  "Input",
  "TextArea",
  "Select",
  "Radio",
  "Checkbox",
  "Switch",
  "Slider",
  "Calendar",
  "Progress",
  "Chart",
] as const;

const fieldContent = ["Button", ...inlineContent] as const;

const definitions: readonly ElementDefinition[] = [
  {
    name: "View",
    summary: "The whole screen. Every document has exactly one.",
    example: 'View\n  Text "Welcome"',
    text: "none",
    attributes: ["reading"],
    children: [...flowContent, "Overlay"],
  },
  {
    name: "Stack",
    summary: "Places children one after another in a column or a row.",
    example: 'Stack row gap=md\n  Button "Cancel"\n  Button "Save"',
    text: "none",
    directions: ["column", "row"],
    attributes: [...alignment, "gap", "padding", ...sizing],
    children: flowContent,
  },
  {
    name: "Grid",
    summary: "Places children in equal columns, wrapping to new rows.",
    example: "Grid columns=3 gap=md\n  Card\n  Card\n  Card",
    text: "none",
    attributes: ["columns", "gap", "padding", ...sizing],
    children: flowContent,
  },
  {
    name: "Layer",
    summary: "Draws children on top of each other; the last one is in front.",
    example: 'Layer\n  Image "Background"\n  Text "Caption"',
    text: "none",
    attributes: sizing,
    children: flowContent,
  },
  {
    name: "Scroll",
    summary: "A region that scrolls when its content does not fit.",
    example: "Scroll vertical\n  List",
    text: "none",
    directions: ["vertical", "horizontal"],
    attributes: [...sizing, "follow", "snap", "peek"],
    children: flowContent,
  },
  {
    name: "Form",
    summary: "Groups controls that are submitted together.",
    example: 'Form\n  Input "Email"\n  Button "Save"',
    text: "none",
    attributes: ["width"],
    children: flowContent,
  },
  {
    name: "Card",
    summary: "A bordered block of related content.",
    example: 'Card\n  Text "Monthly revenue"',
    text: "none",
    attributes: sizing,
    children: flowContent,
  },
  {
    name: "List",
    summary: "Repeated items; each direct child is one item. The text is its title.",
    example: 'List "Tasks"\n  Text "First item"\n  Text "Second item"',
    text: "optional",
    attributes: ["label", "width"],
    children: flowContent,
  },
  {
    name: "Section",
    summary: "A titled part of the screen that can be shown or hidden in place.",
    example: 'Section "Shipping options"\n  Text "Standard, 5-7 days"',
    text: "required",
    attributes: ["label", "width"],
    children: flowContent,
  },
  {
    name: "Tabs",
    summary: "Shows one of several panels at a time.",
    example: 'Tabs\n  Tab "Overview"\n    Text "12 active projects"',
    text: "none",
    attributes: ["width"],
    children: ["Tab"],
  },
  {
    name: "Tab",
    summary: "One panel of Tabs; the text is its label.",
    example: 'Tab "Overview"\n  Text "12 active projects"',
    text: "required",
    attributes: [],
    children: flowContent,
  },
  {
    name: "Table",
    summary: "Rows and columns of data; the text is its caption.",
    example: 'Table "Invoices"\n  Row header\n    Text "Number"\n  Row\n    Text "INV001"',
    text: "required",
    attributes: ["label", "width"],
    children: ["Row"],
  },
  {
    name: "Row",
    summary: "One table row; each direct child is one cell.",
    example: 'Row\n  Text "INV001"\n  Text "$250.00"',
    text: "none",
    attributes: ["header"],
    children: flowContent,
  },
  {
    name: "Overlay",
    summary: "Content above the screen that appears on demand: dialog, sheet, menu, tooltip.",
    example: 'Overlay "Delete project?" placement=center\n  Button "Delete"',
    text: "required",
    attributes: ["placement", "label", "width"],
    children: flowContent,
  },
  {
    name: "Text",
    summary: "Text; with `label=hidden` it is not drawn and only assistive technology reads it.",
    example: 'Text "Welcome back" size=lg',
    text: "required",
    attributes: ["label", "size", "width", "lines"],
    children: [],
  },
  {
    name: "Icon",
    summary: "A small picture; the text names what it shows.",
    example: 'Icon "search"',
    text: "required",
    attributes: [],
    children: [],
  },
  {
    name: "Image",
    summary: "A picture; the text describes it.",
    example: 'Image "Product photo" ratio=16:9',
    text: "required",
    attributes: ["shape", "ratio", ...sizing],
    children: [],
  },
  {
    name: "Badge",
    summary: "A short label in a small outline: status, count, or keyboard key.",
    example: 'Badge "Paid"',
    text: "required",
    attributes: [],
    children: [],
  },
  {
    name: "Divider",
    summary: "A line between content, with optional text on it.",
    example: 'Divider "Or continue with"',
    text: "optional",
    attributes: ["label"],
    children: [],
  },
  {
    name: "Skeleton",
    summary: "An empty shape shown where content is still loading.",
    example: "Skeleton shape=circle",
    text: "none",
    attributes: ["shape", ...sizing],
    children: [],
  },
  {
    name: "Button",
    summary: "Something the user presses to act.",
    example: 'Button "Save changes"',
    text: "required",
    attributes: ["label", "width"],
    children: inlineContent,
  },
  {
    name: "Link",
    summary: "Text the user presses to go somewhere.",
    example: 'Link "Forgot password?"',
    text: "required",
    attributes: ["label", "width"],
    children: inlineContent,
  },
  {
    name: "Input",
    summary: "One line of text entry.",
    example: 'Input "Email" placeholder="name@example.com"',
    text: "required",
    attributes: ["label", "placeholder", "slots", "width"],
    children: fieldContent,
  },
  {
    name: "TextArea",
    summary: "Several lines of text entry.",
    example: 'TextArea "Message" lines=1-6\n  Button "Send" pin=bottom-right',
    text: "required",
    attributes: ["label", "placeholder", "lines", "width"],
    children: fieldContent,
  },
  {
    name: "Select",
    summary: "Picks from a list that opens on demand.",
    example: 'Select "Fruit" placeholder="Select a fruit"\n  Option "Apple"',
    text: "required",
    attributes: ["label", "placeholder", "width"],
    children: ["Option"],
  },
  {
    name: "Radio",
    summary: "Picks exactly one of the visible options.",
    example: 'Radio "Plan"\n  Option "Monthly"\n  Option "Yearly"',
    text: "required",
    attributes: ["label", "width"],
    children: ["Option"],
  },
  {
    name: "Option",
    summary: "One choice of a Select or Radio.",
    example: 'Option "Monthly"',
    text: "required",
    attributes: ["label"],
    children: inlineContent,
  },
  {
    name: "Checkbox",
    summary: "A box that is checked or not.",
    example: 'Checkbox "Accept terms"',
    text: "required",
    attributes: ["label", "width"],
    children: [],
  },
  {
    name: "Switch",
    summary: "Turns one setting on or off at once.",
    example: 'Switch "Airplane mode"',
    text: "required",
    attributes: ["label", "width"],
    children: [],
  },
  {
    name: "Slider",
    summary: "Picks a number by dragging along a line.",
    example: 'Slider "Volume" value=75',
    text: "required",
    attributes: ["label", "value", "width"],
    children: [],
  },
  {
    name: "Calendar",
    summary: "A month from which the user picks dates.",
    example: 'Calendar "Due date"',
    text: "required",
    attributes: ["label"],
    children: [],
  },
  {
    name: "Progress",
    summary: "Shows how much work is done.",
    example: 'Progress "Uploading" value=64',
    text: "required",
    attributes: ["label", "value", "width"],
    children: [],
  },
  {
    name: "Chart",
    summary: "A drawing of data; the text names it.",
    example: 'Chart "Visitors per month" kind=bar',
    text: "required",
    attributes: ["label", "kind", ...sizing],
    children: [],
  },
];

const pinnable: ReadonlySet<string> = new Set([...flowContent, "Row"]);

export const elements: readonly ElementDefinition[] = definitions.map((element) =>
  pinnable.has(element.name) ? { ...element, attributes: [...element.attributes, "pin"] } : element,
);

/** Controls that a `.vsp` field can be connected to by label. */
export const controlElements: ReadonlySet<string> = new Set([
  "Input",
  "TextArea",
  "Select",
  "Radio",
  "Checkbox",
  "Switch",
  "Slider",
  "Calendar",
]);

/** Controls whose `.vsp` field can say its `type`; other controls already say their kind. */
export const typedElements: readonly string[] = ["Input"];

/** The elements that each showing or hiding outcome can name. */
export const revealElements: ReadonlyMap<string, readonly string[]> = new Map([
  ["open", ["Overlay", "Section", "Tab"]],
  ["close", ["Overlay", "Section"]],
  ["toggle", ["Overlay", "Section"]],
]);

/** Elements whose text `in` can name, to mean only what is inside them. */
export const areaElements: ReadonlySet<string> = new Set([
  "Overlay",
  "Section",
  "Tab",
  "List",
  "Table",
]);

/** The word of a `when` or `disable` line that names an area element. */
export const areaWord = {
  name: "in",
  summary:
    'Means only what is inside an Overlay, Section, Tab, List, or Table: `"Cancel" in "Delete order"`.',
};

/** Elements that a `when` line can name. */
export const interactiveElements: ReadonlySet<string> = new Set(
  elements.flatMap(({ name, text }) => (text === "none" || name === "Overlay" ? [] : [name])),
);

/** Elements that a `disable` line can name. */
export const disableElements: ReadonlySet<string> = new Set([
  "Button",
  "Link",
  ...controlElements,
  "Option",
  "Tab",
]);

/** Elements whose text a `show` line can name. */
export const textElements: ReadonlySet<string> = new Set(
  elements.flatMap(({ name, text }) => (text === "none" ? [] : [name])),
);

/** Elements whose content a `show each` line can repeat. */
export const repeatedElements: readonly string[] = ["Table", "List"];

/** Conditions a value can meet, as in `show "None" when Items is empty`. */
export const conditions: readonly string[] = ["empty", "not empty", "true", "false"];

/** What a value can hold, besides one item of a resource. */
export const valueTypes: readonly string[] = ["text", "number", "boolean", "date"];

export interface EventDefinition {
  name: string;
  summary: string;
}

/** How the user can interact with an element, in words that need no particular device. */
export const events: readonly EventDefinition[] = [
  { name: "is pressed", summary: "The user activates it by touch, pointer, or key." },
  { name: "changes", summary: "The user changes the value it holds." },
  { name: "is long-pressed", summary: "The user presses it and holds." },
  {
    name: "is secondary-pressed or long-pressed",
    summary: "The user asks for more options, such as with a right click or by holding.",
  },
  {
    name: "is pointed at or pressed",
    summary: "The pointer rests on it, or the user presses it where there is no pointer.",
  },
  {
    name: "is pointed at or focused",
    summary:
      "The pointer or the keyboard focus rests on it. What this opens closes again when it leaves.",
  },
  { name: "is dragged", summary: "The user moves it, by dragging or with keys." },
  { name: "is scrolled down", summary: "The user scrolls toward the end of the region it is in." },
  { name: "is scrolled up", summary: "The user scrolls toward the start of the region it is in." },
  { name: "is scrolled to the end", summary: "Its last item is reached by scrolling." },
  { name: "is scrolled to the start", summary: "Its first item is reached by scrolling." },
  { name: "comes into view", summary: "Scrolling makes it visible." },
];

/** What can happen to the screen itself, without the user touching an element. */
export const screenEvents: readonly EventDefinition[] = [
  {
    name: "the screen opens",
    summary: "Moving to the screen shows it, for the first time or again.",
  },
  {
    name: "the screen closes",
    summary:
      "Moving away leaves the screen. It may not run when the app is forced to end, so do not save anything there.",
  },
];

/** How a value can change to meet one of the conditions, as in `when Trips becomes empty`. */
export const valueChanges: readonly string[] = conditions.map(
  (condition) => `becomes ${condition}`,
);

const stepParents = ["when", "success"];

const none: KeywordArgument = { type: "none" };
const text: KeywordArgument = { type: "text" };
const number: KeywordArgument = { type: "number" };
const count: KeywordArgument = { type: "count" };
const camelName: KeywordArgument = { type: "camelName" };
const pascalName: KeywordArgument = { type: "pascalName" };

export const keywords: readonly KeywordDefinition[] = [
  {
    name: "screen",
    parents: ["document"],
    summary: "Names the screen this document describes.",
    example: 'screen "Login"',
    argument: text,
  },
  {
    name: "form",
    parents: ["document"],
    repeats: "withOtherName",
    summary: "Groups fields and names the action that submits them.",
    example: 'form LoginForm @login\n  field email\n    label "Email"',
    argument: { type: "form" },
  },
  {
    name: "state",
    parents: ["document"],
    summary: "Values used by this screen only.",
    example: "state\n  goal: number\n  coupon: optional text\n  selected: list of text",
    argument: none,
  },
  {
    name: "shared",
    parents: ["document"],
    repeats: "withOtherName",
    summary: "Values shared with other screens.",
    example: "shared FilterState\n  keyword: text",
    argument: pascalName,
  },
  {
    name: "resource",
    parents: ["document"],
    repeats: "withOtherName",
    summary: "External data the screen reads.",
    example: "resource Products",
    argument: pascalName,
  },
  {
    name: "show",
    parents: ["document"],
    repeats: "freely",
    summary:
      "Connects a value to a text of the layout document, says when a text is there, or repeats the samples of a Table or List.",
    example:
      'show goal in "350"\nshow "No results." when Payments is empty\nshow "Latest messages" when "Messages" is not at the end\nshow each item in Payments like the samples in "Payments"',
    argument: { type: "show" },
  },
  {
    name: "disable",
    parents: ["document"],
    repeats: "freely",
    summary: "Says when an element of the layout document is visible but cannot be used.",
    example: 'disable "Search" when isDriving is true\ndisable "Pay" when Items is empty',
    argument: { type: "disable" },
  },
  {
    name: "when",
    parents: ["document"],
    repeats: "freely",
    summary:
      "Lists what happens when the user interacts with the elements that have these labels, when the screen opens or closes, or when a value becomes true, false, empty, or not empty. Name the element, as in `when Link`, when different elements share a label.",
    example: 'when "Cancel" or "Close" is pressed\n  close "Edit profile"',
    argument: { type: "when" },
  },
  {
    name: "action",
    parents: ["document"],
    repeats: "withOtherName",
    summary: "Steps with a name: for submitting a form, for work that can fail, or for reuse.",
    example: 'action login\n  input\n    email\n  success\n    transition "Home"',
    argument: camelName,
  },
  {
    name: "field",
    parents: ["form"],
    repeats: "withOtherName",
    summary: "One value the form collects.",
    example: 'field email\n  label "Email"',
    argument: camelName,
  },
  {
    name: "label",
    parents: ["field"],
    summary: "The text of the matching control in the layout document.",
    example: 'label "Email"',
    argument: text,
  },
  {
    name: "type",
    parents: ["field"],
    summary: "A kind of value that the element in the layout document does not say.",
    example: "type password",
    argument: { type: "choice", values: fieldTypes },
  },
  {
    name: "validation",
    parents: ["field"],
    summary: "Rules the value must meet before the form is submitted.",
    example: "validation\n  required\n  min 8",
    argument: none,
  },
  {
    name: "required",
    parents: ["validation"],
    summary: "The value cannot be empty.",
    example: "required",
    argument: none,
  },
  {
    name: "email",
    parents: ["validation"],
    summary: "The value must be an email address.",
    example: "email",
    argument: none,
  },
  {
    name: "url",
    parents: ["validation"],
    summary: "The value must be a URL.",
    example: "url",
    argument: none,
  },
  {
    name: "min",
    parents: ["validation"],
    summary: "Smallest number, or fewest characters for text.",
    example: "min 8",
    argument: number,
  },
  {
    name: "max",
    parents: ["validation"],
    summary: "Largest number, or most characters for text.",
    example: "max 100",
    argument: number,
  },
  {
    name: "length",
    parents: ["validation"],
    summary: "Exact number of characters.",
    example: "length 6",
    argument: count,
  },
  {
    name: "regex",
    parents: ["validation"],
    repeats: "freely",
    summary: "A pattern the value must contain.",
    example: 'regex "[0-9]"',
    argument: text,
  },
  {
    name: "match",
    parents: ["validation"],
    summary: "The value must equal another field of the form.",
    example: "match password",
    argument: camelName,
  },
  {
    name: "input",
    parents: ["action"],
    summary: "Values the action needs.",
    example: "input\n  email",
    argument: none,
  },
  {
    name: "output",
    parents: ["action"],
    summary: "Values the action produces.",
    example: "output\n  userId",
    argument: none,
  },
  {
    name: "success",
    parents: ["action"],
    summary: "What happens when the action works.",
    example: 'success\n  transition "Home"',
    argument: none,
  },
  {
    name: "exception",
    parents: ["action"],
    summary: "Named ways the action can fail.",
    example: 'exception\n  network\n    message "Check your connection"',
    argument: none,
  },
  {
    name: "update",
    parents: stepParents,
    repeats: "freely",
    summary: "Changes a value; the note says how when it is not obvious.",
    example: 'update goal "10 more"',
    argument: { type: "update" },
  },
  {
    name: "run",
    parents: ["when"],
    repeats: "freely",
    summary: "Runs an action of this document.",
    example: "run save",
    argument: camelName,
  },
  {
    name: "persist",
    parents: stepParents,
    repeats: "freely",
    summary: "Keeps a value after the screen is closed.",
    example: "persist accessToken",
    argument: camelName,
  },
  {
    name: "invalidate",
    parents: stepParents,
    repeats: "freely",
    summary: "Marks a resource as out of date.",
    example: "invalidate Products",
    argument: pascalName,
  },
  {
    name: "transition",
    parents: stepParents,
    summary: "Moves to another screen.",
    example: 'transition "Home"',
    argument: text,
  },
  {
    name: "open",
    parents: stepParents,
    repeats: "freely",
    summary: "Shows an Overlay, Section, or Tab of the layout document.",
    example: 'open "Edit profile"',
    argument: text,
  },
  {
    name: "close",
    parents: stepParents,
    repeats: "freely",
    summary: "Hides an Overlay or Section of the layout document.",
    example: 'close "Edit profile"',
    argument: text,
  },
  {
    name: "toggle",
    parents: stepParents,
    repeats: "freely",
    summary: "Shows an Overlay or Section when hidden, and hides it when shown.",
    example: 'toggle "Shipping options"',
    argument: text,
  },
  {
    name: "do",
    parents: stepParents,
    repeats: "freely",
    summary: "Says in free words what happens, when no other step fits.",
    example: "do copy the code",
    argument: { type: "words" },
  },
  {
    name: "message",
    parents: ["exceptionCase"],
    summary: "The text shown to the user when this failure happens.",
    example: 'message "Invalid email or password"',
    argument: text,
  },
];

/** Words that start a step; any other first word is an error. */
export const stepNames: readonly string[] = keywords.flatMap(({ name, parents }) =>
  parents.includes("when") ? [name] : [],
);

export function findElement(name: string): ElementDefinition | undefined {
  return elements.find((element) => element.name === name);
}

export function findAttribute(name: string): AttributeDefinition | undefined {
  return attributes.find((attribute) => attribute.name === name);
}

/** Lists the values of a `choice` attribute that this element takes. */
export function listChoices(
  { value, limited }: AttributeDefinition,
  element: ElementDefinition,
): readonly string[] {
  return value.type === "choice"
    ? value.values.filter((item) => limited?.[item]?.includes(element.name) !== false)
    : [];
}

export function findKeywords(parent: string): readonly KeywordDefinition[] {
  return keywords.filter((keyword) => keyword.parents.includes(parent));
}
