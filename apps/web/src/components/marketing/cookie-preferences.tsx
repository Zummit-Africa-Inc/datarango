import { useTranslations } from "next-intl";
import { Cookie } from "lucide-react";
import { useState } from "react";

import { useCookiePreferences } from "@datarango/ui";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Switch,
} from "@datarango/ui";

export const CookiePreferences = () => {
  const t = useTranslations("cookies");
  const [open, setOpen] = useState(false);
  const preferences = useCookiePreferences((state) => state.preferences);
  const onPreferenceChange = useCookiePreferences((state) => state.onPreferenceChange);

  const COOKIES_OPTIONS = [
    { id: "essential", required: true },
    { id: "functional", required: false },
    { id: "analytics", required: false },
    { id: "marketing", required: false },
  ] as const;

  return (
    <Dialog onOpenChange={(open) => setOpen(open)} open={open}>
      <DialogTrigger>
        <button
          aria-label={t("open")}
          className="bg-background fixed end-4 bottom-4 rounded-full border px-4 py-2 text-sm shadow"
        >
          <Cookie />
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {COOKIES_OPTIONS.map((option) => (
            <div className="flex items-center justify-between" key={option.id}>
              <div className="max-w-2/3">
                <h4>{t(`${option.id}.label`)}</h4>
                <p className="text-foreground-muted text-xs">{t(`${option.id}.description`)}</p>
              </div>
              <Switch
                checked={preferences[option.id]}
                disabled={option.required}
                onCheckedChange={(checked) => onPreferenceChange({ [option.id]: checked })}
              />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              onPreferenceChange({
                essential: true,
                functional: false,
                analytics: false,
                marketing: false,
              });
              setOpen(false);
            }}
          >
            {t("rejectAll")}
          </Button>
          <Button
            onClick={() => {
              onPreferenceChange({
                essential: true,
                functional: true,
                analytics: true,
                marketing: true,
              });
              setOpen(false);
            }}
          >
            {t("acceptAll")}
          </Button>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
