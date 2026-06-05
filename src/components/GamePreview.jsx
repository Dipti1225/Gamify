import React, { Suspense, useRef, useState, useEffect, useMemo, useCallback } from 'react';
import { Canvas, useFrame }  from '@react-three/fiber';
import { OrbitControls, Sky, Stars, KeyboardControls, Sparkles, Environment, Cloud } from '@react-three/drei';
import { XR, createXRStore } from '@react-three/xr';
import { Physics, RigidBody }  from '@react-three/rapier';
import * as THREE from 'three';
import { BioTree, PrimitiveBox, CombatDrone, CrystalGem, AnimatedProjectile } from './EngineEntities';
import { PlayerController } from './PlayerController';
import { GlobalAudio } from '../utils/AudioEngine';
import { SubwayRunner } from './SubwayRunner';

const xrStore = createXRStore({ emulate: false, hand: true, controller: true });

const keyboardMap = [
  { name: 'forward',  keys: ['ArrowUp',   'KeyW'] },
  { name: 'backward', keys: ['ArrowDown', 'KeyS'] },
  { name: 'left',     keys: ['ArrowLeft', 'KeyA'] },
  { name: 'right',    keys: ['ArrowRight','KeyD'] },
  { name: 'jump',     keys: ['Space'] },
];

// ──────────────────────────────────────────────────────────────────────────
//  Per-environment config
// ──────────────────────────────────────────────────────────────────────────
const ENV_CONFIG = {
  forest:    { eibl: 'forest',    sunPos: [8, 25, 5],    sunIntensity: 1.6, sunColor: '#fffde0', ambColor: '#d4f0c0', sparkColor: '#80ff40', hasSky: true,  hasStars: false, fogFar: 80  },
  night:     { eibl: 'night',     sunPos: [0, 5, -20],   sunIntensity: 0.3, sunColor: '#4060aa', ambColor: '#080820', sparkColor: '#8899ff', hasSky: false, hasStars: true,  fogFar: 55  },
  city:      { eibl: 'night',     sunPos: [5, 20,-10],   sunIntensity: 0.8, sunColor: '#a0a8ff', ambColor: '#1a2050', sparkColor: '#ffaa44', hasSky: false, hasStars: false, fogFar: 90  },
  cyberpunk: { eibl: 'night',     sunPos: [0, 10,-15],   sunIntensity: 0.5, sunColor: '#8050ff', ambColor: '#050525', sparkColor: '#00f0ff', hasSky: false, hasStars: true,  fogFar: 70  },
  desert:    { eibl: 'sunset',    sunPos: [10, 28, 0],   sunIntensity: 2.2, sunColor: '#fff0c0', ambColor: '#c06020', sparkColor: '#ffcc44', hasSky: true,  hasStars: false, fogFar: 110 },
  ocean:     { eibl: 'dawn',      sunPos: [10, 18, 5],   sunIntensity: 1.3, sunColor: '#a0d0ff', ambColor: '#004060', sparkColor: '#00ffcc', hasSky: true,  hasStars: false, fogFar: 65  },
  space:     { eibl: 'night',     sunPos: [10, 10,-10],  sunIntensity: 0.4, sunColor: '#4060ff', ambColor: '#000015', sparkColor: '#8888ff', hasSky: false, hasStars: true,  fogFar: 200 },
  volcanic:  { eibl: 'sunset',    sunPos: [0, 15, 5],    sunIntensity: 1.8, sunColor: '#ff4000', ambColor: '#400000', sparkColor: '#ff6600', hasSky: false, hasStars: false, fogFar: 50  },
  snow:      { eibl: 'dawn',      sunPos: [5, 20, 5],    sunIntensity: 1.4, sunColor: '#e0f0ff', ambColor: '#8090a0', sparkColor: '#ccffff', hasSky: true,  hasStars: false, fogFar: 55  },
  cave:      { eibl: 'night',     sunPos: [0, 8, 0],     sunIntensity: 0.3, sunColor: '#ff8040', ambColor: '#0a0505', sparkColor: '#ff6633', hasSky: false, hasStars: false, fogFar: 38  },
  castle:    { eibl: 'night',     sunPos: [5, 20, 0],    sunIntensity: 1.0, sunColor: '#c0c8d0', ambColor: '#1a202a', sparkColor: '#aabbff', hasSky: true,  hasStars: true,  fogFar: 70  },
  swamp:     { eibl: 'forest',    sunPos: [2, 15, 5],    sunIntensity: 0.6, sunColor: '#a0c080', ambColor: '#0c1a0c', sparkColor: '#88ff44', hasSky: false, hasStars: false, fogFar: 40  },
  ruins:     { eibl: 'sunset',    sunPos: [8, 22, 0],    sunIntensity: 1.5, sunColor: '#ffcc80', ambColor: '#583010', sparkColor: '#ffcc44', hasSky: true,  hasStars: false, fogFar: 85  },
  sky:       { eibl: 'dawn',      sunPos: [10, 30, 5],   sunIntensity: 1.8, sunColor: '#ffffff', ambColor: '#4080c0', sparkColor: '#ffffff', hasSky: true,  hasStars: false, fogFar: 120 },
  arena:     { eibl: 'night',     sunPos: [5, 20, 5],    sunIntensity: 1.0, sunColor: '#7040ff', ambColor: '#0a0020', sparkColor: '#00f0ff', hasSky: false, hasStars: true,  fogFar: 80  },
};

const TERRAIN_MAT = {
  grass:   { color: '#2a5018', roughness: 0.96, metalness: 0 },
  asphalt: { color: '#1c1c1e', roughness: 0.72, metalness: 0.05 },
  sand:    { color: '#b89040', roughness: 1.00, metalness: 0 },
  stone:   { color: '#3e3830', roughness: 0.92, metalness: 0 },
  snow:    { color: '#dceaf0', roughness: 0.40, metalness: 0 },
  dirt:    { color: '#5a3a18', roughness: 1.00, metalness: 0 },
  grid:    { color: '#0d0d18', roughness: 0.95, metalness: 0.06 },
  lava:    { color: '#1a0000', roughness: 0.55, metalness: 0.2, emissive: '#440800', emissiveIntensity: 1.2 },
  cloud:   { color: '#aacce0', roughness: 0.30, metalness: 0 },
};

// ──────────────────────────────────────────────────────────────────────────
//  ATMOSPHERE — sky + IBL + lighting + particles
// ──────────────────────────────────────────────────────────────────────────
const Atmosphere = ({ gameTheme, score }) => {
  const bgRef  = useRef(new THREE.Color(gameTheme.sky));
  const cfg    = ENV_CONFIG[gameTheme.environment] || ENV_CONFIG.arena;

  useFrame((state) => {
    const tension = Math.min(score / 3000, 1);
    const target  = new THREE.Color(gameTheme.sky).lerp(new THREE.Color('#ff0066'), tension * 0.25);
    bgRef.current.lerp(target, 0.04);
    state.scene.background = bgRef.current;
    if (state.scene.fog) state.scene.fog.color.copy(bgRef.current);
  });

  return (
    <>
      {/* Fog */}
      <fog attach="fog" args={[gameTheme.sky, 22, cfg.fogFar]} />

      {/* IBL — transforms material quality */}
      <Environment preset={cfg.eibl} />

      {/* Ambient */}
      <ambientLight color={cfg.ambColor} intensity={0.7} />

      {/* Sun / directional */}
      <directionalLight
        color={cfg.sunColor}
        position={cfg.sunPos}
        intensity={cfg.sunIntensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={120}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
      />

      {/* Sky dome */}
      {cfg.hasSky && (
        <Sky
          sunPosition={cfg.sunPos}
          turbidity={gameTheme.environment === 'desert' ? 14 : gameTheme.environment === 'ocean' ? 6 : 3}
          rayleigh={gameTheme.environment === 'forest' ? 2.5 : 1.2}
          mieCoefficient={0.005}
          mieDirectionalG={0.82}
        />
      )}

      {/* Stars */}
      {cfg.hasStars && (
        <Stars radius={160} depth={60} count={5000} factor={6} saturation={0} fade speed={0.5} />
      )}

      {/* Volcanic lava glow */}
      {gameTheme.environment === 'volcanic' && (
        <>
          <pointLight position={[0, 0, -10]} color="#ff4400" intensity={6} distance={30} decay={2} />
          <pointLight position={[8, 0, 5]}  color="#ff2200" intensity={4} distance={20} decay={2} />
        </>
      )}

      {/* Cave torch effect */}
      {gameTheme.environment === 'cave' && (
        <>
          <pointLight position={[3, 3, 3]}   color="#ff8040" intensity={5} distance={18} decay={2} />
          <pointLight position={[-5, 2, -8]} color="#ff6020" intensity={4} distance={14} decay={2} />
        </>
      )}

      {/* City neon lights */}
      {(gameTheme.environment === 'city' || gameTheme.environment === 'cyberpunk') && (
        <>
          <pointLight position={[10, 4, -15]}  color="#ff0088" intensity={4} distance={20} decay={2} />
          <pointLight position={[-8, 4, -12]}  color="#0088ff" intensity={4} distance={20} decay={2} />
          <pointLight position={[0,  4, -20]}  color="#00ffcc" intensity={3} distance={18} decay={2} />
        </>
      )}

      {/* Ambient particles */}
      <Sparkles
        count={gameTheme.environment === 'space' ? 300 : 150}
        scale={28}
        size={gameTheme.environment === 'space' ? 7 : 3}
        speed={0.28}
        opacity={0.45}
        color={cfg.sparkColor}
      />
    </>
  );
};

// ──────────────────────────────────────────────────────────────────────────
//  TERRAIN — physics + visual ground with appropriate material
// ──────────────────────────────────────────────────────────────────────────
const Terrain = ({ gameTheme }) => {
  const mat = TERRAIN_MAT[gameTheme.terrainType] || TERRAIN_MAT.grid;
  const showGrid = gameTheme.terrainType === 'grid' || gameTheme.environment === 'arena';

  return (
    <>
      {/* Physics body (invisible) */}
      <RigidBody type="fixed" colliders="cuboid" friction={2}>
        <mesh position={[0, -0.5, 0]} visible={false}>
          <boxGeometry args={[200, 1, 200]} />
        </mesh>
      </RigidBody>

      {/* Visual plane */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial
          color={mat.color}
          roughness={mat.roughness}
          metalness={mat.metalness || 0}
          emissive={mat.emissive || '#000000'}
          emissiveIntensity={mat.emissiveIntensity || 0}
        />
      </mesh>

      {/* Grid overlay for sci-fi / arena settings */}
      {showGrid && (
        <gridHelper args={[200, 44, '#1a1a4a', '#0a0a28']} position={[0, 0.015, 0]} />
      )}
    </>
  );
};

// ──────────────────────────────────────────────────────────────────────────
//  BACKGROUND DECORATION — non-physics distant atmosphere
// ──────────────────────────────────────────────────────────────────────────
const BackgroundDecor = ({ gameTheme }) => {
  const items = useMemo(() => {
    const env  = gameTheme.environment;
    const list = [];

    // ── Forest background trees ─────────────────────────
    if (['forest', 'night', 'swamp', 'castle', 'ruins'].includes(env)) {
      for (let i = 0; i < 28; i++) {
        const x  = (Math.random() - 0.5) * 130;
        const z  = -40 - Math.random() * 60;
        const s  = 0.55 + Math.random() * 0.95;
        const c  = env === 'night'  ? '#0d3008' :
                   env === 'swamp'  ? '#1a3a0a' :
                   env === 'castle' ? '#152a10' : '#1a5c0f';
        list.push({ kind: 'tree', x, z, s, col: c, key: `bt${i}` });
      }
    }

    // ── City / Cyberpunk backdrop buildings ─────────────
    if (['city', 'cyberpunk'].includes(env)) {
      for (let i = 0; i < 18; i++) {
        const x  = (Math.random() - 0.5) * 100;
        const z  = -50 - Math.random() * 40;
        const h  = 6 + Math.random() * 18;
        const w  = 3 + Math.random() * 4;
        const em = env === 'cyberpunk' ? 0.4 : 0.15;
        const col = ['#0e1020', '#141428', '#0a1430'][Math.floor(Math.random() * 3)];
        list.push({ kind: 'building', x, z, h, w, em, col, key: `bb${i}` });
      }
    }

    // ── Desert dunes ────────────────────────────────────
    if (env === 'desert') {
      for (let i = 0; i < 12; i++) {
        const x = (Math.random() - 0.5) * 120;
        const z = -45 - Math.random() * 40;
        const r = 6 + Math.random() * 9;
        list.push({ kind: 'dune', x, z, r, key: `dd${i}` });
      }
    }

    // ── Space asteroids ──────────────────────────────────
    if (env === 'space') {
      for (let i = 0; i < 14; i++) {
        const x = (Math.random() - 0.5) * 80;
        const y = 4 + Math.random() * 22;
        const z = -25 - Math.random() * 50;
        const r = 0.6 + Math.random() * 2.0;
        list.push({ kind: 'asteroid', x, y, z, r, key: `as${i}` });
      }
    }

    // ── Volcanic lava rocks ─────────────────────────────
    if (env === 'volcanic') {
      for (let i = 0; i < 10; i++) {
        const x = (Math.random() - 0.5) * 80;
        const z = -30 - Math.random() * 40;
        const r = 2 + Math.random() * 4;
        list.push({ kind: 'rock', x, z, r, col: '#2a0800', key: `lr${i}` });
      }
    }

    // ── Snow boulders ────────────────────────────────────
    if (env === 'snow') {
      for (let i = 0; i < 10; i++) {
        const x = (Math.random() - 0.5) * 80;
        const z = -30 - Math.random() * 40;
        const r = 1.5 + Math.random() * 3;
        list.push({ kind: 'rock', x, z, r, col: '#d0e4f0', key: `sb${i}` });
      }
    }

    // ── Cave stalactites ─────────────────────────────────
    if (env === 'cave') {
      for (let i = 0; i < 14; i++) {
        const x = (Math.random() - 0.5) * 30;
        const z = -10 - Math.random() * 25;
        const h = 3 + Math.random() * 5;
        list.push({ kind: 'stalactite', x, z, h, key: `st${i}` });
      }
    }

    // ── Ocean coral/pillars ──────────────────────────────
    if (env === 'ocean') {
      for (let i = 0; i < 10; i++) {
        const x = (Math.random() - 0.5) * 60;
        const z = -25 - Math.random() * 35;
        const h = 2 + Math.random() * 5;
        list.push({ kind: 'coral', x, z, h, key: `cr${i}` });
      }
    }

    return list;
  }, [gameTheme.environment]);

  return (
    <>
      {items.map(item => {
        if (item.kind === 'tree') return (
          <group key={item.key} position={[item.x, 0, item.z]} scale={[item.s, item.s, item.s]}>
            <mesh castShadow position={[0, 1.5, 0]}>
              <cylinderGeometry args={[0.14, 0.24, 3.0, 8]} />
              <meshStandardMaterial color="#5c3a1e" roughness={1} />
            </mesh>
            <mesh castShadow position={[0.1, 3.2, 0]}>
              <sphereGeometry args={[1.3, 8, 8]} />
              <meshStandardMaterial color={item.col} roughness={0.9} />
            </mesh>
            <mesh castShadow position={[-0.1, 4.3, 0.1]}>
              <sphereGeometry args={[0.9, 8, 8]} />
              <meshStandardMaterial color={item.col} roughness={0.9} />
            </mesh>
          </group>
        );

        if (item.kind === 'building') return (
          <mesh key={item.key} position={[item.x, item.h / 2 - 1, item.z]} castShadow>
            <boxGeometry args={[item.w, item.h, item.w]} />
            <meshStandardMaterial color={item.col} emissive={item.col}
              emissiveIntensity={item.em} roughness={0.8} />
          </mesh>
        );

        if (item.kind === 'dune') return (
          <mesh key={item.key} position={[item.x, item.r * 0.25 - 1, item.z]} castShadow>
            <sphereGeometry args={[item.r, 8, 4]} />
            <meshStandardMaterial color="#b08030" roughness={1} />
          </mesh>
        );

        if (item.kind === 'asteroid') return (
          <mesh key={item.key} position={[item.x, item.y, item.z]} castShadow>
            <dodecahedronGeometry args={[item.r, 0]} />
            <meshStandardMaterial color="#3a3a4a" roughness={0.95} metalness={0.3} />
          </mesh>
        );

        if (item.kind === 'rock') return (
          <mesh key={item.key} position={[item.x, item.r * 0.3, item.z]} castShadow>
            <dodecahedronGeometry args={[item.r, 0]} />
            <meshStandardMaterial color={item.col} roughness={0.95} />
          </mesh>
        );

        if (item.kind === 'stalactite') return (
          <mesh key={item.key} position={[item.x, 12 - item.h / 2, item.z]} castShadow>
            <coneGeometry args={[0.4, item.h, 6]} />
            <meshStandardMaterial color="#2a2020" roughness={0.9} />
          </mesh>
        );

        if (item.kind === 'coral') return (
          <group key={item.key} position={[item.x, 0, item.z]}>
            <mesh castShadow position={[0, item.h / 2, 0]}>
              <cylinderGeometry args={[0.2, 0.4, item.h, 6]} />
              <meshStandardMaterial color="#ff5522" roughness={0.8} emissive="#ff2200" emissiveIntensity={0.2} />
            </mesh>
          </group>
        );

        return null;
      })}
    </>
  );
};

// ──────────────────────────────────────────────────────────────────────────
//  GAME SCENE — physics world, entities, and player (key-remounted on new game)
// ──────────────────────────────────────────────────────────────────────────
const GameScene = ({ gameTheme, gameElements, viewMode, onVictory }) => {
  const hasPlayer      = gameElements.some(el => el.type === 'player');
  const [score,        setScore]       = useState(0);
  const [collectedIds, setCollectedIds]= useState(new Set());
  const [projectiles,  setProjectiles] = useState([]);

  const totalObjectives = useMemo(
    () => gameElements.filter(el => el.type === 'collectible' || el.type === 'enemy').length,
    [gameElements]
  );

  useEffect(() => {
    if (totalObjectives > 0 && collectedIds.size >= totalObjectives) {
      GlobalAudio.playWin();
      onVictory(score);
    }
  }, [collectedIds.size, totalObjectives]);  // eslint-disable-line

  const handleFire  = useCallback((pos, dir) => {
    GlobalAudio.playShoot();
    setProjectiles(p => [...p, { id: Date.now() + Math.random(), pos, dir }]);
  }, []);

  const handleKill  = useCallback((id) => {
    setCollectedIds(p => { const s = new Set(p); s.add(id); return s; });
    setScore(s => s + 500);
  }, []);

  const handleGrab  = useCallback((id) => {
    setCollectedIds(p => { const s = new Set(p); s.add(id); return s; });
    setScore(s => s + 100);
  }, []);

  return (
    <>
      {/* ── HUD ── */}
      <div className="modular-hud">
        <div className="hud-panel">
          <h3>Score</h3>
          <div className="hud-value">{score}</div>
        </div>
        {totalObjectives > 0 && (
          <div className="hud-panel" style={{ borderColor: 'rgba(255,0,100,0.35)' }}>
            <h3 style={{ color: '#ff0066' }}>Objectives</h3>
            <div className="hud-value" style={{ background: 'linear-gradient(135deg,#fff,#ff0066)' }}>
              {totalObjectives - collectedIds.size} / {totalObjectives}
            </div>
          </div>
        )}
      </div>

      {/* ── Status badge ── */}
      <div className="physics-badge">
        <strong>Rapier Physics  ·  {gameElements.length} Objects</strong>
        <span>{hasPlayer ? '▶ PLAY MODE' : '✏️ EDITOR'}</span>
        {hasPlayer && <span style={{ color: 'var(--accent-cyan)' }}>WASD · SPACE · Click to Shoot</span>}
      </div>

      {/* ── 3-D Canvas ── */}
      <KeyboardControls map={keyboardMap}>
        <Canvas shadows camera={{ position: [0, 5, 12], fov: 55 }}>
          <XR store={xrStore}>
            <Suspense fallback={null}>
              <Atmosphere gameTheme={gameTheme} score={score} />

              {/* Background decoration (no physics) */}
              <BackgroundDecor gameTheme={gameTheme} />

              <Physics gravity={[0, -9.81, 0]}>
                <Terrain gameTheme={gameTheme} />

                {/* ── Entities ── */}
                {gameElements.map(el => {
                  if (collectedIds.has(el.id)) return null;
                  const pos  = el.position || [0, 1, 0];
                  const args = el.args    || [1, 1, 1];

                  if (el.type === 'tree')        return <BioTree  key={el.id} position={pos} />;
                  if (el.type === 'building')    return <PrimitiveBox key={el.id} position={pos} args={args} color={el.color || '#334455'} />;
                  if (el.type === 'box')         return <PrimitiveBox key={el.id} position={pos} args={args} color={el.color || '#888'} />;
                  if (el.type === 'player')      return <PlayerController key={el.id} position={pos} viewMode={viewMode} onFire={handleFire} />;
                  if (el.type === 'enemy')       return <CombatDrone  key={el.id} position={pos} color={el.color || '#ff2244'} onKill={() => handleKill(el.id)} />;
                  if (el.type === 'collectible') return <CrystalGem  key={el.id} position={pos} color={el.color || 'gold'}   onCollect={() => handleGrab(el.id)} />;

                  return <PrimitiveBox key={el.id} position={pos} args={args} color={el.color || '#cyan'} />;
                })}

                {/* ── Projectiles ── */}
                {projectiles.map(p => (
                  <AnimatedProjectile key={p.id} position={[p.pos.x, p.pos.y, p.pos.z]} direction={p.dir} />
                ))}
              </Physics>
            </Suspense>

            {/* Editor free-cam */}
            {!hasPlayer && <OrbitControls enablePan enableZoom enableRotate maxPolarAngle={Math.PI / 2 - 0.05} />}
          </XR>
        </Canvas>
      </KeyboardControls>
    </>
  );
};

// ──────────────────────────────────────────────────────────────────────────
//  MAIN WRAPPER — manages overlay states only
// ──────────────────────────────────────────────────────────────────────────
const GamePreview = ({ isGenerating, viewMode, setViewMode, gameTheme, gameElements }) => {
  const [gameState,  setGameState]  = useState('idle');
  const [finalScore, setFinalScore] = useState(0);
  const [gameKey,    setGameKey]    = useState(0);

  useEffect(() => {
    if (gameElements.length > 0) {
      setGameKey(k => k + 1);
      setGameState('playing');
      setFinalScore(0);
    }
  }, [gameElements]);

  const handleVictory    = useCallback(s  => { setFinalScore(s); setGameState('victory'); }, []);
  const handlePlayAgain  = useCallback(() => { setGameKey(k => k + 1); setGameState('playing'); setFinalScore(0); }, []);

  return (
    <div className="game-preview-area">

      {/* ── Mode buttons ── */}
      <div className="engine-controls">
        <button className={`engine-btn ${viewMode === '3D' ? 'active' : ''}`} onClick={() => setViewMode('3D')}>3D View</button>
        <button className={`engine-btn ${viewMode === 'VR' ? 'active' : ''}`} onClick={() => { setViewMode('VR'); xrStore.enterVR(); }}>VR Mode</button>
        <button className={`engine-btn ${viewMode === 'AR' ? 'active' : ''}`} onClick={() => { setViewMode('AR'); xrStore.enterAR(); }}>AR Pass</button>
      </div>

      {/* ── Generating overlay ── */}
      {isGenerating && (
        <div className="preview-overlay">
          <div className="generating-ring" />
          <h2 style={{ color: 'var(--accent-cyan)', margin: '1rem 0 0.5rem' }}>Building Your World…</h2>
          <p style={{ color: 'var(--text-muted)' }}>Injecting AI geometry &amp; physics</p>
        </div>
      )}

      {/* ── Victory overlay ── */}
      {gameState === 'victory' && !isGenerating && (
        <div className="victory-screen" onClick={handlePlayAgain}>
          <div className="victory-title">LEVEL CLEARED</div>
          <div className="victory-subtitle">Final Score: {finalScore} Points!</div>
          <button className="victory-replay-btn">▶ Play Again</button>
        </div>
      )}

      {/* ── Idle / empty state ── */}
      {gameState === 'idle' && !isGenerating && (
        <div className="preview-overlay" style={{ pointerEvents: 'none' }}>
          <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>🎮</div>
          <h2 style={{ color: 'var(--accent-cyan)', margin: 0 }}>Describe Your World</h2>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem', textAlign: 'center', maxWidth: '360px' }}>
            Type anything — "vampire castle dungeon", "space aliens with laser guns", "peaceful ocean treasure hunt"
          </p>
        </div>
      )}

      {/* ── 3D scene (fills the whole area) ── */}
      <div style={{ position: 'absolute', inset: 0 }}>
        {/* ── Subway Runner — dedicated component ── */}
        {gameElements !== undefined && gameTheme?.gameType === 'runner' && (
          <SubwayRunner />
        )}

        {/* ── Normal physics scene ── */}
        {gameTheme?.gameType !== 'runner' && gameElements.length > 0 && (
          <GameScene
            key={gameKey}
            gameTheme={gameTheme}
            gameElements={gameElements}
            viewMode={viewMode}
            onVictory={handleVictory}
          />
        )}
      </div>
    </div>
  );
};

export default GamePreview;
