import { DocSection } from "@/components/docs/doc-section"
import {
  Callout,
  CodeSample,
  Table,
} from "@/components/resources/article-blocks"
import { siteConfig } from "@/lib/site-config"

const ISSUE_COLOR = `${siteConfig.repo}/issues/187`
const ISSUE_CHECKS = `${siteConfig.repo}/issues/186`
const PR_OVERLAY = `${siteConfig.repo}/pull/221`
const PR_ANNOUNCE = `${siteConfig.repo}/pull/219`
const PR_TEXTAREA = `${siteConfig.repo}/pull/94`

const STRUCTURE = `<div data-slot="mention-textarea-field" className="grid w-full">
  <div aria-hidden data-slot="mention-textarea-mirror" className={field}>
    Handing <span data-slot="mention-textarea-mention">#incident-482</span> to{" "}
    <span data-slot="mention-textarea-mention">@amara</span> for the night.
    {"\\u200b"}
  </div>
  <textarea className={field} style={{ color: "transparent" }} />
</div>`

const FIELD = `const FIELD_CLASS_NAME =
  "col-start-1 row-start-1 min-h-16 w-full rounded-box border px-3 py-2 " +
  "text-base break-words whitespace-pre-wrap [scrollbar-gutter:stable] md:text-sm"`

const SCROLL = `onScroll: (event) => {
  if (mirrorRef.current) {
    mirrorRef.current.scrollTop = event.currentTarget.scrollTop
    mirrorRef.current.scrollLeft = event.currentTarget.scrollLeft
  }
}`

const USAGE = `<div className="w-full max-w-md">
  <MentionTextarea
    aria-label="Handoff note"
    triggers={TRIGGERS}
    mentionClassName="bg-chart-2/15 text-chart-2"
  />
</div>`

const COMPOSITION = `onCompositionStart: () => setComposition({ keepOpen: isOpen }),
onCompositionEnd: () => setComposition(null),

const isOpen =
  mention !== null &&
  (composition === null
    ? isSearch || options.length > 0
    : composition.keepOpen)`

export function MentionOverlay() {
  return (
    <>
      <p>
        drift-ui’s mention textarea lets you type <code>@</code> or{" "}
        <code>#</code> and pick a person or a channel from a list. Since{" "}
        <a href={PR_TEXTAREA}>#94</a> it has been a real{" "}
        <code>&lt;textarea&gt;</code> with a plain string <code>value</code>.
        That keeps forms, undo and paste working, but every character in a
        textarea is drawn in the same color, so <code>@amara</code> looked like
        the words around it.
      </p>
      <p>
        <a href={PR_OVERLAY}>#221</a> added colored mentions without giving up
        the textarea. This post covers how the overlay works, what has to match
        for the caret to stay in place, and what changed for IME and screen
        reader users in <a href={PR_ANNOUNCE}>#219</a>.
      </p>

      <DocSection id="two-options" title="Two ways to color a mention">
        <p>
          <a href={ISSUE_COLOR}>Issue #187</a> asked for a decision before any
          code, because a textarea can’t style part of its text. There were two
          options:
        </p>
        <Table label="Two approaches to colored mentions">
          <thead>
            <tr>
              <th>Approach</th>
              <th>What it costs</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>A copy of the text behind a transparent textarea</td>
              <td>
                The font, padding, wrapping and scroll position of both have to
                match exactly
              </td>
            </tr>
            <tr>
              <td>
                A <code>contenteditable</code> editor
              </td>
              <td>
                Styling is easy. Selection, IME input and paste get much harder,
                and the string <code>value</code> becomes a document model
              </td>
            </tr>
          </tbody>
        </Table>
        <p>
          We went with the overlay. Anyone already using the component keeps the
          same props and the same <code>value</code>.
        </p>
      </DocSection>

      <DocSection id="the-mirror" title="A copy behind the textarea">
        <p>
          The component renders a <code>div</code> and the textarea in the same
          grid cell, so they stack. The <code>div</code> is the mirror: it holds
          the same text, with each mention wrapped in a <code>span</code>. The
          textarea’s text is transparent, so you see the mirror through it.
        </p>
        <CodeSample title="mention-textarea.tsx, simplified" code={STRUCTURE} />
        <p>
          The textarea still handles everything you do. It takes the focus, the
          keys, the clicks and the selection, and its caret is drawn with{" "}
          <code>caret-foreground</code> so it stays visible over the transparent
          text. The mirror has <code>aria-hidden</code> and{" "}
          <code>pointer-events-none</code>, so screen readers and the mouse
          never reach it.
        </p>
        <p>
          The <code>{"\\u200b"}</code> at the end is a zero-width space. A{" "}
          <code>div</code> doesn’t give a trailing newline a line of its own,
          but a textarea does. Without that character, pressing Enter at the end
          would move the caret down a line while the mirror stayed put.
        </p>
      </DocSection>

      <DocSection id="lining-up" title="Keeping the two lined up">
        <p>
          If a word wraps one pixel earlier in the mirror than in the textarea,
          the colored text and the caret drift apart for the rest of the value.
          Both elements share one class list so they can’t disagree:
        </p>
        <CodeSample title="mention-textarea.tsx" code={FIELD} />
        <p>
          <code>scrollbar-gutter: stable</code> is the easy one to miss. A
          textarea shows a scrollbar once its text overflows, and the mirror,
          which clips its overflow, doesn’t. The scrollbar takes width from the
          textarea’s text area, so lines wrapped at different points. Reserving
          the gutter on both keeps the width the same whether a scrollbar shows
          or not.
        </p>
        <p>The mirror then follows the textarea’s scroll position:</p>
        <CodeSample title="mention-textarea.tsx" code={SCROLL} />
        <p>
          We checked this in Chrome with a value that wraps, a blank line and a
          90px max height. Both elements measured 448 by 118 pixels, with a
          client width of 434 and a scroll height of 116, and both scrolled to
          28px.
        </p>
        <Callout title="The field that shrank to one character">
          <p>
            An early version collapsed to one character wide as soon as you
            typed <code>@</code>. The textarea uses{" "}
            <code>field-sizing-content</code>, and inside the new grid wrapper
            it resolved <code>w-full</code> against the wrapper instead of the
            page. It was caught before merge, and the field now stays full
            width.
          </p>
        </Callout>
      </DocSection>

      <DocSection id="styling" title="What a mention can look like">
        <p>
          The new <code>mentionClassName</code> prop goes on each mention{" "}
          <code>span</code>. Its default is{" "}
          <code>rounded-sm bg-primary/10 text-primary</code>, built from theme
          tokens like the rest of the registry.
        </p>
        <CodeSample title="mention-color.tsx" code={USAGE} />
        <p>
          Keep it to colors and backgrounds. Padding, a border or a bolder font
          changes the width of the mention in the mirror but not in the
          textarea, and the caret ends up a few pixels from the letter it
          belongs to.
        </p>
        <p>
          <code>className</code> now goes on both elements, which sit inside a
          full-width grid. Width classes like <code>max-w-md</code> or{" "}
          <code>flex-1</code> belong on a parent, as in the example above.
        </p>
        <p>
          Selection needed one more rule. Browsers draw selected text in their
          own highlight color, which would paint the textarea’s hidden text on
          top of the mirror. The textarea sets{" "}
          <code>selection:text-transparent</code> and a light{" "}
          <code>selection:bg-primary/20</code>, so only the highlight shows over
          the mirror, and a selection that crosses a mention stays readable in
          light and dark mode.
        </p>
      </DocSection>

      <DocSection id="ime" title="Typing with an IME">
        <p>
          Japanese, Chinese and Korean are usually typed through an input method
          editor. While you compose, the browser shows the unfinished text with
          an underline, and the mirror can’t draw that underline. So during a
          composition the textarea draws its own text again, with the underline,
          on top of the mirror. The mirror still renders underneath, so the
          mention backgrounds stay in place. When <code>compositionend</code>{" "}
          fires, the text goes transparent again.
        </p>
        <p>
          #219 also changed when the suggestion list opens during a composition:
        </p>
        <CodeSample
          title="mention-textarea.tsx, simplified"
          code={COMPOSITION}
        />
        <p>
          A composition that starts while the list is closed can’t open it until
          it ends. If the list was already open, it stays open as long as the
          caret is still inside the mention being typed. Korean input commits
          one syllable at a time, so closing the list for each composition would
          make it flicker on every syllable. Enter and Tab already went to the
          IME, so they confirm the composition and don’t pick a suggestion.
        </p>
      </DocSection>

      <DocSection id="screen-readers" title="What a screen reader hears">
        <p>
          The mirror is hidden from assistive technology, so a screen reader
          reads the textarea’s plain text, as before. #219 went through the
          checks listed on <a href={ISSUE_CHECKS}>#186</a> and found three that
          didn’t hold:
        </p>
        <Table label="Screen reader announcements before and after #219">
          <thead>
            <tr>
              <th>When</th>
              <th>Before</th>
              <th>Now</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                Typing <code>@</code> and a name
              </td>
              <td>Nothing was announced</td>
              <td>“2 suggestions” or “1 suggestion”</td>
            </tr>
            <tr>
              <td>A slow search that then fails</td>
              <td>The error was read again after every query</td>
              <td>
                Loading shows in the popup with <code>aria-busy</code>, and the
                error is read once
              </td>
            </tr>
            <tr>
              <td>
                Backspace right after a mention, or Delete right before one
              </td>
              <td>The mention disappeared silently</td>
              <td>“Removed @noor”</td>
            </tr>
          </tbody>
        </Table>
        <p>
          The announcements go to a <code>{`role="status"`}</code> region that
          lives outside the popup, so it exists before the first message and
          isn’t lost when the popup opens or closes. Each message gets its own
          text node, so removing the same mention twice is announced both times.
        </p>
      </DocSection>

      <DocSection id="not-checked" title="What we haven’t checked">
        <p>
          The IME handling is covered by tests only. We couldn’t drive a real
          Japanese, Chinese or Korean input method in the browser we tested
          with. The VoiceOver and NVDA passes are also still to do, and NVDA
          needs someone on Windows. All of these are open on{" "}
          <a href={ISSUE_CHECKS}>#186</a>.
        </p>
        <p>
          If you type in one of those languages or use a screen reader every
          day, try the component and comment on that issue with what you hear or
          see. A short recording is enough.
        </p>
      </DocSection>
    </>
  )
}
