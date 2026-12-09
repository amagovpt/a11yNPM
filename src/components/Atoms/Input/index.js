import React, { useId, useState } from "react";
import Form from "react-bootstrap/Form";
import Button from '../Button'
import {Icon} from '../Icon'

import "./styles.css";

import classNames from "classnames";

// Error text that can be shown (true/false only mark the field as invalid)
const hasMessage = (error) => error !== undefined && error !== null && error !== "" && typeof error !== "boolean";

const Input = ({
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
  ...rest
}) => {

  const [showPass, setShowPass] = useState(false)

  // Generated id when none is given, so the label and the error stay linked
  const autoId = useId();
  const inputId = id || autoId;
  const errorId = `${inputId}-error`;
  const showError = hasMessage(error);
  const describedBy = [ariaDescribedBy, showError ? errorId : null].filter(Boolean).join(" ") || undefined;

  const inputClass = classNames("form-control", {
    "is-invalid": error,
  });
  const classUpload = upload ? "fieldUpload" : "field"
  const theme = darkTheme === "dark" ? "dark" : ""
  return (
    <Form.Group className={`ama ${classUpload} ${theme}`}>
      {type === 'password' ?
        <div className="d-flex justify-content-between">
          <Form.Label htmlFor={inputId}>{label}</Form.Label>
          <Button
            darkTheme={theme}
            className={"align-self-center show_pass"}
            variant={"secondary"}
            text={""}
            
            aria-label={!showPass ? showPassTextAria : hidePassTextAria}
            iconRight={<Icon darkTheme={theme} name={!showPass ? "AMA-Invisible-Solid" : "AMA-Visible-Line"} />} 
            onClick={() => setShowPass(!showPass)}
          />
        </div>
      : <Form.Label htmlFor={inputId}>{label}</Form.Label>}
      <Form.Control
        type={showPass ? "text" : type}
        placeholder={placeholder}
        className={inputClass}
        id={inputId}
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

export { Input };
