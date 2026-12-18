// 3D Physics World powered by Cannon-es + Spatial Building Collider Grid for NEO TOKYO 2099
import * as CANNON from 'cannon-es';
import * as THREE from 'three';

export class PhysicsWorld {
  constructor() {
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -24, 0),
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = true;
    this.world.defaultContactMaterial.friction = 0.25;
    this.world.defaultContactMaterial.restitution = 0.08;

    // Ground plane
    this.groundMat = new CANNON.Material('ground');
    const groundBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      shape: new CANNON.Plane(),
      material: this.groundMat,
    });
    groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(groundBody);

    // Spatial hash of static AABB colliders (buildings, walls, props, elevated decks)
    // Cell size = 60m (matches city block size)
    this.cellSize = 60;
    this.cells = new Map();
    this.allColliders = new Map(); // id -> box { id, minX, maxX, minY, maxY, minZ, maxZ, tag, cannonBody }
    this.dynamicBodies = [];
  }

  _cellKey(cx, cz) {
    return `${cx},${cz}`;
  }

  addStaticBox(id, cx, cy, cz, sx, sy, sz, tag = 'building', createCannonBody = false) {
    if (this.allColliders.has(id)) return;
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;
    const box = {
      id,
      minX: cx - hx,
      maxX: cx + hx,
      minY: cy - hy,
      maxY: cy + hy,
      minZ: cz - hz,
      maxZ: cz + hz,
      cx,
      cy,
      cz,
      sx,
      sy,
      sz,
      tag,
      cannonBody: null,
    };

    if (createCannonBody) {
      const body = new CANNON.Body({
        type: CANNON.Body.STATIC,
        shape: new CANNON.Box(new CANNON.Vec3(hx, hy, hz)),
        position: new CANNON.Vec3(cx, cy, cz),
      });
      this.world.addBody(body);
      box.cannonBody = body;
    }

    this.allColliders.set(id, box);
    const minCX = Math.floor(box.minX / this.cellSize);
    const maxCX = Math.floor(box.maxX / this.cellSize);
    const minCZ = Math.floor(box.minZ / this.cellSize);
    const maxCZ = Math.floor(box.maxZ / this.cellSize);
    for (let x = minCX; x <= maxCX; x++) {
      for (let z = minCZ; z <= maxCZ; z++) {
        const k = this._cellKey(x, z);
        let list = this.cells.get(k);
        if (!list) {
          list = [];
          this.cells.set(k, list);
        }
        list.push(box);
      }
    }
  }

  removeStaticBox(id) {
    const box = this.allColliders.get(id);
    if (!box) return;
    if (box.cannonBody) {
      this.world.removeBody(box.cannonBody);
    }
    const minCX = Math.floor(box.minX / this.cellSize);
    const maxCX = Math.floor(box.maxX / this.cellSize);
    const minCZ = Math.floor(box.minZ / this.cellSize);
    const maxCZ = Math.floor(box.maxZ / this.cellSize);
    for (let x = minCX; x <= maxCX; x++) {
      for (let z = minCZ; z <= maxCZ; z++) {
        const k = this._cellKey(x, z);
        const list = this.cells.get(k);
        if (list) {
          const idx = list.indexOf(box);
          if (idx !== -1) list.splice(idx, 1);
        }
      }
    }
    this.allColliders.delete(id);
  }

  getNearbyBoxes(x, z, radius = 12) {
    const minCX = Math.floor((x - radius) / this.cellSize);
    const maxCX = Math.floor((x + radius) / this.cellSize);
    const minCZ = Math.floor((z - radius) / this.cellSize);
    const maxCZ = Math.floor((z + radius) / this.cellSize);
    const result = [];
    const seen = new Set();
    for (let cx = minCX; cx <= maxCX; cx++) {
      for (let cz = minCZ; cz <= maxCZ; cz++) {
        const list = this.cells.get(this._cellKey(cx, cz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (!seen.has(b.id)) {
            seen.add(b.id);
            result.push(b);
          }
        }
      }
    }
    return result;
  }

  // Resolve horizontal circle vs AABB + return walkable roof/ground height and climbable ledge
  resolveCharacter(pos, radius, height, vy) {
    const boxes = this.getNearbyBoxes(pos.x, pos.z, radius + 2.5);
    let groundY = 0;
    let hitWall = false;
    let wallNormalX = 0;
    let wallNormalZ = 0;
    let climbableTopY = null;

    // Tokyo Bay water zone (south of z > 430): seabed drops to -3.5m so player can swim!
    if (pos.z > 435 && pos.x > -420 && pos.x < 420) {
      groundY = -3.4;
    }

    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      // Check XZ overlap
      const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        // Standing on top of box or landing on it
        if (pos.y >= b.maxY - 0.55 && vy <= 1.0) {
          if (b.maxY > groundY) groundY = b.maxY;
          continue;
        }
        // Below box (e.g. under bridge or overpass)
        if (pos.y + height <= b.minY + 0.15) {
          continue;
        }
        // Parkour climbable obstacle (waist-to-head-plus height)
        const ledgeDelta = b.maxY - pos.y;
        if (ledgeDelta > 0.45 && ledgeDelta <= 2.9) {
          if (climbableTopY === null || b.maxY < climbableTopY) {
            climbableTopY = b.maxY;
          }
        }

        // Push out horizontally
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          const nx = dx / dist;
          const nz = dz / dist;
          pos.x += nx * push;
          pos.z += nz * push;
          hitWall = true;
          wallNormalX = nx;
          wallNormalZ = nz;
        } else {
          // Inside box: push to nearest face
          const penLeft = Math.abs(pos.x - b.minX);
          const penRight = Math.abs(b.maxX - pos.x);
          const penFront = Math.abs(pos.z - b.minZ);
          const penBack = Math.abs(b.maxZ - pos.z);
          const minP = Math.min(penLeft, penRight, penFront, penBack);
          if (minP === penLeft) { pos.x = b.minX - radius; wallNormalX = -1; }
          else if (minP === penRight) { pos.x = b.maxX + radius; wallNormalX = 1; }
          else if (minP === penFront) { pos.z = b.minZ - radius; wallNormalZ = -1; }
          else { pos.z = b.maxZ + radius; wallNormalZ = 1; }
          hitWall = true;
        }
      }
    }

    return { groundY, hitWall, wallNormalX, wallNormalZ, climbableTopY };
  }

  // Resolve vehicle OBB approximated as sphere/circle against static AABBs
  resolveVehicle(pos, radius, height) {
    const boxes = this.getNearbyBoxes(pos.x, pos.z, radius + 4);
    let groundY = 0;
    let collided = false;
    let nx = 0;
    let nz = 0;

    if (pos.z > 435 && pos.x > -420 && pos.x < 420) {
      groundY = -2.2;
    }

    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.tag === 'ramp' || b.tag === 'bridge') {
        if (pos.x >= b.minX && pos.x <= b.maxX && pos.z >= b.minZ && pos.z <= b.maxZ) {
          if (pos.y >= b.maxY - 1.2) {
            groundY = Math.max(groundY, b.maxY);
            continue;
          }
        }
      }
      if (pos.y >= b.maxY - 0.5 || pos.y + height <= b.minY + 0.2) continue;

      const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = radius - dist;
        nx = dx / dist;
        nz = dz / dist;
        pos.x += nx * push;
        pos.z += nz * push;
        collided = true;
      }
    }
    return { groundY, collided, nx, nz };
  }

  // Fast raycast against static AABB colliders (for camera wall avoidance + bullets)
  raycastStatic(origin, dir, maxDist = 120) {
    const step = 30;
    const checked = new Set();
    let bestT = maxDist;
    let bestHit = null;

    const samples = Math.ceil(maxDist / step) + 1;
    for (let s = 0; s <= samples; s++) {
      const d = Math.min(maxDist, s * step);
      const px = origin.x + dir.x * d;
      const pz = origin.z + dir.z * d;
      const boxes = this.getNearbyBoxes(px, pz, 28);
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (checked.has(b.id)) continue;
        checked.add(b.id);
        const t = this._rayAABB(origin, dir, b);
        if (t !== null && t >= 0 && t < bestT) {
          bestT = t;
          bestHit = {
            distance: t,
            point: new THREE.Vector3(origin.x + dir.x * t, origin.y + dir.y * t, origin.z + dir.z * t),
            box: b,
          };
        }
      }
      if (bestHit && bestT < d) break;
    }

    // Ground plane check (y = 0)
    if (dir.y < -0.001 && origin.y > 0) {
      const tg = -origin.y / dir.y;
      if (tg >= 0 && tg < bestT) {
        bestT = tg;
        bestHit = {
          distance: tg,
          point: new THREE.Vector3(origin.x + dir.x * tg, 0, origin.z + dir.z * tg),
          box: { tag: 'ground' },
        };
      }
    }
    return bestHit;
  }

  _rayAABB(o, d, b) {
    let tmin = -Infinity;
    let tmax = Infinity;

    if (Math.abs(d.x) > 1e-6) {
      const tx1 = (b.minX - o.x) / d.x;
      const tx2 = (b.maxX - o.x) / d.x;
      tmin = Math.max(tmin, Math.min(tx1, tx2));
      tmax = Math.min(tmax, Math.max(tx1, tx2));
    } else if (o.x < b.minX || o.x > b.maxX) return null;

    if (Math.abs(d.y) > 1e-6) {
      const ty1 = (b.minY - o.y) / d.y;
      const ty2 = (b.maxY - o.y) / d.y;
      tmin = Math.max(tmin, Math.min(ty1, ty2));
      tmax = Math.min(tmax, Math.max(ty1, ty2));
    } else if (o.y < b.minY || o.y > b.maxY) return null;

    if (Math.abs(d.z) > 1e-6) {
      const tz1 = (b.minZ - o.z) / d.z;
      const tz2 = (b.maxZ - o.z) / d.z;
      tmin = Math.max(tmin, Math.min(tz1, tz2));
      tmax = Math.min(tmax, Math.max(tz1, tz2));
    } else if (o.z < b.minZ || o.z > b.maxZ) return null;

    if (tmax < 0 || tmin > tmax) return null;
    return tmin >= 0 ? tmin : tmax;
  }

  // Create dynamic physics debris / prop via Cannon-es
  spawnPhysicsProp(mesh, mass, halfExtents, pos, vel) {
    const body = new CANNON.Body({
      mass,
      shape: new CANNON.Box(new CANNON.Vec3(halfExtents.x, halfExtents.y, halfExtents.z)),
      position: new CANNON.Vec3(pos.x, pos.y, pos.z),
      linearDamping: 0.25,
      angularDamping: 0.35,
    });
    if (vel) body.velocity.set(vel.x, vel.y, vel.z);
    this.world.addBody(body);
    const entry = { mesh, body, life: 12 };
    this.dynamicBodies.push(entry);
    return entry;
  }

  step(dt, scene) {
    this.world.step(1 / 60, Math.min(dt, 0.05), 2);
    for (let i = this.dynamicBodies.length - 1; i >= 0; i--) {
      const d = this.dynamicBodies[i];
      d.life -= dt;
      d.mesh.position.copy(d.body.position);
      d.mesh.quaternion.copy(d.body.quaternion);
      if (d.life <= 0) {
        this.world.removeBody(d.body);
        if (scene) scene.remove(d.mesh);
        this.dynamicBodies.splice(i, 1);
      }
    }
  }
}
