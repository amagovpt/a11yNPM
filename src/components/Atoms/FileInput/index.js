import React, {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import PropTypes from "prop-types";

import "./styles.css";

const UNITS = ["B", "KB", "MB", "GB"];

const defaultFormatFileSize = (bytes) => {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) return "";
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = unit === 0 || value >= 10 ? 0 : 1;
  return `${value.toFixed(digits)} ${UNITS[unit]}`;
};

const defaultSelectionStatus = (files) => files.map((file) => file.name).join(", ");

const toArray = (fileList) => (fileList ? Array.from(fileList) : []);

/**
 * Accessible file input.
 *
 * Keeps the native <input type="file"> (keyboard, screen readers and the
 * browser file dialog work as usual) and adds a visible label, a hint and an
 * error message linked with aria-describedby, plus a visible list of the
 * chosen files that is announced in a polite live region.
 */
const FileInput = forwardRef(function FileInput(
  {
    id,
    label,
    hint,
    error,
    accept,
    multiple = false,
    disabled = false,
    required = false,
    files,
    onChange,
    selectedFilesLabel,
    selectionStatus = defaultSelectionStatus,
    formatFileSize = defaultFormatFileSize,
    requiredIndicator = "*",
    darkTheme,
    className = "",
    "aria-describedby": ariaDescribedBy,
    ...rest
  },
  ref
) {
  const autoId = useId();
  const inputId = id || `${autoId}-input`;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const listLabelId = `${inputId}-files-label`;

  const isControlled = files !== undefined;
  const [internalFiles, setInternalFiles] = useState([]);
  const currentFiles = isControlled ? toArray(files) : internalFiles;
  const [status, setStatus] = useState("");

  const inputRef = useRef(null);
  const setRefs = useCallback(
    (node) => {
      inputRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref]
  );

  // Controlled mode: the status reflects `files` only after the app updates
  // it, so a selection the app rejects is never announced as chosen.
  const pendingAnnounce = useRef(false);
  const selectionStatusRef = useRef(selectionStatus);
  selectionStatusRef.current = selectionStatus;

  // Each user selection remounts the error text, so the same error shown
  // again after a new attempt is announced again by the live region.
  const [attempt, setAttempt] = useState(0);

  // A controlled empty list (a new [] each time, e.g. after rejecting the
  // files) clears the native input, so the browser stops showing the old
  // name and the same file can be chosen again.
  const controlledCount = isControlled ? currentFiles.length : -1;
  useEffect(() => {
    if (controlledCount < 0) return;
    if (controlledCount === 0) {
      if (inputRef.current) inputRef.current.value = "";
      setStatus("");
    } else if (pendingAnnounce.current) {
      setStatus(selectionStatusRef.current(toArray(files)));
    }
    pendingAnnounce.current = false;
  }, [files, controlledCount]);

  const handleChange = (event) => {
    const chosen = toArray(event.target.files);
    setAttempt((n) => n + 1);
    if (isControlled) {
      pendingAnnounce.current = true;
    } else {
      setInternalFiles(chosen);
      setStatus(chosen.length > 0 ? selectionStatus(chosen) : "");
    }
    if (onChange) onChange(chosen, event);
  };

  const describedBy =
    [ariaDescribedBy, hint ? hintId : null, error ? errorId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  const rootClass = [
    "ama",
    "file-input",
    darkTheme === "dark" ? "dark" : "",
    error ? "is-invalid" : "",
    disabled ? "is-disabled" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={rootClass}>
      <label className="file-input__label" htmlFor={inputId}>
        {label}
        {required && requiredIndicator ? (
          <span className="file-input__required" aria-hidden="true">
            {" "}
            {requiredIndicator}
          </span>
        ) : null}
      </label>

      {hint ? (
        <p id={hintId} className="file-input__hint">
          {hint}
        </p>
      ) : null}

      <input
        {...rest}
        ref={setRefs}
        id={inputId}
        type="file"
        className="file-input__control"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        onChange={handleChange}
      />

      {/* Always rendered, so a new error is announced when it appears */}
      <div id={errorId} className="file-input__error" aria-live="polite">
        {error ? <span key={attempt}>{error}</span> : null}
      </div>

      {currentFiles.length > 0 ? (
        <div className="file-input__files">
          {selectedFilesLabel ? (
            <p id={listLabelId} className="file-input__files-label">
              {selectedFilesLabel}
            </p>
          ) : null}
          <ul
            className="file-input__list"
            aria-labelledby={selectedFilesLabel ? listLabelId : undefined}
          >
            {currentFiles.map((file, index) => {
              const size = formatFileSize(file.size);
              return (
                <li
                  key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                  className="file-input__file"
                >
                  <span className="file-input__file-name">{file.name}</span>
                  {size ? <span className="file-input__file-size"> ({size})</span> : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <div className="file-input__sr-only" role="status">
        {status}
      </div>
    </div>
  );
});

FileInput.propTypes = {
  /** Input id. Generated when omitted. Also the prefix of the hint and error ids. */
  id: PropTypes.string,
  /** Visible label, linked to the input with `for`/`id`. */
  label: PropTypes.node.isRequired,
  /** Help text below the label, linked with `aria-describedby`. */
  hint: PropTypes.node,
  /** Error message. Sets `aria-invalid` and is linked with `aria-describedby`. */
  error: PropTypes.node,
  /** Native `accept`, e.g. `".json,application/json"`. */
  accept: PropTypes.string,
  multiple: PropTypes.bool,
  disabled: PropTypes.bool,
  required: PropTypes.bool,
  /** Controlled list of files. Pass `[]` to clear the input. */
  files: PropTypes.oneOfType([PropTypes.array, PropTypes.object]),
  /** `(files: File[], event) => void`, called on every selection. */
  onChange: PropTypes.func,
  /** Visible heading of the list of chosen files, also its accessible name. */
  selectedFilesLabel: PropTypes.node,
  /** `(files: File[]) => string`, text announced after a selection. Defaults to the file names. */
  selectionStatus: PropTypes.func,
  /** `(bytes: number) => string`, size shown next to each file. Return `""` to hide it. */
  formatFileSize: PropTypes.func,
  /** Visual mark after the label when `required`. Hidden from screen readers (the input is `required`). */
  requiredIndicator: PropTypes.node,
  darkTheme: PropTypes.oneOf(["light", "dark"]),
  /** Class on the root element. Other props go to the `<input>`. */
  className: PropTypes.string,
};

export { FileInput };
