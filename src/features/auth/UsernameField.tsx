import { useId } from "react";
import { t } from "../brochure/i18n";

export function UsernameField({
  value,
  onChange,
  disabled,
  required,
  autoComplete = "off",
}: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  required: boolean;
  autoComplete?: "username" | "off";
}) {
  const helpId = useId();
  return (
    <div>
      <label>
        {t("Username")}
        <input
          type="text"
          name="username"
          value={value}
          onChange={(event) => onChange(event.target.value.trim())}
          disabled={disabled}
          required={required}
          minLength={3}
          maxLength={32}
          pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,31}"
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby={helpId}
        />
      </label>
      <small id={helpId} className="na-field-help">
        {t(
          "Use 3–32 letters, numbers, dots, underscores, or hyphens. Start with a letter or number.",
        )}
      </small>
    </div>
  );
}
