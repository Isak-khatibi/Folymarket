"use client";

import { useEffect } from "react";
import { markNotificationsRead } from "@/app/actions";

// Opening the notifications page marks them all as read, which clears the
// red number on the bell.
export function MarkNotificationsRead() {
  useEffect(() => {
    markNotificationsRead();
  }, []);
  return null;
}
