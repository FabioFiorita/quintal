const setTheme = (theme) => (document.documentElement.dataset.theme = theme);
setTheme(new URLSearchParams(location.search).get("theme") ?? "light");

window.addEventListener("message", ({ source, data }) => {
  if (source === window.parent && data?.porcelain === "theme") setTheme(data.theme);
});

for (const button of document.querySelectorAll("button")) {
  const { claim, path, start, end } = button.dataset;
  const target = claim ? { claim } : { path, startLine: Number(start), endLine: Number(end) };
  button.addEventListener("click", () =>
    window.parent.postMessage({ porcelain: "open", ...target }, "*"),
  );
}

const slider = document.querySelector("#failures");

function draw(id, title, limit, outcome) {
  const failures = Number(slider.value);
  const tried = Math.min(limit, failures + 1);
  const attempts = Array.from({ length: tried }, (_, index) => {
    const paid = index === failures;
    return `<span class="${paid ? "paid" : "failed"}">${index + 1}</span>`;
  });
  document.querySelector(id).innerHTML =
    `<strong>${title}</strong><div class="attempts">${attempts.join("")}</div>` +
    `<div class="result">${outcome(failures < limit, failures)}</div>`;
}

function show() {
  document.querySelector("#count").textContent = slider.value;
  draw("#before", "Before", 5, (paid, failures) =>
    failures === 0
      ? "Paid. Seat 14A is theirs."
      : paid
        ? "The card pays in the end, after the bank saw every attempt as a new charge."
        : "Seat 14A goes back on sale.",
  );
  draw("#after", "After", 3, (paid) =>
    paid
      ? "Paid once. Seat 14A is theirs."
      : "Seat 14A is still theirs for two minutes, and they can try again.",
  );
}

slider.addEventListener("input", show);
show();
