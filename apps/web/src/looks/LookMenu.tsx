import { useGT, useMessages } from "gt-react";
import { PaletteIcon } from "lucide-react";
import type { ReactElement } from "react";

import {
  Menu,
  MenuGroup,
  MenuGroupLabel,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRadioItemIndicator,
  MenuTrigger,
} from "../components/ui/menu";
import { SharedTooltipTrigger } from "../components/ui/shared-tooltip";
import { SidebarMenuButton, SidebarMenuItem } from "../components/ui/sidebar";
import { useClientSettings } from "../hooks/useSettings";
import { LOOKS, selectLook } from "./looks";

/** `trigger` is the button to open from; it gets the icon, label and tooltip here. */
function LookMenu(props: {
  trigger: ReactElement<Record<string, unknown>>;
  side: "top" | "bottom";
  align: "start" | "end";
}) {
  const gt = useGT();
  const m = useMessages();
  const look = useClientSettings((settings) => settings.workspaceLayout);
  const label = gt`Change look`;
  return (
    <Menu>
      <SharedTooltipTrigger
        render={<MenuTrigger render={props.trigger} aria-label={label} />}
        label={label}
        side={props.side}
      >
        <PaletteIcon />
      </SharedTooltipTrigger>
      <MenuPopup side={props.side} align={props.align}>
        <MenuGroup>
          <MenuGroupLabel>{gt({ context: "heading: how the app looks" })`Look`}</MenuGroupLabel>
          <MenuRadioGroup
            value={look}
            onValueChange={(value) => {
              const next = LOOKS.find((option) => option.id === value);
              if (next) void selectLook(next.id);
            }}
          >
            {LOOKS.map((option) => (
              <MenuRadioItem key={option.id} value={option.id} closeOnClick>
                <span className="flex items-center justify-between gap-3">
                  {m(option.label)}
                  <MenuRadioItemIndicator />
                </span>
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuGroup>
      </MenuPopup>
    </Menu>
  );
}

export function SidebarLookMenu() {
  return (
    <SidebarMenuItem className="shrink-0">
      <LookMenu trigger={<SidebarMenuButton size="icon" />} side="top" align="start" />
    </SidebarMenuItem>
  );
}

export function DocsLookMenu() {
  return <LookMenu trigger={<button type="button" data-docs-tool />} side="bottom" align="end" />;
}
