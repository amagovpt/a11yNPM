---
"@a12e/accessmonitor-ds": minor
---

New `FileInput` component (Atoms): accessible file input built on the native `<input type="file">`.

- Visible `label` linked to the input; `hint` and `error` linked with `aria-describedby` (in that order, merged with any `aria-describedby` passed in); `aria-invalid` when `error` is set.
- Props: `accept`, `multiple`, `disabled`, `required`, `error`, `hint`, `darkTheme`, `onChange(files: File[], event)`.
- Visible list of the chosen files (name and size), named by `selectedFilesLabel`, and a polite `role="status"` announcement built by `selectionStatus(files)`.
- Optional controlled `files` prop; passing a new `[]` also clears the native input.
- `ref` points to the `<input>`, `className` goes to the root, other props go to the `<input>`.
