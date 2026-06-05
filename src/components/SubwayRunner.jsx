import React, { useRef, useState, useEffect, useMemo, useCallback, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import * as THREE from 'three';

// ─────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────
const LANES        = [-3, 0, 3];
const SEG_GAP      = 10;     // metres between obstacle rows
const TOTAL_SEGS   = 70;     // length of the track
const INIT_SPEED   = 16;     // m/s forward speed
const MAX_SPEED    = 40;     // m/s cap
const LANE_LERP    = 0.14;   // lane-switch smoothness

// ─────────────────────────────────────────────────
// TRACK GENERATOR — always leaves ≥1 open lane
// ─────────────────────────────────────────────────
function generateTrack() {
  const trains = [];
  const coins  = [];

  for (let seg = 3; seg < TOTAL_SEGS; seg++) {
    const z = -seg * SEG_GAP;

    // How many lanes to block: 0 (first 6 segs), else 1
    const numBlock = seg < 7 ? 0 : 1;
    const blocked  = new Set();
    while (blocked.size < numBlock) {
      blocked.add(Math.floor(Math.random() * 3));
    }

    // Trains in blocked lanes
    blocked.forEach(li => {
      trains.push({ id: `t${seg}-${li}`, laneIdx: li, x: LANES[li], z });
    });

    // Coin rows in open lanes
    LANES.forEach((lx, li) => {
      if (!blocked.has(li) && Math.random() > 0.38) {
        // scatter 3 coins spaced along Z
        [0, 1.6, 3.2].forEach((dz, ci) => {
          coins.push({ id: `c${seg}-${li}-${ci}`, x: lx, z: z + dz + 1 });
        });
      }
    });
  }

  return { trains, coins };
}

// ─────────────────────────────────────────────────
// SCENE ATMOSPHERE
// ─────────────────────────────────────────────────
const Atmosphere = () => (
  <>
    <fog attach="fog" args={['#030618', 28, 110]} />
    <Environment preset="night" />
    <ambientLight  color="#151830" intensity={0.8} />
    <directionalLight
      color="#8090ff" position={[5, 22, -10]} intensity={0.75}
      castShadow shadow-mapSize={[2048, 2048]}
      shadow-camera-far={200}
      shadow-camera-left={-35} shadow-camera-right={35}
      shadow-camera-top={35}  shadow-camera-bottom={-35}
    />
    {/* Neon side fills */}
    <pointLight position={[ 14, 6, -20]} color="#ff0088" intensity={3.5} distance={35} decay={2} />
    <pointLight position={[-14, 6, -30]} color="#0088ff" intensity={3.5} distance={35} decay={2} />
    <pointLight position={[  0, 6, -10]} color="#00f0ff" intensity={2.0} distance={20} decay={2} />
  </>
);

// ─────────────────────────────────────────────────
// TRACK & SCENERY — ground, rails, buildings, lamps
// ─────────────────────────────────────────────────
const TrackDecor = () => {
  const trackLen = TOTAL_SEGS * SEG_GAP;
  const midZ     = -(TOTAL_SEGS * SEG_GAP) / 2;

  const buildings = useMemo(() => {
    const list = [];
    for (let i = 0; i < TOTAL_SEGS * 5; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const xOff = 9 + Math.random() * 12;
      const h    = 6 + Math.random() * 22;
      const w    = 3 + Math.random() * 4;
      const z    = -(i * (trackLen / (TOTAL_SEGS * 5)));
      const cols = ['#0a0d1e', '#0e1226', '#0c1030', '#081028'];
      const c    = cols[Math.floor(Math.random() * cols.length)];
      const em   = 0.1 + Math.random() * 0.35;
      // Some windows lit up
      const winColor = Math.random() > 0.5 ? '#ffcc44' : '#4488ff';
      list.push({ x: side * xOff, z, h, w, c, em, winColor, key: `bld${i}` });
    }
    return list;
  }, []);

  const lampZs = useMemo(() =>
    Array.from({ length: TOTAL_SEGS }, (_, i) => -i * SEG_GAP - 3), []);

  return (
    <>
      {/* ── Outer road ── */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, midZ]}>
        <planeGeometry args={[36, trackLen]} />
        <meshStandardMaterial color="#111318" roughness={0.85} />
      </mesh>

      {/* ── Platform surface (3 lanes) ── */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, midZ]}>
        <planeGeometry args={[8.5, trackLen]} />
        <meshStandardMaterial color="#1a1c2e" roughness={0.75} metalness={0.08} />
      </mesh>

      {/* ── Neon lane lines ── */}
      {[-1.5, 1.5].map((x, i) => (
        <mesh key={`line${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.025, midZ]}>
          <planeGeometry args={[0.1, trackLen]} />
          <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={0.9} />
        </mesh>
      ))}

      {/* ── Steel rails ── */}
      {[-4.0, -0.8, 0.8, 4.0].map((x, i) => (
        <mesh key={`rail${i}`} position={[x, 0.06, midZ]}>
          <boxGeometry args={[0.12, 0.08, trackLen]} />
          <meshStandardMaterial color="#999" metalness={0.95} roughness={0.2} />
        </mesh>
      ))}

      {/* ── Cross-ties (sleepers) ── */}
      {Array.from({ length: TOTAL_SEGS * 4 }, (_, i) => (
        <mesh key={`tie${i}`} receiveShadow position={[0, 0.03, -i * (SEG_GAP / 4)]}>
          <boxGeometry args={[9.5, 0.07, 0.24]} />
          <meshStandardMaterial color="#2e2010" roughness={1} />
        </mesh>
      ))}

      {/* ── Background buildings ── */}
      {buildings.map(b => (
        <group key={b.key} position={[b.x, b.h / 2 - 0.5, b.z]}>
          <mesh castShadow>
            <boxGeometry args={[b.w, b.h, b.w]} />
            <meshStandardMaterial color={b.c} emissive={b.c} emissiveIntensity={b.em} roughness={0.8} />
          </mesh>
          {/* Window row */}
          <mesh position={[b.w / 2 + 0.01, 0, 0]}>
            <boxGeometry args={[0.05, b.h * 0.6, b.w * 0.6]} />
            <meshStandardMaterial color={b.winColor} emissive={b.winColor} emissiveIntensity={0.7} transparent opacity={0.8} />
          </mesh>
        </group>
      ))}

      {/* ── Lamp posts ── */}
      {lampZs.map((z, i) => (
        <group key={`lamp${i}`}>
          {/* Left post */}
          <group position={[6.5, 0, z]}>
            <mesh castShadow position={[0, 2.8, 0]}>
              <cylinderGeometry args={[0.07, 0.12, 5.5, 6]} />
              <meshStandardMaterial color="#444" metalness={0.9} />
            </mesh>
            <mesh position={[-0.6, 5.5, 0]}>
              <boxGeometry args={[1.2, 0.1, 0.1]} />
              <meshStandardMaterial color="#555" metalness={0.8} />
            </mesh>
            <pointLight position={[-1.0, 5.4, 0]} color="#ffcc88" intensity={2.5} distance={14} decay={2} />
          </group>
          {/* Right post */}
          <group position={[-6.5, 0, z]}>
            <mesh castShadow position={[0, 2.8, 0]}>
              <cylinderGeometry args={[0.07, 0.12, 5.5, 6]} />
              <meshStandardMaterial color="#444" metalness={0.9} />
            </mesh>
            <mesh position={[0.6, 5.5, 0]}>
              <boxGeometry args={[1.2, 0.1, 0.1]} />
              <meshStandardMaterial color="#555" metalness={0.8} />
            </mesh>
            <pointLight position={[1.0, 5.4, 0]} color="#ffcc88" intensity={2.5} distance={14} decay={2} />
          </group>
        </group>
      ))}
    </>
  );
};

// ─────────────────────────────────────────────────
// TRAIN OBSTACLE — detailed subway car
// ─────────────────────────────────────────────────
const Train = ({ position }) => (
  <group position={position}>
    {/* ── Car body ── */}
    <mesh castShadow receiveShadow position={[0, 2.1, 0]}>
      <boxGeometry args={[2.4, 3.6, 6.2]} />
      <meshStandardMaterial color="#181830" roughness={0.45} metalness={0.55} />
    </mesh>
    {/* ── Red accent stripe ── */}
    <mesh position={[0, 1.35, 0]}>
      <boxGeometry args={[2.42, 0.55, 6.22]} />
      <meshStandardMaterial color="#cc1500" emissive="#aa1100" emissiveIntensity={0.6} />
    </mesh>
    {/* ── Window strip (left) ── */}
    <mesh position={[-1.22, 2.6, 0]}>
      <boxGeometry args={[0.07, 1.1, 5.2]} />
      <meshStandardMaterial color="#88ccff" emissive="#4488ff" emissiveIntensity={0.8} transparent opacity={0.88} />
    </mesh>
    {/* ── Window strip (right) ── */}
    <mesh position={[ 1.22, 2.6, 0]}>
      <boxGeometry args={[0.07, 1.1, 5.2]} />
      <meshStandardMaterial color="#88ccff" emissive="#4488ff" emissiveIntensity={0.8} transparent opacity={0.88} />
    </mesh>
    {/* ── Top housing ── */}
    <mesh castShadow position={[0, 4.05, 0]}>
      <boxGeometry args={[2.0, 0.32, 5.8]} />
      <meshStandardMaterial color="#252540" metalness={0.8} roughness={0.25} />
    </mesh>
    {/* ── Pantograph (on top) ── */}
    <mesh position={[0, 4.35, 0]}>
      <boxGeometry args={[0.3, 0.4, 0.3]} />
      <meshStandardMaterial color="#666" metalness={0.9} />
    </mesh>
    {/* ── Undercarriage ── */}
    <mesh receiveShadow position={[0, 0.35, 0]}>
      <boxGeometry args={[2.6, 0.68, 6.0]} />
      <meshStandardMaterial color="#0e0e18" metalness={0.9} roughness={0.2} />
    </mesh>
    {/* ── Wheel bogies ── */}
    {[-2.0, 2.0].map((wz, i) => (
      <group key={i} position={[0, 0.34, wz]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.3, 0.3, 2.85, 14]} />
          <meshStandardMaterial color="#111" metalness={0.95} roughness={0.15} />
        </mesh>
      </group>
    ))}
    {/* ── Headlight ── */}
    <pointLight position={[0, 2.1, -3.3]} color="#ffe8aa" intensity={4} distance={14} decay={2} />
  </group>
);

// ─────────────────────────────────────────────────
// COIN — spinning gold disc
// ─────────────────────────────────────────────────
const Coin = React.memo(({ position }) => {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = clock.getElapsedTime() * 4;
  });
  return (
    <group ref={ref} position={position}>
      <mesh castShadow>
        <cylinderGeometry args={[0.25, 0.25, 0.09, 18]} />
        <meshStandardMaterial color="#ffd700" emissive="#ffd700" emissiveIntensity={1.1} metalness={1} roughness={0} />
      </mesh>
      <pointLight color="#ffcc00" intensity={1.8} distance={3.5} decay={2} />
    </group>
  );
});

// ─────────────────────────────────────────────────
// RUNNER CHARACTER — neon cyber sprite
// ─────────────────────────────────────────────────
const RunnerCharacter = ({ playerRef }) => (
  <group ref={playerRef}>
    {/* Legs */}
    <mesh castShadow position={[-0.15, 0.35, 0]}>
      <cylinderGeometry args={[0.1, 0.1, 0.7, 8]} />
      <meshStandardMaterial color="#007788" roughness={0.3} metalness={0.7} />
    </mesh>
    <mesh castShadow position={[0.15, 0.35, 0]}>
      <cylinderGeometry args={[0.1, 0.1, 0.7, 8]} />
      <meshStandardMaterial color="#007788" roughness={0.3} metalness={0.7} />
    </mesh>
    {/* Body */}
    <mesh castShadow position={[0, 1.0, 0]}>
      <boxGeometry args={[0.55, 0.85, 0.38]} />
      <meshStandardMaterial color="#00c8d8" emissive="#00c8d8" emissiveIntensity={0.35} metalness={0.8} roughness={0.15} />
    </mesh>
    {/* Chest glyph */}
    <mesh position={[0, 1.0, -0.2]}>
      <boxGeometry args={[0.25, 0.35, 0.05]} />
      <meshStandardMaterial color="#ffffff" emissive="#00ffff" emissiveIntensity={1.5} />
    </mesh>
    {/* Head */}
    <mesh castShadow position={[0, 1.72, 0]}>
      <sphereGeometry args={[0.26, 14, 14]} />
      <meshStandardMaterial color="#00d8e8" emissive="#00d8e8" emissiveIntensity={0.45} metalness={0.9} roughness={0.05} />
    </mesh>
    {/* Visor */}
    <mesh position={[0, 1.76, -0.22]}>
      <boxGeometry args={[0.30, 0.10, 0.07]} />
      <meshStandardMaterial color="white" emissive="white" emissiveIntensity={2.5} />
    </mesh>
    {/* Run-glow */}
    <pointLight color="#00f0ff" intensity={3} distance={6} decay={2} />
  </group>
);

// ─────────────────────────────────────────────────
// GAME LOOP — handles movement, collision, scoring
// ─────────────────────────────────────────────────
const GameLoop = ({ trains, coins, onCrash, onScoreChange }) => {
  const playerRef  = useRef();
  const playerZ    = useRef(0);       // current Z (goes negative)
  const targetLane = useRef(1);       // 0 | 1 | 2
  const currentX   = useRef(0);       // smoothed lane X
  const speed      = useRef(INIT_SPEED);
  const alive      = useRef(true);
  const collectedRef = useRef(new Set());
  const [collected, setCollected] = useState(new Set());

  /* ── Lane switch keys ── */
  useEffect(() => {
    const onKey = (e) => {
      if (!alive.current) return;
      if (e.key === 'ArrowLeft'  || e.key === 'a' || e.key === 'A') {
        targetLane.current = Math.max(0, targetLane.current - 1);
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        targetLane.current = Math.min(2, targetLane.current + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* ── Main game frame ── */
  useFrame((state, delta) => {
    if (!alive.current || !playerRef.current) return;

    // ── Move forward ──────────────────────────────
    playerZ.current -= speed.current * delta;
    speed.current    = Math.min(MAX_SPEED, INIT_SPEED + Math.abs(playerZ.current) * 0.015);

    // ── Smooth lane X ────────────────────────────
    const tx = LANES[targetLane.current];
    currentX.current += (tx - currentX.current) * LANE_LERP;

    // ── Apply to player mesh ──────────────────────
    playerRef.current.position.x = currentX.current;
    playerRef.current.position.z = playerZ.current;
    // Running head-bob
    playerRef.current.position.y = Math.abs(Math.sin(playerZ.current * 0.5)) * 0.12;
    // Lean into lane-switch
    playerRef.current.rotation.z = (tx - currentX.current) * -0.14;

    // ── Camera follow ────────────────────────────
    state.camera.position.set(currentX.current * 0.55, 4.2, playerZ.current + 8);
    const lookTarget = new THREE.Vector3(currentX.current, 1.4, playerZ.current - 14);
    state.camera.lookAt(lookTarget);

    // ── Score update ─────────────────────────────
    const dist = Math.round(Math.abs(playerZ.current) * 1.5) + collectedRef.current.size * 50;
    onScoreChange(dist);

    // ── Train collision ───────────────────────────
    for (const t of trains) {
      if (
        Math.abs(t.z - playerZ.current) < 2.4 &&
        Math.abs(t.x - currentX.current) < 1.25
      ) {
        alive.current = false;
        onCrash(dist);
        return;
      }
    }

    // ── Coin collection ───────────────────────────
    let dirty = false;
    for (const c of coins) {
      if (!collectedRef.current.has(c.id) &&
          Math.abs(c.z - playerZ.current) < 1.6 &&
          Math.abs(c.x - currentX.current) < 1.25) {
        collectedRef.current.add(c.id);
        dirty = true;
      }
    }
    if (dirty) setCollected(new Set(collectedRef.current));
  });

  return (
    <>
      <RunnerCharacter playerRef={playerRef} />
      {trains.map(t => <Train key={t.id} position={[t.x, 0, t.z]} />)}
      {coins.map(c => (
        collected.has(c.id) ? null :
          <Coin key={c.id} position={[c.x, 1.8, c.z]} />
      ))}
    </>
  );
};

// ─────────────────────────────────────────────────
// STATUS OVERLAY
// ─────────────────────────────────────────────────
const CrashOverlay = ({ score, onRestart }) => (
  <div className="victory-screen"
    style={{ background: 'radial-gradient(circle, rgba(255,20,20,0.12), rgba(0,0,0,0.92))' }}>
    <div className="victory-title"
      style={{ color: '#ff3333', textShadow: '0 0 40px #ff0000, 0 0 80px #ff4400', fontSize: '5rem' }}>
      CRASHED OUT!
    </div>
    <div className="victory-subtitle">Distance Score: {score}</div>
    <button className="victory-replay-btn" onClick={onRestart}>▶ Run Again</button>
  </div>
);

// ─────────────────────────────────────────────────
// PUBLIC COMPONENT — drop-in for GamePreview
// ─────────────────────────────────────────────────
export const SubwayRunner = () => {
  const { trains, coins } = useMemo(() => generateTrack(), []);
  const [score,  setScore]  = useState(0);
  const [status, setStatus] = useState('countdown'); // countdown | playing | crashed
  const [countdown, setCountdown] = useState(3);
  const [finalScore, setFinalScore] = useState(0);
  // Key for remounting the game loop on restart
  const [runKey, setRunKey] = useState(0);

  /* countdown */
  useEffect(() => {
    if (status !== 'countdown') return;
    if (countdown <= 0) { setStatus('playing'); return; }
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown, status]);

  const handleCrash = useCallback((s) => {
    setFinalScore(s);
    setStatus('crashed');
  }, []);

  const handleRestart = () => {
    setScore(0);
    setFinalScore(0);
    setCountdown(3);
    setStatus('countdown');
    setRunKey(k => k + 1);
  };

  return (
    <div style={{ position: 'absolute', inset: 0 }}>

      {/* ── HUD ── */}
      {status === 'playing' && (
        <div className="modular-hud">
          <div className="hud-panel">
            <h3>Score</h3>
            <div className="hud-value">{score}</div>
          </div>
        </div>
      )}

      {/* ── Controls badge ── */}
      {status === 'playing' && (
        <div className="physics-badge">
          <strong>Subway Runner  🚂</strong>
          <span style={{ color: 'var(--accent-cyan)' }}>← A  /  D →  Switch Lane</span>
          <span>Dodge trains · Collect coins!</span>
        </div>
      )}

      {/* ── Countdown ── */}
      {status === 'countdown' && (
        <div className="preview-overlay" style={{ pointerEvents: 'none', zIndex: 50 }}>
          <div style={{ fontSize: '8rem', fontWeight: 900, color: '#00f0ff',
            textShadow: '0 0 40px #00f0ff, 0 0 80px #7000ff',
            animation: 'popIn 0.5s ease-out' }}>
            {countdown === 0 ? 'GO!' : countdown}
          </div>
          <p style={{ color: 'var(--text-muted)', marginTop: '1rem' }}>
            Press  A ←  /  → D  to switch lane
          </p>
        </div>
      )}

      {/* ── Crash overlay ── */}
      {status === 'crashed' && <CrashOverlay score={finalScore} onRestart={handleRestart} />}

      {/* ── 3D canvas ── */}
      <Canvas key={runKey} shadows camera={{ position: [0, 4.2, 8], fov: 62 }}>
        <Suspense fallback={null}>
          <Atmosphere />
          <TrackDecor />
          {status === 'playing' && (
            <GameLoop
              key={runKey}
              trains={trains}
              coins={coins}
              onCrash={handleCrash}
              onScoreChange={setScore}
            />
          )}
        </Suspense>
      </Canvas>
    </div>
  );
};
