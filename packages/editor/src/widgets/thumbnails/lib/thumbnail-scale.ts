export const THUMBNAIL_WIDTH = 120;

export function toThumbnailScale(pageWidth: number): number {
  return pageWidth > 0 ? THUMBNAIL_WIDTH / pageWidth : 1;
}
