/// <reference types="tree-sitter-cli/dsl" />

/**
 * First words of the steps with a fixed form. A line that starts with another word is a
 * `description`, highlighted as a comment; `do` starts one, so do not add it to this array.
 */
const steps = ["persist", "invalidate", "transition", "open", "close", "toggle", "update", "run"];

/** Rules, field types, events on elements, and conditions are not listed here: `@viewspec/core` checks them. */
export default grammar({
  name: "viewspec",

  externals: ($) => [$._newline, $._indent, $._dedent, $._error_sentinel],
  extras: () => [/\s/, "\uFEFF"],
  word: ($) => $.identifier,

  rules: {
    document: ($) =>
      repeat(choice($.screen, $.form, $.state, $.resource, $.show, $.disable, $.when, $.action)),

    screen: ($) => seq("screen", field("name", $.string), $._newline),

    form: ($) =>
      seq("form", field("name", $.type_name), optional($.action_reference), lines($, $.field)),
    field: ($) =>
      seq("field", field("name", $.identifier), lines($, choice($.label, $.type, $.validation))),
    label: ($) => seq("label", field("text", $.string), $._newline),
    type: ($) => seq("type", field("name", alias($.identifier, $.field_type)), $._newline),
    validation: ($) => seq("validation", lines($, $.rule)),
    rule: ($) =>
      seq(field("name", alias($.identifier, $.rule_name)), optional(argument($)), $._newline),

    state: ($) =>
      seq(choice("state", seq("shared", field("name", $.type_name))), lines($, $.property)),
    property: ($) =>
      seq(
        field("name", $.identifier),
        ":",
        optional("optional"),
        optional(seq("list", "of")),
        field("type", choice(alias($.identifier, $.value_type), $.type_name)),
        $._newline,
      ),
    resource: ($) => seq("resource", field("name", $.type_name), $._newline),

    show: ($) =>
      seq(
        "show",
        choice(
          seq(field("value", $._name), "in", field("text", $.string)),
          seq(field("text", $.string), valueCondition($)),
          seq(
            field("text", $.string),
            "when",
            field("region", $.string),
            "is",
            optional("not"),
            "at",
            "the",
            field("condition", alias(choice("start", "end"), $.condition)),
          ),
          seq(
            "each",
            "item",
            "in",
            field("value", $._name),
            "like",
            "the",
            "samples",
            "in",
            field("text", $.string),
          ),
        ),
        $._newline,
      ),

    disable: ($) =>
      seq("disable", field("text", $.string), optional(area($)), valueCondition($), $._newline),

    when: ($) =>
      seq(
        "when",
        choice(
          seq(
            optional(field("element", $.type_name)),
            field("text", $.string),
            repeat(seq(choice(",", "or", seq(",", "or")), field("text", $.string))),
            optional(area($)),
            field("event", $.event),
          ),
          field("event", alias($.screen_event, $.event)),
          seq(
            field("value", $._name),
            "becomes",
            optional("not"),
            field("condition", alias($.identifier, $.condition)),
          ),
        ),
        lines($, $._step),
      ),
    screen_event: () => seq("the", "screen", choice("opens", "closes")),
    _step: ($) => choice($.step, $.description),
    step: ($) =>
      seq(
        field("name", alias(choice(...steps), $.step_name)),
        optional(seq(argument($), optional(field("note", $.string)))),
        $._newline,
      ),
    description: ($) =>
      seq(
        choice(alias("do", $.step_name), $.identifier, $.type_name, $.string, $._word),
        repeat(choice($.identifier, $.type_name, $.number, $.string, $._word)),
        $._newline,
      ),

    action: ($) =>
      seq(
        "action",
        field("name", $.identifier),
        lines($, choice($.input, $.output, $.success, $.exception)),
      ),
    input: ($) => seq("input", lines($, $.reference)),
    output: ($) => seq("output", lines($, $.reference)),
    success: ($) => seq("success", lines($, $._step)),
    exception: ($) => seq("exception", lines($, $.case)),
    case: ($) => seq(field("name", $.identifier), lines($, $.message)),
    message: ($) => seq("message", field("text", $.string), $._newline),
    reference: ($) => seq(field("name", $.identifier), $._newline),

    action_reference: () => /@[A-Za-z][A-Za-z0-9]*/,
    identifier: () => /[a-z][A-Za-z0-9]*/,
    type_name: () => /[A-Z][A-Za-z0-9]*/,
    _name: ($) => choice($.identifier, $.type_name),
    event: () => token(prec(1, /is [a-z][a-z -]*|changes|comes into view/)),
    _word: () => token(prec(-1, /[^\s"]+/)),
    number: () => /-?\d+(\.\d+)?/,
    string: () => token(seq('"', /([^"\\\r\n]|\\[^\r\n])*/, '"')),
  },
});

function argument($) {
  return field("argument", choice($.string, $.number, $.identifier, $.type_name));
}

/** The `in "Area"` part of a `when` or `disable` line. */
function area($) {
  return seq("in", field("area", $.string));
}

/** The `when value is condition` end of a `show` or `disable` line. */
function valueCondition($) {
  return seq(
    "when",
    field("value", $._name),
    "is",
    optional("not"),
    field("condition", alias($.identifier, $.condition)),
  );
}

/** A line end, or nested lines of one kind. */
function lines($, line) {
  return choice($._newline, seq($._indent, repeat1(line), $._dedent));
}
