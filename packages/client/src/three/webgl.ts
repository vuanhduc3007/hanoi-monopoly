/** The WebGL check, kept apart from three.js so screens can ask without loading it. */

let webglChecked: boolean | null = null;

/**
 * WebGL works here. Checked once: every probe opens a GPU context, and a browser keeps
 * only ~16 alive — past that it drops the oldest one, which is the board's.
 */
export function hasWebGL(): boolean {
  if (webglChecked !== null) return webglChecked;
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    webglChecked = !!(window.WebGLRenderingContext && gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webglChecked = false;
  }
  return webglChecked;
}
