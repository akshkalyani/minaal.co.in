export const isStudioHost = window.location.hostname === "studio.minaal.co.in";

export const STUDIO_BASE = isStudioHost ? "" : "/studio";

export const studioPath = (path = "") => {
  const cleanPath = path.replace(/^\/+|\/+$/g, "");

  return STUDIO_BASE + (cleanPath ? `/${cleanPath}` : "") || "/";
};
