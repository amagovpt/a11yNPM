---
"@a12e/accessmonitor-ds": patch
---

Input and TextArea: the error message is now linked to the field (ARTE-71).

- With an `error` message the field gets `aria-invalid="true"` and `aria-describedby="<id>-error"`, merged with any `aria-describedby` passed in. `error={true}` only sets `aria-invalid`.
- The error container `<div id="<id>-error" aria-live="polite">` is always rendered, so an error that appears later is announced. The message is still a `.invalid-feedback` element (now with `d-block`).
- Without `id`, one is generated so the label is always linked to the field.
- Dark theme error text and invalid border use red-200 (6.64:1 on #2D3241; red-500 was 2.41:1). Long words in the error wrap.
- No prop was removed or renamed.
