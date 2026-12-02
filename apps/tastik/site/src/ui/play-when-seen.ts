export function playWhenSeen() {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute("data-shown", "");
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.4 },
  );
  for (const element of document.querySelectorAll("[data-play]")) observer.observe(element);
}
