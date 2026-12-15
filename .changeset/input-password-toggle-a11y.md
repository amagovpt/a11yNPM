---
"@a12e/accessmonitor-ds": patch
---

Input (`type="password"`): accessible show/hide password button. No prop was removed or renamed.

- The toggle is an explicit `<button type="button">` with `aria-controls` pointing to the field. Its accessible name still switches between `showPassTextAria` and `hidePassTextAria`; no `aria-pressed`.
- Icons now come from the same line set: `AMA-Mostrar-Line` (eye) while the password is hidden, `AMA-Esconder-Line` (crossed eye) while it is visible. They were `AMA-Invisible-Solid` and `AMA-Visible-Line`; update any test or selector that relied on those icon classes.
- Mouse and touch: focus and text selection stay in the field. Keyboard: focus stays on the button and the caret is restored when you go back to the field.
- Visible focus ring in light and dark themes as a 3px outline. The button keeps the same size on hover and focus (it used to grow 4px and 6px wider).
- The button is disabled when the field is `disabled`.
- Outside production, a `console.warn` reports a `type="password"` Input without `showPassTextAria` or `hidePassTextAria`, because the button would have no accessible name. No default label is added: pass translated labels from the app.
- `Input` now forwards `ref` to the `<input>` element, and `onFocus`/`onMouseDown` passed by the app are still called.
