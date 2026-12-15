/* 凑一桌 · tiny, dependency-free rounded-solid renderer. Coordinates use Y up. */
(() => {
  'use strict';
  const { abs, min, max, sign, sqrt, sin, cos, PI } = Math;
  const HALF = PI / 2, R = .245, CORE = 1 - R;
  const S = sin(.565), C = cos(.565);
  const H = [-.401, .633, .662], PITCH = .497;
  const limit = x => max(0, min(x, 1));
  const sq = n => n * n;
  const smooth = x => { x = limit(x); return x * x * (3 - x * 2); };
  const pow8 = n => { const a = n * n, b = a * a; return b * b; };
  const X = a => [1, 0, 0, 0, cos(a), -sin(a), 0, sin(a), cos(a)];
  const Y = a => [cos(a), 0, sin(a), 0, 1, 0, -sin(a), 0, cos(a)];
  const Z = a => [cos(a), -sin(a), 0, sin(a), cos(a), 0, 0, 0, 1];
  const mul = (a, b) => a.map((_, i) => {
    const r = i - i % 3, c = i % 3;
    return a[r] * b[c] + a[r+1] * b[c+3] + a[r+2] * b[c+6];
  });
  const pose = (face, yaw) => {
    const basis = [null, X(0), X(HALF), Z(HALF), Z(-HALF), X(-HALF), X(PI)];
    return mul(Y(yaw), basis[face]);
  };
  // Factors for a continuous tumble from the current orientation to the requested face.
  function tumble(a, b) {
    const d = mul(b, [a[0],a[3],a[6],a[1],a[4],a[7],a[2],a[5],a[8]]);
    const y = Math.asin(min(1, max(-1, -d[6])));
    const x = abs(cos(y)) < .00001 ? 0 : Math.atan2(d[7], d[8]);
    const z = abs(cos(y)) < .00001 ? Math.atan2(-d[1], d[4]) : Math.atan2(d[3], d[0]);
    const dir = Math.random() < .5 ? -1 : 1;
    return p => mul(Z((z + 2 * PI * dir) * p), mul(Y((y - PI * 2 * dir) * p), mul(X((x + 4 * PI) * p), a)));
  }

  // Cast one ray into a beveled cube. Pixels are written directly in display RGB.
  function paint(image, m, air = 0, sway = 0, motion = 0) {
    const pixels = image.data, n = image.width;
    const floor = R + CORE * (abs(m[3]) + abs(m[4]) + abs(m[5])) + air;
    const lift = floor - 1;
    const c = mul(X(Math.asin(S)), m);
    const [xx,xy,xz, yx,yy,yz, zx,zy,zz] = c;
    const extent = (3.43 + .52 * motion + .41 * lift) / n;
    const centerX = -.055 + sway, centerY = .057 + .27 * lift;
    const lx = -.67 * m[0] + .65 * m[3] + .35 * m[6];
    const ly = -.67 * m[1] + .65 * m[4] + .35 * m[7];
    const lz = -.67 * m[2] + .65 * m[5] + .35 * m[8];
    let index = 0;
    for (let j = 0; j < n; j++) {
      const v = (n / 2 - j - .5) * extent - centerY;
      const vx = yx * v, vy = yy * v, vz = yz * v;
      for (let i = 0; i < n; i++, index += 4) {
        const u = (i + .5 - n / 2) * extent - centerX;
        const ox = xx * u + vx, oy = xy * u + vy, oz = xz * u + vz;
        // Gentle perspective, camera at a distance of 20 half-widths.
        const dx = zx - .05 * ox, dy = zy - .05 * oy, dz = zz - .05 * oz;
        const ax = dx >= 0 ? 1 : -1, ay = dy >= 0 ? 1 : -1, az = dz >= 0 ? 1 : -1;
        let t = min((ax - ox) / dx, (ay - oy) / dy, (az - oz) / dz);
        let hit = t >= max((-ax - ox) / dx, (-ay - oy) / dy, (-az - oz) / dz);
        let x, y, z, nx, ny, nz;
        // Start at the enclosing box and converge to the filleted surface.
        for (let k = 0; hit; k++) {
          x = ox + t * dx; y = oy + t * dy; z = oz + t * dz;
          nx = x - max(-CORE, min(CORE, x));
          ny = y - max(-CORE, min(CORE, y));
          nz = z - max(-CORE, min(CORE, z));
          const error = nx * nx + ny * ny + nz * nz - R * R;
          if (error <= .00005) break;
          const dot = nx * dx + ny * dy + nz * dz;
          if (dot <= .0001 || k >= 7) { hit = false; break; }
          t -= error / (2 * dot);
        }
        if (!hit) {
          pixels[index + 3] = 0;
          if (v > .05) continue;
          // The paper plane receives both a near contact shadow and soft window light.
          const w = (-floor - C * v) / (S - .05 * C * v);
          const sx = u * (1 - .05 * w), sz = (w + S * floor) / C;
          const px = m[0] * sx - m[3] * floor + m[6] * sz;
          const py = m[1] * sx - m[4] * floor + m[7] * sz;
          const pz = m[2] * sx - m[5] * floor + m[8] * sz;
          const d = max(0, sqrt(sq(max(0, abs(px) - CORE)) + sq(max(0, abs(py) - CORE)) + sq(max(0, abs(pz) - CORE))) - R);
          const soft = max(0, sqrt(sq(max(0, abs(px - .19*m[0]) - CORE)) + sq(max(0, abs(py - .19*m[1]) - CORE)) + sq(max(0, abs(pz - .19*m[2]) - CORE))) - R);
          const fade = smooth((.05-v)*2.45) * smooth((n/2 - max(abs(i+.5-n/2),abs(j+.5-n/2))) * 7.5 / n);
          pixels[index] = 49; pixels[index+1] = 32; pixels[index+2] = 11;
          pixels[index+3] = fade * (108 / (1 + sq(d * 18)) + 70 / (1 + sq(soft * 5)) + 17 / (1 + sq(d * 2.1)));
          continue;
        }
        pixels[index+3] = 255;
        nx /= R; ny /= R; nz /= R;
        const normalX = m[0]*nx + m[1]*ny + m[2]*nz;
        const normalY = m[3]*nx + m[4]*ny + m[5]*nz;
        const normalZ = m[6]*nx + m[7]*ny + m[8]*nz;
        const nh = max(0, normalX*H[0] + normalY*H[1] + normalZ*H[2]);
        const facing = limit(normalY*S + normalZ*C);
        const diffuse = nx*lx + ny*ly + nz*lz;
        const spec = 35 * pow8(pow8(nh)) + 27 * pow8(pow8(max(0, .92*normalX + .37*normalY + .12*normalZ)));
        const bounce = 7 * sq(1-facing) + 8 * max(0, normalZ);
        const elevation = m[3]*x + m[4]*y + m[5]*z;
        const dark = 1 / (1 + 4 * max(0, floor + elevation));
        const light = 184 + 47*max(0,diffuse) + 29*normalY + 11*diffuse + spec + bounce + 9*elevation - 6*u - 28*dark;
        // Slightly darker grazing angles keep the ivory silhouette legible on paper.
        const rim = 64 * sq(sq(1-facing)) + 10*sq(1-facing);
        const softbox = pow8(max(0,normalY)) * (9 + 7*v);
        const base = light - rim - softbox;
        const value = base > 243 ? 243 + (base - 243) * .31 : base;
        let red = value + 4, green = value - 4 - dark*6, blue = value - 19 - dark*15;
        let face = 0, a,b, da,db, dn, la,lb;
        if (abs(ny)>.9999) {
          face = ny > 0 ? 1 : 6; a=x; b=-z; da=dx; db=-dz; dn=abs(dy); la=lx; lb=-lz;
        } else if (abs(nx)>.9999) {
          face = nx > 0 ? 3 : 4; a=-z; b=y; da=-dz; db=dy; dn=abs(dx); la=-lz; lb=ly;
        } else if (abs(nz)>.9999) {
          face = nz > 0 ? 5 : 2; a=x; b=y; da=dx; db=dy; dn=abs(dz); la=lx; lb=ly;
        }
        if (face > 0) {
          if (face === 2 || face === 3) {
            const shift = face === 3 && abs(a+b) < PITCH ? 0 : (a+b<0 ? -PITCH : PITCH);
            a -= shift; b -= shift;
          } else if (face > 3 && (face !== 5 || abs(a)+abs(b) >= PITCH)) {
            a -= sign(a || 1) * PITCH;
            if (face !== 6 || abs(b) >= PITCH/2) b -= sign(b || 1) * PITCH;
          }
          const radius = face === 1 ? .245 : .169;
          a /= radius; b /= radius;
          const r2 = a*a + b*b;
          if (r2 < 1.25) {
            const lip = (la*a + lb*b);
            if (r2 > 1) {
              const highlight = (1.25-r2)*4;
              const val = (-7 - 63*lip)*highlight;
              red += val; green += val; blue += val;
            } else {
              // True parabolic wells, so acute views reveal the nearer sloping wall.
              const depth = .35, k = dn - 2*depth*(a*da+b*db);
              const delta = 2*depth*(1-r2) / max(.00001,k+sqrt(k*k+4*depth*depth*(da*da+db*db)*(1-r2)));
              const ia = a - delta*da, ib = b - delta*db;
              const well = ia*ia + ib*ib;
              const shade = limit(.52 + .35*diffuse - .62*(la*ia+lb*ib));
              const gloss = (20 + 23*shade) * pow8(limit((well-.64)*2.9)) * limit(-lip*1.4);
              const intensity = .58 + .5*shade - .32*well;
              if (face === 1) {
                red = 199 * intensity + gloss; green = 48 * intensity + gloss; blue = 28 * intensity + gloss;
              } else {
                red = 14 * intensity + gloss; green = 57 * intensity + gloss; blue = 48 * intensity + gloss;
              }
            }
          }
        }
        pixels[index] = red; pixels[index+1] = green; pixels[index+2] = blue;
      }
    }
  }
  window.createTableDie = function createTableDie(container) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain;pointer-events:none;';
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('A canvas 2D context is required');
    container.append(canvas);
    let current = pose(1, -.655), image, width = 0, frame, running, finish;
    let destroyed = false;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    function draw(m, air, sway, motion) {
      const multiplier = min(3, window.devicePixelRatio || 1);
      const dim = Math.ceil(motion ? max(80, min(192,width*multiplier)) : max(96, min(600, width * multiplier * 1.8)));
      if (!image || image.width !== dim) {
        canvas.width = canvas.height = dim;
        image = ctx.createImageData(dim, dim);
      }
      paint(image,m,air,sway,motion);
      ctx.putImageData(image,0,0);
    }
    function resize() {
      const newWidth = min(container.clientWidth,container.clientHeight || container.clientWidth);
      if (!newWidth || width === newWidth) return;
      width = newWidth;
      if (!running) draw(current);
    }
    const observer = window.ResizeObserver && new ResizeObserver(resize);
    observer?.observe(container);
    resize();
    function roll(face) {
      if (destroyed) return Promise.resolve();
      if (running) return running;
      if (!Number.isInteger(face) || face < 1 || face > 6) face = Math.floor(Math.random()*6)+1;
      const end = pose(face, -.75 + (Math.random()-.5) * .44 + Math.floor(Math.random()*4)*HALF);
      if (reduced?.matches || !width) {
        current = end;
        draw(current);
        return Promise.resolve();
      }
      const rotation = tumble(current, end);
      running = new Promise(resolve => { finish=resolve; });
      const start = performance.now();
      const heading = Math.random() < .5 ? -1 : 1;
      function tick(now) {
        if (destroyed) return;
        const t = limit((now-start)/1110);
        if (t>=1 || reduced?.matches) {
          current = end; draw(end);
          running = null; finish(); finish = null;
          return;
        }
        const phase = t<.565 ? t/.565 : t<.835 ? (t-.565)/.27 : (t-.835)/.165;
        const jump = 4*phase*(1-phase)*(t<.565 ? .64 : t<.835 ? .21 : .045);
        const progress = 1 - (1-t)**2.16;
        const orient = rotation(progress);
        const swing = .2*heading*sin(PI*t*2)*(1-t);
        draw(orient, jump, swing, smooth(t*10)*smooth((1-t)*4));
        frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
      return running;
    }
    return {roll, destroy() {
      destroyed = true;
      observer?.disconnect();
      cancelAnimationFrame(frame);
      canvas.remove(); image = null;
      finish?.(); finish = null; running = null;
    }};
  };
})();
