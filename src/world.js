import * as THREE from 'three';
import { BLOCK, CELL, GRID, ROAD, WORLD, createCityPlan } from './config.js';
import { translateName } from './i18n.js';

const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const sphereGeometry = new THREE.SphereGeometry(1, 12, 8);
const pickupGeometry = new THREE.OctahedronGeometry(9, 0);
const projectileMaterial = new THREE.MeshBasicMaterial({ color: 0xff435b, toneMapped: false });

function material(color, roughness = 0.82, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
}

function addBox(parent, size, position, mat, options = {}) {
  const mesh = new THREE.Mesh(boxGeometry, mat);
  mesh.scale.set(size[0], size[1], size[2]);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.castShadow = options.castShadow !== false;
  mesh.receiveShadow = options.receiveShadow !== false;
  parent.add(mesh);
  return mesh;
}

function addLabel(scene, text, x, y, z, color = '#f6f8fc') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const context = canvas.getContext('2d');
  context.fillStyle = 'rgba(7,13,24,.82)';
  context.beginPath();
  context.roundRect(4, 4, 504, 88, 18);
  context.fill();
  context.fillStyle = color;
  context.font = '800 34px Inter, Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, 256, 48, 480);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(150, 28, 1);
  sprite.position.set(x, y, z);
  scene.add(sprite);
  sprite.userData.labelColor = color;
  return sprite;
}

function updateLabel(sprite, text) {
  const canvas = sprite.material.map.image;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = 'rgba(7,13,24,.82)';
  context.beginPath();
  context.roundRect(4, 4, 504, 88, 18);
  context.fill();
  context.fillStyle = sprite.userData.labelColor;
  context.font = '800 34px Inter, Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, 256, 48, 480);
  sprite.material.map.needsUpdate = true;
}

function createGround(scene) {
  const grass = material(0x253546);
  const asphalt = material(0x252b34, 0.94);
  const sidewalk = material(0x88949b);
  const lane = new THREE.MeshBasicMaterial({ color: 0xe7edf1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD + 600, WORLD + 600), grass);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(WORLD / 2, -1.2, WORLD / 2);
  ground.receiveShadow = true;
  scene.add(ground);

  const horizontalRoadGeometry = new THREE.PlaneGeometry(WORLD, ROAD);
  horizontalRoadGeometry.rotateX(-Math.PI / 2);
  const verticalRoadGeometry = horizontalRoadGeometry.clone();
  verticalRoadGeometry.rotateY(Math.PI / 2);
  const lotGeometry = new THREE.PlaneGeometry(BLOCK + 22, BLOCK + 22);
  lotGeometry.rotateX(-Math.PI / 2);
  const horizontalMarkGeometry = new THREE.PlaneGeometry(34, 4);
  horizontalMarkGeometry.rotateX(-Math.PI / 2);
  const verticalMarkGeometry = horizontalMarkGeometry.clone();
  verticalMarkGeometry.rotateY(Math.PI / 2);
  const roadPositions = [];
  const lotPositions = [];
  const horizontalMarks = [];
  const verticalMarks = [];
  for (let i = 0; i <= GRID; i++) {
    roadPositions.push(ROAD / 2 + i * CELL);
  }
  const dummy = new THREE.Object3D();
  const horizontalRoads = new THREE.InstancedMesh(horizontalRoadGeometry, asphalt, roadPositions.length);
  const verticalRoads = new THREE.InstancedMesh(verticalRoadGeometry, asphalt, roadPositions.length);
  roadPositions.forEach((position, index) => {
    dummy.position.set(WORLD / 2, -.75, position);
    dummy.updateMatrix();
    horizontalRoads.setMatrixAt(index, dummy.matrix);
    dummy.position.set(position, -.74, WORLD / 2);
    dummy.updateMatrix();
    verticalRoads.setMatrixAt(index, dummy.matrix);
  });
  horizontalRoads.receiveShadow = true;
  verticalRoads.receiveShadow = true;
  scene.add(horizontalRoads, verticalRoads);

  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      lotPositions.push([ROAD + col * CELL + BLOCK / 2, -.48, ROAD + row * CELL + BLOCK / 2]);
    }
  }
  const lots = new THREE.InstancedMesh(lotGeometry, sidewalk, lotPositions.length);
  lotPositions.forEach(([x, y, z], index) => {
    dummy.position.set(x, y, z);
    dummy.updateMatrix();
    lots.setMatrixAt(index, dummy.matrix);
  });
  lots.receiveShadow = true;
  scene.add(lots);

  for (let row = 0; row <= GRID; row++) {
    const z = ROAD / 2 + row * CELL;
    for (let x = 170; x < WORLD - 100; x += 94) {
      horizontalMarks.push([x, -.68, z]);
    }
  }
  for (let col = 0; col <= GRID; col++) {
    const x = ROAD / 2 + col * CELL;
    for (let z = 170; z < WORLD - 100; z += 94) {
      verticalMarks.push([x, -.67, z]);
    }
  }
  for (const [geometry, positions] of [[horizontalMarkGeometry, horizontalMarks], [verticalMarkGeometry, verticalMarks]]) {
    const marks = new THREE.InstancedMesh(geometry, lane, positions.length);
    positions.forEach(([x, y, z], index) => {
      dummy.position.set(x, y, z);
      dummy.updateMatrix();
      marks.setMatrixAt(index, dummy.matrix);
    });
    scene.add(marks);
  }
}

function createWorldBoundary(scene) {
  const geometry = new THREE.BoxGeometry(56, 14, 8);
  const materials = [
    material(0xd94e51, .65, { metalness: .12 }),
    material(0xe4e8eb, .65, { metalness: .12 })
  ];
  const sections = [[], []];
  for (let position = 28, index = 0; position < WORLD - 28; position += 56, index++) {
    const list = sections[index % 2];
    list.push([0, 7, position, Math.PI / 2], [WORLD, 7, position, Math.PI / 2]);
    list.push([position, 7, 0, 0], [position, 7, WORLD, 0]);
  }
  const dummy = new THREE.Object3D();
  sections.forEach((items, index) => {
    const barriers = new THREE.InstancedMesh(geometry, materials[index], items.length);
    items.forEach(([x, y, z, rotation], itemIndex) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rotation, 0);
      dummy.updateMatrix();
      barriers.setMatrixAt(itemIndex, dummy.matrix);
    });
    barriers.castShadow = true;
    barriers.receiveShadow = true;
    scene.add(barriers);
  });
}

function createBuildings(scene, plan) {
  const windowsLit = [];
  const windowsDark = [];
  const roofMaterial = material(0x566373);
  const awningColors = [0xf05a3e, 0x2d9bf0, 0x39b96b];

  for (const building of plan.buildings) {
    const { x, z, width, depth, height, kind } = building;
    const cx = x + width / 2;
    const cz = z + depth / 2;
    let wallColor = building.wall ?? 0xe7e9ed;
    let sideColor = building.side ?? 0xc5cbd0;
    if (kind === 'bank') { wallColor = 0xd8dce2; sideColor = 0xb9c2ca; }
    if (kind === 'museum') { wallColor = 0xe8e5de; sideColor = 0xc9c7c1; }
    if (kind === 'jewelry') { wallColor = 0x242d39; sideColor = 0x151d27; }
    if (kind === 'shop') { wallColor = 0xe7e9eb; sideColor = 0xcbd1d7; }
    if (kind === 'police') { wallColor = 0xe4e9ec; sideColor = 0x788896; }

    const group = new THREE.Group();
    group.position.set(cx, 0, cz);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      [
        material(sideColor), material(sideColor), material(building.roof ?? 0x7d8993),
        material(0x66717b), material(wallColor), material(sideColor)
      ]
    );
    body.position.y = height / 2;
    body.castShadow = true;
    group.add(body);
    body.receiveShadow = true;
    addBox(group, [width + 4, 5, depth + 4], [0, height + 2.5, 0], material(building.roof ?? (kind === 'police' ? 0x3e82bd : 0x596777)));
    if (kind === 'police') {
      addBox(group, [width + 5, 12, depth + 5], [0, 48, 0], material(0x147fce));
      addBox(group, [width * .5, 24, 5], [0, 13, depth / 2 + 3], material(0x92c9e8, .35));
    } else if (kind === 'shop') {
      addBox(group, [width * .64, 23, 8], [-15, 25, depth / 2 + 4], material(0xf5dfaa));
      addBox(group, [width * .92, 9, 12], [0, 43, depth / 2 + 5], material(awningColors[(building.row + building.col) % awningColors.length]));
      addBox(group, [24, 28, 5], [width * .31, 16, depth / 2 + 4], material(0x79b9dc, .3));
    } else if (kind === 'bank') {
      addBox(group, [230, 13, 18], [0, 106, depth / 2 + 10], material(0xc3cbd2));
      addBox(group, [220, 6, 18], [0, 3, depth / 2 + 10], material(0xb7c1c8));
      for (let i = 0; i < 6; i++) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(8, 10, 96, 8), material(0xf3f4f2));
        pillar.position.set(-92 + i * 36, 51, depth / 2 + 13);
        pillar.castShadow = true;
        group.add(pillar);
      }
      addBox(group, [58, 38, 6], [0, 22, depth / 2 + 15], material(0xe5b531));
    } else if (kind === 'museum') {
      addBox(group, [210, 22, 210], [0, height + 13, 0], material(0xd0d5d9));
      addBox(group, [118, 18, 118], [0, height + 33, 0], material(0x6984a0));
      for (let i = 0; i < 4; i++) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(6, 7, 74, 8), material(0xf7f4ed));
        pillar.position.set(-58 + i * 38, 40, depth / 2 + 10);
        group.add(pillar);
      }
    } else if (kind === 'jewelry') {
      addBox(group, [width - 42, 8, 6], [0, 91, depth / 2 + 5], material(0xf4c342, .28, { emissive: 0x573900 }));
      addBox(group, [104, 42, 6], [-83, 27, depth / 2 + 5], material(0x44c4e7, .22, { emissive: 0x0a3444 }));
      addBox(group, [104, 42, 6], [83, 27, depth / 2 + 5], material(0x44c4e7, .22, { emissive: 0x0a3444 }));
    } else if (kind === 'normal') {
      const floors = Math.min(7, Math.floor((height - 28) / 36));
      for (let floor = 0; floor < floors; floor++) {
        const y = 27 + floor * 36;
        for (let column = 0; column < 3; column++) {
          const xOffset = (column - 1) * width * .27;
          const lit = (building.seed + floor * 7 + column * 13) % 5 < 2;
          const target = lit ? windowsLit : windowsDark;
          target.push({ x: cx + xOffset, y, z: z + depth + 1, rotation: 0 });
          target.push({ x: cx + xOffset, y, z: z - 1, rotation: Math.PI });
          const zOffset = (column - 1) * depth * .27;
          target.push({ x: x + width + 1, y, z: cz + zOffset, rotation: Math.PI / 2 });
          target.push({ x: x - 1, y, z: cz + zOffset, rotation: -Math.PI / 2 });
        }
      }
      addBox(group, [width + 8, 18, depth + 8], [0, 11, 0], roofMaterial);
    }
    scene.add(group);
    if (building.name) {
      const labelColor = kind === 'jewelry' ? '#ffd65e' : '#f7f9fc';
      building.label = addLabel(scene, building.name, cx, height + 24, z + depth + 12, labelColor);
    }
  }

  const windowGeometry = new THREE.BoxGeometry(24, 17, 1.5);
  const litMaterial = material(0xffe6a1, .32, { emissive: 0x705020, emissiveIntensity: .65 });
  const darkMaterial = material(0x172b43, .28, { emissive: 0x07101b });
  for (const [entries, mat] of [[windowsLit, litMaterial], [windowsDark, darkMaterial]]) {
    const instances = new THREE.InstancedMesh(windowGeometry, mat, entries.length);
    const dummy = new THREE.Object3D();
    entries.forEach((entry, index) => {
      dummy.position.set(entry.x, entry.y, entry.z);
      dummy.rotation.set(0, entry.rotation, 0);
      dummy.updateMatrix();
      instances.setMatrixAt(index, dummy.matrix);
    });
    instances.instanceMatrix.needsUpdate = true;
    instances.castShadow = false;
    instances.receiveShadow = true;
    scene.add(instances);
  }
}

function createStreetProps(scene, plan) {
  const treeTrunk = material(0x70462c);
  const treeTop = material(0x21a86e, .9);
  const lampMetal = material(0x303b49, .6, { metalness: .35 });
  const lampGlow = new THREE.MeshBasicMaterial({ color: 0xffe1a1 });
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      if ((row * 3 + col) % 4 === 0) {
        const x = ROAD + col * CELL + 12;
        const z = ROAD + row * CELL + 24;
        addBox(scene, [5, 24, 5], [x, 11, z], treeTrunk);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(17, 0), treeTop);
        crown.position.set(x, 32, z);
        crown.castShadow = true;
        scene.add(crown);
      }
      if ((row * 3 + col) % 13 === 2) {
        const x = ROAD + col * CELL + BLOCK - 4;
        const z = ROAD + row * CELL + BLOCK - 4;
        addBox(scene, [3, 42, 3], [x, 20, z], lampMetal);
        addBox(scene, [13, 3, 5], [x - 5, 41, z], lampGlow, { castShadow: false });
        const light = new THREE.PointLight(0xffd395, 2.2, 115, 2);
        light.position.set(x - 5, 37, z);
        scene.add(light);
      }
    }
  }
}

function createTargetMarkers(scene, targets) {
  const markerMeshes = [];
  for (const target of targets) {
    const color = target.stars > 1 ? 0xb678ff : 0xffc847;
    const group = new THREE.Group();
    group.position.set(target.x, .2, target.z);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(target.radius, 36),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .24, depthWrite: false })
    );
    disc.rotation.x = -Math.PI / 2;
    group.add(disc);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(target.radius - 3, target.radius, 36),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = .3;
    group.add(ring);
    scene.add(group);
    target.visual = group;
    markerMeshes.push(target);
    target.label = addLabel(scene, target.name, target.x, 25, target.z, target.stars > 1 ? '#d9b8ff' : '#ffe59a');
  }
  return markerMeshes;
}

export class World {
  constructor(scene) {
    this.scene = scene;
    const plan = createCityPlan();
    this.buildings = plan.buildings;
    this.stations = plan.stations;
    this.targets = plan.targets;
    createGround(scene);
    createWorldBoundary(scene);
    createBuildings(scene, plan);
    createStreetProps(scene, plan);
    this.targetMarkers = createTargetMarkers(scene, this.targets);
    this.playerMaterials = {
      body: material(0xe82143, .38, { metalness: .12 }),
      glass: material(0x56b9e8, .24, { metalness: .18 }),
      tire: material(0x11151c, .94),
      light: material(0xfff0bb, .25, { emissive: 0xffc66b, emissiveIntensity: 1.1 }),
      tail: material(0xff263c, .3, { emissive: 0x9c1024, emissiveIntensity: .8 })
    };
    this.pickupMaterials = {
      nitro: material(0x22dbff, .2, { emissive: 0x22dbff, emissiveIntensity: .65, metalness: .18 }),
      repair: material(0x43f293, .2, { emissive: 0x43f293, emissiveIntensity: .65, metalness: .18 })
    };
    this.vehicleMaterials = new Map([[0xe82143, this.playerMaterials.body]]);
    this.parkedCars = this.createParkedCars();
    this.initialParkedCars = this.parkedCars.slice();
  }

  setLanguage(language) {
    for (const building of this.buildings) {
      if (building.label) updateLabel(building.label, translateName(building.name, language));
    }
    for (const target of this.targets) {
      if (target.label) updateLabel(target.label, translateName(target.name, language));
    }
  }

  getVehicleMaterial(color) {
    if (!this.vehicleMaterials.has(color)) this.vehicleMaterials.set(color, material(color, .38, { metalness: .12 }));
    return this.vehicleMaterials.get(color);
  }

  createCar({ police = false, interceptor = false, color = 0xe82143, style = 'sedan', nitro = false, parked = false } = {}) {
    const car = new THREE.Group();
    const bodyMaterial = police ? material(interceptor ? 0xe6e9ee : 0xf4f5f5, .45) : this.getVehicleMaterial(color);
    const sideMaterial = police ? material(interceptor ? 0x263449 : 0x173b78, .42) : this.playerMaterials.body;
    const glassMaterial = police ? material(0x17334b, .22) : this.playerMaterials.glass;
    const wheelMaterial = this.playerMaterials.tire;
    const dimensions = {
      compact: { body: [22, 8, 40], cabin: [17, 7, 18], cabinY: 14 },
      sedan: { body: [24, 9, 46], cabin: [19, 8, 22], cabinY: 15 },
      sport: { body: [26, 8, 48], cabin: [19, 6, 19], cabinY: 14 },
      van: { body: [27, 11, 50], cabin: [23, 12, 27], cabinY: 19 }
    }[style] ?? { body: [24, 9, 46], cabin: [19, 8, 22], cabinY: 15 };
    addBox(car, dimensions.body, [0, 8, 0], bodyMaterial);
    addBox(car, dimensions.cabin, [0, dimensions.cabinY, -1], glassMaterial);
    addBox(car, [20, 2, 7], [0, dimensions.cabinY + 4, -4], police ? sideMaterial : bodyMaterial);
    for (const x of [-13, 13]) {
      for (const z of [-14, 14]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 4, 12), wheelMaterial);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, 5, z);
        wheel.castShadow = true;
        car.add(wheel);
      }
    }
    if (police) {
      addBox(car, [5, 3, 14], [-7, 18, 0], sideMaterial);
      addBox(car, [5, 3, 14], [7, 18, 0], sideMaterial);
      addBox(car, [15, 2, 4], [0, 21, 0], material(0xe9f0f9));
      car.userData.siren = [
        addBox(car, [6, 3, 5], [-5, 23, 0], material(0xff334f, .2, { emissive: 0xff1235, emissiveIntensity: 1.2 })),
        addBox(car, [6, 3, 5], [5, 23, 0], material(0x39aaff, .2, { emissive: 0x087fff, emissiveIntensity: 1.2 }))
      ];
    } else {
      addBox(car, [6, 2, 3], [-7, 9, -23], this.playerMaterials.light, { castShadow: false });
      addBox(car, [6, 2, 3], [7, 9, -23], this.playerMaterials.light, { castShadow: false });
      addBox(car, [6, 2, 3], [-7, 9, 23], this.playerMaterials.tail, { castShadow: false });
      addBox(car, [6, 2, 3], [7, 9, 23], this.playerMaterials.tail, { castShadow: false });
    }
    if (!police && nitro) this.addNitroEffects(car);
    car.castShadow = !parked;
    car.traverse(object => { if (object.isMesh) object.castShadow = !parked; });
    this.scene.add(car);
    return car;
  }

  addNitroEffects(car) {
    if (car.userData.nitroFlames) return;
    const flames = [];
    const flameGeometry = new THREE.ConeGeometry(4.5, 26, 10);
    for (const x of [-6, 6]) {
      const flame = new THREE.Mesh(
        flameGeometry,
        new THREE.MeshBasicMaterial({
          color: x < 0 ? 0x37dfff : 0xff8a36,
          transparent: true,
          opacity: .9,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false
        })
      );
      flame.rotation.x = Math.PI / 2;
      flame.position.set(x, 8, 31);
      flame.visible = false;
      flame.castShadow = false;
      car.add(flame);
      flames.push(flame);
    }
    car.userData.nitroFlames = flames;
    const glow = new THREE.PointLight(0x57dfff, 0, 65, 2);
    glow.position.set(0, 8, 30);
    car.add(glow);
    car.userData.nitroGlow = glow;
  }

  createParkedCars() {
    const colors = [0x3183a8, 0xe7e4dc, 0x343a48, 0xd64b40, 0x56a76c, 0xc49b46, 0x7d69ad];
    const styles = [
      { style: 'compact', name: 'Compacto', maxSpeed: 12, acceleration: .4, turn: .06 },
      { style: 'sedan', name: 'Sedan', maxSpeed: 13.5, acceleration: .42, turn: .056 },
      { style: 'sport', name: 'Desportivo', maxSpeed: 16, acceleration: .5, turn: .064 },
      { style: 'van', name: 'Carrinha', maxSpeed: 10.5, acceleration: .36, turn: .05 }
    ];
    const cars = [];
    let index = 0;
    const addParkedCar = (x, z, angle) => {
      const performance = styles[index % styles.length];
      const color = colors[index % colors.length];
      const record = {
        x, z, angle, speed: 0, color, name: performance.name,
        maxSpeed: performance.maxSpeed, nitroSpeed: performance.maxSpeed + 7,
        acceleration: performance.acceleration, turn: performance.turn,
        owned: false, radius: 18,
        home: { x, z, angle },
        mesh: this.createCar({ color, style: performance.style, parked: true })
      };
      record.mesh.position.set(x, 0, z);
      record.mesh.rotation.y = -angle;
      cars.push(record);
      index++;
    };

    for (let row = 0; row <= GRID; row++) {
      const roadZ = ROAD / 2 + row * CELL;
      for (let column = 0; column < GRID; column++) {
        if ((row * GRID + column) % 7 !== 1) continue;
        const roadX = ROAD / 2 + column * CELL + CELL / 2;
        const side = (row + column) % 2 === 0 ? -43 : 43;
        addParkedCar(roadX, roadZ + side, Math.PI / 2);
      }
    }
    for (let column = 0; column <= GRID; column++) {
      const roadX = ROAD / 2 + column * CELL;
      for (let row = 0; row < GRID; row++) {
        if ((column * GRID + row) % 7 !== 4) continue;
        const roadZ = ROAD / 2 + row * CELL + CELL / 2;
        const side = (row + column) % 2 === 0 ? -43 : 43;
        addParkedCar(roadX + side, roadZ, 0);
      }
    }
    return cars;
  }

  createPedestrian() {
    const person = new THREE.Group();
    const skin = material(0xe4b48a, .86);
    const clothes = material(0x253d60, .82);
    const trousers = material(0x202a39, .9);
    const torso = addBox(person, [12, 17, 7], [0, 18, 0], clothes);
    const head = new THREE.Mesh(new THREE.SphereGeometry(5.5, 12, 10), skin);
    head.position.set(0, 31, 0);
    head.castShadow = true;
    person.add(head);
    const limb = (x, y, size, mat) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      addBox(pivot, size, [0, -size[1] / 2, 0], mat);
      person.add(pivot);
      return pivot;
    };
    const leftArm = limb(-8, 25, [4, 13, 5], clothes);
    const rightArm = limb(8, 25, [4, 13, 5], clothes);
    const leftLeg = limb(-3, 11, [5, 12, 6], trousers);
    const rightLeg = limb(3, 11, [5, 12, 6], trousers);
    person.scale.setScalar(.72);
    person.userData.walkingParts = { torso, head, leftArm, rightArm, leftLeg, rightLeg };
    person.traverse(object => { if (object.isMesh) object.castShadow = true; });
    this.scene.add(person);
    return person;
  }

  resetParkedCars(defaultVehicle) {
    this.parkedCars = this.initialParkedCars.slice();
    for (const car of this.initialParkedCars) {
      Object.assign(car, car.home, { speed: 0, owned: false });
      car.mesh.position.set(car.x, 0, car.z);
      car.mesh.rotation.y = -car.angle;
      car.mesh.visible = true;
    }
    Object.assign(defaultVehicle, defaultVehicle.home, { speed: 0, owned: true });
    defaultVehicle.mesh.position.set(defaultVehicle.x, 0, defaultVehicle.z);
    defaultVehicle.mesh.rotation.y = -defaultVehicle.angle;
    defaultVehicle.mesh.visible = false;
  }

  createPickup(type, x, z) {
    const mesh = new THREE.Mesh(pickupGeometry, this.pickupMaterials[type]);
    mesh.position.set(x, 13, z);
    mesh.castShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  createHelicopter() {
    const helicopter = new THREE.Group();
    const shell = material(0x253143, .48, { metalness: .22 });
    const glass = material(0x52badc, .22, { emissive: 0x0d2935 });
    addBox(helicopter, [27, 16, 48], [0, 0, 0], shell);
    addBox(helicopter, [20, 11, 18], [0, 3, -19], glass);
    addBox(helicopter, [7, 4, 55], [0, 0, 46], shell);
    const rotor = new THREE.Group();
    const blade = material(0xe6edf2, .55);
    addBox(rotor, [100, 2, 7], [0, 18, 0], blade);
    addBox(rotor, [7, 2, 100], [0, 18, 0], blade);
    helicopter.add(rotor);
    helicopter.userData.rotor = rotor;
    this.scene.add(helicopter);
    return helicopter;
  }

  createProjectile() {
    const projectile = new THREE.Mesh(sphereGeometry, projectileMaterial);
    this.scene.add(projectile);
    return projectile;
  }

  updateTargets(elapsed) {
    for (const target of this.targetMarkers) {
      target.visual.visible = target.cooldown <= 0;
      target.visual.scale.setScalar(1 + Math.sin(elapsed * 2.2 + target.x) * .035);
    }
  }

  resolveCameraPosition(origin, desired) {
    const isInsideBuilding = (x, y, z) => this.buildings.some(building =>
      y > 0 && y < building.height + 10 &&
      x > building.x - 12 && x < building.x + building.width + 12 &&
      z > building.z - 12 && z < building.z + building.depth + 12
    );
    if (!isInsideBuilding(desired.x, desired.y, desired.z)) return desired;

    const dx = origin.x - desired.x;
    const dy = origin.y - desired.y;
    const dz = origin.z - desired.z;
    for (let step = 1; step <= 40; step++) {
      const amount = step / 40;
      const candidate = {
        x: desired.x + dx * amount,
        y: desired.y + dy * amount,
        z: desired.z + dz * amount
      };
      if (!isInsideBuilding(candidate.x, candidate.y, candidate.z)) return candidate;
    }
    return { x: origin.x, y: origin.y + 35, z: origin.z };
  }
}
