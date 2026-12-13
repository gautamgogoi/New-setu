"use client";

import * as React from "react";

import { api, type Paginated } from "@/lib/api";
import { ApiRequestError } from "@/lib/api";

export type EnvelopeState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
  fieldErrors: Record<string, string[]>;
  reload: () => Promise<void>;
};

/**
 * Fetch helper for the endpoints that answer with a `{ data: ... }`
 * envelope. The inner resource is returned directly so pages can read
 * `resource.metrics` instead of `resource.data.metrics`.
 */
export function useEnvelope<T>(path: string | null): EnvelopeState<T> {
  const [data, setData] = React.useState<T | null>(null);
  const [loading, setLoading] = React.useState<boolean>(Boolean(path));
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});

  const load = React.useCallback(async () => {
    if (!path) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setFieldErrors({});
    try {
      const result = await api<{ data: T }>(path);
      setData(result?.data ?? null);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }, [path]);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  return { data, loading, error, fieldErrors, reload: load };
}

/**
 * Fetch helper for the paginated collection endpoints.
 */
export function useCollection<T>(path: string | null): EnvelopeState<Paginated<T>> {
  const [data, setData] = React.useState<Paginated<T> | null>(null);
  const [loading, setLoading] = React.useState<boolean>(Boolean(path));
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});

  const load = React.useCallback(async () => {
    if (!path) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setFieldErrors({});
    try {
      const result = await api<Paginated<T>>(path);
      setData(result);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }, [path]);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  return { data, loading, error, fieldErrors, reload: load };
}
