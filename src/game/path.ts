import * as T from "three";
import { wrap } from "./physics.ts";
const layouts = [
  [
    [0, -220],
    [70, -290],
    [240, -295],
    [308, -226],
    [244, -164],
    [153, -133],
    [166, -52],
    [358, 36],
    [361, 186],
    [269, 269],
    [87, 260],
    [0, 185],
  ],
  [
    [0, -193],
    [54, -254],
    [235, -252],
    [288, -204],
    [288, -112],
    [236, -64],
    [130, -63],
    [88, -9],
    [128, 44],
    [376, 42],
    [432, 102],
    [431, 203],
    [361, 264],
    [57, 258],
    [0, 198],
  ],
  [
    [0, -275],
    [103, -328],
    [384, -196],
    [442, -30],
    [332, 10],
    [262, -113],
    [165, -93],
    [156, 9],
    [330, 169],
    [268, 256],
    [80, 238],
    [0, 183],
  ],
  [
    [0, -208],
    [63, -307],
    [178, -325],
    [276, -242],
    [300, -112],
    [292, 39],
    [211, 231],
    [111, 284],
    [20, 249],
    [0, 177],
  ],
  [
    [0, -162],
    [-67, -266],
    [22, -333],
    [219, -283],
    [210, -199],
    [101, -145],
    [151, -61],
    [338, -109],
    [409, -8],
    [345, 84],
    [198, 56],
    [167, 134],
    [242, 217],
    [93, 283],
    [0, 179],
  ],
  [
    [0, -196],
    [79, -293],
    [201, -214],
    [327, -303],
    [423, -262],
    [420, -175],
    [305, -104],
    [182, -80],
    [125, -10],
    [194, 53],
    [377, 32],
    [440, 110],
    [369, 191],
    [193, 155],
    [87, 261],
    [0, 202],
  ],
  [
    [0, -220],
    [99, -300],
    [362, -296],
    [417, -163],
    [314, -84],
    [371, 63],
    [280, 209],
    [204, 154],
    [179, 32],
    [112, 52],
    [86, 192],
    [35, 225],
    [0, 166],
  ],
  [
    [0, -202],
    [65, -269],
    [186, -258],
    [240, -177],
    [358, -181],
    [421, -108],
    [356, -26],
    [176, -25],
    [133, 45],
    [185, 104],
    [372, 122],
    [418, 201],
    [341, 263],
    [55, 263],
    [0, 184],
  ],
];
export class Route {
  curve: T.CatmullRomCurve3;
  length: number;
  points: T.Vector3[];
  angles: number[];
  id: number;
  constructor(id: number) {
    this.id = id;
    this.curve = new T.CatmullRomCurve3(
      [[0, 0], [0, -92], ...layouts[id], [0, 88]].map(
        ([x, z]) => new T.Vector3(x, 0, z),
      ),
      true,
    );
    this.curve.arcLengthDivisions = 3000;
    this.length = Math.round(this.curve.getLength());
    this.points = this.curve.getSpacedPoints(this.length);
    this.angles = this.points.map((_, i) => {
      const v = this.points[wrap(i + 2, this.length)]
        .clone()
        .sub(this.points[wrap(i - 2, this.length)]);
      return Math.atan2(v.x, -v.z);
    });
  }
  heading(d: number) {
    const i = Math.floor(d),
      a = this.angles[wrap(i, this.length)];
    const delta = this.angles[wrap(i + 1, this.length)] - a;
    return a + (d - i) * Math.atan2(Math.sin(delta), Math.cos(delta));
  }
  curvature(d: number, h = 4) {
    const a = this.heading(d + h) - this.heading(d - h);
    return Math.atan2(Math.sin(a), Math.cos(a)) / (2 * h);
  }
  at(d: number, x = 0, y = 0) {
    const i = wrap(Math.floor(d), this.length),
      a = this.heading(d);
    return this.points[i]
      .clone()
      .lerp(this.points[i + 1], d - Math.floor(d))
      .add(new T.Vector3(x * Math.cos(a), y, x * Math.sin(a)));
  }
}
