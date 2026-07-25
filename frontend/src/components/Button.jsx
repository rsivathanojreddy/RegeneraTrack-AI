/**
 * Button Component
 *
 * Reusable button with multiple variants, sizes, and loading state.
 */

/**
 * @param {object} props
 * @param {React.ReactNode} props.children - Button label / content
 * @param {"primary" | "secondary" | "danger" | "ghost"} [props.variant] - Visual style
 * @param {"sm" | "md" | "lg"} [props.size] - Button size
 * @param {boolean} [props.loading] - Show loading spinner
 * @param {boolean} [props.disabled] - Disable button
 * @param {string} [props.className] - Additional CSS classes
 * @param {function} [props.onClick] - Click handler
 * @param {"button" | "submit" | "reset"} [props.type] - HTML button type
 */
export default function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
  onClick,
  type = "button",
  ...props
}) {
  // Variant styles
  const variants = {
    primary:
      "bg-primary-600 text-white hover:bg-primary-700 active:bg-primary-800 shadow-sm",
    secondary:
      "bg-surface-100 text-surface-800 hover:bg-surface-200 active:bg-surface-200 border border-surface-200",
    danger:
      "bg-danger-500 text-white hover:bg-danger-600 active:bg-danger-600 shadow-sm",
    ghost:
      "bg-transparent text-surface-700 hover:bg-surface-100 active:bg-surface-200",
  };

  // Size styles
  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-6 py-3 text-base",
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {/* Loading spinner */}
      {loading && (
        <svg
          className="h-4 w-4 animate-spin"
          viewBox="0 0 24 24"
          fill="none"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
          />
        </svg>
      )}
      {children}
    </button>
  );
}
