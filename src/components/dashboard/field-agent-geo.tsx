"use client";

import * as React from "react";
import { MapPin } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { InlineError } from "@/components/dashboard/shared";

export type GeoPoint = { lat: string; lng: string };

/**
 * Capture the device GPS position.
 *
 * The position is only requested at the moment the field agent performs an
 * action that is allowed to record a location (a check-in, a visit report or
 * a centre location). Nothing is tracked in the background.
 */
export function useGeolocation() {
  const [point, setPoint] = React.useState<GeoPoint | null>(null);
  const [locating, setLocating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const capture = React.useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Location services are not available on this device.");
      return;
    }

    setLocating(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setPoint({
          lat: position.coords.latitude.toFixed(6),
          lng: position.coords.longitude.toFixed(6),
        });
        setLocating(false);
      },
      () => {
        setLocating(false);
        setError(
          "Could not capture your location. Please turn on location services and allow access, then try again.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }, []);

  const clear = React.useCallback(() => {
    setPoint(null);
    setError(null);
  }, []);

  return { point, locating, error, capture, clear, setError };
}

/**
 * The consent + capture control used before a location is recorded.
 */
export function LocationCapture({
  consent,
  onConsentChange,
  point,
  onCapture,
  locating,
  error,
  label = "Capture GPS location",
  disabled,
}: {
  consent: boolean;
  onConsentChange: (value: boolean) => void;
  point: GeoPoint | null;
  onCapture: () => void;
  locating: boolean;
  error?: string | null;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label>Location</Label>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-11"
          onClick={onCapture}
          disabled={locating || !consent || disabled}
        >
          <MapPin className="size-4" aria-hidden />
          {locating ? "Locating…" : label}
        </Button>
        <span className="text-sm text-muted-foreground">
          {point ? `${point.lat}, ${point.lng}` : "Not captured"}
        </span>
      </div>
      <div className="flex items-start gap-2">
        <Checkbox
          id={`location-consent-${label.replace(/\s+/g, "-").toLowerCase()}`}
          checked={consent}
          onCheckedChange={(checked) => onConsentChange(checked === true)}
          disabled={disabled}
        />
        <Label
          htmlFor={`location-consent-${label.replace(/\s+/g, "-").toLowerCase()}`}
          className="font-normal leading-snug"
        >
          I consent to sharing my location for this record. The location is captured only at this moment
          and is never tracked in the background.
        </Label>
      </div>
      <InlineError message={error ?? null} />
    </div>
  );
}
