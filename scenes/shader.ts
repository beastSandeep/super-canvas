import { Scene, ShaderNode } from '../library';

const scene = new Scene();

const shader = new ShaderNode({
  x: 0,
  y: 0,
  width: 300,
  height: 300,
  fragmentShader: `precision mediump float;
uniform float u_time;
uniform vec2 u_resolution;
varying vec2 v_texCoord;
void main() {
    vec2 uv = v_texCoord - vec2(0.5);
    float dist = length(uv);
    float color = sin(dist * 20.0 - u_time * 5.0) * 0.5 + 0.5;
    gl_FragColor = vec4(color * 0.5, color * 0.8, color, 1.0);
}`
});
scene.add(shader);

shader.animate({ scale: 1.2, rotation: 90 }, { duration: 2.0 });

export default scene;
