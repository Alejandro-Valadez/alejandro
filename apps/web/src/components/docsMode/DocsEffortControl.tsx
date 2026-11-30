import {
  isReasoningControl,
  selectableProviderOptionChoices,
} from "@t3tools/client-runtime/model-traits";
import { useGT } from "gt-react";

import { ComposerEffortColumn, ComposerPickerFooter } from "../chat/ComposerModelEffort";
import { type TraitsSelectionInput, useTraitsSelection } from "../chat/TraitsPicker";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { useRef, type ComponentProps } from "react";
import { takeOpenTarget } from "../chat/composerEventScope";

export function DocsEffortControl({
  traits,
  disabled,
  ...footer
}: Omit<ComponentProps<typeof ComposerPickerFooter>, "traits"> & {
  traits: TraitsSelectionInput | null;
  disabled: boolean;
}) {
  const gt = useGT();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const focusRequestedControl = () => {
    const target = takeOpenTarget(triggerRef.current);
    if (target === "permissions") {
      popupRef.current
        ?.querySelector<HTMLButtonElement>("[data-composer-permissions-trigger]")
        ?.click();
    } else if (target === "effort") {
      const level =
        popupRef.current?.querySelector<HTMLElement>(
          '[data-effort-level][aria-checked="true"]:not(:disabled)',
        ) ?? popupRef.current?.querySelector<HTMLElement>("[data-effort-row]:not(:disabled)");
      level?.focus({ preventScroll: true });
      level?.scrollIntoView({ block: "nearest" });
    }
    return target !== null;
  };
  const triggerProps = {
    ref: triggerRef,
    disabled,
    "data-docs-effort": "",
    "data-composer-shortcut": "composer.effort composer.mode",
    onClick: ((event) => {
      if (event.currentTarget.getAttribute("aria-expanded") === "true" && focusRequestedControl()) {
        (event as typeof event & { preventBaseUIHandler?: () => void }).preventBaseUIHandler?.();
      }
    }) satisfies NonNullable<ComponentProps<typeof PopoverTrigger>["onClick"]>,
  };
  return (
    <div data-docs-effort-control>
      <Popover
        onOpenChangeComplete={(open) => {
          if (open) focusRequestedControl();
          else takeOpenTarget(triggerRef.current);
        }}
      >
        {traits ? (
          <EffortButtons traits={traits} disabled={disabled} triggerProps={triggerProps} />
        ) : (
          <PopoverTrigger {...triggerProps} aria-label={gt("Reasoning effort")}>
            -
          </PopoverTrigger>
        )}
        <PopoverPopup
          ref={popupRef}
          align="start"
          width="sm"
          padding="none"
          aria-label={gt("Reasoning effort")}
        >
          <div className="flex max-h-[60vh] flex-col bg-popover">
            <ComposerEffortColumn traits={traits} />
            <ComposerPickerFooter {...footer} traits={traits} />
          </div>
        </PopoverPopup>
      </Popover>
    </div>
  );
}

function EffortButtons({
  traits,
  disabled,
  triggerProps,
}: {
  traits: TraitsSelectionInput;
  disabled: boolean;
  triggerProps: ComponentProps<typeof PopoverTrigger>;
}) {
  const gt = useGT();
  const selection = useTraitsSelection(traits);
  const reasoning = selection.descriptors.find(isReasoningControl);
  const value = reasoning?.type === "select" ? selection.selectValue(reasoning) : null;
  const choices = reasoning?.type === "select" ? reasoning.options : [];
  const selectable = reasoning?.type === "select" ? selectableProviderOptionChoices(reasoning) : [];
  const index = choices.findIndex((choice) => choice.id === value);
  const previous = choices.slice(0, index).findLast((choice) => selectable.includes(choice));
  const next = choices.slice(index + 1).find((choice) => selectable.includes(choice));
  const step = (choice: (typeof choices)[number] | undefined) => {
    if (reasoning?.type === "select" && choice) selection.changeSelect(reasoning, choice.id);
  };
  const canStep =
    !disabled && !selection.modelIsUnavailable && !selection.ultrathinkInBodyText && index >= 0;
  const label =
    value === "ultrathink"
      ? (choices[index]?.label ?? "Ultrathink")
      : (reasoning && selection.currentLabel(reasoning)) || "-";

  return (
    <>
      <button
        type="button"
        data-docs-tool
        aria-label={gt("Decrease reasoning effort")}
        disabled={!canStep || !previous}
        onClick={() => step(previous)}
      >
        −
      </button>
      <PopoverTrigger
        {...triggerProps}
        aria-label={gt("Reasoning effort: {level}", { level: label })}
      >
        {label}
      </PopoverTrigger>
      <button
        type="button"
        data-docs-tool
        aria-label={gt("Increase reasoning effort")}
        disabled={!canStep || !next}
        onClick={() => step(next)}
      >
        +
      </button>
    </>
  );
}
