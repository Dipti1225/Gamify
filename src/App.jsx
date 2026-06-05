import React, { useState } from 'react';
import './App.css';
import Sidebar from './components/Sidebar';
import GamePreview from './components/GamePreview';
import ChatPanel from './components/ChatPanel';

const playSound = (type) => {
  try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      if (type === 'generate') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(150, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 1.5);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.5);
        osc.start();
        osc.stop(ctx.currentTime + 1.5);
      } else if (type === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.setValueAtTime(660, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
        osc.start();
        osc.stop(ctx.currentTime + 0.5);
      } else if (type === 'error') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(100, ctx.currentTime);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
        osc.start();
        osc.stop(ctx.currentTime + 0.5);
      }
  } catch(e) { }
};

function App() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [viewMode, setViewMode] = useState('3D');
  const [gameTheme, setGameTheme] = useState({ sky: '#1a1a2e', bottom: '#0f0f16', grid: 'rgba(0, 240, 255, 0.1)' });
  const [gameElements, setGameElements] = useState([]);
  const [messages, setMessages] = useState([
    {
      role: 'system',
      content: 'Gamify Engine Django Integrator Active. Python AI Pipeline Standby.'
    }
  ]);

  const handleExportGame = () => {
        const elementsJson = JSON.stringify(gameElements || []);
        const htmlContent = `<!DOCTYPE html>
<html><head><style>body{margin:0;overflow:hidden;background:${gameTheme.sky}}</style>
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/cannon.js/0.6.2/cannon.min.js"></script>
</head><body>
<div id="info" style="position:absolute; top:10px; width:100%; text-align:center; color:white; font-family:sans-serif; pointer-events:none; z-index:100; text-shadow: 1px 1px 2px black;">
    Click to play | WASD to move | Mouse to look | Space to jump
    <h2 id="scoreBoard" style="color: gold; margin-top: 10px;">SCORE: 0</h2>
</div>
<script>
try {
    const scene = new THREE.Scene(); 
    scene.background = new THREE.Color('${gameTheme.sky}');
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth/window.innerHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true }); 
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    document.body.appendChild(renderer.domElement);
    
    // Physics World
    const world = new CANNON.World();
    world.gravity.set(0, -9.82, 0);
    world.broadphase = new CANNON.NaiveBroadphase();
    
    // Materials
    const physicsMaterial = new CANNON.Material("standard");
    const physicsContactMaterial = new CANNON.ContactMaterial(
        physicsMaterial, physicsMaterial, { friction: 0.0, restitution: 0.0 }
    );
    world.addContactMaterial(physicsContactMaterial);

    // Lights
    const dLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dLight.position.set(10, 20, 10);
    dLight.castShadow = true;
    scene.add(dLight);
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));

    const meshes = [];
    const bodies = [];

    // Floor
    const floorGeo = new THREE.PlaneGeometry(300, 300);
    const floorMat = new THREE.MeshStandardMaterial({color: '${gameTheme.bottom}'});
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI/2;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);
    
    const floorBody = new CANNON.Body({
        mass: 0,
        shape: new CANNON.Plane(),
        material: physicsMaterial
    });
    floorBody.quaternion.setFromAxisAngle(new CANNON.Vec3(1,0,0), -Math.PI/2);
    world.addBody(floorBody);

    // Grid Helper
    const grid = new THREE.GridHelper(300, 300, '#ffffff', '#ffffff');
    grid.material.opacity = 0.1; grid.material.transparent = true;
    grid.position.y = 0.01;
    scene.add(grid);

    // Elements
    const elements = ${elementsJson};
    let hasPlayer = false;
    let playerBody, playerMesh;
    let score = 0;
    const collectibles = [];
    const enemies = [];
    const bullets = [];

    elements.forEach(el => {
       const args = el.args && el.args.length ? el.args : [1,1,1];
       let geo, shape;
       
       if (el.type === 'player') {
           hasPlayer = true;
           geo = new THREE.BoxGeometry(1, 2, 1);
           shape = new CANNON.Box(new CANNON.Vec3(0.5, 1, 0.5));
       } else if (el.type === 'box' || el.type === 'building') {
           geo = new THREE.BoxGeometry(args[0], args[1], args[2]);
           shape = new CANNON.Box(new CANNON.Vec3(args[0]/2, args[1]/2, args[2]/2));
       } else if (el.type === 'collectible') {
           geo = new THREE.OctahedronGeometry(0.5);
           shape = new CANNON.Box(new CANNON.Vec3(0.5, 0.5, 0.5));
       } else {
           geo = new THREE.SphereGeometry(args[0] ? args[0]/2 : 0.5);
           shape = new CANNON.Sphere(args[0] ? args[0]/2 : 0.5);
       }
       
       const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
           color: el.color || (el.type === 'collectible' ? 'gold' : 'yellow'),
           metalness: el.type === 'collectible' ? 1.0 : 0.2,
           roughness: el.type === 'collectible' ? 0.0 : 0.8
       }));
       mesh.castShadow = true;
       mesh.receiveShadow = true;
       scene.add(mesh);
       
       const pos = el.position || [0, (el.type==='player'?5:args[1]/2), 0];
       
       const body = new CANNON.Body({
           mass: el.type === 'player' ? 5 : (el.type === 'building' || el.type === 'tree' || el.type === 'collectible' ? 0 : 1),
           shape: shape,
           material: physicsMaterial
       });
       body.position.set(pos[0], pos[1], pos[2]);
       
       if (el.type === 'player') {
           body.fixedRotation = true;
           body.updateMassProperties();
           playerBody = body;
           playerMesh = mesh;
       }
       
       if (el.type === 'collectible') {
           body.type = CANNON.Body.KINEMATIC;
           body.collisionFilterGroup = 0; // Don't physically block
           collectibles.push({ body, mesh, baseY: pos[1], collected: false });
       }

       if (el.type === 'enemy') {
           body.type = CANNON.Body.KINEMATIC;
           enemies.push({ body, mesh, baseY: pos[1], dead: false });
       }
       
       world.addBody(body);
       meshes.push(mesh);
       bodies.push(body);
    });

    if (!hasPlayer) {
        playerMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial({color: 'cyan'}));
        playerMesh.castShadow = true;
        scene.add(playerMesh);
        
        playerBody = new CANNON.Body({
            mass: 5,
            shape: new CANNON.Box(new CANNON.Vec3(0.5, 1, 0.5)),
            material: physicsMaterial
        });
        playerBody.position.set(0, 5, 10);
        playerBody.fixedRotation = true;
        playerBody.updateMassProperties();
        world.addBody(playerBody);
        
        meshes.push(playerMesh);
        bodies.push(playerBody);
    }

    const keys = { w: false, a: false, s: false, d: false, space: false };
    document.addEventListener('keydown', (e) => {
        if (e.key.toLowerCase() in keys) keys[e.key.toLowerCase()] = true;
        if (e.code === 'Space') keys.space = true;
    });
    document.addEventListener('keyup', (e) => {
        if (e.key.toLowerCase() in keys) keys[e.key.toLowerCase()] = false;
        if (e.code === 'Space') keys.space = false;
    });

    let pitch = 0;
    let yaw = 0;
    document.body.addEventListener('click', () => { document.body.requestPointerLock(); });
    document.addEventListener('mousemove', (e) => {
        if (document.pointerLockElement === document.body) {
            yaw -= e.movementX * 0.002;
            pitch -= e.movementY * 0.002;
            pitch = Math.max(-Math.PI/2, Math.min(Math.PI/2, pitch));
        }
    });

    document.addEventListener('mousedown', (e) => {
        if (e.button === 0 && document.pointerLockElement === document.body) {
            const bulletGeo = new THREE.SphereGeometry(0.15);
            const bulletMat = new THREE.MeshStandardMaterial({ color: '#00f0ff', emissive: '#00f0ff', emissiveIntensity: 2 });
            const bulletMesh = new THREE.Mesh(bulletGeo, bulletMat);
            
            const dir = new THREE.Vector3(0, 0, -1);
            dir.applyEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
            
            const startPos = playerBody.position.clone();
            startPos.y += 0.8;
            startPos.x += dir.x * 1.5;
            startPos.y += dir.y * 1.5;
            startPos.z += dir.z * 1.5;
            
            const bulletBody = new CANNON.Body({
                mass: 0.1,
                shape: new CANNON.Sphere(0.15),
                material: physicsMaterial
            });
            bulletBody.position.copy(startPos);
            bulletBody.velocity.set(dir.x * 25, dir.y * 25, dir.z * 25);
            
            world.addBody(bulletBody);
            scene.add(bulletMesh);
            bullets.push({ body: bulletBody, mesh: bulletMesh, age: 0 });
        }
    });

    let canJump = false;
    playerBody.addEventListener("collide", function(e){
        if(e.contact.ni.y > 0.5) canJump = true;
    });

    const timeStep = 1/60;
    function animate() { 
        requestAnimationFrame(animate); 
        world.step(timeStep);
        
        for(let i=0; i<meshes.length; i++){
            meshes[i].position.copy(bodies[i].position);
            meshes[i].quaternion.copy(bodies[i].quaternion);
        }
        
        // Collectible Logic
        collectibles.forEach(c => {
           if (!c.collected && playerBody.position.distanceTo(c.body.position) < 1.5) {
               c.collected = true;
               scene.remove(c.mesh);
               c.body.position.set(0, -100, 0); // Hide physical body
               score += 100;
               document.getElementById("scoreBoard").innerText = "SCORE: " + score;
           } else if (!c.collected) {
               c.mesh.rotation.y += 0.05;
               c.mesh.position.y = c.baseY + Math.sin(Date.now() * 0.003) * 0.3;
           }
        });

        // Enemy Hover Logic
        enemies.forEach(en => {
           if (!en.dead) {
               en.body.position.y = en.baseY + Math.sin(Date.now() * 0.002) * 1.5;
           }
        });

        // Bullet Logic
        for (let i = bullets.length - 1; i >= 0; i--) {
            let b = bullets[i];
            b.age++;
            b.mesh.position.copy(b.body.position);
            
            let hit = false;
            enemies.forEach(en => {
                if (!en.dead && b.body.position.distanceTo(en.body.position) < 1.0) {
                    en.dead = true;
                    scene.remove(en.mesh);
                    en.body.position.set(0, -100, 0);
                    score += 500;
                    document.getElementById("scoreBoard").innerText = "SCORE: " + score;
                    hit = true;
                }
            });
            
            if (hit || b.age > 100) {
                world.removeBody(b.body);
                scene.remove(b.mesh);
                bullets.splice(i, 1);
            }
        }
        
        const speed = 15;
        const inputVec = new THREE.Vector3(0, 0, 0);
        if (keys.w) inputVec.z -= 1;
        if (keys.s) inputVec.z += 1;
        if (keys.a) inputVec.x -= 1;
        if (keys.d) inputVec.x += 1;
        
        inputVec.normalize();
        const euler = new THREE.Euler(0, yaw, 0, 'YXZ');
        inputVec.applyEuler(euler);
        
        playerBody.velocity.x = inputVec.x * speed;
        playerBody.velocity.z = inputVec.z * speed;
        
        if (keys.space && canJump) {
            playerBody.velocity.y = 8;
            canJump = false;
        }
        
        camera.position.copy(playerMesh.position);
        camera.position.y += 0.8;
        
        const target = new THREE.Vector3(0, 0, -1);
        target.applyEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
        target.add(camera.position);
        camera.lookAt(target);
        
        renderer.render(scene, camera); 
    }
    animate();
    
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
} catch (e) {
    document.body.innerHTML = "<h2 style='color:red; text-align:center; padding-top:20%'>Export Render Error: " + e.message + "</h2>";
}
</script></body></html>`;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([htmlContent], { type: 'text/html' }));
        a.download = "Gamify_Export.html"; a.click();
  };

  const handleSendMessage = async (content) => {
    playSound('generate'); 
    const newMessages = [...messages, { role: 'user', content }];
    setMessages(newMessages);
    setIsGenerating(true);
    setIsGenerating(true);

    const contentLower = content.toLowerCase();
    let targetView = viewMode;
    if (contentLower.includes('vr')) targetView = 'VR';
    else if (contentLower.includes('ar')) targetView = 'AR';

    try {
      // Send Prompt to Django Backend Server
      const res = await fetch('http://localhost:8000/api/games/generate/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: content })
      });

      if (!res.ok) {
        if (res.status === 401) {
            throw new Error("Missing Gemini API Key! Please paste it into server/.env and restart the Node server.");
        }
        throw new Error(`Server returned ${res.status}`);
      }

      const data = await res.json();
      
      playSound('success');
      setGameTheme(data.gameTheme);
      
      // Preserve prior elements so scene grows, or overwrite? 
      // Typically user wants to overwrite or add. We'll simply construct a new scene as required by LLM.
      // But if the LLM output is too sparse, optionally we could merge: [...gameElements, ...data.gameElements]
      // We will blindly trust the AI's full scene generation here for true Engine fidelity.
      setGameElements(data.gameElements);

      if (targetView !== viewMode) {
        setViewMode(targetView);
      }
      
      setMessages([...newMessages, { role: 'system', content: data.aiResponse }]);
      
    } catch (err) {
      playSound('error');
      
      let errorMsg = err.message;
      if (err.message.includes('Failed to fetch')) {
          errorMsg = "Backend is offline! Please run: `cd django_backend && python manage.py runserver`";
      }

      setMessages([...newMessages, { role: 'system', content: `🚨 FATAL ERROR: ${errorMsg}` }]);
    } finally {
        setIsGenerating(false);
    }
  };

  return (
    <div className="app-container">
      <Sidebar onExport={handleExportGame} />
      <main className="main-content">
        <GamePreview 
          isGenerating={isGenerating} 
          viewMode={viewMode} 
          setViewMode={setViewMode} 
          gameTheme={gameTheme}
          gameElements={gameElements}
        />
        <ChatPanel 
          messages={messages} 
          onSendMessage={handleSendMessage} 
          isGenerating={isGenerating} 
        />
      </main>
    </div>
  );
}

export default App;
