/**
 * Card Component
 *
 * Reusable card container for dashboard widgets, data displays,
 * and form sections. Supports title, subtitle, and custom children.
 */

/**
 * @param {object} props
 * @param {string} [props.title] - Card header title
 * @param {string} [props.subtitle] - Card header subtitle
 * @param {React.ReactNode} props.children - Card body content
 * @param {string} [props.className] - Additional CSS classes
 */
export default function Card({ title, subtitle, children, className = "" }) {
  return (
    <div
      className={`rounded-xl border border-surface-200 bg-white p-6 shadow-sm transition-shadow duration-200 hover:shadow-md ${className}`}
    >
      {/* Card Header */}
      {(title || subtitle) && (
        <div className="mb-4">
          {title && (
            <h3 className="text-lg font-semibold text-surface-900">{title}</h3>
          )}
          {subtitle && (
            <p className="mt-0.5 text-sm text-surface-700">{subtitle}</p>
          )}
        </div>
      )}

      {/* Card Body */}
      {children}
    </div>
  );
}
