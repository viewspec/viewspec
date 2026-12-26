/// <reference types="tree-sitter-cli/dsl" />

const quoted = seq('"', /([^"\\\r\n]|\\[^\r\n])*/, '"');

/** Element and attribute names are not listed here: `@viewspec/core` checks them. */
export default grammar({
  name: "viewlayout",

  externals: ($) => [$._newline, $._indent, $._dedent, $._error_sentinel],
  extras: () => [/\s/, "\uFEFF"],
  word: ($) => $.attribute_name,

  rules: {
    document: ($) => repeat(choice($.screen, $.summary, $.element)),

    screen: ($) => seq("screen", field("name", $.string), $._newline),
    summary: ($) => seq("summary", field("text", $.string), $._newline),

    element: ($) =>
      seq(
        field("name", $.element_name),
        repeat(choice(field("text", $.string), $.attribute)),
        choice($._newline, $.children),
      ),
    children: ($) => seq($._indent, repeat1($.element), $._dedent),

    attribute: ($) =>
      seq(
        field("name", $.attribute_name),
        optional(
          seq(
            token.immediate("="),
            optional(field("value", choice($.value, alias($._joined_string, $.string)))),
          ),
        ),
      ),

    element_name: () => /[A-Z][A-Za-z0-9]*/,
    attribute_name: () => /[a-z][A-Za-z0-9-]*/,
    value: () => token.immediate(/[^\s"=]+/),
    string: () => token(quoted),
    _joined_string: () => token.immediate(quoted),
  },
});
