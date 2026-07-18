/** Strip storage/RAM/connectivity suffixes to get a clean phone model name */
export function cleanPhoneName(name: string): string {
  return name
    .replace(/\b\d{1,4}GB\s*(RAM|ROM|storage)?\b/gi, "")
    .replace(/\b(4G|5G|LTE|WiFi)\b/gi, "")
    .replace(/\b\d+MP\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Source 1: Wikipedia REST API */
export async function searchWikipedia(phoneName: string): Promise<string> {
  try {
    const clean = cleanPhoneName(phoneName);
    const title = encodeURIComponent(clean.replace(/\s+/g, "_"));
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${title}`,
      { headers: { "User-Agent": "CrownCenterBot/1.0 (crowncenter.net)" } }
    );
    if (!res.ok) return "";
    const data = await res.json() as { thumbnail?: { source: string } };
    return data.thumbnail?.source ?? "";
  } catch {
    return "";
  }
}

/** Source 2: DuckDuckGo image search */
export async function searchDuckDuckGo(phoneName: string): Promise<string> {
  try {
    const clean = cleanPhoneName(phoneName);
    const query = encodeURIComponent(`${clean} smartphone official`);
    const ua = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";
    const vqdRes = await fetch(`https://duckduckgo.com/?q=${query}&iax=images&ia=images`, {
      headers: { "User-Agent": ua },
    });
    const html = await vqdRes.text();
    const vqdMatch = html.match(/vqd=['"]?([\d-]+)['"]?/);
    if (!vqdMatch) return "";
    const vqd = encodeURIComponent(vqdMatch[1]);
    const imgRes = await fetch(
      `https://duckduckgo.com/i.js?q=${query}&vqd=${vqd}&f=,,,,,&p=1&o=json`,
      { headers: { "User-Agent": ua, Referer: "https://duckduckgo.com/" } }
    );
    const data = await imgRes.json() as { results?: { image: string; thumbnail: string }[] };
    const results = data?.results ?? [];
    const best = results.find(r => r.image?.startsWith("https://") && !r.image.includes("placeholder"));
    return best?.image ?? results[0]?.image ?? "";
  } catch {
    return "";
  }
}

/** Source 3: Bing image search HTML scraping */
export async function searchBing(phoneName: string): Promise<string> {
  try {
    const clean = cleanPhoneName(phoneName);
    const query = encodeURIComponent(`${clean} official product image`);
    const ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";
    const res = await fetch(`https://www.bing.com/images/search?q=${query}&FORM=HDRSC2&first=1`, {
      headers: { "User-Agent": ua, "Accept-Language": "en-US,en;q=0.9" },
    });
    const html = await res.text();
    const match = html.match(/mediaurl=([^&"]+)/);
    if (match) return decodeURIComponent(match[1]);
    return "";
  } catch {
    return "";
  }
}

/** Try all sources in order, return first non-empty result */
export async function searchPhoneImage(phoneName: string): Promise<string> {
  const wiki = await searchWikipedia(phoneName);
  if (wiki) return wiki;
  const ddg = await searchDuckDuckGo(phoneName);
  if (ddg) return ddg;
  return searchBing(phoneName);
}
