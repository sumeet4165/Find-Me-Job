export function notify(message) {
  window.dispatchEvent(new CustomEvent("portal-feedback", { detail: message }));
}
