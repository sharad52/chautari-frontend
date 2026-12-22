/**
 * The element id for a form field, from its API path, so the error summary
 * can link to the field: "typicalDays.max" → "f-typicalDays-max". Image
 * pickers name their alt text input themselves (`image-<name>-alt`).
 */
export function fieldId(path: string): string {
  const image = /^(coverImage)\.(alt|mediaId)$/.exec(path);
  if (image) return `image-${image[1]}-alt`;
  return `f-${path.replace(/[^A-Za-z0-9_-]+/g, '-')}`;
}
