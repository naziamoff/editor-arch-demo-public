/**
 * Phosphor's "shapes" with only the circle shaded: the toolbar tints a duotone shade (the path with an opacity)
 * in the tool colour, and three tinted shapes read as a blob.
 */
export function ShapesIcon({ weight }: { weight?: "duotone" }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="1em" height="1em" fill="currentColor" aria-hidden>
      {weight === "duotone" && <path d="M200,76a44,44,0,1,0-44,44A44,44,0,0,0,200,76Z" opacity="0.2" />}
      <path d="M71.59,61.47a8,8,0,0,0-15.18,0l-40,120A8,8,0,0,0,24,192h80a8,8,0,0,0,7.59-10.53ZM35.1,176,64,89.3,92.9,176ZM208,76a52,52,0,1,0-52,52A52.06,52.06,0,0,0,208,76Zm-88,0a36,36,0,1,1,36,36A36,36,0,0,1,120,76Zm104,68H136a8,8,0,0,0-8,8v56a8,8,0,0,0,8,8h88a8,8,0,0,0,8-8V152A8,8,0,0,0,224,144Zm-8,56H144V160h72Z" />
    </svg>
  );
}
