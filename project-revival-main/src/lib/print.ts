// Prints a piece of plain text (such as the consent form) on its own page, without the rest of the app.
export function printText(title: string, text: string): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const page = frame.contentDocument;
  const view = frame.contentWindow;
  if (!page || !view) {
    frame.remove();
    return;
  }
  page.title = title;
  const body = page.createElement("pre");
  body.textContent = text;
  body.style.cssText = "font:11pt/1.55 Arial,sans-serif;white-space:pre-wrap;margin:14mm";
  page.body.appendChild(body);
  view.focus();
  view.print();
  // The frame is removed later so the print dialog has time to read it.
  setTimeout(() => frame.remove(), 60_000);
}
