# MCP Integration Plan

[한국어](../ko/agents/mcp-integration.md)

ViewSpec may provide an MCP server so coding agents can consume `.vl` and `.vsp` files through structured tools instead of ad hoc text parsing.

This is an integration surface, not a runtime and not a code generator.

## Goals

- Give agents a stable way to parse and validate ViewSpec documents.
- Return structured diagnostics and relationships between layout and behavior.
- Expose human preview generation as a secondary capability.
- Keep implementation framework selection outside the MCP server.

## Non-goals

- No automatic framework selection.
- No React, Flutter, SwiftUI, Android, iOS, desktop, or TUI code generation by default.
- No API client generation.
- No runtime execution of `.vl` or `.vsp` files.
- No editable generated artifacts.

## Planned Package

The planned package is:

```text
@viewspec/mcp-server
```

It remains private until the tool contract is validated by examples and agent usage.

## Candidate Tools

```text
viewspec.parse_viewlayout
viewspec.parse_viewspec
viewspec.validate_document
viewspec.validate_pair
viewspec.format_document
viewspec.extract_agent_contract
viewspec.render_ascii_preview
viewspec.render_svg_preview
```

## Candidate Resources

```text
viewspec://language/viewlayout
viewspec://language/viewspec
viewspec://guides/agent
viewspec://examples/{exampleName}
```

## Agent Contract Output

`viewspec.extract_agent_contract` should return:

- screen name,
- visible hierarchy,
- form and field map,
- action map,
- resource dependencies,
- state declarations,
- success outcomes,
- exception outcomes,
- persistence requests,
- invalidation requests,
- transitions,
- diagnostics,
- assumptions required before implementation.

## Preview Output

ASCII and SVG tools should return derived previews only. Agents may use them to explain or review a document, but must not treat preview output as source.

## Implementation Sequence

1. Stabilize parser and formatter behavior in `@viewspec/core`.
2. Validate `.vl` and `.vsp` examples against real UI implementation tasks.
3. Define the MCP schema with tests.
4. Implement read-only parse and validation tools.
5. Add formatting tools.
6. Add preview rendering tools after renderer packages are implemented.
