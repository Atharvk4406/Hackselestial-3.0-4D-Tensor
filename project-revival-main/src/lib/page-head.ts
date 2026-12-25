// Builds the browser-tab title and link-preview text for a page.
export function pageHead(title: string, description: string) {
  const fullTitle = `${title} · EduTrack AI`;
  return {
    meta: [
      { title: fullTitle },
      { name: "description", content: description },
      { property: "og:title", content: fullTitle },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
