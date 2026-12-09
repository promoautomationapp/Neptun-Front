import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "../../styles/toolbar-tooltip.css";

export function ToolbarTooltip({ label }: { label: string }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const tooltip = useRef<HTMLSpanElement>(null);
  const [bounds, setBounds] = useState<DOMRect | null>(null);

  useEffect(() => {
    const trigger = anchor.current?.parentElement;
    if (!trigger) return;
    const show = () => setBounds(trigger.getBoundingClientRect());
    const hide = () => setBounds(null);
    const hover = (event: PointerEvent) => {
      if (event.pointerType !== "touch") show();
    };
    const focus = () => {
      if (trigger.matches(":focus-visible")) show();
    };
    trigger.addEventListener("pointerenter", hover);
    trigger.addEventListener("pointerleave", hide);
    trigger.addEventListener("focus", focus);
    trigger.addEventListener("blur", hide);
    trigger.addEventListener("click", hide);
    return () => {
      trigger.removeEventListener("pointerenter", hover);
      trigger.removeEventListener("pointerleave", hide);
      trigger.removeEventListener("focus", focus);
      trigger.removeEventListener("blur", hide);
      trigger.removeEventListener("click", hide);
    };
  }, []);

  useLayoutEffect(() => {
    const node = tooltip.current;
    if (!bounds || !node) return;
    const { offsetWidth: width, offsetHeight: height } = node;
    node.style.left = `${Math.max(8, Math.min(bounds.left + (bounds.width - width) / 2, window.innerWidth - width - 8))}px`;
    const top = bounds.bottom + height + 16 <= window.innerHeight ? bounds.bottom + 8 : bounds.top - height - 8;
    node.style.top = `${Math.max(8, Math.min(top, window.innerHeight - height - 8))}px`;
    const hide = () => setBounds(null);
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") hide();
    };
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    document.addEventListener("keydown", dismiss);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      document.removeEventListener("keydown", dismiss);
    };
  }, [bounds, label]);

  return (
    <span ref={anchor} hidden>
      {bounds && createPortal(
        <span ref={tooltip} className="cs-toolbar-tooltip" role="tooltip">{label}</span>,
        document.body,
      )}
    </span>
  );
}
