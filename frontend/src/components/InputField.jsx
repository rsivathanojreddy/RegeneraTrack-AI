/**
 * InputField Component
 *
 * Reusable form input with label, validation error display,
 * and support for various input types.
 */

/**
 * @param {object} props
 * @param {string} props.label - Input label text
 * @param {string} props.name - Input name attribute
 * @param {string} [props.type] - Input type (text, email, password, number, etc.)
 * @param {string} [props.placeholder] - Placeholder text
 * @param {string} [props.value] - Controlled input value
 * @param {function} [props.onChange] - Change handler
 * @param {string} [props.error] - Validation error message
 * @param {boolean} [props.required] - Whether the field is required
 * @param {boolean} [props.disabled] - Whether the field is disabled
 * @param {string} [props.className] - Additional CSS classes
 */
export default function InputField({
  label,
  name,
  type = "text",
  placeholder = "",
  value,
  onChange,
  error = "",
  required = false,
  disabled = false,
  className = "",
  ...props
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {/* Label */}
      {label && (
        <label
          htmlFor={name}
          className="text-sm font-medium text-surface-700"
        >
          {label}
          {required && <span className="ml-0.5 text-danger-500">*</span>}
        </label>
      )}

      {/* Input */}
      <input
        id={name}
        name={name}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        required={required}
        disabled={disabled}
        className={`rounded-lg border px-3 py-2 text-sm text-surface-900 transition-all duration-200 placeholder:text-surface-700/50 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:bg-surface-100 disabled:opacity-60 ${
          error
            ? "border-danger-400 focus:border-danger-500 focus:ring-danger-500/20"
            : "border-surface-200"
        }`}
        {...props}
      />

      {/* Error Message */}
      {error && (
        <p className="text-xs font-medium text-danger-500">{error}</p>
      )}
    </div>
  );
}
