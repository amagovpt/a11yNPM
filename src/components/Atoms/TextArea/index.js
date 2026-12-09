import React, { useId } from "react";
import Form from "react-bootstrap/Form";

import "./styles.css";
import classNames from "classnames";

// Error text that can be shown (true/false only mark the field as invalid)
const hasMessage = (error) => error !== undefined && error !== null && error !== "" && typeof error !== "boolean";

const TextArea = ({
  darkTheme,
  label,
  type,
  placeholder,
  error,
  id,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...rest
}) => {
  // Generated id when none is given, so the label and the error stay linked
  const autoId = useId();
  const inputId = id || autoId;
  const errorId = `${inputId}-error`;
  const showError = hasMessage(error);
  const describedBy = [ariaDescribedBy, showError ? errorId : null].filter(Boolean).join(" ") || undefined;

  const inputClass = classNames("form-control", {
    "is-invalid": error,
  });

  const theme = darkTheme === "dark" ? "dark" : ""

  return (
    <Form.Group className={`field ama ${theme}`}>
      <Form.Label htmlFor={inputId}>{label}</Form.Label>
      <Form.Control
        as="textarea"
        type={type}
        id={inputId}
        placeholder={placeholder}
        className={inputClass}
        {...rest}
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
};

export { TextArea };
