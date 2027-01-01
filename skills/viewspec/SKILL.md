---
name: viewspec
description: Writes, changes, and builds from ViewSpec documents, which describe a screen in plain text (.vl for what the user sees, .vsp for what it does) without naming a platform. Use when the user asks to describe, design, specify, or wireframe a screen in ViewSpec, mentions a .vl or .vsp file, or asks to build a screen from one.
---

# ViewSpec

A screen is two files with the same name: `login.vl` holds what the user sees, `login.vsp` holds what the screen does. Another arrangement of the same screen is one more layout beside them, such as `login.mobile.vl`. They state intent. They never name a platform, a framework, a component library, a color, or a pixel size.

| | `.vl` | `.vsp` |
| --- | --- | --- |
| Question it answers | What is visible, and where | What changes, and why |
| What it holds | Elements, texts, order, placement, spacing, and how the space moves (`pin`, `follow`, `snap`, `peek`, `lines`) | Values, rules, data, what the user does, outcomes, failures |

To place something, ask: do you need to know a user action, a value, data, or a failure to say it? If so, it goes in the `.vsp`; if not, in the `.vl`. What only the size of the space and the scroll position decide belongs in the `.vl`.

A `.vsp` connects to its layouts only through the file name, the screen name, and visible texts. Writing a text again is a reference, not a copy, and a reference to a text that no layout of the screen has is an error. The target of a `transition` (another screen) and the text of a `message` are not references.

Pick the job, then read only what it needs:

- **Write or change** the files: read [references/viewlayout.md](references/viewlayout.md) and [references/viewspec.md](references/viewspec.md) once. They are the complete languages; a word that is not in them is an error. Then follow "Write".
- **Build** a screen from the files: follow "Build".

## Write

1. List what the user asked for, one line each. Every line must end up in one of the two files. If the files exist already, change only what was asked.
2. Write the `.vl`: every text, control, and overlay the user can ever see, including empty, loading, and error texts. The `.vsp` says when they are there. Leave out a text that only a `message` shows.
3. Write the `.vsp`: only the parts the screen needs. It goes with the layouts that have its file name; no line names them.
4. Run the check and fix what it reports, warnings too:

   ```bash
   viewspec format login.vl login.vsp --write
   viewspec check login.vl login.vsp
   ```

   Name every layout of the screen. `check` prints each pair; exit 0 with no error or warning means no mistakes. If the command is missing, use `npx --yes @viewspec/cli` in its place.
5. Go through the list from step 1 again. `check` finds grammar mistakes, not a forgotten request.
6. Tell the user what you assumed and what the languages could not express. `viewspec preview login.vl` shows them the wireframe.

### An example

```vl
screen "Loans"

View
  Stack column gap=md
    Text "2 books on loan" size=xl
    Scroll vertical height=full
      List "Books" label=hidden
        Stack row between
          Text "Dune" lines=1
          Badge "3 days left"
          Button "Renew"
      Text "No books on loan."
    Link "Find a book"
```

```vsp
screen "Loans"

state
  count: number

resource Loans

show each item in Loans like the samples in "Books"
show count in "2 books on loan"
show "No books on loan." when Loans is empty

when "Renew" is pressed
  run renewLoan

when "Find a book" is pressed
  transition "Search"

action renewLoan
  input
    loanId
  success
    invalidate Loans
  exception
    reserved
      message "Someone is waiting for this book."
```

### Words for what is hard to explain

| The user says | Write |
| --- | --- |
| stays while the rest scrolls | put it beside the `Scroll`; inside the `Scroll`, use `pin` |
| a button inside a field | a `Button` inside the `Input` or `TextArea`, with `pin` |
| grows with the text, up to six lines | `lines=1-6` |
| cut off when too long | `lines=1` on the `Text` |
| only an icon | `Button "Close" label=hidden` with an `Icon` inside |
| text only a screen reader reads | `Text "…" label=hidden` |
| one page or card at a time | `Scroll horizontal snap`; `peek` shows the edge of the next one |
| stays at the newest message | `Scroll vertical follow=end` |
| dialog, sheet, menu, tooltip, toast | `Overlay` under `View`, with `placement=center`, `bottom`, `anchor`, or `corner` |
| the same button does something else in one dialog or list | `in` after its text: `when "Cancel" in "Delete order" is pressed` |
| drag to reorder, hold, right click | `is dragged`, `is long-pressed`, `is secondary-pressed or long-pressed` |
| load more at the end | `is scrolled to the end` |
| greyed out, cannot be pressed or changed until something | `disable "Send" when … is …`, with a `show` that says why |
| reload each time the screen is shown, stop on leaving | `when the screen opens`, `when the screen closes` |
| as soon as something becomes so by itself | `when … becomes true` (or `false`, `empty`, `not empty`) |

### Choices that go wrong

- **Another arrangement is another layout, not another `.vsp`.** For a mobile arrangement, write `login.mobile.vl` with the same `screen` name and keep the one `login.vsp`. A button that only one layout has is fine; its `when` goes in that `.vsp`.
- **A frame around screens is one screen.** Write a header and tab menu that surround several screens once, as a screen of its own, and say in the `summary` of each of its layouts where the screen inside goes. Every layout of a screen inside it names the frame: `summary "A month of days, shown inside the screen \"Shell\""`. `check` does not verify that name.
- **Say which one only when it matters.** `when "Cancel" in "Delete order" is pressed` narrows a line to an `Overlay`, `Section`, `Tab`, `List`, or `Table`. For a text in two dialogs, a line without `in` is an error unless other lines with `in` leave it only one.
- **Repeat a few samples, not the data.** Two or three rows stand for all of them, with `show each item in … like the samples in …`. One `when` for the button of a sample covers every item.
- **`show` or `when`.** `show` says while a text is there; `when` says what happens at one moment: the user acts, the screen opens or closes, or a value `becomes` something. "While the list is empty" is a `show`.
- **`action` is for work that can fail, a form, or steps used twice.** Opening a menu is a step under `when`.
- **`invalidate` only loads again.** Archiving, deleting, or sending something is an `action`; `invalidate` follows in its `success`.
- **`@action` already submits the form.** The button of a form needs no `when`, unless something else happens on that press.
- **`regex` means "contains".** For digits only, write `regex "^[0-9]+$"`.
- **What must wait for success goes under `success`,** not after `run`.
- **A failure is an `exception`, which holds only a `message`.** When more must happen, say it as a step after the `run`: `do load the books again if the book was reserved`.
- **Every step in free words starts with `do`.** A line under `when` or `success` that starts with any other word than a step is an error. A text that a `do` line quotes must be on the screen, spelled as in the `.vl`; `check` reports a missing one as an error.
- **A rule without a keyword is a `do` step.** "Only the first time" or "after five seconds" becomes `do` and one short sentence under the `when` or `success` it belongs to. Do not invent a keyword.
- **A timer has no word yet.** Do not write an `action` that nothing runs. Tell the user what is missing from the files. And `when the screen closes` may not run, so it is not for saving.
- **Most fields have no `type`.** Write it only for `password`, `number`, `date`, `datetime`, or `file`, and only when the control is an `Input`.
- **Labels connect the files.** A `field` label, a `when`, a `show`, a `disable`, and an `open` repeat the text of the `.vl` exactly.

## Build

1. Take the platform, framework, and component library from the user or from the project. If neither says, ask. Never choose them silently.
2. Run `viewspec check` on the `.vsp` and every layout of it. Report what does not match instead of guessing.
3. Read every `.vl` of the screen, then the `.vsp`. When a `summary` names a screen that surrounds this one, read that screen's files too, and build the frame once, around the screens inside it. Look a word up in the references when its meaning is not certain.
4. Use the project's own components. Keep the structure, the texts, and every `when`, `show`, `disable`, `validation`, and `exception`. Add no behavior that is not in the files.
5. `resource`, `persist`, and `transition` state intent. Map them to what the project already uses for data, storage, and navigation; a password or token belongs in storage made for secrets.
6. Leave the `.vl` and `.vsp` as they are. When they are wrong or incomplete, say so and ask.
7. Report your assumptions, and check each `when` and `exception` in the running screen or a test.
