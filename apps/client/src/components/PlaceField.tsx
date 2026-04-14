import { useEffect, useId, useState } from "react";
import type { Place, SearchField } from "../types";

type Props = {
  field: SearchField;
  label: string;
  value: Place | null;
  suggestions: Place[];
  placeholder: string;
  onQueryChange: (field: SearchField, query: string) => void;
  onSelect: (field: SearchField, place: Place) => void;
};

export function PlaceField({
  field,
  label,
  value,
  suggestions,
  placeholder,
  onQueryChange,
  onSelect,
}: Props) {
  const inputId = useId();
  const [query, setQuery] = useState(value?.name ?? "");

  useEffect(() => {
    setQuery(value?.name ?? "");
  }, [value]);

  return (
    <div className="place-field">
      <label htmlFor={inputId}>{label}</label>
      <div className="place-input-row">
        <input
          id={inputId}
          value={query}
          placeholder={placeholder}
          onFocus={() => onQueryChange(field, query)}
          onChange={(event) => {
            const nextQuery = event.target.value;
            setQuery(nextQuery);
            onQueryChange(field, nextQuery);
          }}
        />
      </div>
      {suggestions.length > 0 ? (
        <div className="suggestions">
          {suggestions.map((place) => (
            <button
              type="button"
              key={place.id}
              className="suggestion-item"
              onClick={() => onSelect(field, place)}
            >
              <strong>{place.name}</strong>
              <span>{place.address}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
