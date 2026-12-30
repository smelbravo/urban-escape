import * as THREE from 'three';
import { CELL, GRID, ROAD, WORLD } from './config.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const formatTime = seconds => {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
};

export class Game {
  constructor({ scene, camera, world, ui, audio }) {
    this.scene = scene;
    this.camera = camera;
    this.world = world;
    this.ui = ui;
    this.audio = audio;
    this.state = 'menu';
    this.cameraMode = 'chase';
    this.cameraSnap = true;
    this.keys = Object.create(null);
    this.cameraTarget = new THREE.Vector3();
    this.cops = [];
    this.helicopters = [];
    this.projectiles = [];
    this.pickups = [];
    const spawn = { x: 6 * CELL + ROAD / 2, z: 6 * CELL + ROAD / 2, angle: 0 };
    const mesh = world.createCar({ nitro: true });
    this.defaultVehicle = {
      ...spawn, speed: 0, maxSpeed: 13, nitroSpeed: 20, acceleration: .4, turn: .056,
      owned: true, color: 0xe82143, name: 'Carro inicial', radius: 18, mesh, home: { ...spawn }
    };
    this.vehicleRecord = this.defaultVehicle;
    this.pedestrian = world.createPedestrian();
    this.pedestrian.visible = false;
    this.player = { ...spawn, speed: 0, maxSpeed: 13, nitroSpeed: 20, acceleration: .4, friction: .96, turn: .056, nitro: 100, hp: 100, onFoot: false, mesh };
    this.player.mesh.visible = false;
    this.wanted = 0;
    this.cash = 0;
    this.chaseTime = 0;
    this.elapsed = 0;
    this.robberyProgress = 0;
    this.robberyTarget = null;
    this.arrestProgress = 0;
    this.pickupTimer = 0;
    this.sirenTime = 0;
  }

  clearNitroEffects(mesh) {
    mesh.userData.nitroFlames?.forEach(flame => { flame.visible = false; });
    if (mesh.userData.nitroGlow) mesh.userData.nitroGlow.intensity = 0;
  }

  start() {
    this.clearKeys();
    this.clearDynamicObjects();
    this.world.resetParkedCars(this.defaultVehicle);
    this.clearNitroEffects(this.defaultVehicle.mesh);
    this.cops = [];
    this.helicopters = [];
    this.projectiles = [];
    this.pickups = [];
    this.world.targets.forEach(target => { target.cooldown = 0; target.visual.visible = true; });
    this.vehicleRecord = this.defaultVehicle;
    this.player.mesh = this.defaultVehicle.mesh;
    Object.assign(this.player, {
      x: this.defaultVehicle.x, z: this.defaultVehicle.z, angle: this.defaultVehicle.angle,
      speed: 0, maxSpeed: this.defaultVehicle.maxSpeed, nitroSpeed: this.defaultVehicle.nitroSpeed,
      acceleration: this.defaultVehicle.acceleration, turn: this.defaultVehicle.turn,
      nitro: 100, hp: 100, onFoot: false
    });
    this.pedestrian.visible = false;
    this.player.mesh.visible = true;
    this.player.mesh.position.set(this.player.x, 0, this.player.z);
    this.wanted = 0;
    this.cash = 0;
    this.chaseTime = 0;
    this.elapsed = 0;
    this.robberyProgress = 0;
    this.robberyTarget = null;
    this.arrestProgress = 0;
    this.pickupTimer = 0;
    this.sirenTime = 0;
    this.state = 'playing';
    this.cameraMode = 'chase';
    this.cameraSnap = true;
    this.ui.startGame();
    this.ui.setWanted(0);
    this.ui.setRadio(this.ui.t('introRadio'));
    for (let i = 0; i < 12; i++) this.spawnPickup();
  }

  clearDynamicObjects() {
    this.player.mesh.visible = false;
    for (const entity of [...this.cops, ...this.helicopters, ...this.projectiles, ...this.pickups]) {
      this.scene.remove(entity.mesh);
    }
  }

  returnToMenu() {
    if (this.state === 'playing' || this.state === 'gameover') this.ui.updateRecords(this.cash, this.chaseTime);
    if (!this.player.onFoot) this.clearNitroEffects(this.player.mesh);
    this.state = 'menu';
    this.player.mesh.visible = false;
    this.pedestrian.visible = false;
    this.ui.showMenu();
    this.keys = Object.create(null);
  }

  handleKeyDown(event) {
    this.keys[event.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    if (event.code === 'Escape' && this.state === 'playing') this.returnToMenu();
    if (event.code === 'KeyC') {
      this.cameraMode = this.cameraMode === 'chase' ? 'top' : 'chase';
      this.cameraSnap = true;
    }
    if (event.code === 'KeyM') this.audio.toggle();
    if (event.code === 'KeyE' && this.state === 'playing') this.toggleVehicle();
    if (['Space', 'KeyW', 'ArrowUp'].includes(event.code)) this.audio.unlock();
  }

  toggleVehicle() {
    const player = this.player;
    if (!player.onFoot) {
      if (Math.abs(player.speed) > .8) {
        this.ui.setRadio(this.ui.t('slowToExit'));
        return;
      }
      this.clearNitroEffects(player.mesh);
      const sideX = Math.cos(player.angle) * 34;
      const sideZ = Math.sin(player.angle) * 34;
      this.vehicleRecord.x = player.x;
      this.vehicleRecord.z = player.z;
      this.vehicleRecord.angle = player.angle;
      this.vehicleRecord.speed = 0;
      this.vehicleRecord.mesh.position.set(player.x, 0, player.z);
      this.vehicleRecord.mesh.rotation.y = -player.angle;
      if (!this.world.parkedCars.includes(this.vehicleRecord)) this.world.parkedCars.push(this.vehicleRecord);
      player.x += sideX;
      player.z += sideZ;
      player.speed = 0;
      player.onFoot = true;
      player.mesh.visible = false;
      this.vehicleRecord.mesh.visible = true;
      player.mesh = this.pedestrian;
      player.mesh.position.set(player.x, 0, player.z);
      player.mesh.rotation.y = -player.angle;
      player.mesh.visible = true;
      this.collide(player, true, 1);
      this.clearKeys();
      this.ui.setRadio(this.ui.t('onFootRadio'));
      return;
    }

    const nearby = this.world.parkedCars
      .map(car => ({ car, distance: Math.hypot(car.x - player.x, car.z - player.z) }))
      .filter(candidate => candidate.distance < 78)
      .sort((a, b) => a.distance - b.distance)[0];
    if (!nearby) {
      this.ui.setRadio(this.ui.t('noCar'));
      return;
    }
    const vehicle = nearby.car;
    this.world.parkedCars.splice(this.world.parkedCars.indexOf(vehicle), 1);
    if (!vehicle.owned) {
      vehicle.owned = true;
      this.world.addNitroEffects(vehicle.mesh);
      this.setWanted(Math.max(1, this.wanted), this.ui.t('stealAlarm'));
    } else {
      this.ui.setRadio(this.ui.t('enteredCar', { name: this.ui.translateName(vehicle.name) }));
    }
    this.clearNitroEffects(vehicle.mesh);
    this.vehicleRecord = vehicle;
    player.mesh.visible = false;
    player.mesh = vehicle.mesh;
    player.x = vehicle.x;
    player.z = vehicle.z;
    player.angle = vehicle.angle;
    player.speed = 0;
    player.maxSpeed = vehicle.maxSpeed;
    player.nitroSpeed = vehicle.nitroSpeed;
    player.acceleration = vehicle.acceleration;
    player.turn = vehicle.turn;
    player.onFoot = false;
    player.mesh.position.set(player.x, 0, player.z);
    player.mesh.rotation.y = -player.angle;
    player.mesh.visible = true;
    this.clearKeys();
  }

  handleKeyUp(event) {
    this.keys[event.code] = false;
  }

  clearKeys() {
    this.keys = Object.create(null);
  }

  spawnPickup() {
    if (this.pickups.length >= 18) return;
    const horizontal = Math.random() > .5;
    const pickup = {
      x: horizontal ? Math.random() * (WORLD - 200) + 100 : Math.floor(Math.random() * (GRID + 1)) * CELL + ROAD / 2,
      z: horizontal ? Math.floor(Math.random() * (GRID + 1)) * CELL + ROAD / 2 : Math.random() * (WORLD - 200) + 100,
      type: Math.random() > .45 ? 'nitro' : 'repair',
      phase: Math.random() * Math.PI * 2
    };
    pickup.mesh = this.world.createPickup(pickup.type, pickup.x, pickup.z);
    this.pickups.push(pickup);
  }

  spawnCop(type = 'standard') {
    if (!this.world.stations.length) return;
    let station = this.world.stations[0];
    let bestDistance = Infinity;
    for (const candidate of this.world.stations) {
      const distance = Math.hypot(candidate.x - this.player.x, candidate.z - this.player.z);
      if (distance > 250 && distance < bestDistance) {
        bestDistance = distance;
        station = candidate;
      }
    }
    const interceptor = type === 'interceptor';
    const cop = {
      x: station.x, z: station.z, angle: 0, speed: 0,
      maxSpeed: interceptor ? 10.2 : 8.5,
      acceleration: interceptor ? .3 : .25, turn: interceptor ? .06 : .052, type
    };
    cop.mesh = this.world.createCar({ police: true, interceptor });
    cop.mesh.position.set(cop.x, 0, cop.z);
    this.cops.push(cop);
  }

  spawnHelicopter() {
    const angle = Math.random() * Math.PI * 2;
    const helicopter = {
      x: this.player.x + Math.cos(angle) * 600,
      y: 235,
      z: this.player.z + Math.sin(angle) * 600,
      angle: 0, orbit: angle, fireTimer: 2,
      mesh: this.world.createHelicopter()
    };
    helicopter.mesh.position.set(helicopter.x, helicopter.y, helicopter.z);
    this.helicopters.push(helicopter);
  }

  setWanted(level, message) {
    if (level > this.wanted) {
      this.wanted = Math.min(5, level);
      this.audio.beep(700, 1100, 'sine', .22);
      while (this.cops.length < this.wanted * 2) {
        this.spawnCop(this.wanted >= 3 && this.cops.length % 2 === 1 ? 'interceptor' : 'standard');
      }
      if (this.wanted >= 3 && this.helicopters.length < 1) this.spawnHelicopter();
      if (this.wanted >= 5 && this.helicopters.length < 2) this.spawnHelicopter();
      this.ui.setWanted(this.wanted);
    }
    if (message) this.ui.setRadio(message);
  }

  collide(car, isPlayer, frameStep) {
    const resolveVelocity = (nx, nz) => {
      const forwardX = Math.sin(car.angle);
      const forwardZ = -Math.cos(car.angle);
      const velocityX = forwardX * car.speed;
      const velocityZ = forwardZ * car.speed;
      const inwardSpeed = velocityX * nx + velocityZ * nz;
      if (inwardSpeed >= 0) return 0;
      const tangentX = velocityX - inwardSpeed * nx;
      const tangentZ = velocityZ - inwardSpeed * nz;
      car.speed = tangentX * forwardX + tangentZ * forwardZ;
      return -inwardSpeed;
    };
    const radius = car.onFoot ? 10 : 18;
    for (let pass = 0; pass < 2; pass++) {
      for (const building of this.world.buildings) {
        const nearestX = clamp(car.x, building.x, building.x + building.width);
        const nearestZ = clamp(car.z, building.z, building.z + building.depth);
        const dx = car.x - nearestX;
        const dz = car.z - nearestZ;
        const distance = Math.hypot(dx, dz);
        if (distance >= radius) continue;

        let nx;
        let nz;
        let overlap;
        if (distance > 1e-6) {
          nx = dx / distance;
          nz = dz / distance;
          overlap = radius - distance;
        } else {
          const exits = [
            { distance: car.x - building.x + radius, x: -1, z: 0 },
            { distance: building.x + building.width - car.x + radius, x: 1, z: 0 },
            { distance: car.z - building.z + radius, x: 0, z: -1 },
            { distance: building.z + building.depth - car.z + radius, x: 0, z: 1 }
          ].sort((a, b) => a.distance - b.distance);
          ({ distance: overlap, x: nx, z: nz } = exits[0]);
        }
        car.x += nx * (overlap + .25);
        car.z += nz * (overlap + .25);
        const impactSpeed = resolveVelocity(nx, nz);
        if (isPlayer && !car.onFoot && impactSpeed > 3) car.hp -= (impactSpeed - 3) * .12 * frameStep;
      }
    }

    for (const parked of this.world.parkedCars) {
      const dx = car.x - parked.x;
      const dz = car.z - parked.z;
      const distance = Math.hypot(dx, dz);
      const combinedRadius = radius + parked.radius;
      if (distance >= combinedRadius) continue;
      const nx = distance > 1e-6 ? dx / distance : 1;
      const nz = distance > 1e-6 ? dz / distance : 0;
      car.x += nx * (combinedRadius - distance + .25);
      car.z += nz * (combinedRadius - distance + .25);
      const velocityX = Math.sin(car.angle) * car.speed;
      const velocityZ = -Math.cos(car.angle) * car.speed;
      const inwardSpeed = velocityX * nx + velocityZ * nz;
      if (inwardSpeed < 0) {
        const tangentX = velocityX - inwardSpeed * nx;
        const tangentZ = velocityZ - inwardSpeed * nz;
        car.speed = tangentX * Math.sin(car.angle) - tangentZ * Math.cos(car.angle);
        if (isPlayer && !car.onFoot && inwardSpeed < -3) car.hp -= (-inwardSpeed - 3) * .12 * frameStep;
      }
    }

    const pad = 25;
    if (car.x < pad) {
      car.x = pad;
      const impactSpeed = resolveVelocity(1, 0);
      if (isPlayer && !car.onFoot && impactSpeed > 3) car.hp -= (impactSpeed - 3) * .12 * frameStep;
    } else if (car.x > WORLD - pad) {
      car.x = WORLD - pad;
      const impactSpeed = resolveVelocity(-1, 0);
      if (isPlayer && !car.onFoot && impactSpeed > 3) car.hp -= (impactSpeed - 3) * .12 * frameStep;
    }
    if (car.z < pad) {
      car.z = pad;
      const impactSpeed = resolveVelocity(0, 1);
      if (isPlayer && !car.onFoot && impactSpeed > 3) car.hp -= (impactSpeed - 3) * .12 * frameStep;
    } else if (car.z > WORLD - pad) {
      car.z = WORLD - pad;
      const impactSpeed = resolveVelocity(0, -1);
      if (isPlayer && !car.onFoot && impactSpeed > 3) car.hp -= (impactSpeed - 3) * .12 * frameStep;
    }
  }

  updatePlayer(dt, frameStep) {
    const player = this.player;
    if (player.onFoot) {
      this.updateFoot(frameStep);
      return;
    }
    const accelerating = this.keys.KeyW || this.keys.ArrowUp;
    const braking = this.keys.KeyS || this.keys.ArrowDown;
    const turbo = this.keys.Space && player.nitro > 0 && !braking;
    const maxSpeed = turbo ? player.nitroSpeed : player.maxSpeed;
    if (turbo) player.nitro = Math.max(0, player.nitro - .3 * frameStep);
    else player.nitro = Math.min(100, player.nitro + .18 * frameStep);
    if (accelerating || turbo) player.speed += player.acceleration * (turbo ? 1.8 : 1) * frameStep;
    if (braking) player.speed -= player.acceleration * frameStep;
    player.speed = clamp(player.speed * Math.pow(player.friction, frameStep), -maxSpeed / 2, maxSpeed);
    if (Math.abs(player.speed) > .3) {
      const direction = player.speed > 0 ? 1 : -1;
      if (this.keys.KeyA || this.keys.ArrowLeft) player.angle -= player.turn * direction * frameStep;
      if (this.keys.KeyD || this.keys.ArrowRight) player.angle += player.turn * direction * frameStep;
    }
    player.x += Math.sin(player.angle) * player.speed * frameStep;
    player.z -= Math.cos(player.angle) * player.speed * frameStep;
    this.collide(player, true, frameStep);
    player.mesh.position.set(player.x, 0, player.z);
    player.mesh.rotation.y = -player.angle;
    const pulse = .9 + Math.sin(this.elapsed * 24) * .18;
    player.mesh.userData.nitroFlames?.forEach((flame, index) => {
      flame.visible = turbo;
      flame.scale.y = pulse + index * .08;
    });
    if (player.mesh.userData.nitroGlow) player.mesh.userData.nitroGlow.intensity = turbo ? 3.5 : 0;
    player.mesh.userData.siren?.forEach((light, index) => {
      light.material.emissiveIntensity = Math.sin(this.sirenTime * 4 + index * Math.PI) > 0 ? 1.5 : .08;
    });
  }

  updateFoot(frameStep) {
    const player = this.player;
    const turning = (this.keys.KeyD || this.keys.ArrowRight ? 1 : 0) - (this.keys.KeyA || this.keys.ArrowLeft ? 1 : 0);
    const walking = (this.keys.KeyW || this.keys.ArrowUp ? 1 : 0) - (this.keys.KeyS || this.keys.ArrowDown ? 1 : 0);
    player.angle += turning * .045 * frameStep;
    const maxSpeed = this.keys.ShiftLeft || this.keys.ShiftRight ? 3.4 : 2.2;
    player.speed += walking * .55 * frameStep;
    player.speed = clamp(player.speed * Math.pow(.82, frameStep), -maxSpeed * .65, maxSpeed);
    player.x += Math.sin(player.angle) * player.speed * frameStep;
    player.z -= Math.cos(player.angle) * player.speed * frameStep;
    this.collide(player, true, frameStep);
    const gait = Math.min(1, Math.abs(player.speed) / 1.5);
    const phase = this.elapsed * (player.speed < 0 ? -1 : 1) * 10;
    const swing = Math.sin(phase) * .55 * gait;
    const parts = player.mesh.userData.walkingParts;
    if (parts) {
      parts.leftArm.rotation.x = -swing;
      parts.rightArm.rotation.x = swing;
      parts.leftLeg.rotation.x = swing;
      parts.rightLeg.rotation.x = -swing;
      parts.torso.rotation.x = Math.sin(phase * 2) * .025 * gait;
      parts.head.rotation.x = -parts.torso.rotation.x;
    }
    player.mesh.position.set(player.x, Math.abs(Math.sin(phase)) * gait, player.z);
    player.mesh.rotation.y = -player.angle;
  }

  updateCamera(dt) {
    const player = this.player;
    let destination;
    const topView = this.cameraMode === 'top';
    const lookY = topView ? 0 : player.onFoot ? 13 : 18;
    if (!topView) {
      const distance = player.onFoot ? 155 : 285;
      destination = {
        x: player.x - Math.sin(player.angle) * distance,
        y: player.onFoot ? 105 : 145,
        z: player.z + Math.cos(player.angle) * distance
      };
    } else {
      destination = { x: player.x, y: 560, z: player.z };
    }
    const blend = 1 - Math.exp(-4.5 * dt);
    this.cameraTarget.set(destination.x, destination.y, destination.z);
    this.camera.up.set(0, topView ? 0 : 1, topView ? -1 : 0);
    if (this.cameraSnap) {
      this.camera.position.copy(this.cameraTarget);
      this.cameraSnap = false;
    } else {
      this.camera.position.lerp(this.cameraTarget, blend);
    }
    if (!topView) {
      const safePosition = this.world.resolveCameraPosition(
        { x: player.x, y: player.onFoot ? 12 : 25, z: player.z },
        this.camera.position
      );
      this.camera.position.set(safePosition.x, safePosition.y, safePosition.z);
    }
    this.camera.lookAt(player.x, lookY, player.z);
  }

  updateRobbery(dt) {
    let nearby = null;
    for (const target of this.world.targets) {
      if (target.cooldown > 0) target.cooldown = Math.max(0, target.cooldown - dt);
      if (target.cooldown <= 0 && Math.hypot(this.player.x - target.x, this.player.z - target.z) < target.radius + 18) nearby = target;
    }
    if (!nearby || Math.abs(this.player.speed) >= 4.5) {
      this.robberyTarget = null;
      this.robberyProgress = Math.max(0, this.robberyProgress - dt * 1.5);
      this.ui.showRobbery(null, 0);
      return;
    }
    if (this.robberyTarget !== nearby) {
      this.robberyTarget = nearby;
      this.robberyProgress = 0;
    }
    this.robberyProgress += dt / nearby.robberyTime;
    this.ui.showRobbery(nearby, this.robberyProgress);
    if (this.robberyProgress < 1) return;
    this.cash += nearby.reward;
    nearby.cooldown = 45;
    this.robberyProgress = 0;
    this.robberyTarget = null;
    this.ui.showRobbery(null, 0);
    this.audio.beep(880, 1320, 'sine', .25);
    this.setWanted(
      Math.max(this.wanted + 1, nearby.stars),
      this.ui.t('robberyAlarm', { name: this.ui.translateName(nearby.name) })
    );
  }

  updateCops(frameStep) {
    let nearbyCop = false;
    this.cops.forEach((cop, index) => {
      let targetAngle = Math.atan2(this.player.x - cop.x, -(this.player.z - cop.z));
      const checkX = cop.x + Math.sin(cop.angle) * 75;
      const checkZ = cop.z - Math.cos(cop.angle) * 75;
      for (const building of this.world.buildings) {
        if (checkX > building.x - 18 && checkX < building.x + building.width + 18 &&
            checkZ > building.z - 18 && checkZ < building.z + building.depth + 18) {
          targetAngle += index % 2 === 0 ? 1.15 : -1.15;
          break;
        }
      }
      let difference = targetAngle - cop.angle;
      while (difference > Math.PI) difference -= Math.PI * 2;
      while (difference < -Math.PI) difference += Math.PI * 2;
      cop.angle += Math.sign(difference) * Math.min(Math.abs(difference), cop.turn * frameStep);
      cop.speed = Math.min(cop.maxSpeed, cop.speed + cop.acceleration * frameStep);
      cop.x += Math.sin(cop.angle) * cop.speed * frameStep;
      cop.z -= Math.cos(cop.angle) * cop.speed * frameStep;
      this.collide(cop, false, frameStep);
      cop.mesh.position.set(cop.x, 0, cop.z);
      cop.mesh.rotation.y = -cop.angle;
      if (Math.hypot(cop.x - this.player.x, cop.z - this.player.z) < 42) {
        if (this.player.onFoot) nearbyCop = true;
        this.player.hp -= this.player.onFoot ? 18 * (frameStep / 60) : 10 * frameStep;
        const pushAngle = Math.atan2(this.player.z - cop.z, this.player.x - cop.x);
        const push = this.player.onFoot ? .5 : 22;
        this.player.x += Math.cos(pushAngle) * push * frameStep;
        this.player.z += Math.sin(pushAngle) * push * frameStep;
        cop.speed *= Math.pow(.4, frameStep);
        this.player.speed *= Math.pow(.75, frameStep);
      }
    });
    if (this.player.onFoot) {
      this.arrestProgress = nearbyCop
        ? this.arrestProgress + frameStep / 60
        : Math.max(0, this.arrestProgress - frameStep / 60 * 1.5);
      if (this.arrestProgress >= 1.5) this.player.hp = 0;
    } else {
      this.arrestProgress = 0;
    }
  }

  updateHelicopters(dt, frameStep) {
    for (const helicopter of this.helicopters) {
      helicopter.orbit += .015 * frameStep;
      const blend = 1 - Math.pow(1 - .035, frameStep);
      helicopter.x += (this.player.x + Math.cos(helicopter.orbit) * 145 - helicopter.x) * blend;
      helicopter.z += (this.player.z + Math.sin(helicopter.orbit) * 145 - helicopter.z) * blend;
      helicopter.angle = Math.atan2(this.player.x - helicopter.x, -(this.player.z - helicopter.z));
      helicopter.fireTimer -= dt;
      helicopter.mesh.position.set(helicopter.x, helicopter.y, helicopter.z);
      helicopter.mesh.rotation.y = -helicopter.angle;
      helicopter.mesh.userData.rotor.rotation.y += .65 * frameStep;
      if (helicopter.fireTimer > 0) continue;
      helicopter.fireTimer = 2;
      const dx = this.player.x - helicopter.x;
      const dy = 8 - (helicopter.y - 10);
      const dz = this.player.z - helicopter.z;
      const length = Math.hypot(dx, dy, dz) || 1;
      const projectile = {
        x: helicopter.x, y: helicopter.y - 10, z: helicopter.z,
        vx: dx / length * 16, vy: dy / length * 16, vz: dz / length * 16,
        life: 3, mesh: this.world.createProjectile()
      };
      projectile.mesh.position.set(projectile.x, projectile.y, projectile.z);
      this.projectiles.push(projectile);
      this.audio.beep(900, 180, 'square', .12);
    }
  }

  updateProjectiles(dt, frameStep) {
    for (let index = this.projectiles.length - 1; index >= 0; index--) {
      const projectile = this.projectiles[index];
      projectile.x += projectile.vx * frameStep;
      projectile.y += projectile.vy * frameStep;
      projectile.z += projectile.vz * frameStep;
      projectile.life -= dt;
      projectile.mesh.position.set(projectile.x, projectile.y, projectile.z);
      const hitBuilding = this.world.buildings.some(building =>
        projectile.x > building.x && projectile.x < building.x + building.width &&
        projectile.z > building.z && projectile.z < building.z + building.depth &&
        projectile.y <= building.height
      );
      if (hitBuilding) {
        this.removeProjectile(index);
        continue;
      }
      if (Math.hypot(projectile.x - this.player.x, projectile.z - this.player.z) < 28 && projectile.y < 26) {
        this.player.hp -= 12;
        this.removeProjectile(index);
        continue;
      }
      if (projectile.y <= 1 || projectile.life <= 0) this.removeProjectile(index);
    }
  }

  removeProjectile(index) {
    const [projectile] = this.projectiles.splice(index, 1);
    this.scene.remove(projectile.mesh);
  }

  updatePickups(frameStep) {
    for (let index = this.pickups.length - 1; index >= 0; index--) {
      const pickup = this.pickups[index];
      pickup.phase += .1 * frameStep;
      pickup.mesh.rotation.y += .035 * frameStep;
      pickup.mesh.position.y = 13 + Math.sin(pickup.phase) * 4;
      if (Math.hypot(this.player.x - pickup.x, this.player.z - pickup.z) >= 38) continue;
      if (pickup.type === 'nitro') this.player.nitro = 100;
      else this.player.hp = Math.min(100, this.player.hp + 35);
      this.audio.beep(550, 850, 'sine');
      this.scene.remove(pickup.mesh);
      this.pickups.splice(index, 1);
    }
  }

  update(dt) {
    this.elapsed += dt;
    this.sirenTime += dt;
    this.world.updateTargets(this.elapsed);
    if (this.state === 'menu') {
      const angle = this.elapsed * .08;
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(WORLD / 2 + Math.sin(angle) * 1100, 620, WORLD / 2 + Math.cos(angle) * 1100);
      this.camera.lookAt(WORLD / 2, 60, WORLD / 2);
      return;
    }
    if (this.state !== 'playing') return;

    const frameStep = dt * 60;
    if (this.wanted > 0) {
      this.chaseTime += dt;
      const level = Math.min(5, Math.floor(this.chaseTime / 18) + 1);
      if (level > this.wanted) this.setWanted(level, this.ui.t('wantedLevel', { level }));
    }

    this.pickupTimer += dt;
    while (this.pickupTimer >= .55) {
      this.pickupTimer -= .55;
      this.spawnPickup();
    }
    this.updatePlayer(dt, frameStep);
    this.updateCamera(dt);
    this.updateRobbery(dt);
    this.updateCops(frameStep);
    this.updateHelicopters(dt, frameStep);
    this.updateProjectiles(dt, frameStep);
    this.updatePickups(frameStep);
    const actionHint = this.getActionHint();
    this.ui.setActionHint(actionHint);
    this.ui.update(this);

    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this.state = 'gameover';
      this.ui.showGameOver(this);
    }
  }

  getActionHint() {
    if (!this.player.onFoot) return Math.abs(this.player.speed) > .8 ? this.ui.t('slowHint') : this.ui.t('leaveHint');
    const nearby = this.world.parkedCars
      .map(car => ({ car, distance: Math.hypot(car.x - this.player.x, car.z - this.player.z) }))
      .filter(candidate => candidate.distance < 78)
      .sort((a, b) => a.distance - b.distance)[0];
    if (!nearby) return this.ui.t('walkHint');
    return this.ui.t(nearby.car.owned ? 'enterHint' : 'stealHint', {
      name: this.ui.translateName(nearby.car.name)
    });
  }
}
