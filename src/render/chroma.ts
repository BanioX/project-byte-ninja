/**
 * Chromatische Aberration als eigener Kamera-Filter (WebGL): Rot und Blau werden vom Bildmittelpunkt weg
 * gegeneinander verschoben, stärker am Rand. Nur aktiv, solange `amount` > 0 (Treffer, Overclock).
 */
import Phaser from 'phaser';

export class Chroma extends Phaser.Filters.Controller {
  amount = 0;
  constructor(camera: Phaser.Cameras.Scene2D.Camera) { super(camera, 'FilterChroma'); }
}

const frag = `
#pragma phaserTemplate(shaderName)
precision mediump float;
uniform sampler2D uMainSampler;
uniform float uAmount;
varying vec2 outTexCoord;
void main () {
  vec2 d = outTexCoord - vec2(0.5);
  vec2 off = d * uAmount * (0.35 + dot(d, d) * 2.4);
  vec4 c = texture2D(uMainSampler, outTexCoord);
  float r = texture2D(uMainSampler, outTexCoord + off).r;
  float b = texture2D(uMainSampler, outTexCoord - off).b;
  gl_FragColor = vec4(r, c.g, b, c.a);
}`;

export class FilterChroma extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
  constructor(manager: Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager) { super('FilterChroma', manager, undefined as unknown as string, frag); }
  setupUniforms(controller: Phaser.Filters.Controller): void {
    this.programManager.setUniform('uAmount', (controller as Chroma).amount);
  }
}

/** Einmal je Spiel registrieren und an die Kamera hängen */
export function addChroma(scene: Phaser.Scene, cam: Phaser.Cameras.Scene2D.Camera): Chroma | null {
  if (scene.renderer.type !== Phaser.WEBGL) return null;
  const nodes = (scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer).renderNodes;
  if (!nodes.hasNode('FilterChroma')) nodes.addNodeConstructor('FilterChroma', FilterChroma as never);
  const c = new Chroma(cam);
  cam.filters.external.add(c);
  c.setActive(false);
  return c;
}
