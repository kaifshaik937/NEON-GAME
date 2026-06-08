import { useEffect, useRef, useCallback, useState } from 'react';

// Types
interface Vector2 {
  x: number;
  y: number;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  trail: Vector2[];
}

interface PlayerState {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  trail: Vector2[];
  radius: number;
  hitRadius: number;
}

interface NearMissRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  opacity: number;
}

interface ComboPop {
  value: number;
  x: number;
  y: number;
  age: number;
}

type GameState = 'attract' | 'playing' | 'gameover';

// Constants
const COLORS = {
  background: '#0a0a0f',
  playerCore: '#00ffff',
  playerGlow: '#00ccff',
  bulletPrimary: '#ff0066',
  bulletSecondary: '#ff6600',
  slowMoActive: '#ffff00',
  comboText: '#00ff66',
  uiAccent: '#9933ff',
};

const PATTERN_COLORS = ['#ff0066', '#ff6600', '#9933ff', '#00ff66', '#ff0066', '#00ccff'];

// Attract mode path (Lissajous curve)
const ATTRACT_FREQ_X = 3;
const ATTRACT_FREQ_Y = 2;
const ATTRACT_AMPLITUDE = 0.3;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameStateRef = useRef<GameState>('attract');
  const [displayState, setDisplayState] = useState<GameState>('attract');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [slowMoCharge, setSlowMoCharge] = useState(0);
  const [isSlowMoActive, setIsSlowMoActive] = useState(false);

  const bulletsRef = useRef<Bullet[]>([]);
  const playerRef = useRef<PlayerState>({
    x: 0, y: 0, targetX: 0, targetY: 0,
    trail: [], radius: 20, hitRadius: 15
  });
  const nearMissRingsRef = useRef<NearMissRing[]>([]);
  const comboPopsRef = useRef<ComboPop[]>([]);
  const keysRef = useRef<Set<string>>(new Set());
  const mouseRef = useRef<Vector2>({ x: 0, y: 0 });
  const timeRef = useRef(0);
  const patternTimerRef = useRef(0);
  const difficultyRef = useRef(0);
  const comboTimerRef = useRef(0);
  const slowMoTimerRef = useRef(0);
  const attractTimeRef = useRef(0);
  const lastNearMissRef = useRef(0);
  const screenShakeRef = useRef(0);
  const frameRef = useRef(0);

  // Initialize
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      playerRef.current.x = canvas.width / 2;
      playerRef.current.y = canvas.height / 2;
      playerRef.current.targetX = canvas.width / 2;
      playerRef.current.targetY = canvas.height / 2;
      mouseRef.current.x = canvas.width / 2;
      mouseRef.current.y = canvas.height / 2;
    };
    
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  // Input handlers
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY };
      
      if (gameStateRef.current === 'attract') {
        gameStateRef.current = 'playing';
        setDisplayState('playing');
        setScore(0);
        setCombo(0);
        setSlowMoCharge(0);
        bulletsRef.current = [];
        difficultyRef.current = 0;
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.code);
      
      if (e.code === 'Space') {
        e.preventDefault();
        
        if (gameStateRef.current === 'attract') {
          gameStateRef.current = 'playing';
          setDisplayState('playing');
          setScore(0);
          setCombo(0);
          setSlowMoCharge(0);
          bulletsRef.current = [];
          difficultyRef.current = 0;
        } else if (gameStateRef.current === 'playing' && slowMoCharge >= 100 && !isSlowMoActive) {
          setIsSlowMoActive(true);
          setSlowMoCharge(100);
          slowMoTimerRef.current = 5;
        } else if (gameStateRef.current === 'gameover') {
          gameStateRef.current = 'attract';
          setDisplayState('attract');
          attractTimeRef.current = 0;
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const handleClick = () => {
      if (gameStateRef.current === 'attract') {
        gameStateRef.current = 'playing';
        setDisplayState('playing');
        setScore(0);
        setCombo(0);
        setSlowMoCharge(0);
        bulletsRef.current = [];
        difficultyRef.current = 0;
      } else if (gameStateRef.current === 'gameover') {
        gameStateRef.current = 'attract';
        setDisplayState('attract');
        attractTimeRef.current = 0;
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('click', handleClick);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('click', handleClick);
    };
  }, [isSlowMoActive]);

  // Spawn bullet patterns
  const spawnPattern = useCallback((pattern: number, cx: number, cy: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const difficulty = difficultyRef.current;
    const speedMult = 1 + difficulty * 0.1;
    const countMult = 1 + difficulty * 0.15;
    
    switch (pattern % 6) {
      case 0: { // Radial burst
        const count = Math.floor((16 + Math.random() * 16) * Math.min(countMult, 2));
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + Math.random() * 0.1;
          const speed = (2 + Math.random() * 2) * speedMult;
          bulletsRef.current.push({
            x: cx, y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 8,
            color: COLORS.bulletPrimary,
            trail: []
          });
        }
        break;
      }
      case 1: { // Spiral
        const arms = 3 + Math.floor(Math.random() * 3);
        const time = timeRef.current;
        for (let i = 0; i < arms; i++) {
          const baseAngle = (Math.PI * 2 * i) / arms + time * 0.5;
          for (let j = 0; j < 8; j++) {
            const angle = baseAngle + j * 0.15;
            const speed = (2.5 + j * 0.2) * speedMult;
            bulletsRef.current.push({
              x: cx, y: cy,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              radius: 6,
              color: COLORS.bulletSecondary,
              trail: []
            });
          }
        }
        break;
      }
      case 2: { // Targeted stream
        const player = playerRef.current;
        const dx = player.x - cx;
        const dy = player.y - cy;
        const baseAngle = Math.atan2(dy, dx);
        const count = Math.floor((5 + Math.random() * 5) * Math.min(countMult, 1.5));
        for (let i = 0; i < count; i++) {
          const angle = baseAngle + (Math.random() - 0.5) * 0.3;
          const speed = (3 + Math.random() * 1.5) * speedMult;
          bulletsRef.current.push({
            x: cx, y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 7,
            color: PATTERN_COLORS[2],
            trail: []
          });
        }
        break;
      }
      case 3: { // Wall sweep
        const isHorizontal = Math.random() > 0.5;
        const count = Math.floor((8 + Math.random() * 8) * Math.min(countMult, 1.8));
        for (let i = 0; i < count; i++) {
          const x = isHorizontal ? (canvas.width * i) / count : cx;
          const y = isHorizontal ? cy : (canvas.height * i) / count;
          const angle = isHorizontal ? (Math.random() > 0.5 ? -Math.PI/2 : Math.PI/2) : (Math.random() > 0.5 ? 0 : Math.PI);
          const speed = (2 + Math.random()) * speedMult;
          bulletsRef.current.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 6,
            color: PATTERN_COLORS[3],
            trail: []
          });
        }
        break;
      }
      case 4: { // Orbiters
        const count = 6 + Math.floor(Math.random() * 4);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + timeRef.current;
          const dist = 150 + Math.random() * 100;
          bulletsRef.current.push({
            x: cx + Math.cos(angle) * dist,
            y: cy + Math.sin(angle) * dist,
            vx: Math.cos(angle + Math.PI/2) * 2 * speedMult,
            vy: Math.sin(angle + Math.PI/2) * 2 * speedMult,
            radius: 5,
            color: PATTERN_COLORS[4],
            trail: []
          });
        }
        break;
      }
      case 5: { // Flower pattern
        const petals = 5 + Math.floor(Math.random() * 4);
        const count = 40 * Math.min(countMult, 1.5);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count;
          const petalOffset = Math.sin(angle * petals) * 50;
          const speed = (1.5 + Math.random() * 0.5) * speedMult;
          bulletsRef.current.push({
            x: cx + Math.cos(angle) * petalOffset,
            y: cy + Math.sin(angle) * petalOffset,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 5,
            color: PATTERN_COLORS[5],
            trail: []
          });
        }
        break;
      }
    }
  }, []);

  // Game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;

    const gameLoop = (_timestamp: number) => {
      const dt = 1/60;
      timeRef.current += dt;
      frameRef.current++;
      
      const isSlowMo = isSlowMoActive;
      const timeScale = isSlowMo ? 0.25 : 1;
      
      // Update based on game state
      if (gameStateRef.current === 'attract') {
        attractTimeRef.current += dt;
        const t = attractTimeRef.current;
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const ampX = canvas.width * ATTRACT_AMPLITUDE;
        const ampY = canvas.height * ATTRACT_AMPLITUDE;
        
        playerRef.current.targetX = centerX + Math.sin(ATTRACT_FREQ_X * t) * ampX;
        playerRef.current.targetY = centerY + Math.sin(ATTRACT_FREQ_Y * t) * ampY;
        
        // Simulate near-miss for attract mode visuals
        if (frameRef.current % 60 === 0 && Math.random() > 0.5) {
          const fakeX = playerRef.current.x + (Math.random() - 0.5) * 100;
          const fakeY = playerRef.current.y + (Math.random() - 0.5) * 100;
          nearMissRingsRef.current.push({
            x: fakeX, y: fakeY,
            radius: 0, maxRadius: 80,
            opacity: 0.6
          });
          comboPopsRef.current.push({
            value: Math.floor(Math.random() * 5 + 1) * 100,
            x: fakeX, y: fakeY - 30,
            age: 0
          });
        }
        
        // Spawn patterns for attract
        patternTimerRef.current += dt;
        if (patternTimerRef.current > 2) {
          patternTimerRef.current = 0;
          spawnPattern(Math.floor(t) % 6, canvas.width / 2, canvas.height / 2);
        }
      } else if (gameStateRef.current === 'playing') {
        // Player movement
        const player = playerRef.current;
        
        // Keyboard input
        const speed = 8;
        if (keysRef.current.has('KeyW') || keysRef.current.has('ArrowUp')) player.targetY -= speed;
        if (keysRef.current.has('KeyS') || keysRef.current.has('ArrowDown')) player.targetY += speed;
        if (keysRef.current.has('KeyA') || keysRef.current.has('ArrowLeft')) player.targetX -= speed;
        if (keysRef.current.has('KeyD') || keysRef.current.has('ArrowRight')) player.targetX += speed;
        
        // Mouse takes priority if moved
        if (mouseRef.current.x !== player.x || mouseRef.current.y !== player.y) {
          player.targetX = mouseRef.current.x;
          player.targetY = mouseRef.current.y;
        }
        
        // Clamp to screen
        player.targetX = Math.max(30, Math.min(canvas.width - 30, player.targetX));
        player.targetY = Math.max(30, Math.min(canvas.height - 30, player.targetY));
        
        // Smooth follow
        player.x += (player.targetX - player.x) * 0.15;
        player.y += (player.targetY - player.y) * 0.15;
        
        // Update trail
        player.trail.unshift({ x: player.x, y: player.y });
        if (player.trail.length > 12) player.trail.pop();
        
        // Spawn patterns
        patternTimerRef.current += dt;
        const spawnInterval = Math.max(0.8, 2.5 - difficultyRef.current * 0.2);
        if (patternTimerRef.current > spawnInterval) {
          patternTimerRef.current = 0;
          const patternType = Math.floor(timeRef.current / 10) % 6;
          const numSpawns = 1 + Math.floor(difficultyRef.current / 3);
          
          for (let i = 0; i < numSpawns; i++) {
            const sx = Math.random() * canvas.width;
            const sy = Math.random() * canvas.height;
            spawnPattern(patternType + i, sx, sy);
          }
        }
        
        // Increase difficulty
        difficultyRef.current += dt / 30;
        
        // Slow-mo drain
        if (isSlowMo) {
          slowMoTimerRef.current -= dt;
          setSlowMoCharge(prev => Math.max(0, prev - 20 * dt));
          if (slowMoTimerRef.current <= 0) {
            setIsSlowMoActive(false);
          }
        }
        
        // Combo timer
        if (comboTimerRef.current > 0) {
          comboTimerRef.current -= dt;
          if (comboTimerRef.current <= 0) {
            setCombo(0);
          }
        }
      }

      // Update bullets
      const bulletSpeed = timeScale;
      bulletsRef.current = bulletsRef.current.filter(bullet => {
        // Move bullet
        bullet.x += bullet.vx * bulletSpeed;
        bullet.y += bullet.vy * bulletSpeed;
        
        // Update trail
        bullet.trail.unshift({ x: bullet.x, y: bullet.y });
        if (bullet.trail.length > 6) bullet.trail.pop();
        
        // Check bounds
        const margin = 50;
        if (bullet.x < -margin || bullet.x > canvas.width + margin ||
            bullet.y < -margin || bullet.y > canvas.height + margin) {
          return false;
        }
        
        // Collision with player
        if (gameStateRef.current === 'playing') {
          const player = playerRef.current;
          const dx = bullet.x - player.x;
          const dy = bullet.y - player.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          
          if (dist < bullet.radius + player.hitRadius) {
            gameStateRef.current = 'gameover';
            setDisplayState('gameover');
            setHighScore(prev => Math.max(prev, score));
            screenShakeRef.current = 20;
          }
          
          // Near-miss detection
          const nearMissDist = 50;
          if (dist < nearMissDist && dist > bullet.radius + player.hitRadius + 5) {
            const now = Date.now();
            if (now - lastNearMissRef.current > 100) {
              lastNearMissRef.current = now;
              
              // Add slow-mo charge
              setSlowMoCharge(prev => Math.min(100, prev + 8));
              
              // Build combo
              comboTimerRef.current = 1.5;
              setCombo(prev => {
                const newCombo = prev + 1;
                const multiplier = newCombo >= 20 ? 10 : newCombo >= 15 ? 5 : newCombo >= 10 ? 3 : newCombo >= 5 ? 2 : 1;
                setScore(s => s + 100 * multiplier);
                return newCombo;
              });
              
              // Visual effects
              nearMissRingsRef.current.push({
                x: bullet.x, y: bullet.y,
                radius: 0, maxRadius: 80,
                opacity: 0.7
              });
              
              if (combo > 0 && combo % 5 === 0) {
                comboPopsRef.current.push({
                  value: combo,
                  x: player.x, y: player.y - 50,
                  age: 0
                });
              }
              
              screenShakeRef.current = 3;
            }
          }
        }
        
        return true;
      });

      // Update near-miss rings
      nearMissRingsRef.current = nearMissRingsRef.current.filter(ring => {
        ring.radius += 200 * dt;
        ring.opacity -= dt * 1.5;
        return ring.opacity > 0;
      });

      // Update combo pops
      comboPopsRef.current = comboPopsRef.current.filter(pop => {
        pop.age += dt;
        return pop.age < 1.5;
      });

      // Decay screen shake
      if (screenShakeRef.current > 0) {
        screenShakeRef.current *= 0.9;
        if (screenShakeRef.current < 0.1) screenShakeRef.current = 0;
      }

      // Render
      ctx.save();
      
      // Apply screen shake
      if (screenShakeRef.current > 0) {
        const shakeX = (Math.random() - 0.5) * screenShakeRef.current;
        const shakeY = (Math.random() - 0.5) * screenShakeRef.current;
        ctx.translate(shakeX, shakeY);
      }
      
      // Clear with background
      ctx.fillStyle = COLORS.background;
      ctx.fillRect(-10, -10, canvas.width + 20, canvas.height + 20);
      
      // Draw grid
      ctx.strokeStyle = 'rgba(100, 50, 150, 0.15)';
      ctx.lineWidth = 1;
      const gridSize = 60;
      for (let x = 0; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
      
      // Slow-mo overlay
      if (isSlowMo) {
        ctx.fillStyle = 'rgba(255, 255, 0, 0.05)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      
      // Draw bullet trails
      bulletsRef.current.forEach(bullet => {
        bullet.trail.forEach((pos, i) => {
          const alpha = (1 - i / bullet.trail.length) * 0.4;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, bullet.radius * (1 - i / bullet.trail.length * 0.5), 0, Math.PI * 2);
          ctx.fillStyle = bullet.color.replace(')', `, ${alpha})`).replace('rgb', 'rgba').replace('#', '');
          const hex = bullet.color;
          const r = parseInt(hex.slice(1, 3), 16);
          const g = parseInt(hex.slice(3, 5), 16);
          const b = parseInt(hex.slice(5, 7), 16);
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
          ctx.fill();
        });
      });
      
      // Draw bullets
      bulletsRef.current.forEach(bullet => {
        // Glow
        const gradient = ctx.createRadialGradient(
          bullet.x, bullet.y, 0,
          bullet.x, bullet.y, bullet.radius * 2.5
        );
        const hex = bullet.color;
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.8)`);
        gradient.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.3)`);
        gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius * 2.5, 0, Math.PI * 2);
        ctx.fill();
        
        // Core
        ctx.fillStyle = bullet.color;
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.beginPath();
        ctx.arc(bullet.x - bullet.radius * 0.3, bullet.y - bullet.radius * 0.3, bullet.radius * 0.4, 0, Math.PI * 2);
        ctx.fill();
      });
      
      // Draw near-miss rings
      nearMissRingsRef.current.forEach(ring => {
        ctx.strokeStyle = `rgba(0, 255, 255, ${ring.opacity})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.stroke();
      });
      
      // Draw player
      const player = playerRef.current;
      
      // Player trail
      player.trail.forEach((pos, i) => {
        const alpha = (1 - i / player.trail.length) * 0.4;
        ctx.fillStyle = `rgba(0, 255, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, player.radius * (1 - i / player.trail.length * 0.6), 0, Math.PI * 2);
        ctx.fill();
      });
      
      // Player glow
      const pulseScale = 1 + Math.sin(timeRef.current * 6) * 0.1;
      const playerGradient = ctx.createRadialGradient(
        player.x, player.y, 0,
        player.x, player.y, player.radius * 3 * pulseScale
      );
      const playerColor = isSlowMo ? COLORS.slowMoActive : COLORS.playerCore;
      const pr = parseInt(playerColor.slice(1, 3), 16);
      const pg = parseInt(playerColor.slice(3, 5), 16);
      const pb = parseInt(playerColor.slice(5, 7), 16);
      playerGradient.addColorStop(0, `rgba(${pr}, ${pg}, ${pb}, 0.9)`);
      playerGradient.addColorStop(0.4, `rgba(${pr}, ${pg}, ${pb}, 0.4)`);
      playerGradient.addColorStop(1, `rgba(${pr}, ${pg}, ${pb}, 0)`);
      ctx.fillStyle = playerGradient;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius * 3 * pulseScale, 0, Math.PI * 2);
      ctx.fill();
      
      // Player core
      ctx.fillStyle = playerColor;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
      ctx.fill();
      
      // Player inner highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(player.x - player.radius * 0.25, player.y - player.radius * 0.25, player.radius * 0.5, 0, Math.PI * 2);
      ctx.fill();
      
      // Draw combo pops
      comboPopsRef.current.forEach(pop => {
        const scale = 1 + pop.age * 0.5;
        const alpha = 1 - pop.age / 1.5;
        ctx.fillStyle = `rgba(0, 255, 102, ${alpha})`;
        ctx.font = `bold ${24 * scale}px Orbitron, monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`${pop.value}`, pop.x, pop.y - pop.age * 30);
      });
      
      // Scanlines effect
      ctx.fillStyle = 'rgba(0, 0, 0, 0.03)';
      for (let y = 0; y < canvas.height; y += 4) {
        ctx.fillRect(0, y, canvas.width, 2);
      }
      
      ctx.restore();
      
      animationId = requestAnimationFrame(gameLoop);
    };

    animationId = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(animationId);
  }, [isSlowMoActive, spawnPattern, combo, score]);

  const getMultiplier = (c: number) => {
    if (c >= 20) return 10;
    if (c >= 15) return 5;
    if (c >= 10) return 3;
    if (c >= 5) return 2;
    return 1;
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0a0a0f]">
      <canvas
        ref={canvasRef}
        className="absolute inset-0"
      />
      
      {/* HUD */}
      <div className="absolute top-4 left-4 font-orbitron text-cyan-400">
        <div className="text-2xl font-bold">SCORE: {score.toLocaleString()}</div>
        <div className="text-sm text-purple-400 opacity-70">HIGH: {highScore.toLocaleString()}</div>
      </div>
      
      {/* Slow-Mo Meter */}
      <div className="absolute top-4 right-4">
        <div className="text-xs text-yellow-400 mb-1 font-orbitron">SLOW-MO</div>
        <div className="w-48 h-4 bg-purple-950 rounded-full overflow-hidden border border-purple-800">
          <div 
            className={`h-full transition-all duration-100 rounded-full ${
              slowMoCharge >= 100 ? 'bg-gradient-to-r from-yellow-400 to-cyan-400 animate-pulse' : 'bg-gradient-to-r from-yellow-400 to-cyan-300'
            }`}
            style={{ width: `${slowMoCharge}%` }}
          />
        </div>
        {slowMoCharge >= 100 && !isSlowMoActive && (
          <div className="text-xs text-cyan-400 mt-1 font-orbitron animate-pulse">PRESS SPACE</div>
        )}
      </div>
      
      {/* Combo */}
      {combo > 0 && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-center">
          <div 
            className={`font-orbitron font-bold text-4xl transition-all ${
              combo >= 20 ? 'text-cyan-400' : combo >= 10 ? 'text-pink-400' : 'text-green-400'
            }`}
            style={{ 
              transform: `scale(${1 + Math.min(combo, 20) * 0.02})`,
              textShadow: `0 0 ${10 + combo}px currentColor`
            }}
          >
            {combo} COMBO
          </div>
          <div className="text-2xl text-yellow-400 font-orbitron">
            ×{getMultiplier(combo)} MULTIPLIER
          </div>
        </div>
      )}
      
      {/* Attract Mode */}
      {displayState === 'attract' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <div className="text-6xl font-bold font-orbitron text-cyan-400 animate-pulse mb-4" style={{ textShadow: '0 0 30px #00ffff' }}>
              NEON DODGE
            </div>
            <div className="text-xl font-orbitron text-purple-400 animate-pulse">
              ATTRACT MODE
            </div>
            <div className="mt-8 text-lg font-orbitron text-pink-400 animate-pulse">
              PRESS SPACE OR MOVE MOUSE TO START
            </div>
          </div>
        </div>
      )}
      
      {/* Game Over */}
      {displayState === 'gameover' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60">
          <div className="text-center">
            <div className="text-5xl font-bold font-orbitron text-red-500 mb-4" style={{ textShadow: '0 0 20px #ff0033' }}>
              GAME OVER
            </div>
            <div className="text-2xl font-orbitron text-cyan-400 mb-2">
              FINAL SCORE: {score.toLocaleString()}
            </div>
            {score >= highScore && score > 0 && (
              <div className="text-xl font-orbitron text-yellow-400 mb-4 animate-pulse">
                ★ NEW HIGH SCORE ★
              </div>
            )}
            <div className="text-lg font-orbitron text-purple-400 animate-pulse">
              PRESS SPACE TO CONTINUE
            </div>
          </div>
        </div>
      )}
      
      {/* Controls hint */}
      {displayState === 'playing' && score < 500 && (
        <div className="absolute bottom-4 right-4 text-xs font-orbitron text-purple-600">
          MOUSE or WASD to move • SPACE for slow-mo
        </div>
      )}
    </div>
  );
}