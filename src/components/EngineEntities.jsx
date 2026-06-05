import React, { useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { RigidBody } from '@react-three/rapier';
import { GlobalAudio } from '../utils/AudioEngine';

// Generic Box mapped to physics
export const PrimitiveBox = ({ position, args, color }) => {
  return (
    <RigidBody position={position} colliders="cuboid" restitution={0.7} mass={2}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={args} />
        <meshStandardMaterial color={color} roughness={0.7} metalness={0.2} />
      </mesh>
    </RigidBody>
  );
};

// Visual Explosion Particle
export const ExplosionRing = ({ position, color }) => {
  const meshRef = useRef();

  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.scale.x += delta * 15;
      meshRef.current.scale.y += delta * 15;
      meshRef.current.scale.z += delta * 15;
      meshRef.current.material.opacity -= delta * 2;
    }
  });

  return (
    <mesh ref={meshRef} position={position}>
      <torusGeometry args={[0.5, 0.05, 16, 32]} />
      <meshBasicMaterial color={color} transparent opacity={1} />
    </mesh>
  );
};

// Generic Cylinder/Tree mapped to physics
export const PrimitiveTree = ({ position }) => {
  return (
    <RigidBody position={position} colliders="hull" type="fixed">
      <group>
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.2, 0.2, 1, 8]} />
          <meshStandardMaterial color="#3d2817" />
        </mesh>
        <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
          <coneGeometry args={[0.8, 1.5, 8]} />
          <meshStandardMaterial color="#0c541b" />
        </mesh>
      </group>
    </RigidBody>
  );
};

// Animated Enemy with Kinematic Physics (moves via code, but objects collide with it)
export const AnimatedEnemy = ({ position, color, onKill }) => {
  const bodyRef = useRef();
  const [dead, setDead] = useState(false);

  useFrame((state) => {
    if (dead) return;
    const time = state.clock.getElapsedTime();
    if (bodyRef.current) {
      // Kinematic bodies use setNextKinematicTranslation
      const yPos = position[1] + Math.sin(time * 2) * 1.5;
      bodyRef.current.setNextKinematicTranslation({ x: position[0], y: yPos, z: position[2] });
    }
  });

  if (dead) {
    return <ExplosionRing position={position} color="#ff3333" />;
  }

  return (
    <RigidBody
      ref={bodyRef}
      position={position}
      type="kinematicPosition"
      colliders="hull"
      onIntersectionEnter={(e) => {
        // Projectiles are sensors, they will trigger this
        if (e.other.rigidBodyObject && e.other.rigidBodyObject.name === "projectile") {
          setDead(true);
          GlobalAudio.playBoom();
          if (onKill) onKill();
        }
      }}
    >
      <group>
        <mesh castShadow receiveShadow position={[0, 0, 0]}>
          <octahedronGeometry args={[0.5]} />
          <meshStandardMaterial color={color || "red"} emissive={color || "darkred"} emissiveIntensity={0.8} roughness={0.2} metalness={0.9} />
        </mesh>
        {/* Drone Rings */}
        <mesh castShadow receiveShadow position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.8, 0.05, 8, 24]} />
          <meshStandardMaterial color="#333" metalness={1} roughness={0.1} />
        </mesh>
      </group>
    </RigidBody>
  );
};

export const AnimatedProjectile = ({ position, direction }) => {
  const bodyRef = useRef();

  useEffect(() => {
    if (bodyRef.current) {
      // Fire bullet at high speed
      bodyRef.current.setLinvel({ x: direction.x * 20, y: direction.y * 20, z: direction.z * 20 });
    }
  }, [direction]);

  return (
    <RigidBody ref={bodyRef} position={position} type="dynamic" colliders="ball" sensor gravityScale={0} name="projectile">
      <mesh>
        <sphereGeometry args={[0.15]} />
        <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={2} />
      </mesh>
    </RigidBody>
  );
};

// Shiny Interactive Collectible
export const AnimatedCollectible = ({ position, color, onCollect }) => {
  const ref = useRef();
  const [collected, setCollected] = useState(false);

  useFrame((state) => {
    if (collected) return;
    const time = state.clock.getElapsedTime();
    if (ref.current) {
      ref.current.rotation.y = time * 2;
      ref.current.position.y = Math.sin(time * 3) * 0.2;
    }
  });

  if (collected) {
    return <ExplosionRing position={position} color="#ffff00" />;
  }

  return (
    <RigidBody
      position={position}
      type="fixed"
      colliders="hull"
      sensor
      onIntersectionEnter={(e) => {
        if (onCollect) {
          setCollected(true);
          GlobalAudio.playCollect();
          onCollect();
        }
      }}
    >
      <group ref={ref}>
        {/* Diamond shape (two cones) */}
        <mesh position={[0, 0.3, 0]} castShadow>
          <coneGeometry args={[0.3, 0.6, 4]} />
          <meshStandardMaterial color={color || "gold"} emissive={color || "gold"} emissiveIntensity={0.5} metalness={1} roughness={0} />
        </mesh>
        <mesh position={[0, -0.3, 0]} rotation={[Math.PI, 0, 0]} castShadow>
          <coneGeometry args={[0.3, 0.6, 4]} />
          <meshStandardMaterial color={color || "gold"} emissive={color || "gold"} emissiveIntensity={0.5} metalness={1} roughness={0} />
        </mesh>
      </group>
    </RigidBody>
  );
};
