# Everyday patterns

Ten patterns that take many words to explain to a person or an agent, each written as a layout document and a spec document.

| Pattern | What is hard to explain | How it is written |
| --- | --- | --- |
| [Message composer](message-composer.vl) | The send button stays at the bottom right inside the field, which grows to six lines | `lines=1-6`, `pin=bottom-right` |
| [Chat](chat.vl) | New messages stay in view, unless the user is reading older ones | `follow=end`, `show … is not at the end` |
| [Payments table](payments-table.vl) | The header and the first column stay while the rest scrolls | `Row header pin=top`, `pin=left`, one `Scroll` for each direction |
| [Filter drawer](filter-drawer.vl) | Only the choices scroll; the button is always visible | a `Scroll` beside a `Button` |
| [Documentation](documentation.vl) | Three columns scroll on their own, and the current section is marked | three `Scroll`, `comes into view` |
| [Hiding header](hiding-header.vl) | The header leaves on the way down and returns on the way up | `pin=top`, `is scrolled down` |
| [Photo carousel](carousel.vl) | One photo at a time, with the edge of the next one | `snap`, `peek` |
| [Contacts](contacts.vl) | The letter of a group stays until the next group arrives | `pin=top` inside each `List` |
| [Country search](country-search.vl) | Suggestions are as wide as the field and scroll when there are many | `width=anchor`, `height=sm` |
| [Task order](task-order.vl) | A handle reorders the tasks, and long titles are cut off | `is dragged`, `lines=1` |

## Sources

The texts are our own. The behavior follows common practice, as described by [shadcn/ui](https://ui.shadcn.com/docs/components), [React Aria](https://react-aria.adobe.com/), [Starlight](https://starlight.astro.build/), [NN/g](https://www.nngroup.com/articles/sticky-headers/), and [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_scroll_snap/Basic_concepts).
