/**
 * SHARED REACT DESIGN SYSTEM - primary owner: Aserona Core Platform.
 *
 * Placeholder created by the Demand vertical (Aserona Demand Service).
 * Replace with the owner's implementation on integration.
 */
export function SearchBar({
  value,
  onChange,
  placeholder = 'Search',
  label = 'Search',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
}) {
  return (
    <label className="search-bar">
      <span className="visually-hidden">{label}</span>
      <input
        type="search"
        aria-label={label}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export default SearchBar;
