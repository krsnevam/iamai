/** Papers on arXiv open inside the app at /read/<id>; anything else keeps its own link. */
export function paperHref(url: string | null | undefined): { href: string; inApp: boolean } | null {
  if (!url) return null;
  const m = url.match(/^https?:\/\/(?:www\.)?arxiv\.org\/(?:abs|pdf)\/(.+?)(?:v\d+)?(?:\.pdf)?\/?$/);
  return m ? { href: `/read/${m[1]}`, inApp: true } : { href: url, inApp: false };
}
