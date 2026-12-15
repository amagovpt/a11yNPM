---
"@a12e/accessmonitor-ds": minor
---

New `FileInput` component (Atoms): accessible file input built on the native `<input type="file">`.

- Visible `label` linked to the input; `hint` and `error` linked with `aria-describedby` (in that order, merged with any `aria-describedby` passed in); `aria-invalid` when `error` is set.
- Props: `accept`, `multiple`, `disabled`, `required`, `error`, `hint`, `darkTheme`, `onChange(files: File[], event)`.
- Visible list of the chosen files (name and size), named by `selectedFilesLabel`, and a polite `role="status"` announcement built by `selectionStatus(files)`.
- Optional controlled `files` prop; passing a new `[]` also clears the native input.
- `ref` points to the `<input>`, `className` goes to the root, other props go to the `<input>`.
- In controlled mode the `role="status"` announcement follows `files` after the app updates it, so a file the app rejects is never announced as chosen; each new selection re-inserts the error text, so the same error is announced again.
- Label, hint and error wrap long words (no horizontal scroll at 320 px); the disabled state uses `GrayText` in forced-colors mode.
