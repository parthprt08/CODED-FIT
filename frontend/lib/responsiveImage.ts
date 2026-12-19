/**
 * Responsive sizes for catalogue photos served by Unsplash's image CDN.
 * The catalogue stores one 1200px-wide URL per photo; a phone showing two cards per row needs
 * about a third of that. Smaller files download faster and, above all, decode faster: big JPEG
 * decodes during scrolling are a common cause of hitches in Safari.
 * Other URLs (uploads, placeholders) are returned unchanged.
 */
const WIDTHS = [400, 600, 900, 1200];

export function responsiveImage(url: string): { srcSet?: string; sizes?: string } {
  if (!/^https:\/\/images\.unsplash\.com\//.test(url)) return {};
  const at = (w: number) => (/[?&]w=\d+/.test(url) ? url.replace(/([?&])w=\d+/, `$1w=${w}`) : `${url}${url.includes('?') ? '&' : '?'}w=${w}`);
  return {
    srcSet: WIDTHS.map(w => `${at(w)} ${w}w`).join(', '),
    // Two cards per row on phones, three or four on wider screens.
    sizes: '(max-width: 767px) 50vw, 33vw',
  };
}
