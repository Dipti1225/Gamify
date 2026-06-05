import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useKeyboardControls } from '@react-three/drei';
import { RigidBody } from '@react-three/rapier';
import * as THREE from 'three';

export const PlayerController = ({ position, onFire, viewMode }) => {
  const bodyRef = useRef();
  const [, get] = useKeyboardControls();
  const walkSpeed = 6;
  const jumpForce = 5;

  const cameraDirectionRef = useRef(new THREE.Vector3());

  React.useEffect(() => {
    const handleMouseClick = (e) => {
      // Only fire on left click
      if (e.button === 0 && bodyRef.current && onFire) {
         const pos = bodyRef.current.translation();
         const dir = cameraDirectionRef.current;
         onFire({ x: pos.x, y: pos.y + 1, z: pos.z }, { x: dir.x, y: dir.y, z: dir.z });
      }
    };
    window.addEventListener('mousedown', handleMouseClick);
    return () => window.removeEventListener('mousedown', handleMouseClick);
  }, [onFire]);

  useFrame((state) => {
    if (!bodyRef.current) return;
    
    // Store camera direction for shooting
    state.camera.getWorldDirection(cameraDirectionRef.current);
    
    // Keyboard Input
    const { forward, backward, left, right, jump } = get();
    // Current linear velocity (to preserve Y/gravity)
    const velocity = bodyRef.current.linvel();
    
    // Movement Vector Math relative to Camera
    const direction = new THREE.Vector3();
    const frontVector = new THREE.Vector3(0, 0, Number(backward) - Number(forward));
    const sideVector = new THREE.Vector3(Number(left) - Number(right), 0, 0);

    direction.subVectors(frontVector, sideVector).normalize().multiplyScalar(walkSpeed);
    
    // Do not apply Euler rotation if we want independent movement, 
    // or apply it to move relative to camera orbit:
    direction.applyEuler(new THREE.Euler(0, state.camera.rotation.y, 0));

    // Update XY plane velocity
    bodyRef.current.setLinvel({ x: direction.x, y: velocity.y, z: direction.z });

    // Jump Logic (prevent double jump by checking Y velocity)
    if (jump && Math.abs(velocity.y) < 0.1) {
      bodyRef.current.applyImpulse({ x: 0, y: jumpForce, z: 0 });
    }

    // Camera follow strategies based on perspective mode
    const pos = bodyRef.current.translation();
    const isXR = state.gl.xr.isPresenting; // Basic check for XR presenting

    if (!isXR) {
        if (viewMode === 'VR') {
            // VR Mode (Browser simulation): True First Person
            const targetCameraPos = new THREE.Vector3(pos.x, pos.y + 0.6, pos.z + 0.2);
            state.camera.position.lerp(targetCameraPos, 0.4);
        } else if (viewMode === 'AR') {
            // AR Mode: Isometric God-View Tabletop
            const targetCameraPos = new THREE.Vector3(pos.x + 12, pos.y + 15, pos.z + 12);
            state.camera.position.lerp(targetCameraPos, 0.1);
            state.camera.lookAt(new THREE.Vector3(pos.x, pos.y, pos.z));
        } else {
            // 3D Mode: Third Person Chase
            const targetCameraPos = new THREE.Vector3(pos.x, pos.y + 3, pos.z + 8);
            state.camera.position.lerp(targetCameraPos, 0.1);
            state.camera.lookAt(new THREE.Vector3(pos.x, pos.y + 0.5, pos.z));
        }
    }
  });

  return (
    <RigidBody 
      ref={bodyRef} 
      position={position} 
      colliders="hull" 
      restitution={0.2} 
      friction={1} 
      mass={1} 
      linearDamping={0.5} 
      lockRotations 
      canSleep={false}
    >
      <group visible={viewMode !== 'VR'}>
        {/* Invisible Hitbox */}
        <mesh visible={false}>
          <capsuleGeometry args={[0.4, 0.8, 16]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
        
        {/* High Quality Robot Avatar */}
        <group position={[0, -0.4, 0]}>
            {/* Torso */}
            <mesh castShadow receiveShadow position={[0, 0.5, 0]}>
                <boxGeometry args={[0.6, 0.6, 0.4]} />
                <meshStandardMaterial color="#00f0ff" roughness={0.3} metalness={0.8} />
            </mesh>
            
            {/* Legs */}
            <mesh castShadow receiveShadow position={[-0.15, 0.1, 0]}>
                <cylinderGeometry args={[0.1, 0.1, 0.3]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            <mesh castShadow receiveShadow position={[0.15, 0.1, 0]}>
                <cylinderGeometry args={[0.1, 0.1, 0.3]} />
                <meshStandardMaterial color="#555" />
            </mesh>

            {/* Head */}
            <mesh castShadow receiveShadow position={[0, 0.9, 0]}>
                <sphereGeometry args={[0.25]} />
                <meshStandardMaterial color="#00f0ff" roughness={0.2} metalness={0.9} />
            </mesh>

            {/* Glowing Visor (Forward Direction indicator) */}
            <mesh castShadow receiveShadow position={[0, 0.95, -0.22]}>
                <boxGeometry args={[0.3, 0.1, 0.1]} />
                <meshStandardMaterial color="#fff" emissive="#fff" emissiveIntensity={1.5} />
            </mesh>

            {/* Jetpack / Backpack */}
            <mesh castShadow receiveShadow position={[0, 0.5, 0.25]}>
                <boxGeometry args={[0.4, 0.4, 0.15]} />
                <meshStandardMaterial color="#333" roughness={0.8} />
            </mesh>
        </group>
      </group>
    </RigidBody>
  );
};
