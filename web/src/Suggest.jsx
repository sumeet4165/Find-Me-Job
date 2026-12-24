import React, { useId, useState } from "react";
import { MapPin, Search, X, Check } from "lucide-react";
import { usePortal } from "./store";
const cities =
  "Bengaluru|Pune|Hyderabad|Chennai|Mumbai|New Delhi|Gurugram|Noida|Kolkata|Ahmedabad|Kochi|Chandigarh|Jaipur|Indore|Lucknow|Nagpur|Surat|Bhopal|Coimbatore|Thiruvananthapuram|Bhubaneswar|Mysuru|Mangaluru|Visakhapatnam|Vadodara|Navi Mumbai|Thane|Mohali|Patna|Goa|London|Dubai|Singapore|New York|San Francisco|Toronto|Berlin|Sydney".split(
    "|",
  );
const aliases = {
  Bengaluru: "bangalore",
  Gurugram: "gurgaon",
  Kochi: "cochin",
  Mysuru: "mysore",
  Mumbai: "bombay",
  Thiruvananthapuram: "trivandrum",
};
export function Suggest({
  keyword = false,
  label,
  value = "",
  onChange,
  ...props
}) {
  const { jobs = [] } = usePortal(),
    id = useId(),
    [open, setOpen] = useState(false),
    [index, highlight] = useState(-1);
  const Icon = keyword ? Search : MapPin;
  const source = keyword
    ? jobs.flatMap(({ data: d }) => [
        d.title,
        d.company,
        ...String(d.skills || "").split(","),
      ])
    : [...jobs.map((j) => j.data.location), ...cities];
  const q = value.trim().toLowerCase();
  const options = [
    ...new Set(
      source
        .filter(Boolean)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ]
    .filter(
      (s) =>
        s.toLowerCase().includes(q) || (!keyword && aliases[s]?.includes(q)),
    )
    .sort(
      (a, b) =>
        Number(b.toLowerCase().startsWith(q)) -
        Number(a.toLowerCase().startsWith(q)),
    )
    .slice(0, 6);
  const visible = open && options.length > 0;
  function select(s) {
    onChange(s);
    setOpen(false);
    highlight(-1);
  }
  return (
    <div className="suggest">
      <Icon />
      <input
        {...props}
        role="combobox"
        aria-label={label}
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={!!visible}
        aria-controls={visible ? id : undefined}
        aria-activedescendant={
          visible && options[index] ? id + index : undefined
        }
        value={value}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          highlight(-1);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          highlight(-1);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (options.length && ["ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            setOpen(true);
            highlight(
              e.key === "ArrowDown"
                ? (index + 1) % options.length
                : index <= 0
                  ? options.length - 1
                  : index - 1,
            );
          }
          if (e.key === "Enter" && visible && options[index]) {
            e.preventDefault();
            select(options[index]);
          }
        }}
      />
      {value && (
        <button
          type="button"
          className="icon"
          aria-label={"Clear " + label}
          onClick={() => select("")}
        >
          <X />
        </button>
      )}
      {visible && (
        <div role="listbox" id={id} aria-label={label}>
          {options.map((s, i) => (
            <div
              key={s}
              id={id + i}
              role="option"
              aria-selected={value === s}
              className={i === index ? "hover" : ""}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(s)}
            >
              <Icon />
              {s}
              {value === s && <Check />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
