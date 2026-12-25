/** A circle to be packed. `x` and `y` are filled in. */
export interface PackCircle {
  x: number;
  y: number;
  r: number;
}

interface Link {
  circle: PackCircle;
  next: Link;
  previous: Link;
}

/**
 * Pack circles around the origin so that each touches its neighbors and none overlap.
 * Every circle goes where the outer ring of the ones before it is closest to the center.
 */
export function packCircles(circles: readonly PackCircle[]): void {
  const n = circles.length;
  if (n === 0) return;
  circles[0].x = 0;
  circles[0].y = 0;
  if (n === 1) return;
  circles[0].x = -circles[1].r;
  circles[1].x = circles[0].r;
  circles[1].y = 0;
  if (n === 2) return;
  touch(circles[1], circles[0], circles[2]);
  const link = (circle: PackCircle): Link => {
    const made = { circle } as Link;
    made.next = made;
    made.previous = made;
    return made;
  };
  let a = link(circles[0]);
  let b = link(circles[1]);
  const third = link(circles[2]);
  a.next = third.previous = b;
  b.next = a.previous = third;
  third.next = b.previous = a;
  for (let i = 3; i < n; i++) {
    touch(a.circle, b.circle, circles[i]);
    const c = link(circles[i]);
    let j = b.next;
    let k = a.previous;
    let ahead = b.circle.r;
    let behind = a.circle.r;
    let blocked = false;
    // Walk the ring both ways. A circle in the way replaces the shorter side of the gap.
    do {
      if (ahead <= behind) {
        if (overlap(j.circle, c.circle)) {
          b = j;
          blocked = true;
          break;
        }
        ahead += j.circle.r;
        j = j.next;
      } else {
        if (overlap(k.circle, c.circle)) {
          a = k;
          blocked = true;
          break;
        }
        behind += k.circle.r;
        k = k.previous;
      }
    } while (j !== k.next);
    if (blocked) {
      a.next = b;
      b.previous = a;
      i--;
      continue;
    }
    c.previous = a;
    c.next = b;
    a.next = c;
    b.previous = c;
    b = c;
    let best = distance(a);
    for (let at = c.next; at !== b; at = at.next) {
      const d = distance(at);
      if (d >= best) continue;
      a = at;
      best = d;
    }
    b = a.next;
  }
}

/** Smallest circle around all others, to within a fraction of a percent. */
export function enclose(circles: readonly PackCircle[]): PackCircle {
  if (circles.length === 0) return { x: 0, y: 0, r: 0 };
  let x = 0;
  let y = 0;
  let weight = 0;
  for (const c of circles) {
    x += c.x * c.r * c.r;
    y += c.y * c.r * c.r;
    weight += c.r * c.r;
  }
  x /= weight || 1;
  y /= weight || 1;
  const reach = (c: PackCircle) => Math.hypot(c.x - x, c.y - y) + c.r;
  for (let i = 1; i <= 200; i++) {
    const far = circles.reduce((m, c) => (reach(c) > reach(m) ? c : m));
    const d = Math.hypot(far.x - x, far.y - y) || 1;
    const step = (d + far.r) / (d * (i + 1));
    const move = Math.min(1, step * 0.5);
    x += (far.x - x) * move;
    y += (far.y - y) * move;
  }
  return { x, y, r: circles.reduce((m, c) => Math.max(m, reach(c)), 0) };
}

/** Put `c` where it touches both `a` and `b`. */
function touch(b: PackCircle, a: PackCircle, c: PackCircle): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  if (!(d2 > 0)) {
    c.x = a.x + c.r;
    c.y = a.y;
    return;
  }
  const a2 = (a.r + c.r) ** 2;
  const b2 = (b.r + c.r) ** 2;
  if (a2 > b2) {
    const x = (d2 + b2 - a2) / (2 * d2);
    const y = Math.sqrt(Math.max(0, b2 / d2 - x * x));
    c.x = b.x - x * dx - y * dy;
    c.y = b.y - x * dy + y * dx;
  } else {
    const x = (d2 + a2 - b2) / (2 * d2);
    const y = Math.sqrt(Math.max(0, a2 / d2 - x * x));
    c.x = a.x + x * dx - y * dy;
    c.y = a.y + x * dy + y * dx;
  }
}

function overlap(a: PackCircle, b: PackCircle): boolean {
  const reach = a.r + b.r - 1e-6;
  return reach > 0 && reach * reach > (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
}

function distance(link: Link): number {
  const a = link.circle;
  const b = link.next.circle;
  const sum = a.r + b.r || 1;
  return ((a.x * b.r + b.x * a.r) / sum) ** 2 + ((a.y * b.r + b.y * a.r) / sum) ** 2;
}
