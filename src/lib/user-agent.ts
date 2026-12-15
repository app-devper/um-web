/** A session's device in words, such as "Safari on iOS (mobile)". */
export function describeUserAgent(ua: string): string {
  if (!ua) return "Unknown device";
  const isMobile = /Mobile|Android|iPhone|iPad|iPod/.test(ua);
  let browser = "Browser";
  if (/Edg(A|iOS)?\//.test(ua)) browser = "Edge";
  else if (/(Chrome|CriOS)\//.test(ua)) browser = "Chrome";
  else if (/(Firefox|FxiOS)\//.test(ua)) browser = "Firefox";
  else if (/Safari\//.test(ua)) browser = "Safari";
  let os = "";
  if (/Windows/.test(ua)) os = "Windows";
  else if (/iPhone|iPad|iPod/.test(ua)) os = "iOS"; // before macOS: these also say "like Mac OS X"
  else if (/Mac OS X|Macintosh/.test(ua)) os = "macOS";
  else if (/Android/.test(ua)) os = "Android";
  else if (/Linux/.test(ua)) os = "Linux";
  return [browser, os].filter(Boolean).join(" on ") + (isMobile ? " (mobile)" : "");
}
