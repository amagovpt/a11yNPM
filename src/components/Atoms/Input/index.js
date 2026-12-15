import React, { forwardRef, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Form from "react-bootstrap/Form";
import Button from '../Button'
import {Icon} from '../Icon'

import "./styles.css";

import classNames from "classnames";

// Error text that can be shown (true/false only mark the field as invalid)
const hasMessage = (error) => error !== undefined && error !== null && error !== "" && typeof error !== "boolean";

// Caret and selection of the field, read before the type changes
const readSelection = (el) => {
  if (!el) return null;
  try {
    if (el.selectionStart === null || el.selectionStart === undefined) return null;
    return { start: el.selectionStart, end: el.selectionEnd, direction: el.selectionDirection || "none" };
  } catch (e) {
    return null;
  }
};

const applySelection = (el, sel) => {
  if (!el || !sel) return;
  try {
    el.setSelectionRange(sel.start, sel.end, sel.direction);
  } catch (e) {
    // Types without the selection API: nothing to restore
  }
};

const Input = forwardRef(({
  darkTheme,
  upload,
  label,
  type,
  placeholder,
  error,
  id,
  showPassTextAria,
  hidePassTextAria,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  onFocus,
  onMouseDown,
  ...rest
}, ref) => {

  const [showPass, setShowPass] = useState(false)

  // Generated id when none is given, so the label and the error stay linked
  const autoId = useId();
  const inputId = id || autoId;
  const errorId = `${inputId}-error`;
  const showError = hasMessage(error);
  const describedBy = [ariaDescribedBy, showError ? errorId : null].filter(Boolean).join(" ") || undefined;

  // Password toggle: keep the caret where it was (WCAG 2.1.1, 2.4.3)
  const inputRef = useRef(null);
  const pointerActivation = useRef(false);
  const savedSelection = useRef(null);
  // "now": mouse or touch, focus returns to the field at once.
  // "on-focus": keyboard, focus stays on the button and the caret is restored when the field gets focus again.
  const pendingRestore = useRef(null);
  const restoreTimer = useRef(null);

  // Clear a pending caret restore when the field unmounts
  useEffect(() => () => clearTimeout(restoreTimer.current), []);

  // Without both labels the toggle has no accessible name (WCAG 4.1.2). No default text on
  // purpose: the app passes the translated labels.
  const missingToggleLabel = type === "password" && (!showPassTextAria || !hidePassTextAria);
  useEffect(() => {
    const isDev = typeof process === "undefined" || !process.env || process.env.NODE_ENV !== "production";
    if (missingToggleLabel && isDev) {
      console.warn(
        `Input: type="password" needs showPassTextAria and hidePassTextAria, otherwise the show/hide password button has no accessible name (field id "${inputId}").`
      );
    }
  }, [missingToggleLabel, inputId]);

  const setRefs = useCallback((node) => {
    inputRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  }, [ref]);

  useLayoutEffect(() => {
    if (pendingRestore.current !== "now") return;
    pendingRestore.current = null;
    const el = inputRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    applySelection(el, savedSelection.current);
  }, [showPass]);

  const handleToggleMouseDown = (event) => {
    // Primary button only. Stops the button from taking focus, so the field keeps it.
    if (event.button !== 0) return;
    event.preventDefault();
    pointerActivation.current = true;
  };

  const handleToggleClick = (event) => {
    // Enter and Space fire click with detail 0; a mouse or touch click has detail >= 1
    const fromPointer = pointerActivation.current || event.detail > 0;
    pointerActivation.current = false;
    savedSelection.current = readSelection(inputRef.current);
    pendingRestore.current = fromPointer ? "now" : "on-focus";
    setShowPass((value) => !value);
  };

  const handleFieldMouseDown = (event) => {
    // A click inside the field places the caret itself: do not override it
    pendingRestore.current = null;
    if (onMouseDown) onMouseDown(event);
  };

  const handleFieldFocus = (event) => {
    if (pendingRestore.current === "on-focus") {
      pendingRestore.current = null;
      const el = event.currentTarget;
      const sel = savedSelection.current;
      applySelection(el, sel);
      // Some browsers select the whole value after focusing with Tab
      clearTimeout(restoreTimer.current);
      restoreTimer.current = setTimeout(() => {
        restoreTimer.current = null;
        if (document.activeElement === el) applySelection(el, sel);
      }, 0);
    }
    if (onFocus) onFocus(event);
  };

  const inputClass = classNames("form-control", {
    "is-invalid": error,
  });
  const classUpload = upload ? "fieldUpload" : "field"
  const theme = darkTheme === "dark" ? "dark" : ""
  const isPassword = type === 'password'
  return (
    <Form.Group className={`ama ${classUpload} ${theme}`}>
      {isPassword ?
        <div className="d-flex justify-content-between">
          <Form.Label htmlFor={inputId}>{label}</Form.Label>
          {/* Dynamic name only, no aria-pressed: the label says what the button will do (WCAG 4.1.2) */}
          <Button
            type="button"
            darkTheme={theme}
            className={"align-self-center show_pass"}
            variant={"secondary"}
            text={""}
            disabled={rest.disabled}
            aria-label={!showPass ? showPassTextAria : hidePassTextAria}
            aria-controls={inputId}
            iconRight={<Icon darkTheme={theme} name={!showPass ? "AMA-Mostrar-Line" : "AMA-Esconder-Line"} />}
            onMouseDown={handleToggleMouseDown}
            onClick={handleToggleClick}
          />
        </div>
      : <Form.Label htmlFor={inputId}>{label}</Form.Label>}
      <Form.Control
        type={isPassword && showPass ? "text" : type}
        placeholder={placeholder}
        className={inputClass}
        id={inputId}
        {...rest}
        ref={setRefs}
        onFocus={isPassword ? handleFieldFocus : onFocus}
        onMouseDown={isPassword ? handleFieldMouseDown : onMouseDown}
        aria-invalid={ariaInvalid !== undefined ? ariaInvalid : error ? true : undefined}
        aria-describedby={describedBy}
      />

      {/* Always rendered, so an error that appears later is announced (WCAG 4.1.3) */}
      <div id={errorId} className="ama-field__error" aria-live="polite">
        {showError && (
          <Form.Control.Feedback type="invalid" className="d-block">{error}</Form.Control.Feedback>
        )}
      </div>
    </Form.Group>
  );
});

Input.displayName = "Input";

export { Input };
