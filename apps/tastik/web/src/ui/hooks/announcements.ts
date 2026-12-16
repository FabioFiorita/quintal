import { useEffect } from "react";

function removeAnnouncementRegions() {
  document.querySelectorAll("[data-ui-sdk-announcer]").forEach((region) => region.remove());
}

export function useClearAnnouncementsOnUnmount() {
  useEffect(() => removeAnnouncementRegions, []);
}
