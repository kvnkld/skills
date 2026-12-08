# The content area

The shell is only right when what sits inside it lines up with it. This file covers the page frame inside the content region: headers, widths, lists and tables, states and copy. Values yield to the host design system.

## Page frame

- Two page widths, chosen per page type: **wide** (tables, boards, timelines) fills the content region up to about 1440px and centers beyond; **narrow** (settings, forms, documents) is a centered column of about 1024px or less.
- Page padding about 40px on desktop, 24px on tablets, 16px on phones. Add bottom clearance when a floating dock or tab bar overlaps content.
- The page title (about 20px semibold) sits inside the page, below the shell header; the shell header carries the breadcrumb. Do not repeat the same title (breadcrumb, header, page): a page with its own title ends the breadcrumb at the parent (`navigation.md`); on phones the header title replaces the page title. The title's text starts on the same x as the text of the rows below it (rows that inset their text for a hover fill inset the title by the same amount).
- Weight and style encode one thing each: if priority is shown with bold, every priority level uses the same scheme.
- Content left edges align to their headline. An empty icon column or an extra wrapper that pushes content right is a bug. Check every section of the page.
- Section headings above cards align with the card's inner text edge, not the card's outer edge.
- Top padding under a divider equals the left padding of the same block; logos and marks in cards sit as far from the top as from the left.

## Lists and tables in the shell

- Tables and lists start and end on the page padding; they never touch the content frame's edge, and their hover background stays within the content width. The column header and every row keep at least 8px of the content surface on every side, in every archetype, the inspector included. A header or a selected row that sits on the frame edge is a fail. The fill is the row itself. The row stays inside the list padding, so hover, pressed and selected never cover that inset and never touch the frame. A row that overflows its list (a flex item with `min-width: auto`) paints its fill through the padding. Set `min-width: 0` and let the columns shrink.
- Row hover is one fill step, the same grey as the shell's hover. No press scale on rows.
- Sticky table headers stick to the top of the content scroll container, under the shell header, with a hairline that matches the line token.
- No bottom line on the last row of a plain list. In a grouped, ruled list (group header, then rows separated by hairlines) the line under the group header and the line under the last row belong to the rows.
- **Hover fill replaces both adjacent hairlines.** In a ruled list, hovering, pressing, selecting or focusing a row fades the hairline above and the one below it, including the one directly under a group header and the one under the last row. No hairline may cut through or sit on the edge of a fill. Simplest structure: each row draws the line on its top edge, the last row of a group also on its bottom edge; the filled row hides its own lines and the next row's top line.
- Relative times are compact and right aligned ("4m ago", not "4 minutes ago").
- Numbers use tabular figures; large numbers get slightly negative tracking. (Figma: Inter's default figures are proportional and the Plugin API cannot switch OpenType features; set Numbers: Tabular on the figures text style by hand, or use a family whose figures are tabular by default. See `figma.md`.)
- A table is never wider than its columns need. Text columns grow to a maximum width, fixed columns keep theirs, and free width sits to the right of the table, never as a gap between two columns. A 450px hole between the first and second column on a wide screen is a fail.
- Every column has a heading. A narrow column (an avatar, an icon) gets a short word that fits its width ("Owner"), or a visually hidden label when no word fits; never a blank header cell.
- Light details expand inline in the row; heavy details open a panel (`panels.md`).
- Every row leads with human-readable primary text (what the item is), with IDs and codes secondary. A list of IDs is not scannable.
- Give columns a priority. As the content narrows (sidebar expanded, panel open, smaller screens), drop the lowest-priority columns first; never cut a key column mid-word. Below the tablet width, rows become stacked two-line items.
- **Dropping a column is a fade plus a slide, never a jump.** The dropped column fades out while its track shrinks to 0 and the columns that stay (status, dates) slide to their new position. Bringing it back reverses the same motion. It never animates on first paint or during keyboard actions (the shell's first-paint and instant guards cover this).
- Measure column breakpoints on the list's own container (a container query), with one threshold per column, so the result depends only on the list's width. A threshold that depends on something the drop itself changes (a scrollbar appearing, a wrapping toolbar) flickers; add hysteresis there or remove the dependency.
- Toolbars above lists (tabs, filters, search, actions) keep one line at every content width: tabs scroll horizontally with an edge fade instead of being cut off, search collapses to an icon before anything wraps.
- Cards in a stack share one gap across the product (often 8 to 12px); list items within a card are tighter.

## States

- **Loading:** skeletons with the exact geometry of the final content; the shell never shows a spinner in place of navigation.
- **Empty:** say what will appear here and how to get it, with one primary action. A new workspace still needs enough content to look alive (sample items, a short guide), not a single line of grey text.
- **Error:** friendly, specific, with a retry; never a raw error in the content area. The shell stays usable.
- Only controls that make sense in the current state are visible.

## Copy in the shell

- Labels are the product's real words and true to what it does. Check every status line and badge against the product's actual capabilities.
- Nav labels are one or two words, sentence case, never ALL CAPS, never wrapping.
- Buttons never wrap; shorten the label instead.
- No decorative separators in labels or titles; use structure and whitespace.
- No decorative dots in tags or before list items; a colored dot only when it encodes a real status (green healthy, red failing).
- Use real logos for integrations, never placeholder circles.
- No prototype, variant or debug labels in the product UI.
