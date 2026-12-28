// Served at the root on it.minaal.co.in, but mounted under "/it" in local dev (like Studio).
export const isITHost = window.location.hostname === "it.minaal.co.in";

export const IT_BASE = isITHost ? "" : "/it";

export const itPath = (path = "") => {
  const cleanPath = path.replace(/^\/+|\/+$/g, "");
  return IT_BASE + (cleanPath ? `/${cleanPath}` : "") || "/";
};

// Main-site links cross origins on the IT host, but are same-origin in local dev.
export const MAIN_SITE = isITHost ? "https://www.minaal.co.in" : "";

export const mainPath = (path = "/") => {
  const cleanPath = path.replace(/^\/+|\/+$/g, "");
  return MAIN_SITE + (cleanPath ? `/${cleanPath}` : "/");
};
