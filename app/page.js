'use client';

import { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';

const WORLD_WIDTH = 960;
const WORLD_HEIGHT = 540;

export default function Home() {
  return (
    <main>
      <h1>Happy Wheels: Pogo Trial</h1>
      <p>Launch Pogo Stickman across the gauntlet, reach the green goal, and avoid the spikes.</p>
      <div className="canvas-wrapper">
        <GameCanvas />
      </div>
      <div className="controls">
        <span>Controls</span>
        Space: Compress pogo · Shift: Boost hop · Arrow Keys: Lean &amp; nudge · R: Reset level
      </div>
      <p className="footer-note">Physics powered by Matter.js · Built for Next.js</p>
    </main>
  );
}

function GameCanvas() {
  const sceneRef = useRef(null);
  const engineRef = useRef(null);
  const heroCompositeRef = useRef(null);
  const heroPartsRef = useRef([]);
  const hazardBodiesRef = useRef([]);
  const [status, setStatus] = useState('Reach the finish line!');
  const [completed, setCompleted] = useState(false);
  const completedRef = useRef(false);
  const resetPendingRef = useRef(false);

  useEffect(() => {
    const engine = Matter.Engine.create({
      enableSleeping: false
    });
    engine.gravity.y = 1.2;
    engineRef.current = engine;

    const render = Matter.Render.create({
      element: sceneRef.current,
      engine,
      options: {
        width: WORLD_WIDTH,
        height: WORLD_HEIGHT,
        wireframes: false,
        background: '#0f172a'
      }
    });

    const runner = Matter.Runner.create();
    const world = engine.world;

    const ground = Matter.Bodies.rectangle(WORLD_WIDTH / 2, WORLD_HEIGHT - 40, WORLD_WIDTH, 60, {
      isStatic: true,
      render: { fillStyle: '#1e293b' }
    });

    const leftWall = Matter.Bodies.rectangle(-40, WORLD_HEIGHT / 2, 80, WORLD_HEIGHT, {
      isStatic: true,
      render: { visible: false }
    });

    const rightWall = Matter.Bodies.rectangle(WORLD_WIDTH + 40, WORLD_HEIGHT / 2, 80, WORLD_HEIGHT, {
      isStatic: true,
      render: { visible: false }
    });

    const ramp = Matter.Bodies.rectangle(360, WORLD_HEIGHT - 160, 220, 20, {
      isStatic: true,
      angle: -0.35,
      render: { fillStyle: '#334155' }
    });

    const ledge = Matter.Bodies.rectangle(720, WORLD_HEIGHT - 240, 200, 20, {
      isStatic: true,
      render: { fillStyle: '#334155' }
    });

    const kicker = Matter.Bodies.rectangle(560, WORLD_HEIGHT - 90, 90, 20, {
      isStatic: true,
      angle: 0.4,
      render: { fillStyle: '#475569' }
    });

    const finishSensor = Matter.Bodies.rectangle(WORLD_WIDTH - 80, WORLD_HEIGHT - 180, 80, 220, {
      isStatic: true,
      isSensor: true,
      label: 'finish',
      render: { fillStyle: 'rgba(34, 197, 94, 0.4)' }
    });
    const finishPole = Matter.Bodies.rectangle(WORLD_WIDTH - 120, WORLD_HEIGHT - 220, 12, 260, {
      isStatic: true,
      render: { fillStyle: '#94a3b8' }
    });

    const finishFlag = Matter.Bodies.rectangle(WORLD_WIDTH - 90, WORLD_HEIGHT - 320, 80, 60, {
      isStatic: true,
      render: { fillStyle: '#22c55e' }
    });

    const spikeStrip = createSpikeStrip({
      count: 12,
      startX: 230,
      startY: WORLD_HEIGHT - 70,
      gap: 28,
      scale: 28
    });

    const pitSpikes = createSpikeStrip({
      count: 8,
      startX: 680,
      startY: WORLD_HEIGHT - 70,
      gap: 28,
      scale: 26
    });

    hazardBodiesRef.current = [...spikeStrip, ...pitSpikes];

    const heroComposite = createHero({ x: 120, y: WORLD_HEIGHT - 180 });
    heroCompositeRef.current = heroComposite;
    heroPartsRef.current = heroComposite.bodies;

    Matter.Composite.add(world, [
      ground,
      leftWall,
      rightWall,
      ramp,
      ledge,
      kicker,
      finishPole,
      finishFlag,
      finishSensor,
      heroComposite,
      ...spikeStrip,
      ...pitSpikes
    ]);

    Matter.Render.run(render);
    Matter.Runner.run(runner, engine);

    Matter.Events.on(engine, 'afterUpdate', () => {
      const heroTorso = heroComposite.bodies.find(body => body.label === 'heroTorso');
      if (!heroTorso) {
        return;
      }
      if (heroTorso.position.y > WORLD_HEIGHT + 200 && !resetPendingRef.current) {
        resetPendingRef.current = true;
        setStatus('You wiped out! Press R to try again.');
      }
    });

    Matter.Events.on(engine, 'collisionStart', event => {
      if (resetPendingRef.current) return;
      for (const pair of event.pairs) {
        const { bodyA, bodyB } = pair;
        const collidedWithHero =
          heroPartsRef.current.includes(bodyA) || heroPartsRef.current.includes(bodyB);
        const involvesHazard =
          hazardBodiesRef.current.includes(bodyA) || hazardBodiesRef.current.includes(bodyB);
        if (collidedWithHero && involvesHazard) {
          setStatus('Ouch! Press R to reset.');
          resetPendingRef.current = true;
          break;
        }
        if (
          collidedWithHero &&
          (bodyA.label === 'finish' || bodyB.label === 'finish') &&
          !completedRef.current
        ) {
          completedRef.current = true;
          setCompleted(true);
          setStatus('Victory! You cleared the course!');
        }
      }
    });

    const resetGame = worldRef => {
      const worldToUse = worldRef || engineRef.current.world;
      if (!worldToUse) return;

      completedRef.current = false;
      setCompleted(false);
      setStatus('Back in action! Reach the finish line!');
      resetPendingRef.current = false;

      const hero = heroCompositeRef.current;
      if (!hero) return;

      hero.bodies.forEach((body, index) => {
        const offsetY = index * 8;
        Matter.Body.setVelocity(body, { x: 0, y: 0 });
        Matter.Body.setAngularVelocity(body, 0);
        Matter.Body.setPosition(body, {
          x: 140,
          y: WORLD_HEIGHT - 260 + offsetY
        });
        Matter.Body.setAngle(body, 0);
      });
    };

    const handleKeyDown = event => {
      if (!engineRef.current || !heroCompositeRef.current) return;
      const world = engineRef.current.world;
      const heroTorso = heroCompositeRef.current.bodies.find(body => body.label === 'heroTorso');
      const pogoStick = heroCompositeRef.current.bodies.find(body => body.label === 'pogoStick');
      const pogoFoot = heroCompositeRef.current.bodies.find(body => body.label === 'pogoFoot');
      if (!heroTorso || !pogoStick || !pogoFoot) return;

      switch (event.code) {
        case 'Space': {
          Matter.Body.applyForce(pogoStick, pogoStick.position, { x: 0, y: 0.08 });
          Matter.Body.applyForce(pogoFoot, pogoFoot.position, { x: 0, y: 0.08 });
          break;
        }
        case 'ArrowLeft': {
          Matter.Body.applyTorque(heroTorso, -0.02);
          Matter.Body.applyForce(heroTorso, heroTorso.position, { x: -0.02, y: 0 });
          break;
        }
        case 'ArrowRight': {
          Matter.Body.applyTorque(heroTorso, 0.02);
          Matter.Body.applyForce(heroTorso, heroTorso.position, { x: 0.02, y: 0 });
          break;
        }
        case 'ArrowUp': {
          Matter.Body.applyForce(heroTorso, heroTorso.position, { x: 0, y: -0.05 });
          break;
        }
        case 'ShiftLeft':
        case 'ShiftRight': {
          Matter.Body.applyForce(pogoStick, pogoStick.position, { x: 0, y: -0.06 });
          Matter.Body.applyForce(heroTorso, heroTorso.position, { x: 0, y: -0.04 });
          break;
        }
        case 'KeyR': {
          event.preventDefault();
          resetGame(world);
          break;
        }
        default:
          break;
      }
    };

    const handleKeyUp = event => {
      if (!engineRef.current || !heroCompositeRef.current) return;
      const heroTorso = heroCompositeRef.current.bodies.find(body => body.label === 'heroTorso');
      const pogoStick = heroCompositeRef.current.bodies.find(body => body.label === 'pogoStick');
      if (!heroTorso || !pogoStick) return;

      switch (event.code) {
        case 'Space': {
          Matter.Body.applyForce(pogoStick, pogoStick.position, { x: 0, y: -0.12 });
          Matter.Body.applyForce(heroTorso, heroTorso.position, { x: 0, y: -0.1 });
          break;
        }
        default:
          break;
      }
    };

    const handleResetKey = event => {
      if (event.code === 'KeyR') {
        event.preventDefault();
        resetGame();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('keydown', handleResetKey);

    const cleanup = () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('keydown', handleResetKey);
      Matter.Render.stop(render);
      Matter.Runner.stop(runner);
      if (render.canvas) {
        render.canvas.remove();
      }
      Matter.World.clear(world, false);
      Matter.Engine.clear(engine);
    };

    return cleanup;
  }, []);

  return (
    <>
      <div ref={sceneRef} />
      <p className="footer-note">{status}</p>
    </>
  );
}

function createHero({ x, y }) {
  const torso = Matter.Bodies.rectangle(x, y - 40, 36, 60, {
    label: 'heroTorso',
    density: 0.003,
    friction: 0.9,
    frictionAir: 0.002,
    restitution: 0.05,
    render: {
      fillStyle: '#f97316'
    }
  });

  const head = Matter.Bodies.circle(x, y - 90, 16, {
    label: 'heroHead',
    density: 0.001,
    frictionAir: 0.002,
    restitution: 0.4,
    render: {
      fillStyle: '#facc15'
    }
  });

  const pogoStick = Matter.Bodies.rectangle(x, y + 20, 16, 110, {
    label: 'pogoStick',
    density: 0.005,
    friction: 1.2,
    restitution: 0.2,
    render: {
      fillStyle: '#3b82f6'
    }
  });

  const pogoFoot = Matter.Bodies.rectangle(x, y + 80, 54, 16, {
    label: 'pogoFoot',
    density: 0.004,
    friction: 1.6,
    restitution: 0.05,
    chamfer: { radius: 6 },
    render: {
      fillStyle: '#0ea5e9'
    }
  });

  const torsoHead = Matter.Constraint.create({
    bodyA: torso,
    pointA: { x: 0, y: -30 },
    bodyB: head,
    pointB: { x: 0, y: 16 },
    stiffness: 0.6,
    damping: 0.08
  });

  const torsoStick = Matter.Constraint.create({
    bodyA: torso,
    pointA: { x: 0, y: 30 },
    bodyB: pogoStick,
    pointB: { x: 0, y: -50 },
    stiffness: 0.45,
    damping: 0.12
  });

  const stickFoot = Matter.Constraint.create({
    bodyA: pogoStick,
    pointA: { x: 0, y: 55 },
    bodyB: pogoFoot,
    pointB: { x: 0, y: -6 },
    stiffness: 0.65,
    damping: 0.1
  });

  const pogoSpring = Matter.Constraint.create({
    bodyA: torso,
    pointA: { x: 0, y: 20 },
    bodyB: pogoFoot,
    pointB: { x: 0, y: -6 },
    stiffness: 0.0008,
    damping: 0.08,
    length: 140
  });

  const sideStrutLeft = Matter.Constraint.create({
    bodyA: torso,
    pointA: { x: -12, y: 26 },
    bodyB: pogoStick,
    pointB: { x: -6, y: -36 },
    stiffness: 0.2,
    damping: 0.05
  });

  const sideStrutRight = Matter.Constraint.create({
    bodyA: torso,
    pointA: { x: 12, y: 26 },
    bodyB: pogoStick,
    pointB: { x: 6, y: -36 },
    stiffness: 0.2,
    damping: 0.05
  });

  const heroComposite = Matter.Composite.create({ label: 'heroComposite' });
  Matter.Composite.add(heroComposite, [
    torso,
    head,
    pogoStick,
    pogoFoot,
    torsoHead,
    torsoStick,
    stickFoot,
    pogoSpring,
    sideStrutLeft,
    sideStrutRight
  ]);

  return heroComposite;
}

function createSpikeStrip({ count, startX, startY, gap, scale }) {
  const spikes = [];
  for (let i = 0; i < count; i += 1) {
    const x = startX + i * gap;
    const spike = Matter.Bodies.polygon(x, startY, 3, scale, {
      isStatic: true,
      label: 'spike',
      angle: Math.PI,
      render: { fillStyle: '#ef4444' }
    });
    spikes.push(spike);
  }
  return spikes;
}
