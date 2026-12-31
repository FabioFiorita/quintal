import { escapeHtml } from "@quintal/email";
import { localeFrom } from "@quintal/i18n/locales";
import { passwordLength } from "../contracts/schemas.ts";
import { schemeOn, type AppSchemes } from "../contracts/app-schemes.ts";
import type { ServerWording } from "./email.ts";
import {
  accountPage,
  accountPageIcon,
  accountPageResponse,
  openAppButton,
  type AccountPageBrand,
} from "./page.ts";

export const resetPasswordPath = "/reset-password";

export type ResetPasswordWording =
  | "reset.title"
  | "reset.password"
  | "resetPage.hint"
  | "reset.submit"
  | "resetPage.failed"
  | "resetPage.doneTitle"
  | "resetPage.doneLead"
  | "emailExpired.title"
  | "emailExpired.lead"
  | "accountPage.open";

export type ResetPasswordPage = (request: Request) => Response;

const styles = `.states { display: grid; }
.states > .card { grid-area: 1 / 1; display: flex; flex-direction: column; justify-content: center; }
.states > [hidden] { display: flex !important; visibility: hidden; }
form { margin-top: 24px; text-align: start; }
label { display: block; margin: 0 0 8px; font-size: 14px; line-height: 20px; font-weight: 600; color: var(--text); }
input {
  display: block;
  width: 100%;
  height: 48px;
  padding: 0 14px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--canvas);
  color: var(--text);
  font: inherit;
  font-size: 16px;
}
input:focus-visible { outline: 2px solid var(--mark); outline-offset: 1px; border-color: transparent; }
.hint { margin-top: 8px; font-size: 14px; line-height: 20px; }
.problem { margin-top: 16px; font-size: 14px; line-height: 20px; color: var(--text); }
button {
  display: block;
  width: 100%;
  height: 48px;
  margin-top: 24px;
  border: 0;
  border-radius: 10px;
  background: var(--mark);
  color: var(--on-mark);
  font: inherit;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
}
button:focus-visible { outline: 2px solid var(--mark); outline-offset: 2px; }
button:disabled { opacity: 0.6; cursor: default; }
`;

const script = `(() => {
  const token = new URLSearchParams(location.search).get("token");
  const form = document.getElementById("reset");
  const password = document.getElementById("password");
  const button = form.querySelector("button");
  const problem = document.getElementById("problem");
  const show = (state) => {
    for (const section of document.querySelectorAll("[data-state]")) {
      section.hidden = section.dataset.state !== state;
    }
  };
  password.addEventListener("input", () => { problem.hidden = true; });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!token) return show("expired");
    button.disabled = true;
    problem.hidden = true;
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ newPassword: password.value, token }),
      });
      if (response.ok) {
        password.value = "";
        return show("done");
      }
      const body = await response.json().catch(() => ({}));
      if (body.code === "INVALID_TOKEN") return show("expired");
    } catch {}
    problem.hidden = false;
    button.disabled = false;
  });
})();`;

export function resetPasswordPage({
  wording,
  brand,
  schemes,
}: {
  wording: ServerWording<ResetPasswordWording>;
  brand: AccountPageBrand;
  schemes: AppSchemes;
}): ResetPasswordPage {
  return (request) => {
    const url = new URL(request.url);
    const locale = localeFrom(
      url.searchParams.get("lang") ?? request.headers.get("accept-language"),
    );
    const t = (key: ResetPasswordWording) => escapeHtml(wording[locale][key]);
    const expired = (
      hidden: boolean,
    ) => `<div class="card expired" data-state="expired"${hidden ? " hidden" : ""}>
${accountPageIcon("expired")}
<h1>${t("emailExpired.title")}</h1>
<p>${t("emailExpired.lead")}</p>
</div>`;
    if (!url.searchParams.has("token") || url.searchParams.has("error")) {
      const title = t("emailExpired.title");
      return accountPageResponse(accountPage({ locale, brand, title, body: expired(false) }));
    }
    const nonce = crypto.randomUUID();
    const open = openAppButton({
      userAgent: request.headers.get("user-agent") ?? "",
      appLink: `${schemeOn(schemes, url.href)}://`,
      label: t("accountPage.open"),
    });
    return accountPageResponse(
      accountPage({
        locale,
        brand,
        title: t("reset.title"),
        styles: styles + open.styles,
        script: { nonce, source: script },
        body: `<div class="states">
<div class="card" data-state="choose">
<h1>${t("reset.title")}</h1>
<form id="reset" method="post">
<label for="password">${t("reset.password")}</label>
<input id="password" name="password" type="password" autocomplete="new-password" required minlength="${passwordLength.min}" maxlength="${passwordLength.max}" aria-describedby="password-hint" autofocus>
<p class="hint" id="password-hint">${t("resetPage.hint")}</p>
<p class="problem" id="problem" role="alert" hidden>${t("resetPage.failed")}</p>
<button type="submit">${t("reset.submit")}</button>
</form>
</div>
<div class="card" data-state="done" role="status" hidden>
${accountPageIcon("done")}
<h1>${t("resetPage.doneTitle")}</h1>
<p>${t("resetPage.doneLead")}</p>${open.html}
</div>
${expired(true)}
</div>`,
      }),
      { nonce },
    );
  };
}
