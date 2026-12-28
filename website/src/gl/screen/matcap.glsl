// A white model, shaded by one picture.
uniform sampler2D ball;
varying vec3 vNormal, vEye;

void main() {
  vec3 n = normalize(vNormal);
  vec3 e = normalize(vEye);

  vec3 x = normalize(vec3(e.z, 0.0, -e.x));
  vec3 y = cross(e, x);
  vec2 at = vec2(dot(x, n), dot(y, n));

  gl_FragColor =
    texture2D(ball, at * 0.49 + 0.5);
}
