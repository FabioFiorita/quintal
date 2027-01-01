# Tastik

Tastik is a calm place for lists without deadlines, alongside a task manager. Keep dates off lists, and treat
attachments, such as screenshots on a project item, as part of the list.

- The design is the shadcn/ui preset `b1G4EpcTQ`, with Tastik's crisper corners.
- Windows and Linux users install the web app. The Mac app is for Apple silicon only.
- Analytics and error reports stay local in Development and Preview. For a live PostHog check, use a production build and arrange
  the cleanup of test events with the owner. PostHog filters automated browsers, so use a regular user agent and
  disable `navigator.webdriver`.
