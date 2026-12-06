/**
 * 도시 공중전 3D (SKY COMBAT 3D)
 * - 6.4km × 6.4km 광역 도시, 외곽 산악 지형, 굽이치는 대하천, 남부·북부 공군기지
 * - 실제 전투기 3종(F-16C, A-10C, F-22A) + 기총·유도미사일·플레어 + 적 편대·대공포 웨이브
 */
(function () {
  'use strict';

  const errorEl = document.getElementById('webglError');
  if (typeof THREE === 'undefined') {
    if (errorEl) {
      errorEl.textContent = 'Three.js 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 새로고침해주세요.';
      errorEl.classList.remove('hidden');
    }
    return;
  }

  // --- 월드 & 기지 상수 ---
  const WORLD_LIMIT = 3200;
  const TERRAIN_SIZE = 9200;
  const BLOCK_STEP = 140;
  const RIVER_HALF_W = 115;
  const SPEED_SCALE = 3.6;

  function getRiverCenterX(z) {
    return Math.sin(z * 0.00095) * 340 + Math.cos(z * 0.00042) * 150;
  }

  const AIRPORTS = {
    south: {
      id: 'south',
      name: '남부 공군기지 (RWY 36)',
      shortName: '남부 기지',
      x: -980,
      z: 2380,
      width: 52,
      length: 620,
      heading: 0,
      rwyNumA: '36',
      rwyNumB: '18'
    },
    north: {
      id: 'north',
      name: '북부 강변공항 (RWY 18)',
      shortName: '북부 기지',
      x: 980,
      z: -2380,
      width: 52,
      length: 640,
      heading: Math.PI,
      rwyNumA: '36',
      rwyNumB: '18'
    }
  };

  const CENTRAL_HILL = { x: -340, z: -120, radius: 195, height: 108 };

  // --- 실제 전투기종 스펙 ---
  const AIRCRAFT_SPECS = {
    f16: {
      id: 'f16',
      name: 'F-16C 파이팅 팰컨',
      vrSpeed: 68,       // ~245 km/h
      stallSpeed: 50,
      cruiseSpeed: 140,  // ~504 km/h
      maxSpeed: 215,     // ~774 km/h
      accel: 58,
      pitchRate: 1.95,
      turnRate: 1.88,
      rollInertia: 8.5,
      hasAfterburner: true,
      gearHeight: 2.05,
      safeTouchVS: 6.8,
      hitPad: 3.6,
      maxHp: 4,
      maxMissiles: 6,
      maxFlares: 4,
      gunCooldown: 0.075,
      gunDamage: 16,
      gunSpeed: 620,
      heavyGun: false,
      missileSpeed: 310,
      specText: '<strong>기총</strong>: 20mm 발칸 · <strong>미사일</strong>: 6발 · <strong>내구</strong>: 4 · <strong>특징</strong>: 균형 잡힌 민첩성과 높은 선회력, 애프터버너 탑재'
    },
    a10: {
      id: 'a10',
      name: 'A-10C 선더볼트 II',
      vrSpeed: 52,       // ~187 km/h
      stallSpeed: 36,    // 저속 안정성 최고
      cruiseSpeed: 102,  // ~367 km/h
      maxSpeed: 146,     // ~526 km/h
      accel: 40,
      pitchRate: 1.6,
      turnRate: 1.55,
      rollInertia: 5.8,
      hasAfterburner: false,
      gearHeight: 2.25,
      safeTouchVS: 8.2,
      hitPad: 4.5,
      maxHp: 6,
      maxMissiles: 4,
      maxFlares: 6,
      gunCooldown: 0.06,
      gunDamage: 30,     // 30mm GAU-8 대구경
      gunSpeed: 650,
      heavyGun: true,
      missileSpeed: 280,
      specText: '<strong>기총</strong>: 30mm GAU-8(2배 화력) · <strong>미사일</strong>: 4발 · <strong>내구</strong>: 6 · <strong>특징</strong>: 중장갑, 저속 빌딩 사이 비행·착륙 최강'
    },
    f22: {
      id: 'f22',
      name: 'F-22A 랩터',
      vrSpeed: 64,       // ~230 km/h
      stallSpeed: 46,
      cruiseSpeed: 158,  // ~569 km/h (슈퍼크루즈)
      maxSpeed: 240,     // ~864 km/h
      accel: 68,
      pitchRate: 2.25,   // 추력편향 초고속 기동
      turnRate: 2.15,
      rollInertia: 9.8,
      hasAfterburner: true,
      gearHeight: 2.1,
      safeTouchVS: 7.0,
      hitPad: 3.8,
      maxHp: 5,
      maxMissiles: 8,
      maxFlares: 5,
      gunCooldown: 0.068,
      gunDamage: 18,
      gunSpeed: 660,
      heavyGun: false,
      missileSpeed: 350,
      specText: '<strong>기총</strong>: 20mm 발칸 · <strong>미사일</strong>: 8발(고속) · <strong>내구</strong>: 5 · <strong>특징</strong>: 추력편향 초고속 선회, 최고 속도 최강'
    }
  };

  const TIME_THEMES = {
    day: {
      label: '낮',
      sky: 0x6cb4eb,
      fog: 0xa7d3f5,
      hemiSky: 0xdbeafe,
      hemiGround: 0x64748b,
      hemiInt: 0.85,
      sunColor: 0xfff8e7,
      sunInt: 1.1,
      sunPos: [1100, 1450, 750],
      celestialColor: 0xfffbeb,
      emissiveInt: 0.0,
      waterColor: 0x1d6fa5,
      waterSpec: 0xbae6fd,
      cloudColor: 0xffffff
    },
    sunset: {
      label: '노을',
      sky: 0xd96b52,
      fog: 0xe28a6b,
      hemiSky: 0xfed7aa,
      hemiGround: 0x47384d,
      hemiInt: 0.72,
      sunColor: 0xff9436,
      sunInt: 1.2,
      sunPos: [-1600, 420, -1100],
      celestialColor: 0xffb347,
      emissiveInt: 0.55,
      waterColor: 0x244670,
      waterSpec: 0xfdba74,
      cloudColor: 0xfecdd3
    },
    night: {
      label: '야간',
      sky: 0x071022,
      fog: 0x0b1730,
      hemiSky: 0x3b5998,
      hemiGround: 0x0f172a,
      hemiInt: 0.52,
      sunColor: 0x93c5fd,
      sunInt: 0.6,
      sunPos: [900, 1200, -950],
      celestialColor: 0xe0f2fe,
      emissiveInt: 0.96,
      waterColor: 0x091c38,
      waterSpec: 0x60a5fa,
      cloudColor: 0x28354a
    }
  };

  // --- DOM 요소 ---
  const canvas = document.getElementById('flight3dCanvas');
  const radarCanvas = document.getElementById('radarCanvas');
  const radarCtx = radarCanvas ? radarCanvas.getContext('2d') : null;

  const hudLayer = document.getElementById('hudLayer');
  const startModal = document.getElementById('startModal');
  const pauseModal = document.getElementById('pauseModal');
  const landingModal = document.getElementById('landingModal');
  const gameOverModal = document.getElementById('gameOverModal');
  const crosshairEl = document.getElementById('crosshair');

  const hudPlaneName = document.getElementById('hudPlaneName');
  const hudWave = document.getElementById('hudWave');
  const hudKills = document.getElementById('hudKills');
  const hudScore = document.getElementById('hudScore');
  const hudBest = document.getElementById('hudBest');
  const flightPhaseBox = document.getElementById('flightPhaseBox');
  const hudAlt = document.getElementById('hudAlt');
  const hudSpeed = document.getElementById('hudSpeed');
  const hudVS = document.getElementById('hudVS');
  const throttleBar = document.getElementById('throttleBar');
  const hudThrottlePct = document.getElementById('hudThrottlePct');
  const hudMissiles = document.getElementById('hudMissiles');
  const hudFlares = document.getElementById('hudFlares');
  const stateGear = document.getElementById('stateGear');
  const stateFlaps = document.getElementById('stateFlaps');
  const stateBrake = document.getElementById('stateBrake');
  const hpBlocks = document.getElementById('hpBlocks');
  const compassTargetLabel = document.getElementById('compassTargetLabel');
  const compassArrow = document.getElementById('compassArrow');
  const compassDist = document.getElementById('compassDist');
  const missileWarnBanner = document.getElementById('missileWarnBanner');
  const flightWarning = document.getElementById('flightWarning');
  const planeSpecCard = document.getElementById('planeSpecCard');
  const targetBox = document.getElementById('targetBox');
  const targetTag = document.getElementById('targetTag');
  const targetHpFill = document.getElementById('targetHpFill');

  const btnTargetMode = document.getElementById('btnTargetMode');
  const btnGear = document.getElementById('btnGear');
  const btnFlaps = document.getElementById('btnFlaps');
  const btnFlare = document.getElementById('btnFlare');
  const btnCam = document.getElementById('btnCam');
  const btnTime = document.getElementById('btnTime');
  const btnInvert = document.getElementById('btnInvert');
  const btnSound = document.getElementById('btnSound');
  const btnPause = document.getElementById('btnPause');

  // --- Three.js 렌더러 & 씬 ---
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    if (errorEl) {
      errorEl.textContent = 'WebGL 3D 가속을 초기화할 수 없습니다.';
      errorEl.classList.remove('hidden');
    }
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.8, 5400);

  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x64748b, 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff8e7, 1.1);
  sunLight.position.set(1100, 1450, 750);
  scene.add(sunLight);

  const celestialDisc = new THREE.Mesh(
    new THREE.SphereGeometry(95, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfffbeb, fog: false })
  );
  scene.add(celestialDisc);

  // --- 게임 상태 ---
  const STATE = { MENU: 0, FLYING: 1, PAUSED: 2, LANDED: 3, GAMEOVER: 4 };
  let gameState = STATE.MENU;
  let selectedPlane = 'f16';
  let selectedTime = 'day';
  let cameraMode = 0;
  let invertPitch = false;
  let navTargetMode = 'enemy'; // 'enemy' | 'north' | 'south'
  let bestScore = 0;

  try {
    bestScore = parseInt(localStorage.getItem('citycombat_best') || '0', 10);
  } catch (e) {}

  const flight = {
    pos: new THREE.Vector3(AIRPORTS.south.x, 2.05, AIRPORTS.south.z + 240),
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    vs: 0,
    throttle: 0,
    afterburner: false,
    gearDown: true,
    flaps: false,
    braking: false,
    onGround: true,
    hasTakenOff: false,
    lastTouchVS: 0,
    hp: 4,
    missiles: 6,
    flares: 4,
    gunTimer: 0,
    missileCooldown: 0,
    flareCooldown: 0,
    invuln: 0,
    score: 0,
    kills: 0,
    wave: 1,
    elapsed: 0
  };

  function updateSpecCard() {
    if (planeSpecCard && AIRCRAFT_SPECS[selectedPlane]) {
      planeSpecCard.innerHTML = AIRCRAFT_SPECS[selectedPlane].specText;
    }
  }
  updateSpecCard();

  // --- 절차적 텍스처 ---
  function createFacadeTexture(baseHex, litColors, cols, rows, isEmitOnly) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = isEmitOnly ? '#000000' : baseHex;
    g.fillRect(0, 0, 128, 256);

    const cw = 128 / cols;
    const rh = 256 / rows;

    for (let r = 0; r < rows; r++) {
      if (!isEmitOnly && r % 2 === 0) {
        g.fillStyle = 'rgba(0, 0, 0, 0.14)';
        g.fillRect(0, r * rh, 128, 1.5);
      }
      for (let col = 0; col < cols; col++) {
        if (Math.random() < 0.54) {
          g.fillStyle = litColors[Math.floor(Math.random() * litColors.length)];
        } else {
          g.fillStyle = isEmitOnly ? '#000000' : 'rgba(12, 20, 36, 0.65)';
        }
        g.fillRect(col * cw + 2.5, r * rh + 2.5, cw - 5, rh - 5);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createRunwayTexture(numA, numB) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 1024;
    const g = c.getContext('2d');

    g.fillStyle = '#1f2937';
    g.fillRect(0, 0, 256, 1024);
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.07)';
      g.fillRect(Math.random() * 256, Math.random() * 1024, 2, 3);
    }
    g.fillStyle = 'rgba(10, 12, 16, 0.45)';
    g.fillRect(92, 110, 24, 150);
    g.fillRect(140, 110, 24, 150);
    g.fillRect(92, 764, 24, 150);
    g.fillRect(140, 764, 24, 150);

    g.fillStyle = '#f8fafc';
    g.fillRect(10, 12, 6, 1000);
    g.fillRect(240, 12, 6, 1000);

    [22, 972].forEach(ty => {
      for (let x = 28; x <= 216; x += 22) g.fillRect(x, ty, 12, 30);
    });

    g.fillStyle = '#f8fafc';
    g.font = 'bold 42px monospace';
    g.textAlign = 'center';
    g.fillText(numA, 128, 945);
    g.save();
    g.translate(128, 82);
    g.rotate(Math.PI);
    g.fillText(numB, 0, 0);
    g.restore();

    for (let y = 125; y < 890; y += 44) g.fillRect(124, y, 8, 24);
    [155, 200, 795, 840].forEach(y => {
      g.fillRect(58, y, 22, 10);
      g.fillRect(176, y, 22, 10);
    });

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  function createWaterTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#1d6fa5';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 600; i++) {
      g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(10,35,66,0.14)';
      g.fillRect(Math.random() * 256, Math.random() * 256, 18 + Math.random() * 24, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 55);
    return tex;
  }

  function createGroundTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#2d3748';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)';
      g.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(48, 48);
    return tex;
  }

  // --- 공간 해시 그리드 ---
  const GRID_CELL = 260;
  const colliderGrid = new Map();
  const buildingColliders = [];
  const flatRoofSpots = []; // 대공포 배치 후보 평지 옥상

  function registerCollider(col) {
    buildingColliders.push(col);
    const gx0 = Math.floor(col.minX / GRID_CELL);
    const gx1 = Math.floor(col.maxX / GRID_CELL);
    const gz0 = Math.floor(col.minZ / GRID_CELL);
    const gz1 = Math.floor(col.maxZ / GRID_CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const key = `${gx},${gz}`;
        if (!colliderGrid.has(key)) colliderGrid.set(key, []);
        colliderGrid.get(key).push(col);
      }
    }
  }

  function queryNearbyColliders(x, z, radiusCells) {
    const gx = Math.floor(x / GRID_CELL);
    const gz = Math.floor(z / GRID_CELL);
    const list = [];
    for (let dx = -radiusCells; dx <= radiusCells; dx++) {
      for (let dz = -radiusCells; dz <= radiusCells; dz++) {
        const arr = colliderGrid.get(`${gx + dx},${gz + dz}`);
        if (arr) {
          for (let i = 0; i < arr.length; i++) list.push(arr[i]);
        }
      }
    }
    return list;
  }

  function getTerrainHeight(x, z) {
    if (Math.abs(x - getRiverCenterX(z)) < RIVER_HALF_W + 45) return 0;
    for (const key of ['south', 'north']) {
      const ap = AIRPORTS[key];
      if (Math.abs(x - ap.x) < 160 && Math.abs(z - ap.z) < ap.length / 2 + 120) return 0;
    }

    let h = 0;
    const dHill = Math.hypot(x - CENTRAL_HILL.x, z - CENTRAL_HILL.z);
    if (dHill < CENTRAL_HILL.radius) {
      const t = 1 - dHill / CENTRAL_HILL.radius;
      h = Math.max(h, CENTRAL_HILL.height * Math.pow(t, 1.5));
    }

    const radial = Math.max(Math.abs(x), Math.abs(z));
    if (radial > WORLD_LIMIT - 250) {
      const rim = Math.min(1, (radial - (WORLD_LIMIT - 250)) / 950);
      const ridge =
        Math.sin(x * 0.0032) * Math.cos(z * 0.0028) * 90 +
        Math.sin(x * 0.007 + z * 0.005) * 45 +
        140;
      h = Math.max(h, rim * rim * (140 + ridge));
    }
    return h;
  }

  // --- 월드 구성 ---
  const buildingMaterials = [];
  const beaconMeshes = [];
  const cloudMeshes = [];
  const riverBoats = [];
  const roadCars = [];
  const approachStrobes = [];
  const papiLights = { north: [], south: [] };
  const towerRadars = [];
  let waterMesh = null;
  let waterTex = null;
  let cloudMat = null;

  function isInAirportCorridor(x, z) {
    if (Math.abs(x - AIRPORTS.south.x) < 135 && z > 1580) return true;
    if (Math.abs(x - AIRPORTS.north.x) < 135 && z < -1580) return true;
    return false;
  }

  function buildTerrainAndRiver() {
    const seg = 96;
    const terrGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, seg, seg);
    terrGeo.rotateX(-Math.PI / 2);

    const posAttr = terrGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const cCity = new THREE.Color(0x2f3b4c);
    const cHill = new THREE.Color(0x2d5a3c);
    const cPeak = new THREE.Color(0x4b6b4c);

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const h = getTerrainHeight(vx, vz);
      posAttr.setY(i, h);
      let col = cCity;
      if (h > 4) col = h > 160 ? cPeak : cHill;
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    terrGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrGeo.computeVertexNormals();

    scene.add(new THREE.Mesh(terrGeo, new THREE.MeshLambertMaterial({ vertexColors: true, map: createGroundTexture() })));

    // 도심 중앙 전망 타워
    const towerBaseY = getTerrainHeight(CENTRAL_HILL.x, CENTRAL_HILL.z);
    const obsMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    const obsDark = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 6.5, 92, 10), obsMat);
    shaft.position.set(CENTRAL_HILL.x, towerBaseY + 46, CENTRAL_HILL.z);
    scene.add(shaft);

    const pod = new THREE.Mesh(new THREE.CylinderGeometry(16, 12, 16, 12), obsDark);
    pod.position.set(CENTRAL_HILL.x, towerBaseY + 94, CENTRAL_HILL.z);
    scene.add(pod);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.2, 42, 8), obsMat);
    spire.position.set(CENTRAL_HILL.x, towerBaseY + 122, CENTRAL_HILL.z);
    scene.add(spire);

    const topBeacon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2b2b }));
    topBeacon.position.set(CENTRAL_HILL.x, towerBaseY + 144, CENTRAL_HILL.z);
    scene.add(topBeacon);
    beaconMeshes.push(topBeacon);

    registerCollider({
      minX: CENTRAL_HILL.x - 16, maxX: CENTRAL_HILL.x + 16,
      minZ: CENTRAL_HILL.z - 16, maxZ: CENTRAL_HILL.z + 16,
      minY: 0, maxY: towerBaseY + 140
    });

    // 굽이치는 대하천 리본 메쉬
    const rSegs = 120;
    const zMin = -TERRAIN_SIZE / 2;
    const zMax = TERRAIN_SIZE / 2;
    const rPositions = [];
    const rUvs = [];
    const rIndices = [];
    const bankPositions = [];
    const bankIndices = [];

    for (let i = 0; i <= rSegs; i++) {
      const t = i / rSegs;
      const z = zMin + t * (zMax - zMin);
      const cx = getRiverCenterX(z);
      rPositions.push(cx - RIVER_HALF_W, 0.5, z, cx + RIVER_HALF_W, 0.5, z);
      rUvs.push(0, t * 22, 1, t * 22);
      bankPositions.push(cx - RIVER_HALF_W - 14, 1.4, z, cx - RIVER_HALF_W + 2, 1.4, z, cx + RIVER_HALF_W - 2, 1.4, z, cx + RIVER_HALF_W + 14, 1.4, z);
      if (i < rSegs) {
        const b = i * 2;
        rIndices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        const k = i * 4;
        bankIndices.push(k, k + 1, k + 4, k + 1, k + 5, k + 4, k + 2, k + 3, k + 6, k + 3, k + 7, k + 6);
      }
    }

    const riverGeo = new THREE.BufferGeometry();
    riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPositions, 3));
    riverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUvs, 2));
    riverGeo.setIndex(rIndices);
    riverGeo.computeVertexNormals();

    waterTex = createWaterTexture();
    waterMesh = new THREE.Mesh(
      riverGeo,
      new THREE.MeshPhongMaterial({ color: 0x1d6fa5, map: waterTex, specular: 0xbae6fd, shininess: 65 })
    );
    scene.add(waterMesh);

    const bankGeo = new THREE.BufferGeometry();
    bankGeo.setAttribute('position', new THREE.Float32BufferAttribute(bankPositions, 3));
    bankGeo.setIndex(bankIndices);
    bankGeo.computeVertexNormals();
    scene.add(new THREE.Mesh(bankGeo, new THREE.MeshLambertMaterial({ color: 0x64748b, side: THREE.DoubleSide })));
  }

  function buildRoadsAndBridges() {
    const roadMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

    const roadHCount = Math.floor((WORLD_LIMIT * 2) / BLOCK_STEP) + 1;
    const roadHMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(WORLD_LIMIT * 2, 18), roadMat, roadHCount);
    const lineHMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(WORLD_LIMIT * 2, 0.9), lineMat, roadHCount);
    const dummy = new THREE.Object3D();

    let hIdx = 0;
    for (let z = -WORLD_LIMIT; z <= WORLD_LIMIT; z += BLOCK_STEP) {
      if (hIdx >= roadHCount) break;
      dummy.position.set(0, 0.25, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      roadHMesh.setMatrixAt(hIdx, dummy.matrix);
      dummy.position.y = 0.28;
      dummy.updateMatrix();
      lineHMesh.setMatrixAt(hIdx, dummy.matrix);
      hIdx++;
    }
    roadHMesh.count = hIdx;
    lineHMesh.count = hIdx;
    roadHMesh.instanceMatrix.needsUpdate = true;
    lineHMesh.instanceMatrix.needsUpdate = true;
    scene.add(roadHMesh);
    scene.add(lineHMesh);

    const bridgeZList = [-2520, -1680, -840, 0, 840, 1680, 2520];
    const deckMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const pylonMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
    const cableMat = new THREE.LineBasicMaterial({ color: 0xcbd5e1 });

    bridgeZList.forEach((bz, idx) => {
      const cx = getRiverCenterX(bz);
      const span = RIVER_HALF_W * 2 + 56;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(span, 4, 24), deckMat);
      deck.position.set(cx, 22, bz);
      scene.add(deck);
      registerCollider({ minX: cx - span / 2, maxX: cx + span / 2, minZ: bz - 12, maxZ: bz + 12, minY: 18, maxY: 25 });

      if (idx % 2 === 1) {
        [-58, 58].forEach(px => {
          const pylon = new THREE.Mesh(new THREE.BoxGeometry(6, 86, 20), pylonMat);
          pylon.position.set(cx + px, 43, bz);
          scene.add(pylon);
          registerCollider({ minX: cx + px - 3.5, maxX: cx + px + 3.5, minZ: bz - 10, maxZ: bz + 10, minY: 0, maxY: 86 });

          [-75, -45, -20, 20, 45, 75].forEach(dx => {
            if (Math.abs(px + dx) > span / 2 - 4) return;
            const cGeo = new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(cx + px, 82, bz - 8),
              new THREE.Vector3(cx + px + dx, 24, bz - 8),
              new THREE.Vector3(cx + px, 82, bz + 8),
              new THREE.Vector3(cx + px + dx, 24, bz + 8)
            ]);
            scene.add(new THREE.LineSegments(cGeo, cableMat));
          });
        });
      } else {
        [-50, 50].forEach(px => {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(5, 22, 18), pylonMat);
          pier.position.set(cx + px, 11, bz);
          scene.add(pier);
        });
      }
    });

    const hullMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const cabinMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    for (let i = 0; i < 10; i++) {
      const boat = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(8, 3.2, 26), hullMat);
      hull.position.y = 1.6;
      boat.add(hull);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(6, 3.5, 8), cabinMat);
      cabin.position.set(0, 4.5, 6);
      boat.add(cabin);
      const z = -2800 + i * 600;
      boat.position.set(getRiverCenterX(z) + (i % 2 === 0 ? -28 : 28), 0.5, z);
      scene.add(boat);
      riverBoats.push({ mesh: boat, z, dir: i % 2 === 0 ? 1 : -1, laneOffset: i % 2 === 0 ? -28 : 28, speed: 9 + (i % 3) * 3 });
    }
  }

  function buildAirport(ap, isNorth) {
    const group = new THREE.Group();
    group.position.set(ap.x, 0, ap.z);

    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(ap.width + 110, 0.45, ap.length + 110),
      new THREE.MeshLambertMaterial({ color: 0x3b4758 })
    );
    apron.position.y = 0.22;
    group.add(apron);

    const rwy = new THREE.Mesh(
      new THREE.BoxGeometry(ap.width, 0.65, ap.length),
      new THREE.MeshLambertMaterial({ map: createRunwayTexture(ap.rwyNumA, ap.rwyNumB) })
    );
    rwy.position.y = 0.34;
    group.add(rwy);

    const taxiX = isNorth ? ap.width / 2 + 26 : -ap.width / 2 - 26;
    const taxiway = new THREE.Mesh(new THREE.BoxGeometry(16, 0.55, ap.length - 40), new THREE.MeshLambertMaterial({ color: 0x263142 }));
    taxiway.position.set(taxiX, 0.3, 0);
    group.add(taxiway);

    const yellowLine = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.58, ap.length - 56), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    yellowLine.position.set(taxiX, 0.31, 0);
    group.add(yellowLine);

    const greenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const redMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const lampGeo = new THREE.SphereGeometry(0.85, 6, 6);

    for (let z = -ap.length / 2; z <= ap.length / 2; z += 32) {
      const mat = Math.abs(z) > ap.length / 2 - 36 ? (z > 0 ? greenMat : redMat) : yellowMat;
      [-ap.width / 2 - 1.5, ap.width / 2 + 1.5].forEach(lx => {
        const lamp = new THREE.Mesh(lampGeo, mat);
        lamp.position.set(lx, 1.1, z);
        group.add(lamp);
      });
    }

    const strobeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const approachDir = isNorth ? 1 : -1;
    for (let s = 0; s < 8; s++) {
      const strobe = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 8), strobeMat);
      strobe.position.set(0, 2.2, approachDir * (ap.length / 2 + 35 + s * 32));
      group.add(strobe);
      approachStrobes.push({ mesh: strobe, order: 7 - s });
    }

    const papiZ = (isNorth ? 1 : -1) * (ap.length / 2 - 80);
    for (let p = 0; p < 4; p++) {
      const papi = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 1.8, 2.4),
        new THREE.MeshBasicMaterial({ color: p < 2 ? 0xffffff : 0xef4444 })
      );
      papi.position.set(-ap.width / 2 - 9 - p * 4, 1.2, papiZ);
      group.add(papi);
      papiLights[ap.id].push(papi);
    }

    const sideX = isNorth ? ap.width / 2 + 64 : -ap.width / 2 - 64;
    const termMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8 });
    const hangarMat = new THREE.MeshLambertMaterial({ color: 0x64748b });

    const terminal = new THREE.Mesh(new THREE.BoxGeometry(34, 16, 120), termMat);
    terminal.position.set(sideX, 8, 0);
    group.add(terminal);
    const termGlass = new THREE.Mesh(new THREE.BoxGeometry(34.6, 8, 114), glassMat);
    termGlass.position.set(sideX, 9, 0);
    group.add(termGlass);

    const towerShaft = new THREE.Mesh(new THREE.BoxGeometry(9, 44, 9), termMat);
    towerShaft.position.set(sideX, 22, -95);
    group.add(towerShaft);
    const towerCab = new THREE.Mesh(new THREE.BoxGeometry(15, 7, 15), glassMat);
    towerCab.position.set(sideX, 46, -95);
    group.add(towerCab);
    const radarBar = new THREE.Mesh(new THREE.BoxGeometry(8, 1.5, 1.5), termMat);
    radarBar.position.set(sideX, 51, -95);
    group.add(radarBar);
    towerRadars.push(radarBar);

    const hangar = new THREE.Mesh(new THREE.BoxGeometry(36, 18, 62), hangarMat);
    hangar.position.set(sideX, 9, 120);
    group.add(hangar);

    registerCollider({ minX: ap.x + sideX - 18, maxX: ap.x + sideX + 18, minZ: ap.z - 60, maxZ: ap.z + 60, minY: 0, maxY: 17 });
    registerCollider({ minX: ap.x + sideX - 8, maxX: ap.x + sideX + 8, minZ: ap.z - 103, maxZ: ap.z - 87, minY: 0, maxY: 50 });
    registerCollider({ minX: ap.x + sideX - 18, maxX: ap.x + sideX + 18, minZ: ap.z + 89, maxZ: ap.z + 151, minY: 0, maxY: 18 });

    if (isNorth) {
      const archGeo = new THREE.TorusGeometry(24, 1.1, 8, 24, Math.PI);
      const archMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.58 });
      for (let i = 0; i < 5; i++) {
        const az = ap.z + ap.length / 2 + 120 + i * 165;
        const ay = 26 + i * 24;
        const arch = new THREE.Mesh(archGeo, archMat);
        arch.position.set(ap.x, ay, az);
        scene.add(arch);
      }
    }

    scene.add(group);
  }

  function buildCityInstancedArchitecture() {
    const styleDefs = [
      { base: '#46586e', lit: ['#fde68a', '#fef3c7'], cols: 10, rows: 24 },
      { base: '#2c3a4f', lit: ['#93c5fd', '#e0f2fe'], cols: 12, rows: 28 },
      { base: '#6e757d', lit: ['#fed7aa', '#fde68a'], cols: 8, rows: 20 },
      { base: '#59504a', lit: ['#fef08a', '#fdba74'], cols: 7, rows: 16 },
      { base: '#34495e', lit: ['#bae6fd', '#fde68a'], cols: 10, rows: 26 }
    ];

    styleDefs.forEach(def => {
      const tex = createFacadeTexture(def.base, def.lit, def.cols, def.rows, false);
      const emit = createFacadeTexture(def.base, def.lit, def.cols, def.rows, true);
      buildingMaterials.push(new THREE.MeshLambertMaterial({
        map: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: emit,
        emissiveIntensity: 0
      }));
    });

    const buckets = styleDefs.map(() => []);
    const rooftops = [];
    const treePositions = [];
    const beaconPositions = [];

    for (let bx = -WORLD_LIMIT + BLOCK_STEP / 2; bx < WORLD_LIMIT; bx += BLOCK_STEP) {
      for (let bz = -WORLD_LIMIT + BLOCK_STEP / 2; bz < WORLD_LIMIT; bz += BLOCK_STEP) {
        if (isInAirportCorridor(bx, bz)) continue;

        const rDist = Math.abs(bx - getRiverCenterX(bz));
        if (rDist < RIVER_HALF_W + 46) {
          if (rDist > RIVER_HALF_W + 22) {
            for (let t = 0; t < 4; t++) treePositions.push([bx + (Math.random() - 0.5) * 32, 0.5, bz + (Math.random() - 0.5) * 60]);
          }
          continue;
        }

        if (Math.hypot(bx - CENTRAL_HILL.x, bz - CENTRAL_HILL.z) < CENTRAL_HILL.radius + 25) {
          for (let t = 0; t < 6; t++) {
            const tx = bx + (Math.random() - 0.5) * 80;
            const tz = bz + (Math.random() - 0.5) * 80;
            treePositions.push([tx, getTerrainHeight(tx, tz), tz]);
          }
          continue;
        }

        if (Math.random() < 0.14) {
          for (let t = 0; t < 7; t++) treePositions.push([bx + (Math.random() - 0.5) * 85, 0.5, bz + (Math.random() - 0.5) * 85]);
          continue;
        }

        const layout = Math.random();
        const footprints = layout < 0.35
          ? [[0, 0, 62 + Math.random() * 24, 62 + Math.random() * 24]]
          : layout < 0.72
            ? [[-24, -18, 38 + Math.random() * 14, 40 + Math.random() * 14], [24, 20, 38 + Math.random() * 14, 40 + Math.random() * 14]]
            : [[-26, -24, 34, 34], [26, -22, 36, 32], [0, 26, 72, 34]];

        footprints.forEach(([ox, oz, bw, bd]) => {
          const px = bx + ox;
          const pz = bz + oz;
          if (isInAirportCorridor(px, pz)) return;
          if (Math.abs(px - getRiverCenterX(pz)) < RIVER_HALF_W + 38) return;

          const distCore = Math.hypot(px, pz);
          const coreFactor = Math.max(0.22, 1 - distCore / 3600);
          let height = Math.round(32 + Math.random() * 170 * coreFactor);
          if (Math.random() < 0.08 && distCore < 2100) height += 110;

          const styleIdx = Math.floor(Math.random() * styleDefs.length);
          buckets[styleIdx].push({ x: px, y: height / 2, z: pz, w: bw, h: height, d: bd });
          registerCollider({ minX: px - bw / 2, maxX: px + bw / 2, minZ: pz - bd / 2, maxZ: pz + bd / 2, minY: 0, maxY: height });

          if (height > 125) {
            const tierH = 26 + Math.random() * 28;
            const tw = bw * 0.68;
            const td = bd * 0.68;
            buckets[styleIdx].push({ x: px, y: height + tierH / 2, z: pz, w: tw, h: tierH, d: td });
            rooftops.push({ x: px, y: height + tierH + 3, z: pz, w: tw * 0.48, h: 6, d: td * 0.48 });
            registerCollider({ minX: px - tw / 2, maxX: px + tw / 2, minZ: pz - td / 2, maxZ: pz + td / 2, minY: height, maxY: height + tierH });
            if (height > 180) beaconPositions.push([px, height + tierH + 14, pz]);
          } else {
            rooftops.push({ x: px, y: height + 2.5, z: pz, w: bw * 0.42, h: 5, d: bd * 0.42 });
            if (height >= 45 && height <= 115 && Math.abs(px) < 2200 && Math.abs(pz) < 2200) {
              flatRoofSpots.push({ x: px, y: height, z: pz });
            }
          }
        });
      }
    }

    const dummy = new THREE.Object3D();
    const unitBox = new THREE.BoxGeometry(1, 1, 1);

    buckets.forEach((items, idx) => {
      if (items.length === 0) return;
      const im = new THREE.InstancedMesh(unitBox, buildingMaterials[idx], items.length);
      items.forEach((it, i) => {
        dummy.position.set(it.x, it.y, it.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(it.w, it.h, it.d);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
      scene.add(im);
    });

    if (rooftops.length > 0) {
      const roofMesh = new THREE.InstancedMesh(unitBox, new THREE.MeshLambertMaterial({ color: 0x64748b }), rooftops.length);
      rooftops.forEach((rt, i) => {
        dummy.position.set(rt.x, rt.y, rt.z);
        dummy.scale.set(rt.w, rt.h, rt.d);
        dummy.updateMatrix();
        roofMesh.setMatrixAt(i, dummy.matrix);
      });
      roofMesh.instanceMatrix.needsUpdate = true;
      scene.add(roofMesh);
    }

    if (treePositions.length > 0) {
      const trunkMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 1.0, 6, 5), new THREE.MeshLambertMaterial({ color: 0x5c4033 }), treePositions.length);
      const crownMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(4.5, 11, 6), new THREE.MeshLambertMaterial({ color: 0x2f7a44 }), treePositions.length);
      treePositions.forEach(([tx, ty, tz], i) => {
        const sc = 0.8 + (i % 5) * 0.14;
        dummy.position.set(tx, ty + 3 * sc, tz);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        trunkMesh.setMatrixAt(i, dummy.matrix);
        dummy.position.set(tx, ty + 9 * sc, tz);
        dummy.updateMatrix();
        crownMesh.setMatrixAt(i, dummy.matrix);
      });
      trunkMesh.instanceMatrix.needsUpdate = true;
      crownMesh.instanceMatrix.needsUpdate = true;
      scene.add(trunkMesh);
      scene.add(crownMesh);
    }

    const bGeo = new THREE.SphereGeometry(1.9, 6, 6);
    const bMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    beaconPositions.forEach(([bx, by, bz]) => {
      const bm = new THREE.Mesh(bGeo, bMat);
      bm.position.set(bx, by, bz);
      scene.add(bm);
      beaconMeshes.push(bm);
    });

    const carGeo = new THREE.BoxGeometry(2.6, 1.4, 5.2);
    const carMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let i = 0; i < 65; i++) {
      const zLane = (Math.floor(Math.random() * 20) - 10) * BLOCK_STEP + (i % 2 === 0 ? -4 : 4);
      const car = new THREE.Mesh(carGeo, carMat);
      car.rotation.y = Math.PI / 2;
      car.position.set((Math.random() - 0.5) * WORLD_LIMIT * 1.8, 0.9, zLane);
      scene.add(car);
      roadCars.push({ mesh: car, z: zLane, dir: i % 2 === 0 ? 1 : -1, speed: 22 + Math.random() * 18 });
    }

    cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.82 });
    for (let i = 0; i < 85; i++) {
      const grp = new THREE.Group();
      const puffs = 3 + Math.floor(Math.random() * 3);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(22 + Math.random() * 18, 1), cloudMat);
        puff.position.set((p - 1.5) * 22, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 18);
        puff.scale.y = 0.52;
        grp.add(puff);
      }
      grp.position.set((Math.random() - 0.5) * 6800, 340 + Math.random() * 190, (Math.random() - 0.5) * 6800);
      scene.add(grp);
      cloudMeshes.push(grp);
    }
  }

  buildTerrainAndRiver();
  buildRoadsAndBridges();
  buildAirport(AIRPORTS.south, false);
  buildAirport(AIRPORTS.north, true);
  buildCityInstancedArchitecture();

  // --- 비행기 지면 그림자 ---
  const groundShadow = new THREE.Mesh(
    new THREE.CircleGeometry(6, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 })
  );
  groundShadow.rotation.x = -Math.PI / 2;
  groundShadow.position.y = 0.65;
  scene.add(groundShadow);

  // --- 실제 3D 전투기 모델 ---
  const aircraftGroup = new THREE.Group();
  aircraftGroup.rotation.order = 'YXZ';
  scene.add(aircraftGroup);

  let flameMesh = null;
  let gearGroup = null;
  let flapMeshes = [];

  function createGearSet(yOffset, spanX, frontZ, rearZ, wheelR) {
    const g = new THREE.Group();
    const strutMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    const tireMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, wheelR * 0.7, 10);
    wheelGeo.rotateZ(Math.PI / 2);

    [[0, frontZ], [-spanX, rearZ], [spanX, rearZ]].forEach(([wx, wz]) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.18, yOffset, 0.18), strutMat);
      strut.position.set(wx, -yOffset / 2, wz);
      g.add(strut);
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(wx, -yOffset + wheelR * 0.4, wz);
      g.add(wheel);
    });
    return g;
  }

  function buildAircraft(type) {
    while (aircraftGroup.children.length > 0) aircraftGroup.remove(aircraftGroup.children[0]);
    flameMesh = null;
    gearGroup = null;
    flapMeshes = [];

    if (type === 'a10') {
      // A-10C 선더볼트 II (직선익, 동체 후방 쌍발 터보팬, 쌍수직 꼬리날개, 기수 30mm 개틀링포)
      const hullMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
      const darkMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
      const trimMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
      const glassMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.35, 7.6), hullMat);
      aircraftGroup.add(body);

      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.2, 8), darkMat);
      nose.rotation.x = -Math.PI / 2;
      nose.position.set(0, 0, -4.9);
      aircraftGroup.add(nose);

      // 기수 하단 GAU-8 30mm 개틀링 포신
      const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.4, 8), trimMat);
      gunBarrel.rotation.x = Math.PI / 2;
      gunBarrel.position.set(0, -0.55, -5.2);
      aircraftGroup.add(gunBarrel);

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 2.4), glassMat);
      canopy.position.set(0, 0.82, -1.6);
      aircraftGroup.add(canopy);

      // 넓은 직선 주날개
      const wing = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.24, 2.1), hullMat);
      wing.position.set(0, -0.1, -0.2);
      aircraftGroup.add(wing);

      [-4.2, 4.2].forEach(fx => {
        const fl = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 0.6), darkMat);
        fl.position.set(fx, -0.15, 0.95);
        aircraftGroup.add(fl);
        flapMeshes.push(fl);
      });

      // 동체 후방 상단 쌍발 엔진 포드
      [-1.35, 1.35].forEach(ex => {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.52, 2.6, 10), darkMat);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(ex, 0.85, 1.9);
        aircraftGroup.add(pod);
      });

      const tailH = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.2, 1.4), hullMat);
      tailH.position.set(0, 0.2, 3.6);
      aircraftGroup.add(tailH);

      [-2.5, 2.5].forEach(tx => {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.85, 1.4), darkMat);
        fin.position.set(tx, 0.95, 3.6);
        aircraftGroup.add(fin);
      });

      gearGroup = createGearSet(1.95, 1.9, -2.5, 0.5, 0.42);
      aircraftGroup.add(gearGroup);
    } else if (type === 'f22') {
      // F-22A 랩터 (스텔스 다각형 동체, 다이아몬드 주날개, 경사진 쌍수직 꼬리날개)
      const stealthMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
      const darkMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
      const glassMat = new THREE.MeshLambertMaterial({ color: 0xfbbf24 }); // 금빛 스텔스 캐노피

      const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.05, 7.2), stealthMat);
      aircraftGroup.add(body);

      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.6, 4), stealthMat);
      nose.rotation.x = -Math.PI / 2;
      nose.rotation.z = Math.PI / 4;
      nose.scale.set(1.2, 0.65, 1);
      nose.position.set(0, 0, -5.2);
      aircraftGroup.add(nose);

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 2.5), glassMat);
      canopy.position.set(0, 0.7, -1.5);
      aircraftGroup.add(canopy);

      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, -1.8);
      wingShape.lineTo(6.0, 1.5);
      wingShape.lineTo(5.6, 2.8);
      wingShape.lineTo(0, 2.6);
      wingShape.lineTo(-5.6, 2.8);
      wingShape.lineTo(-6.0, 1.5);
      wingShape.closePath();

      const wings = new THREE.Mesh(new THREE.ExtrudeGeometry(wingShape, { depth: 0.18, bevelEnabled: false }), stealthMat);
      wings.rotation.x = Math.PI / 2;
      wings.position.set(0, 0.05, -0.2);
      aircraftGroup.add(wings);

      [-2.8, 2.8].forEach(fx => {
        const fl = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.55), darkMat);
        fl.position.set(fx, 0, 2.65);
        aircraftGroup.add(fl);
        flapMeshes.push(fl);
      });

      [-1.05, 1.05].forEach(tx => {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.9, 1.7), stealthMat);
        fin.position.set(tx, 1.0, 2.8);
        fin.rotation.z = tx > 0 ? -0.45 : 0.45;
        aircraftGroup.add(fin);
      });

      const tailH = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 1.5), stealthMat);
      tailH.position.set(0, 0, 3.2);
      aircraftGroup.add(tailH);

      gearGroup = createGearSet(1.8, 1.6, -2.4, 1.2, 0.38);
      aircraftGroup.add(gearGroup);

      const flameGeo = new THREE.ConeGeometry(0.68, 3.8, 8);
      flameGeo.rotateX(Math.PI / 2);
      flameMesh = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88 }));
      flameMesh.position.set(0, 0, 5.2);
      flameMesh.visible = false;
      aircraftGroup.add(flameMesh);
    } else {
      // F-16C 파이팅 팰컨
      const hullMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
      const darkMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
      const trimMat = new THREE.MeshLambertMaterial({ color: 0xf97316 });
      const glassMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8 });

      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3.4, 8), darkMat);
      nose.rotation.x = -Math.PI / 2;
      nose.position.set(0, 0, -4.1);
      aircraftGroup.add(nose);

      const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.15, 5.8), hullMat);
      body.position.set(0, 0, 0.5);
      aircraftGroup.add(body);

      const intake = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 2.4), darkMat);
      intake.position.set(0, -0.75, -1.2);
      aircraftGroup.add(intake);

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 2.3), glassMat);
      canopy.position.set(0, 0.72, -1.3);
      aircraftGroup.add(canopy);

      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, -1.6);
      wingShape.lineTo(5.2, 2.2);
      wingShape.lineTo(5.2, 3.1);
      wingShape.lineTo(0, 2.5);
      wingShape.lineTo(-5.2, 3.1);
      wingShape.lineTo(-5.2, 2.2);
      wingShape.closePath();

      const wings = new THREE.Mesh(new THREE.ExtrudeGeometry(wingShape, { depth: 0.18, bevelEnabled: false }), hullMat);
      wings.rotation.x = Math.PI / 2;
      wings.position.set(0, 0.08, 0);
      aircraftGroup.add(wings);

      [-5.1, 5.1].forEach(wx => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 1.5), trimMat);
        rail.position.set(wx, 0, 2.45);
        aircraftGroup.add(rail);
      });

      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.4, 1.8), darkMat);
      fin.position.set(0, 1.4, 2.6);
      aircraftGroup.add(fin);

      const tailH = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 1.3), hullMat);
      tailH.position.set(0, 0, 2.8);
      aircraftGroup.add(tailH);

      [-2.4, 2.4].forEach(fx => {
        const fl = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 0.5), trimMat);
        fl.position.set(fx, 0, 2.95);
        aircraftGroup.add(fl);
        flapMeshes.push(fl);
      });

      gearGroup = createGearSet(1.75, 1.5, -2.0, 1.2, 0.36);
      aircraftGroup.add(gearGroup);

      const flameGeo = new THREE.ConeGeometry(0.62, 3.8, 8);
      flameGeo.rotateX(Math.PI / 2);
      flameMesh = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88 }));
      flameMesh.position.set(0, 0, 5.0);
      flameMesh.visible = false;
      aircraftGroup.add(flameMesh);
    }
  }

  buildAircraft(selectedPlane);

  // --- 전투 시스템: 적 전투기, 옥상 대공포, 탄환, 미사일, 플레어, 폭발 ---
  const enemies = [];       // 공중 적기 + 옥상 대공포 통합 목록
  const bullets = [];
  const missiles = [];
  const flares = [];
  const explosions = [];
  const trailParticles = [];

  const bulletGeo = new THREE.BoxGeometry(0.45, 0.45, 3.8);
  const playerBulletMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  const heavyBulletMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const enemyBulletMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
  const missileGeo = new THREE.CylinderGeometry(0.32, 0.36, 3.6, 6);
  missileGeo.rotateX(Math.PI / 2);
  const playerMissileMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const enemyMissileMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const flareGeo = new THREE.SphereGeometry(0.9, 6, 6);
  const flareMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const expGeo = new THREE.SphereGeometry(1, 10, 10);
  const trailGeo = new THREE.BoxGeometry(1.15, 1.15, 1.15);

  let lockedEnemy = null;
  let lockProgress = 0;
  let lockSoundPlayed = false;
  let warnBeepTimer = 0;

  function buildEnemyJetMesh(isAce) {
    const grp = new THREE.Group();
    grp.rotation.order = 'YXZ';
    const bodyMat = new THREE.MeshLambertMaterial({ color: isAce ? 0x991b1b : 0x3f3f46 });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xef4444 });

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.6, 8), trimMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -4.2;
    grp.add(nose);

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 6.2), bodyMat);
    body.position.z = 0.5;
    grp.add(body);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.2, 2.2), bodyMat);
    wing.position.set(0, 0, 0.8);
    grp.add(wing);

    [-1.0, 1.0].forEach(tx => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.8, 1.6), trimMat);
      fin.position.set(tx, 1.0, 2.8);
      grp.add(fin);
    });

    return grp;
  }

  function buildAATurretMesh() {
    const grp = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(5, 6.5, 4, 8), new THREE.MeshLambertMaterial({ color: 0x334155 }));
    base.position.y = 2;
    grp.add(base);

    const head = new THREE.Mesh(new THREE.BoxGeometry(5, 3.5, 6), new THREE.MeshLambertMaterial({ color: 0x991b1b }));
    head.position.y = 5.5;
    grp.add(head);

    const barrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 7, 6), new THREE.MeshLambertMaterial({ color: 0x0f172a }));
    barrelL.rotation.x = -Math.PI / 4;
    barrelL.position.set(-1.1, 7.5, -2.5);
    grp.add(barrelL);

    const barrelR = barrelL.clone();
    barrelR.position.x = 1.1;
    grp.add(barrelR);

    return grp;
  }

  function isPointClear(x, y, z, pad) {
    if (y < getTerrainHeight(x, z) + pad) return false;
    const nearby = queryNearbyColliders(x, z, 1);
    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
      if (x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad && y > b.minY - pad && y < b.maxY + pad) {
        return false;
      }
    }
    return true;
  }

  function spawnWave(waveNum) {
    const airCount = 2 + Math.min(6, waveNum);
    const aaCount = waveNum >= 2 ? Math.min(4, waveNum - 1) : 0;
    const isAceWave = waveNum >= 3;

    for (let i = 0; i < airCount; i++) {
      const ang = (Math.PI * 2 * i) / airCount + Math.random() * 0.5;
      const dist = 850 + Math.random() * 900;
      const ex = Math.max(-WORLD_LIMIT + 300, Math.min(WORLD_LIMIT - 300, Math.cos(ang) * dist));
      const ez = Math.max(-WORLD_LIMIT + 300, Math.min(WORLD_LIMIT - 300, Math.sin(ang) * dist));
      const ey = 160 + Math.random() * 160;
      const isAce = isAceWave && i % 2 === 0;
      const mesh = buildEnemyJetMesh(isAce);
      mesh.position.set(ex, ey, ez);
      scene.add(mesh);

      enemies.push({
        type: 'jet',
        name: isAce ? '적 에이스기' : '적 전투기',
        isAce,
        mesh,
        pos: new THREE.Vector3(ex, ey, ez),
        yaw: Math.random() * Math.PI * 2,
        pitch: 0,
        roll: 0,
        speed: (isAce ? 105 : 85) + waveNum * 4,
        hp: isAce ? 90 : 60,
        maxHp: isAce ? 90 : 60,
        fireCooldown: 1.5 + Math.random() * 1.5,
        missileCooldown: isAce ? 7 + Math.random() * 4 : 13 + Math.random() * 6,
        points: isAce ? 500 : 300
      });
    }

    // 옥상 대공포 배치
    if (aaCount > 0 && flatRoofSpots.length > 0) {
      for (let i = 0; i < aaCount; i++) {
        const spot = flatRoofSpots[Math.floor(Math.random() * flatRoofSpots.length)];
        const mesh = buildAATurretMesh();
        mesh.position.set(spot.x, spot.y, spot.z);
        scene.add(mesh);
        enemies.push({
          type: 'aa',
          name: '옥상 대공포',
          mesh,
          pos: new THREE.Vector3(spot.x, spot.y + 5, spot.z),
          yaw: 0,
          hp: 75,
          maxHp: 75,
          fireCooldown: 2 + Math.random() * 2,
          missileCooldown: 11 + Math.random() * 5,
          points: 400
        });
      }
    }

    showWarning(`WAVE ${waveNum} 시작! 적기 ${airCount}기${aaCount > 0 ? ` · 대공포 ${aaCount}기` : ''} 출현`, 3.2);
  }

  function clearAllCombatObjects() {
    while (enemies.length > 0) scene.remove(enemies.pop().mesh);
    while (bullets.length > 0) scene.remove(bullets.pop().mesh);
    while (missiles.length > 0) scene.remove(missiles.pop().mesh);
    while (flares.length > 0) scene.remove(flares.pop().mesh);
    while (explosions.length > 0) scene.remove(explosions.pop().mesh);
  }

  function spawnExplosion(pos, scale) {
    if (window.cityAudio) window.cityAudio.playExplosion();
    const mat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 });
    const m = new THREE.Mesh(expGeo, mat);
    m.position.copy(pos);
    m.scale.setScalar(scale * 0.4);
    scene.add(m);
    explosions.push({ mesh: m, life: 0.55, maxLife: 0.55, maxScale: scale });
  }

  function spawnTrailParticle(pos, isBoost) {
    const mat = new THREE.MeshBasicMaterial({
      color: isBoost ? 0xf97316 : 0xe2e8f0,
      transparent: true,
      opacity: 0.7
    });
    const m = new THREE.Mesh(trailGeo, mat);
    m.position.copy(pos);
    scene.add(m);
    trailParticles.push({ mesh: m, life: isBoost ? 0.35 : 0.5, maxLife: isBoost ? 0.35 : 0.5 });
  }

  // --- 플레이어 사격 / 미사일 / 플레어 ---
  function firePlayerGun() {
    const spec = AIRCRAFT_SPECS[selectedPlane];
    if (flight.gunTimer > 0) return;
    flight.gunTimer = spec.gunCooldown;

    const dir = new THREE.Vector3(0, 0, -1).applyEuler(aircraftGroup.rotation).normalize();
    const mat = spec.heavyGun ? heavyBulletMat : playerBulletMat;

    // A-10은 중앙 30mm 단포, 전투기는 양날개 기총 느낌
    const offsets = spec.heavyGun ? [0] : [-1.2, 1.2];
    offsets.forEach(ox => {
      const m = new THREE.Mesh(bulletGeo, mat);
      const startPos = new THREE.Vector3(ox, -0.3, -4.5).applyEuler(aircraftGroup.rotation).add(flight.pos);
      m.position.copy(startPos);
      m.rotation.copy(aircraftGroup.rotation);
      scene.add(m);
      bullets.push({
        fromPlayer: true,
        mesh: m,
        pos: startPos,
        vel: dir.clone().multiplyScalar(spec.gunSpeed + flight.speed * 0.5),
        damage: spec.heavyGun ? spec.gunDamage : spec.gunDamage * 0.6,
        life: 1.4
      });
    });

    if (window.cityAudio) window.cityAudio.playGun(spec.heavyGun);
  }

  function firePlayerMissile() {
    if (flight.onGround) {
      showWarning('지상 활주 중에는 미사일을 발사할 수 없습니다.', 1.5);
      return;
    }
    if (flight.missiles <= 0) {
      showWarning('미사일 소진! 기지에 착륙해 재보급하세요.', 2.0);
      return;
    }
    if (flight.missileCooldown > 0) return;

    const spec = AIRCRAFT_SPECS[selectedPlane];
    flight.missiles--;
    flight.missileCooldown = 0.7;

    const dir = new THREE.Vector3(0, 0, -1).applyEuler(aircraftGroup.rotation).normalize();
    const startPos = new THREE.Vector3(0, -1.0, -3.5).applyEuler(aircraftGroup.rotation).add(flight.pos);
    const m = new THREE.Mesh(missileGeo, playerMissileMat);
    m.position.copy(startPos);
    m.rotation.copy(aircraftGroup.rotation);
    scene.add(m);

    missiles.push({
      fromPlayer: true,
      mesh: m,
      pos: startPos,
      dir,
      speed: spec.missileSpeed,
      target: lockedEnemy,
      damage: 65,
      life: 6.5,
      trailAcc: 0
    });

    if (window.cityAudio) window.cityAudio.playMissileLaunch();
  }

  function deployFlares() {
    if (flight.flares <= 0 || flight.flareCooldown > 0 || flight.onGround) return;
    flight.flares--;
    flight.flareCooldown = 1.2;

    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(flareGeo, flareMat);
      const startPos = flight.pos.clone();
      m.position.copy(startPos);
      scene.add(m);
      flares.push({
        mesh: m,
        pos: startPos,
        vel: new THREE.Vector3((Math.random() - 0.5) * 32, -8 - Math.random() * 12, (Math.random() - 0.5) * 32),
        life: 2.2
      });
    }

    // 날아오는 적 미사일 유도 해제
    missiles.forEach(ms => {
      if (!ms.fromPlayer && ms.pos.distanceTo(flight.pos) < 850) {
        ms.target = null;
        ms.decoyed = true;
      }
    });

    if (window.cityAudio) window.cityAudio.playFlare();
  }

  // --- 시간대 적용 ---
  function applyTimeTheme(key) {
    const t = TIME_THEMES[key] || TIME_THEMES.day;
    scene.background = new THREE.Color(t.sky);
    scene.fog = new THREE.Fog(t.fog, 550, 3800);
    hemiLight.color.setHex(t.hemiSky);
    hemiLight.groundColor.setHex(t.hemiGround);
    hemiLight.intensity = t.hemiInt;
    sunLight.color.setHex(t.sunColor);
    sunLight.intensity = t.sunInt;
    sunLight.position.set(t.sunPos[0], t.sunPos[1], t.sunPos[2]);
    celestialDisc.material.color.setHex(t.celestialColor);
    celestialDisc.position.set(t.sunPos[0] * 1.9, t.sunPos[1] * 1.6, t.sunPos[2] * 1.9);
    buildingMaterials.forEach(m => { m.emissiveIntensity = t.emissiveInt; });
    if (waterMesh) {
      waterMesh.material.color.setHex(t.waterColor);
      waterMesh.material.specular.setHex(t.waterSpec);
    }
    if (cloudMat) cloudMat.color.setHex(t.cloudColor);
    btnTime.textContent = `시간: ${t.label}`;
  }
  applyTimeTheme(selectedTime);

  // --- 활주로 위치 판별 ---
  function getRunwayUnderPlane(x, z) {
    for (const key of ['south', 'north']) {
      const ap = AIRPORTS[key];
      if (Math.abs(x - ap.x) <= ap.width / 2 + 2 && Math.abs(z - ap.z) <= ap.length / 2 + 4) return ap;
    }
    return null;
  }

  function placeOnRunway(ap, resetCampaign) {
    const spec = AIRCRAFT_SPECS[selectedPlane];
    const startZ = ap.id === 'south' ? ap.z + ap.length / 2 - 48 : ap.z - ap.length / 2 + 48;
    flight.pos.set(ap.x, spec.gearHeight, startZ);
    flight.yaw = ap.heading;
    flight.pitch = 0;
    flight.roll = 0;
    flight.speed = 0;
    flight.vs = 0;
    flight.throttle = 0;
    flight.afterburner = false;
    flight.gearDown = true;
    flight.flaps = false;
    flight.braking = false;
    flight.onGround = true;
    flight.hp = spec.maxHp;
    flight.missiles = spec.maxMissiles;
    flight.flares = spec.maxFlares;
    flight.invuln = 0;

    if (resetCampaign) {
      flight.hasTakenOff = false;
      flight.score = 0;
      flight.kills = 0;
      flight.wave = 1;
      flight.elapsed = 0;
      navTargetMode = 'enemy';
      btnTargetMode.textContent = '표적: 적기 추적 (T)';
      clearAllCombatObjects();
      spawnWave(1);
    }

    buildAircraft(selectedPlane);
    aircraftGroup.position.copy(flight.pos);
    aircraftGroup.rotation.set(0, flight.yaw, 0);
    syncGearAndFlapsVisual();
    updateHpUI();
  }

  function startFlight() {
    if (window.cityAudio) {
      window.cityAudio.init();
      window.cityAudio.playClick();
    }
    placeOnRunway(AIRPORTS.south, true);
    gameState = STATE.FLYING;
    hudPlaneName.textContent = AIRCRAFT_SPECS[selectedPlane].name;

    startModal.classList.add('hidden');
    pauseModal.classList.add('hidden');
    landingModal.classList.add('hidden');
    gameOverModal.classList.add('hidden');
    hudLayer.classList.remove('hidden');

    btnTargetMode.classList.remove('hidden');
    btnGear.classList.remove('hidden');
    btnFlaps.classList.remove('hidden');
    btnFlare.classList.remove('hidden');
    btnPause.classList.remove('hidden');
  }

  function completeLanding(ap) {
    if (gameState === STATE.LANDED) return;
    gameState = STATE.LANDED;
    if (window.cityAudio) window.cityAudio.playLandingSuccess();

    const sink = Math.abs(flight.lastTouchVS);
    const bonus = sink < 2.5 ? 1000 : (sink < 4.5 ? 700 : 450);
    flight.score += bonus;

    const finalScore = Math.round(flight.score);
    if (finalScore > bestScore) {
      bestScore = finalScore;
      try { localStorage.setItem('citycombat_best', bestScore); } catch (e) {}
    }

    document.getElementById('landAirport').textContent = ap.name;
    document.getElementById('landVS').textContent = `${flight.lastTouchVS.toFixed(1)} m/s`;
    document.getElementById('landBonus').textContent = `+${bonus}`;
    document.getElementById('landScore').textContent = finalScore.toLocaleString();
    landingModal.classList.remove('hidden');
  }

  function finishFlight(reason) {
    if (gameState === STATE.GAMEOVER) return;
    gameState = STATE.GAMEOVER;
    if (window.cityAudio) window.cityAudio.playCrash();

    const finalScore = Math.round(flight.score);
    if (finalScore > bestScore) {
      bestScore = finalScore;
      try { localStorage.setItem('citycombat_best', bestScore); } catch (e) {}
    }

    document.getElementById('crashReason').textContent = reason;
    document.getElementById('resPlane').textContent = AIRCRAFT_SPECS[selectedPlane].name;
    document.getElementById('resWave').textContent = `WAVE ${flight.wave}`;
    document.getElementById('resKills').textContent = `${flight.kills} 대`;
    document.getElementById('resScore').textContent = finalScore.toLocaleString();
    document.getElementById('resBest').textContent = bestScore.toLocaleString();

    hudLayer.classList.add('hidden');
    targetBox.classList.add('hidden');
    btnTargetMode.classList.add('hidden');
    btnGear.classList.add('hidden');
    btnFlaps.classList.add('hidden');
    btnFlare.classList.add('hidden');
    btnPause.classList.add('hidden');
    gameOverModal.classList.remove('hidden');
  }

  function syncGearAndFlapsVisual() {
    if (gearGroup) gearGroup.visible = flight.gearDown;
    flapMeshes.forEach(fm => { fm.rotation.x = flight.flaps ? 0.35 : 0; });
  }

  function toggleGear() {
    if (flight.onGround) {
      showWarning('지상 활주 중에는 랜딩기어를 접을 수 없습니다.', 1.5);
      return;
    }
    flight.gearDown = !flight.gearDown;
    syncGearAndFlapsVisual();
    if (window.cityAudio) window.cityAudio.playGear(flight.gearDown);
  }

  function toggleFlaps() {
    flight.flaps = !flight.flaps;
    syncGearAndFlapsVisual();
    if (window.cityAudio) window.cityAudio.playFlap();
  }

  let warnTimer = 0;
  let customWarnText = '';
  function showWarning(text, sec) {
    customWarnText = text;
    warnTimer = sec;
  }

  function updatePapiLights() {
    const ap = AIRPORTS.north;
    const dist = Math.hypot(flight.pos.x - ap.x, flight.pos.z - (ap.z + ap.length / 2));
    if (dist > 1600 || flight.onGround) return;
    const idealAlt = Math.max(8, dist * 0.085);
    const ratio = flight.pos.y / idealAlt;
    let whiteCount = 2;
    if (ratio > 1.4) whiteCount = 4;
    else if (ratio > 1.15) whiteCount = 3;
    else if (ratio < 0.65) whiteCount = 0;
    else if (ratio < 0.85) whiteCount = 1;
    papiLights.north.forEach((mesh, idx) => mesh.material.color.setHex(idx < whiteCount ? 0xffffff : 0xef4444));
  }

  // --- 전투 개체 업데이트 (AI 적기, 탄환, 미사일, 플레어, 폭발) ---
  function updateCombat(dt) {
    if (flight.gunTimer > 0) flight.gunTimer = Math.max(0, flight.gunTimer - dt);
    if (flight.missileCooldown > 0) flight.missileCooldown = Math.max(0, flight.missileCooldown - dt);
    if (flight.flareCooldown > 0) flight.flareCooldown = Math.max(0, flight.flareCooldown - dt);

    if (keys.fire) firePlayerGun();

    // 1. 적기 및 대공포 AI
    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      if (en.type === 'jet') {
        const toPlayer = new THREE.Vector3().subVectors(flight.pos, en.pos);
        const dist = toPlayer.length();
        const desiredYaw = Math.atan2(-toPlayer.x, -toPlayer.z);
        let dyaw = desiredYaw - en.yaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;

        // 너무 가까우면 선회 이탈, 아니면 추적
        if (dist < 140) dyaw += Math.PI * 0.65;
        en.yaw += Math.max(-1.3, Math.min(1.3, dyaw)) * dt;
        en.roll = Math.max(-0.65, Math.min(0.65, dyaw * 0.7));

        const targetAlt = Math.max(70, Math.min(360, flight.pos.y + 12));
        const altDiff = targetAlt - en.pos.y;
        en.pitch = Math.max(-0.45, Math.min(0.45, altDiff * 0.015));

        en.mesh.rotation.set(en.pitch, en.yaw, en.roll);
        const fwd = new THREE.Vector3(0, 0, -1).applyEuler(en.mesh.rotation);

        // 빌딩 회피 탐지
        const aheadPos = en.pos.clone().addScaledVector(fwd, 95);
        if (!isPointClear(aheadPos.x, aheadPos.y, aheadPos.z, 18)) {
          en.pos.y += 45 * dt;
          en.yaw += 1.6 * dt;
        }

        en.pos.addScaledVector(fwd, en.speed * dt);
        en.pos.y = Math.max(getTerrainHeight(en.pos.x, en.pos.z) + 32, Math.min(440, en.pos.y));
        if (Math.abs(en.pos.x) > WORLD_LIMIT - 160 || Math.abs(en.pos.z) > WORLD_LIMIT - 160) {
          en.yaw += 1.8 * dt;
        }
        en.mesh.position.copy(en.pos);

        // 적기 사격 & 미사일 발사
        en.fireCooldown -= dt;
        if (!flight.onGround && dist < 560 && Math.abs(dyaw) < 0.35 && en.fireCooldown <= 0) {
          en.fireCooldown = en.isAce ? 1.1 : 1.7;
          const bDir = toPlayer.clone().normalize();
          const bMesh = new THREE.Mesh(bulletGeo, enemyBulletMat);
          bMesh.position.copy(en.pos);
          bMesh.lookAt(flight.pos);
          scene.add(bMesh);
          bullets.push({
            fromPlayer: false,
            mesh: bMesh,
            pos: en.pos.clone(),
            vel: bDir.multiplyScalar(320),
            damage: 1,
            life: 2.0
          });
        }

        en.missileCooldown -= dt;
        if (!flight.onGround && dist < 950 && dist > 220 && en.missileCooldown <= 0) {
          en.missileCooldown = en.isAce ? 8.5 : 13.5;
          const mMesh = new THREE.Mesh(missileGeo, enemyMissileMat);
          mMesh.position.copy(en.pos);
          scene.add(mMesh);
          missiles.push({
            fromPlayer: false,
            mesh: mMesh,
            pos: en.pos.clone(),
            dir: toPlayer.clone().normalize(),
            speed: en.isAce ? 178 : 155,
            target: flight,
            damage: 1,
            life: 6.0,
            trailAcc: 0
          });
        }
      } else {
        // 옥상 대공포
        const toPlayer = new THREE.Vector3().subVectors(flight.pos, en.pos);
        const dist = toPlayer.length();
        en.mesh.rotation.y = Math.atan2(-toPlayer.x, -toPlayer.z);

        en.fireCooldown -= dt;
        if (!flight.onGround && dist < 700 && en.fireCooldown <= 0) {
          en.fireCooldown = 1.9;
          const bDir = toPlayer.clone().normalize();
          const bMesh = new THREE.Mesh(bulletGeo, enemyBulletMat);
          bMesh.position.copy(en.pos);
          bMesh.lookAt(flight.pos);
          scene.add(bMesh);
          bullets.push({
            fromPlayer: false,
            mesh: bMesh,
            pos: en.pos.clone(),
            vel: bDir.multiplyScalar(270),
            damage: 1,
            life: 2.5
          });
        }

        en.missileCooldown -= dt;
        if (!flight.onGround && dist < 920 && en.missileCooldown <= 0) {
          en.missileCooldown = 12.0;
          const mMesh = new THREE.Mesh(missileGeo, enemyMissileMat);
          mMesh.position.copy(en.pos);
          scene.add(mMesh);
          missiles.push({
            fromPlayer: false,
            mesh: mMesh,
            pos: en.pos.clone(),
            dir: toPlayer.clone().normalize(),
            speed: 148,
            target: flight,
            damage: 1,
            life: 6.2,
            trailAcc: 0
          });
        }
      }
    }

    // 2. 탄환 이동 & 명중 판정
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.life -= dt;
      b.pos.addScaledVector(b.vel, dt);
      b.mesh.position.copy(b.pos);

      let remove = b.life <= 0 || b.pos.y < 0;
      if (!remove && b.fromPlayer) {
        for (let j = enemies.length - 1; j >= 0; j--) {
          const en = enemies[j];
          const hitR = en.type === 'aa' ? 11 : 10;
          if (b.pos.distanceTo(en.pos) < hitR) {
            en.hp -= b.damage;
            remove = true;
            if (en.hp <= 0) destroyEnemy(j);
            break;
          }
        }
      } else if (!remove && !b.fromPlayer) {
        if (flight.invuln <= 0 && b.pos.distanceTo(flight.pos) < 5.2) {
          remove = true;
          takeDamage('적 기총 사격에 피격되었습니다');
        }
      }

      if (remove) {
        scene.remove(b.mesh);
        bullets.splice(i, 1);
      }
    }

    // 3. 유도 미사일 이동 & 명중 판정
    let incomingAlert = false;
    for (let i = missiles.length - 1; i >= 0; i--) {
      const ms = missiles[i];
      ms.life -= dt;

      if (ms.target) {
        const tPos = ms.target.pos;
        if (ms.fromPlayer && enemies.indexOf(ms.target) === -1) {
          ms.target = null;
        } else {
          const desired = new THREE.Vector3().subVectors(tPos, ms.pos).normalize();
          const turnAgility = ms.fromPlayer ? 4.2 : 2.3;
          ms.dir.lerp(desired, Math.min(1, turnAgility * dt)).normalize();
        }
      }

      ms.pos.addScaledVector(ms.dir, ms.speed * dt);
      ms.mesh.position.copy(ms.pos);
      ms.mesh.lookAt(ms.pos.clone().add(ms.dir));

      ms.trailAcc += dt;
      if (ms.trailAcc > 0.03) {
        ms.trailAcc = 0;
        spawnTrailParticle(ms.pos, true);
      }

      let remove = ms.life <= 0 || ms.pos.y < 0 || !isPointClear(ms.pos.x, ms.pos.y, ms.pos.z, 1);
      if (ms.fromPlayer && !remove) {
        for (let j = enemies.length - 1; j >= 0; j--) {
          if (ms.pos.distanceTo(enemies[j].pos) < 14) {
            enemies[j].hp -= ms.damage;
            remove = true;
            if (enemies[j].hp <= 0) destroyEnemy(j);
            else spawnExplosion(ms.pos, 9);
            break;
          }
        }
      } else if (!ms.fromPlayer && !remove) {
        if (ms.target === flight) incomingAlert = true;
        if (flight.invuln <= 0 && ms.pos.distanceTo(flight.pos) < 8) {
          remove = true;
          spawnExplosion(ms.pos, 10);
          takeDamage('적 유도 미사일에 피격되었습니다');
        }
      }

      if (remove) {
        scene.remove(ms.mesh);
        missiles.splice(i, 1);
      }
    }

    if (incomingAlert) {
      missileWarnBanner.classList.remove('hidden');
      warnBeepTimer -= dt;
      if (warnBeepTimer <= 0) {
        warnBeepTimer = 0.38;
        if (window.cityAudio) window.cityAudio.playWarnBeep();
      }
    } else {
      missileWarnBanner.classList.add('hidden');
    }

    // 4. 플레어 이동
    for (let i = flares.length - 1; i >= 0; i--) {
      const fl = flares[i];
      fl.life -= dt;
      fl.vel.y -= 12 * dt;
      fl.pos.addScaledVector(fl.vel, dt);
      fl.mesh.position.copy(fl.pos);
      if (fl.life <= 0) {
        scene.remove(fl.mesh);
        flares.splice(i, 1);
      }
    }

    // 5. 락온 대상 선정 및 HUD 3D 투영
    updateTargetLock(dt);

    // 6. 웨이브 클리어 시 다음 웨이브
    if (enemies.length === 0) {
      flight.wave++;
      flight.score += 500;
      spawnWave(flight.wave);
    }
  }

  function destroyEnemy(index) {
    const en = enemies[index];
    spawnExplosion(en.pos, en.type === 'aa' ? 16 : 22);
    scene.remove(en.mesh);
    enemies.splice(index, 1);
    flight.kills++;
    flight.score += en.points;
    if (lockedEnemy === en) {
      lockedEnemy = null;
      lockProgress = 0;
    }
  }

  function updateTargetLock(dt) {
    const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    let best = null;
    let bestScore = Infinity;

    for (let i = 0; i < enemies.length; i++) {
      const en = enemies[i];
      const toEn = new THREE.Vector3().subVectors(en.pos, camera.position);
      const dist = toEn.length();
      if (dist > 1400) continue;
      const dot = toEn.normalize().dot(camFwd);
      if (dot > 0.88) {
        const rank = dist * (1.05 - dot);
        if (rank < bestScore) {
          bestScore = rank;
          best = en;
        }
      }
    }

    if (best && best === lockedEnemy) {
      lockProgress = Math.min(1, lockProgress + dt * 1.8);
      if (lockProgress >= 1 && !lockSoundPlayed) {
        lockSoundPlayed = true;
        if (window.cityAudio) window.cityAudio.playLock();
      }
    } else {
      lockedEnemy = best;
      lockProgress = 0;
      lockSoundPlayed = false;
    }

    if (lockedEnemy) {
      const proj = lockedEnemy.pos.clone().project(camera);
      if (proj.z < 1) {
        const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
        targetBox.style.left = `${sx}px`;
        targetBox.style.top = `${sy}px`;
        const dist = Math.round(flight.pos.distanceTo(lockedEnemy.pos));
        targetTag.textContent = `${lockProgress >= 1 ? 'LOCK ' : ''}${lockedEnemy.name} ${dist}m`;
        targetHpFill.style.width = `${Math.max(0, (lockedEnemy.hp / lockedEnemy.maxHp) * 100)}%`;
        targetBox.classList.toggle('locked', lockProgress >= 1);
        targetBox.classList.remove('hidden');
      } else {
        targetBox.classList.add('hidden');
      }
    } else {
      targetBox.classList.add('hidden');
    }
  }

  function updateEffects(dt) {
    for (let i = trailParticles.length - 1; i >= 0; i--) {
      const tp = trailParticles[i];
      tp.life -= dt;
      tp.mesh.material.opacity = Math.max(0, (tp.life / tp.maxLife) * 0.7);
      tp.mesh.scale.multiplyScalar(1 + 1.4 * dt);
      if (tp.life <= 0) {
        scene.remove(tp.mesh);
        tp.mesh.material.dispose();
        trailParticles.splice(i, 1);
      }
    }

    for (let i = explosions.length - 1; i >= 0; i--) {
      const ex = explosions[i];
      ex.life -= dt;
      const p = 1 - ex.life / ex.maxLife;
      ex.mesh.scale.setScalar(ex.maxScale * (0.4 + p * 0.9));
      ex.mesh.material.opacity = Math.max(0, (1 - p) * 0.92);
      if (ex.life <= 0) {
        scene.remove(ex.mesh);
        ex.mesh.material.dispose();
        explosions.splice(i, 1);
      }
    }
  }

  // --- UI / 레이더 ---
  function updateHpUI() {
    const maxHp = AIRCRAFT_SPECS[selectedPlane].maxHp;
    hpBlocks.innerHTML = '';
    for (let i = 0; i < maxHp; i++) {
      const div = document.createElement('div');
      div.className = 'hp-cell' + (i < flight.hp ? '' : ' empty');
      hpBlocks.appendChild(div);
    }
  }

  function drawRadar() {
    if (!radarCtx) return;
    const rw = radarCanvas.width;
    const rh = radarCanvas.height;
    const cx = rw / 2;
    const cy = rh / 2;
    const range = 1600;
    const scale = (rw * 0.45) / range;

    radarCtx.clearRect(0, 0, rw, rh);
    radarCtx.save();
    radarCtx.beginPath();
    radarCtx.arc(cx, cy, rw / 2 - 2, 0, Math.PI * 2);
    radarCtx.clip();

    radarCtx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    radarCtx.lineWidth = 1;
    [0.35, 0.7].forEach(f => {
      radarCtx.beginPath();
      radarCtx.arc(cx, cy, (rw / 2) * f, 0, Math.PI * 2);
      radarCtx.stroke();
    });

    const cosY = Math.cos(flight.yaw);
    const sinY = Math.sin(flight.yaw);
    function toRadar(wx, wz) {
      const dx = wx - flight.pos.x;
      const dz = wz - flight.pos.z;
      return [cx + (dx * cosY - dz * sinY) * scale, cy + (dx * sinY + dz * cosY) * scale];
    }

    // 주변 빌딩
    const nearby = queryNearbyColliders(flight.pos.x, flight.pos.z, 5);
    radarCtx.fillStyle = 'rgba(148, 163, 184, 0.4)';
    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
      const [px, py] = toRadar((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2);
      if (px >= 0 && px <= rw && py >= 0 && py <= rh) radarCtx.fillRect(px - 1.5, py - 1.5, 3, 3);
    }

    // 공항 표식
    [AIRPORTS.south, AIRPORTS.north].forEach(ap => {
      let [px, py] = toRadar(ap.x, ap.z);
      const dist = Math.hypot(px - cx, py - cy);
      const maxR = rw / 2 - 11;
      if (dist > maxR) { px = cx + ((px - cx) / dist) * maxR; py = cy + ((py - cy) / dist) * maxR; }
      radarCtx.fillStyle = ap.id === 'north' ? '#22c55e' : '#38bdf8';
      radarCtx.fillRect(px - 4, py - 4, 8, 8);
      radarCtx.font = 'bold 9px sans-serif';
      radarCtx.fillText('기', px + 6, py + 3);
    });

    // 적기 & 대공포
    enemies.forEach(en => {
      let [px, py] = toRadar(en.pos.x, en.pos.z);
      const dist = Math.hypot(px - cx, py - cy);
      const maxR = rw / 2 - 7;
      if (dist > maxR) { px = cx + ((px - cx) / dist) * maxR; py = cy + ((py - cy) / dist) * maxR; }
      radarCtx.fillStyle = en.type === 'aa' ? '#f97316' : '#ef4444';
      radarCtx.beginPath();
      radarCtx.arc(px, py, en.type === 'aa' ? 3 : 4, 0, Math.PI * 2);
      radarCtx.fill();
    });

    // 날아오는 적 미사일 점멸
    missiles.forEach(ms => {
      if (ms.fromPlayer) return;
      const [px, py] = toRadar(ms.pos.x, ms.pos.z);
      radarCtx.fillStyle = '#fde047';
      radarCtx.fillRect(px - 2, py - 2, 4, 4);
    });

    radarCtx.fillStyle = '#ffffff';
    radarCtx.beginPath();
    radarCtx.moveTo(cx, cy - 6);
    radarCtx.lineTo(cx - 4, cy + 5);
    radarCtx.lineTo(cx + 4, cy + 5);
    radarCtx.closePath();
    radarCtx.fill();
    radarCtx.restore();
  }

  function updateHUD(dt) {
    const spec = AIRCRAFT_SPECS[selectedPlane];
    const ias = Math.round(flight.speed * SPEED_SCALE);
    const vrKmh = Math.round(spec.vrSpeed * SPEED_SCALE);
    const stallKmh = Math.round(spec.stallSpeed * (flight.flaps ? 0.78 : 1.0) * SPEED_SCALE);

    hudWave.textContent = `WAVE ${flight.wave}`;
    hudKills.textContent = `${flight.kills} / ${enemies.length}`;
    hudScore.textContent = Math.round(flight.score).toLocaleString();
    hudBest.textContent = Math.max(bestScore, Math.round(flight.score)).toLocaleString();
    hudAlt.textContent = `${Math.max(0, Math.round(flight.pos.y - spec.gearHeight))} m`;
    hudSpeed.textContent = `${ias} km/h`;
    hudVS.textContent = `${flight.vs >= 0 ? '+' : ''}${flight.vs.toFixed(1)} m/s`;
    hudMissiles.textContent = flight.missiles;
    hudFlares.textContent = flight.flares;

    const pct = Math.round(flight.throttle * 100);
    throttleBar.style.width = `${pct}%`;
    throttleBar.classList.toggle('ab', flight.afterburner);
    hudThrottlePct.textContent = flight.afterburner ? 'AB' : `${pct}%`;

    stateGear.textContent = flight.gearDown ? '기어 DOWN' : '기어 UP';
    stateGear.className = 'sys-pill' + (flight.gearDown ? ' on' : '');
    stateFlaps.textContent = flight.flaps ? '플랩 20°' : '플랩 0°';
    stateFlaps.className = 'sys-pill' + (flight.flaps ? ' on' : '');
    stateBrake.className = 'sys-pill' + (flight.braking ? ' warn' : '');

    const rwy = getRunwayUnderPlane(flight.pos.x, flight.pos.z);
    if (flight.onGround) {
      if (flight.hasTakenOff && rwy) {
        flightPhaseBox.textContent = '활주로 착륙 활주 중! B키(브레이크)로 정지하면 재보급';
      } else if (ias < vrKmh) {
        flightPhaseBox.textContent = `이륙 활주 · 이륙속도 ${vrKmh} km/h까지 가속 (E/SPACE)`;
      } else {
        flightPhaseBox.textContent = '이륙 속도 도달! W / ↑ 키로 기수를 들어 이륙하세요';
      }
    } else if (flight.missiles === 0 || flight.hp <= 1) {
      flightPhaseBox.textContent = '무장/체력 부족! T키로 기지 방향을 확인하고 착륙 보급하세요';
    } else {
      flightPhaseBox.textContent = '교전 중 · 좌클릭(J) 기총 / 우클릭(M) 유도미사일 / X 플레어';
    }

    // 나침반 표적
    let targetPos = null;
    if (navTargetMode === 'north') {
      targetPos = new THREE.Vector3(AIRPORTS.north.x, 10, AIRPORTS.north.z);
      compassTargetLabel.textContent = '북부 강변공항 (수리·재보급)';
    } else if (navTargetMode === 'south') {
      targetPos = new THREE.Vector3(AIRPORTS.south.x, 10, AIRPORTS.south.z);
      compassTargetLabel.textContent = '남부 공군기지 (수리·재보급)';
    } else if (enemies.length > 0) {
      let nearest = enemies[0];
      let minD = flight.pos.distanceTo(nearest.pos);
      for (let i = 1; i < enemies.length; i++) {
        const d = flight.pos.distanceTo(enemies[i].pos);
        if (d < minD) { minD = d; nearest = enemies[i]; }
      }
      targetPos = nearest.pos;
      compassTargetLabel.textContent = `가장 가까운 ${nearest.name}`;
    }

    if (targetPos) {
      const dx = targetPos.x - flight.pos.x;
      const dz = targetPos.z - flight.pos.z;
      const dist = Math.round(Math.hypot(dx, dz));
      compassDist.textContent = dist >= 1000 ? `${(dist / 1000).toFixed(2)} km` : `${dist} m`;

      const cosY = Math.cos(flight.yaw);
      const sinY = Math.sin(flight.yaw);
      const localX = dx * cosY - dz * sinY;
      const localZ = dx * sinY + dz * cosY;
      const deg = Math.atan2(localX, -localZ) * (180 / Math.PI);
      compassArrow.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    }

    if (warnTimer > 0) warnTimer = Math.max(0, warnTimer - dt);
    let warnMsg = '';
    if (!flight.onGround && ias < stallKmh) {
      warnMsg = `실속 경고! (${ias} < ${stallKmh} km/h) - E/SPACE 가속`;
    } else if (Math.abs(flight.pos.x) > WORLD_LIMIT - 160 || Math.abs(flight.pos.z) > WORLD_LIMIT - 160) {
      warnMsg = '작전 구역 외곽 - 도시 안쪽으로 선회하세요';
    } else if (warnTimer > 0) {
      warnMsg = customWarnText;
    }

    if (warnMsg) {
      flightWarning.textContent = warnMsg;
      flightWarning.classList.remove('hidden');
    } else {
      flightWarning.classList.add('hidden');
    }

    drawRadar();
  }

  // --- 입력 처리 ---
  const keys = { up: false, down: false, left: false, right: false, thrUp: false, thrDown: false, ab: false, brake: false, fire: false };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') { e.preventDefault(); keys.up = true; }
    else if (e.code === 'KeyS' || e.code === 'ArrowDown') { e.preventDefault(); keys.down = true; }
    else if (e.code === 'KeyA' || e.code === 'ArrowLeft') { e.preventDefault(); keys.left = true; }
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') { e.preventDefault(); keys.right = true; }
    else if (e.code === 'KeyE' || e.code === 'Equal') keys.thrUp = true;
    else if (e.code === 'KeyQ' || e.code === 'Minus') keys.thrDown = true;
    else if (e.code === 'KeyB') keys.brake = true;
    else if (e.code === 'KeyJ' || e.code === 'Enter') keys.fire = true;
    else if (e.code === 'KeyM' && gameState === STATE.FLYING) firePlayerMissile();
    else if ((e.code === 'KeyX' || e.code === 'KeyV') && gameState === STATE.FLYING) deployFlares();
    else if (e.code === 'Space') {
      e.preventDefault();
      if (gameState === STATE.MENU || gameState === STATE.GAMEOVER) startFlight();
      else keys.ab = true;
    } else if (e.code === 'KeyG' && gameState === STATE.FLYING) toggleGear();
    else if (e.code === 'KeyF' && gameState === STATE.FLYING) toggleFlaps();
    else if (e.code === 'KeyT' && gameState === STATE.FLYING) cycleNavTarget();
    else if (e.code === 'KeyC') cycleCameraMode();
    else if (e.code === 'KeyP') togglePause();
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = false;
    else if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = false;
    else if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
    else if (e.code === 'KeyE' || e.code === 'Equal') keys.thrUp = false;
    else if (e.code === 'KeyQ' || e.code === 'Minus') keys.thrDown = false;
    else if (e.code === 'KeyB') keys.brake = false;
    else if (e.code === 'KeyJ' || e.code === 'Enter') keys.fire = false;
    else if (e.code === 'Space') keys.ab = false;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (gameState !== STATE.FLYING) return;
    if (e.button === 0) keys.fire = true;
    else if (e.button === 2) firePlayerMissile();
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) keys.fire = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function cycleNavTarget() {
    const order = ['enemy', 'north', 'south'];
    navTargetMode = order[(order.indexOf(navTargetMode) + 1) % order.length];
    const labels = { enemy: '표적: 적기 추적 (T)', north: '표적: 북부 기지 (T)', south: '표적: 남부 기지 (T)' };
    btnTargetMode.textContent = labels[navTargetMode];
  }

  function cycleCameraMode() {
    cameraMode = (cameraMode + 1) % 3;
    const labels = ['3인칭', '조종석', '원거리'];
    btnCam.textContent = `시점: ${labels[cameraMode]} (C)`;
    aircraftGroup.visible = cameraMode !== 1;
    if (crosshairEl) crosshairEl.style.opacity = cameraMode === 1 ? '0.95' : '0.55';
  }

  function togglePause() {
    if (gameState === STATE.FLYING) {
      gameState = STATE.PAUSED;
      pauseModal.classList.remove('hidden');
    } else if (gameState === STATE.PAUSED) {
      gameState = STATE.FLYING;
      pauseModal.classList.add('hidden');
    }
  }

  document.querySelectorAll('#planeOptions .opt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (window.cityAudio) window.cityAudio.playClick();
      selectedPlane = btn.getAttribute('data-plane');
      document.querySelectorAll('#planeOptions .opt-btn').forEach(b => b.classList.toggle('active', b === btn));
      updateSpecCard();
      buildAircraft(selectedPlane);
    });
  });

  document.querySelectorAll('#timeOptions .opt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (window.cityAudio) window.cityAudio.playClick();
      selectedTime = btn.getAttribute('data-time');
      document.querySelectorAll('#timeOptions .opt-btn').forEach(b => b.classList.toggle('active', b === btn));
      applyTimeTheme(selectedTime);
    });
  });

  document.getElementById('btnStart').addEventListener('click', startFlight);
  document.getElementById('btnRetry').addEventListener('click', startFlight);
  document.getElementById('btnHome').addEventListener('click', () => {
    gameState = STATE.MENU;
    gameOverModal.classList.add('hidden');
    startModal.classList.remove('hidden');
  });
  document.getElementById('btnContinueFlight').addEventListener('click', () => {
    landingModal.classList.add('hidden');
    const curRwy = getRunwayUnderPlane(flight.pos.x, flight.pos.z) || AIRPORTS.north;
    placeOnRunway(curRwy, false);
    flight.hasTakenOff = false;
    gameState = STATE.FLYING;
  });
  document.getElementById('btnEndToMenu').addEventListener('click', () => {
    landingModal.classList.add('hidden');
    hudLayer.classList.add('hidden');
    btnTargetMode.classList.add('hidden');
    btnGear.classList.add('hidden');
    btnFlaps.classList.add('hidden');
    btnFlare.classList.add('hidden');
    btnPause.classList.add('hidden');
    gameState = STATE.MENU;
    startModal.classList.remove('hidden');
  });
  document.getElementById('btnResume').addEventListener('click', togglePause);
  document.getElementById('btnRestartFromPause').addEventListener('click', () => {
    gameState = STATE.MENU;
    pauseModal.classList.add('hidden');
    hudLayer.classList.add('hidden');
    btnTargetMode.classList.add('hidden');
    btnGear.classList.add('hidden');
    btnFlaps.classList.add('hidden');
    btnFlare.classList.add('hidden');
    btnPause.classList.add('hidden');
    startModal.classList.remove('hidden');
  });

  btnTargetMode.addEventListener('click', () => { if (window.cityAudio) window.cityAudio.playClick(); cycleNavTarget(); });
  btnGear.addEventListener('click', toggleGear);
  btnFlaps.addEventListener('click', toggleFlaps);
  btnFlare.addEventListener('click', deployFlares);
  btnCam.addEventListener('click', () => { if (window.cityAudio) window.cityAudio.playClick(); cycleCameraMode(); });
  btnTime.addEventListener('click', () => {
    if (window.cityAudio) window.cityAudio.playClick();
    const order = ['day', 'sunset', 'night'];
    selectedTime = order[(order.indexOf(selectedTime) + 1) % order.length];
    document.querySelectorAll('#timeOptions .opt-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-time') === selectedTime));
    applyTimeTheme(selectedTime);
  });
  btnInvert.addEventListener('click', () => {
    invertPitch = !invertPitch;
    btnInvert.textContent = `상하반전: ${invertPitch ? '켬' : '끔'}`;
    btnInvert.classList.toggle('active', invertPitch);
  });
  if (window.cityAudio && window.cityAudio.muted) btnSound.textContent = '소리: 꺼짐';
  btnSound.addEventListener('click', () => {
    if (!window.cityAudio) return;
    const muted = window.cityAudio.toggleMute();
    btnSound.textContent = `소리: ${muted ? '꺼짐' : '켜짐'}`;
  });
  btnPause.addEventListener('click', togglePause);

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });

  // --- 비행 물리 업데이트 ---
  let trailAcc = 0;
  let boostAudioAcc = 0;
  let clockTime = 0;

  function updateFlight(dt) {
    const spec = AIRCRAFT_SPECS[selectedPlane];
    flight.elapsed += dt;
    if (flight.invuln > 0) flight.invuln = Math.max(0, flight.invuln - dt);

    if (keys.thrUp) flight.throttle = Math.min(1, flight.throttle + 0.55 * dt);
    if (keys.thrDown) flight.throttle = Math.max(0, flight.throttle - 0.55 * dt);
    if (keys.ab) {
      flight.throttle = 1;
      flight.afterburner = spec.hasAfterburner;
    } else {
      flight.afterburner = false;
    }

    flight.braking = keys.brake;

    let pitchInput = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    if (invertPitch) pitchInput = -pitchInput;
    const bankInput = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);

    const effStall = spec.stallSpeed * (flight.flaps ? 0.78 : 1.0);
    const effVr = spec.vrSpeed * (flight.flaps ? 0.88 : 1.0);

    let dragFactor = 1.0;
    if (flight.gearDown) dragFactor *= 0.87;
    if (flight.flaps) dragFactor *= 0.84;
    if (flight.braking && !flight.onGround) dragFactor *= 0.65;

    const topSpeedNow = (flight.afterburner ? spec.maxSpeed : spec.cruiseSpeed * (0.45 + 0.75 * flight.throttle)) * dragFactor;
    const targetSpeed = flight.throttle > 0 ? topSpeedNow : (flight.onGround ? 0 : spec.stallSpeed * 0.75);

    if (flight.onGround) {
      flight.roll += (0 - flight.roll) * Math.min(1, 10 * dt);
      flight.yaw += bankInput * 0.7 * Math.min(1, flight.speed / 25) * dt;

      if (flight.braking) {
        flight.speed = Math.max(0, flight.speed - spec.accel * 1.45 * dt);
      } else if (flight.throttle > 0.05) {
        const thrust = spec.accel * (flight.afterburner ? 1.55 : flight.throttle);
        flight.speed = Math.min(spec.maxSpeed, flight.speed + thrust * dt);
      } else {
        flight.speed = Math.max(0, flight.speed - 9.5 * dt);
      }

      if (flight.speed >= effVr && pitchInput > 0) {
        flight.pitch = Math.min(0.28, flight.pitch + spec.pitchRate * 0.6 * dt);
      } else {
        flight.pitch = Math.max(0, flight.pitch - 0.8 * dt);
      }

      aircraftGroup.rotation.set(flight.pitch, flight.yaw, flight.roll);
      const forward = new THREE.Vector3(0, 0, -1).applyEuler(aircraftGroup.rotation);
      flight.pos.x += forward.x * flight.speed * dt;
      flight.pos.z += forward.z * flight.speed * dt;
      flight.pos.y = spec.gearHeight;
      flight.vs = 0;

      const onRwy = getRunwayUnderPlane(flight.pos.x, flight.pos.z);
      if (!onRwy) {
        if (Math.abs(flight.pos.x - getRiverCenterX(flight.pos.z)) < RIVER_HALF_W) {
          finishFlight('활주로를 벗어나 강에 추락했습니다');
          return;
        }
        flight.speed = Math.max(0, flight.speed - 12 * dt);
      }

      if (flight.speed >= effVr && flight.pitch > 0.11) {
        flight.onGround = false;
        flight.hasTakenOff = true;
        flight.pos.y = spec.gearHeight + 0.6;
        if (window.cityAudio) window.cityAudio.playTakeoff();
      }

      if (flight.hasTakenOff && onRwy && flight.speed < 7.5 && flight.elapsed > 8) {
        completeLanding(onRwy);
        return;
      }
    } else {
      if (Math.abs(pitchInput) > 0) flight.pitch += pitchInput * spec.pitchRate * dt;
      else flight.pitch += (0 - flight.pitch) * Math.min(1, 0.9 * dt);
      flight.pitch = Math.max(-0.82, Math.min(0.82, flight.pitch));

      const targetRoll = bankInput * 0.82;
      flight.roll += (targetRoll - flight.roll) * Math.min(1, spec.rollInertia * dt);
      flight.yaw += flight.roll * spec.turnRate * dt;

      const gravAccel = -Math.sin(flight.pitch) * 28;
      flight.speed += ((targetSpeed - flight.speed) * 0.9 + gravAccel) * dt;
      flight.speed = Math.max(16, Math.min(spec.maxSpeed, flight.speed));

      if (flight.afterburner) {
        boostAudioAcc += dt;
        if (boostAudioAcc > 0.11) {
          boostAudioAcc = 0;
          if (window.cityAudio) window.cityAudio.playBoostTick();
        }
      }

      aircraftGroup.rotation.set(flight.pitch, flight.yaw, flight.roll);
      const forward = new THREE.Vector3(0, 0, -1).applyEuler(aircraftGroup.rotation);
      const prevY = flight.pos.y;
      flight.pos.addScaledVector(forward, flight.speed * dt);

      if (flight.speed < effStall) {
        const deficit = (effStall - flight.speed) / effStall;
        flight.pos.y -= (14 * deficit + 3) * dt;
        flight.pitch = Math.max(-0.45, flight.pitch - 0.35 * deficit * dt);
      } else if (flight.flaps) {
        flight.pos.y += 2.2 * dt;
      }

      flight.vs = (flight.pos.y - prevY) / dt;
      if (flight.pos.y > 680) {
        flight.pos.y = 680;
        flight.pitch = Math.min(0, flight.pitch);
      }

      const terrH = getTerrainHeight(flight.pos.x, flight.pos.z);
      if (flight.pos.y <= terrH + spec.gearHeight) {
        const rwy = getRunwayUnderPlane(flight.pos.x, flight.pos.z);
        flight.lastTouchVS = flight.vs;

        if (!rwy) {
          if (Math.abs(flight.pos.x - getRiverCenterX(flight.pos.z)) < RIVER_HALF_W) {
            finishFlight('강 수면에 추락했습니다');
            return;
          }
          if (terrH > 15 || Math.abs(flight.vs) > spec.safeTouchVS * 1.35 || !flight.gearDown) {
            finishFlight(terrH > 15 ? '산악 지형과 충돌했습니다' : '활주로가 아닌 지면에 추락했습니다');
            return;
          }
          flight.pos.y = terrH + spec.gearHeight + 1.5;
          flight.pitch = 0.18;
          takeDamage('활주로 밖 지면에 스쳤습니다');
        } else {
          if (!flight.gearDown) {
            finishFlight('랜딩기어(G)를 내리지 않아 동체 착륙으로 파손되었습니다');
            return;
          }
          if (Math.abs(flight.roll) > 0.36 || flight.pitch < -0.26 || flight.vs < -spec.safeTouchVS * 1.8) {
            finishFlight('강하율 또는 자세가 불안정하여 경착륙 파손되었습니다');
            return;
          }
          flight.pos.y = spec.gearHeight;
          flight.pitch = 0.02;
          flight.roll = 0;
          flight.onGround = true;
          if (window.cityAudio) window.cityAudio.playTouchdown();
        }
      }

      if (Math.abs(flight.pos.x) > WORLD_LIMIT + 180 || Math.abs(flight.pos.z) > WORLD_LIMIT + 180) {
        flight.pos.x = Math.max(-WORLD_LIMIT - 170, Math.min(WORLD_LIMIT + 170, flight.pos.x));
        flight.pos.z = Math.max(-WORLD_LIMIT - 170, Math.min(WORLD_LIMIT + 170, flight.pos.z));
        flight.yaw += 1.6 * dt;
      }

      if (flight.invuln <= 0) {
        const px = flight.pos.x;
        const py = flight.pos.y;
        const pz = flight.pos.z;
        const pad = spec.hitPad;
        const nearby = queryNearbyColliders(px, pz, 1);
        for (let i = 0; i < nearby.length; i++) {
          const b = nearby[i];
          if (px > b.minX - pad && px < b.maxX + pad && pz > b.minZ - pad && pz < b.maxZ + pad && py > b.minY - 2 && py < b.maxY + 2.5) {
            if (py > b.maxY - 6) {
              flight.pos.y = b.maxY + 6;
              flight.pitch = 0.25;
            } else {
              flight.pos.addScaledVector(forward, -22);
              flight.pos.y += 12;
              flight.yaw += 0.6;
            }
            takeDamage('고층 빌딩·시설물과 충돌했습니다');
            break;
          }
        }
      }
    }

    // 전투 업데이트
    updateCombat(dt);

    // 기체 & 그림자 비주얼
    aircraftGroup.position.copy(flight.pos);
    aircraftGroup.visible = cameraMode !== 1 && (flight.invuln <= 0 || Math.floor(flight.invuln * 16) % 2 === 0);

    const gHeight = getTerrainHeight(flight.pos.x, flight.pos.z);
    const agl = Math.max(0, flight.pos.y - gHeight);
    if (agl < 180) {
      groundShadow.visible = true;
      groundShadow.position.set(flight.pos.x, gHeight + 0.7, flight.pos.z);
      groundShadow.scale.setScalar(1 + agl * 0.015);
      groundShadow.material.opacity = Math.max(0.05, 0.36 * (1 - agl / 180));
    } else {
      groundShadow.visible = false;
    }

    if (flameMesh) {
      flameMesh.visible = flight.afterburner && flight.speed > 5;
      if (flameMesh.visible) flameMesh.scale.set(1, 1, 0.8 + Math.random() * 0.6);
    }

    if (!flight.onGround && flight.speed > 20) {
      trailAcc += dt;
      if (trailAcc > (flight.afterburner ? 0.02 : 0.07)) {
        trailAcc = 0;
        const tailPos = new THREE.Vector3(0, 0, 3.8).applyEuler(aircraftGroup.rotation).add(flight.pos);
        spawnTrailParticle(tailPos, flight.afterburner);
      }
    }

    const targetFov = flight.afterburner ? 74 : 62;
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, 6 * dt);
      camera.updateProjectionMatrix();
    }

    if (cameraMode === 1) {
      const eyePos = new THREE.Vector3(0, 1.15, -2.4).applyEuler(aircraftGroup.rotation).add(flight.pos);
      const lookPos = new THREE.Vector3(0, 0.7, -55).applyEuler(aircraftGroup.rotation).add(flight.pos);
      camera.position.copy(eyePos);
      camera.lookAt(lookPos);
    } else {
      const distBack = cameraMode === 2 ? 36 : 22;
      const heightUp = cameraMode === 2 ? 11 : 6.4;
      const camOffset = new THREE.Vector3(0, heightUp, distBack).applyAxisAngle(new THREE.Vector3(0, 1, 0), flight.yaw);
      const desiredCam = flight.pos.clone().add(camOffset);
      desiredCam.y = Math.max(gHeight + 3.5, desiredCam.y);
      camera.position.lerp(desiredCam, Math.min(1, 8.5 * dt));

      const lookAhead = new THREE.Vector3(0, 1.5, -28).applyEuler(aircraftGroup.rotation).add(flight.pos);
      camera.lookAt(lookAhead);
    }

    updatePapiLights();
    updateHUD(dt);
  }

  function takeDamage(reason) {
    if (flight.invuln > 0) return;
    flight.hp--;
    flight.invuln = 1.4;
    updateHpUI();
    if (flight.hp <= 0) {
      spawnExplosion(flight.pos, 24);
      finishFlight(reason);
    } else if (window.cityAudio) {
      window.cityAudio.playScrape();
    }
  }

  // --- 메인 루프 ---
  let prevTs = 0;
  function animate(ts) {
    requestAnimationFrame(animate);
    if (!prevTs) prevTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - prevTs) / 1000));
    prevTs = ts;
    clockTime += dt;

    const beaconOn = Math.floor(clockTime * 2) % 2 === 0;
    for (let i = 0; i < beaconMeshes.length; i++) beaconMeshes[i].visible = beaconOn;

    const strobeStep = Math.floor(clockTime * 10) % 8;
    for (let i = 0; i < approachStrobes.length; i++) approachStrobes[i].mesh.visible = approachStrobes[i].order === strobeStep;

    for (let i = 0; i < towerRadars.length; i++) towerRadars[i].rotation.y += 1.4 * dt;
    if (waterTex) waterTex.offset.y -= 0.08 * dt;

    for (let i = 0; i < riverBoats.length; i++) {
      const rb = riverBoats[i];
      rb.z += rb.dir * rb.speed * dt;
      if (rb.z > 3000) rb.z = -3000;
      if (rb.z < -3000) rb.z = 3000;
      rb.mesh.position.set(getRiverCenterX(rb.z) + rb.laneOffset, 0.5, rb.z);
    }

    for (let i = 0; i < roadCars.length; i++) {
      const rc = roadCars[i];
      rc.mesh.position.x += rc.dir * rc.speed * dt;
      if (rc.mesh.position.x > WORLD_LIMIT) rc.mesh.position.x = -WORLD_LIMIT;
      if (rc.mesh.position.x < -WORLD_LIMIT) rc.mesh.position.x = WORLD_LIMIT;
    }

    for (let i = 0; i < cloudMeshes.length; i++) {
      cloudMeshes[i].position.x += 2.5 * dt;
      if (cloudMeshes[i].position.x > 3400) cloudMeshes[i].position.x = -3400;
    }

    if (gameState === STATE.MENU) {
      const orbitAngle = clockTime * 0.1;
      camera.position.set(
        AIRPORTS.south.x + Math.cos(orbitAngle) * 260,
        130,
        AIRPORTS.south.z + Math.sin(orbitAngle) * 260
      );
      camera.lookAt(AIRPORTS.south.x, 18, AIRPORTS.south.z - 120);
      aircraftGroup.visible = true;
      groundShadow.visible = false;
    } else if (gameState === STATE.FLYING) {
      updateFlight(dt);
      updateEffects(dt);
    } else if (gameState === STATE.LANDED || gameState === STATE.GAMEOVER) {
      updateEffects(dt);
    }

    renderer.render(scene, camera);
  }

  placeOnRunway(AIRPORTS.south, true);
  requestAnimationFrame(animate);
})();
