import { openRequestedPages } from "@quintal/apple/mobile";
import { useWhileMounted } from "../../ui/index.ts";
import { useChosenPerson } from "../people/chosen.tsx";
import { requestedPageLink, todayPage } from "./requested-page-link.ts";

export function OpenRequestedPages() {
  const { showEveryoneToday } = useChosenPerson();
  useWhileMounted(() =>
    openRequestedPages((path) => {
      if (path === todayPage) showEveryoneToday();
      return requestedPageLink(path);
    }),
  );
  return null;
}
