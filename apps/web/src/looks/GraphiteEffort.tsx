import { ChevronRightIcon } from "lucide-react";
import { useRef, useState } from "react";

type Choice = { id: string; label: string; description?: string | undefined };

const RANGE_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]);

/** Graphite's stepped reasoning slider. A drag previews levels and commits on release. */
export function GraphiteEffort(props: {
  label: string;
  model: string;
  choices: readonly Choice[];
  selected: number;
  pick: (id: string) => void;
  expand: () => void;
}) {
  const dragging = useRef(false);
  const [preview, setPreview] = useState<number | null>(null);
  const index = preview !== null && props.choices[preview] ? preview : props.selected;
  const current = props.choices[index]!;
  const last = props.choices.length - 1;
  const commit = (position: number) => {
    setPreview(null);
    const choice = props.choices[position];
    if (choice && position !== props.selected) props.pick(choice.id);
  };
  return (
    <div className="graphite-effort">
      <button type="button" onClick={props.expand} aria-label={props.model} aria-expanded={false}>
        <strong>{current.label}</strong>
        <span>
          {props.model} <ChevronRightIcon aria-hidden size={12} />
        </span>
      </button>
      <div className="graphite-rail">
        <div
          aria-hidden="true"
          className="graphite-progress"
          style={{ width: `calc(1rem + (100% - 2rem) * ${index / last})` }}
        />
        <div aria-hidden="true" className="graphite-steps">
          {props.choices.map((choice, position) => (
            <i key={choice.id} data-passed={position <= index} />
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={index}
          title={current.description || current.label}
          aria-label={props.label}
          aria-valuetext={current.label}
          data-effort-row
          data-effort-level={current.label}
          onPointerDown={(event) => {
            dragging.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onChange={(event) => {
            const value = event.currentTarget.valueAsNumber;
            if (dragging.current) setPreview(value);
            else commit(value);
          }}
          onPointerUp={(event) => {
            dragging.current = false;
            commit(event.currentTarget.valueAsNumber);
          }}
          onPointerCancel={() => {
            dragging.current = false;
            setPreview(null);
          }}
          onKeyDown={(event) => {
            if (RANGE_KEYS.has(event.key)) event.stopPropagation();
          }}
        />
      </div>
    </div>
  );
}
