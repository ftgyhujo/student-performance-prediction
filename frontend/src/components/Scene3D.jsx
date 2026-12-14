import { useEffect, useRef } from 'react'
import * as THREE from 'three'

/** Animated 3D scene: wireframe knowledge-sphere, orbiting rings,
 *  floating performance bars and particles. Reacts to mouse movement. */
export default function Scene3D({ height = 340 }) {
  const mount = useRef(null)

  useEffect(() => {
    const el = mount.current
    if (!el) return
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(50, el.clientWidth / height, 0.1, 100)
    camera.position.set(0, 1.6, 11)
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(el.clientWidth, height)
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    el.appendChild(renderer.domElement)

    scene.add(new THREE.AmbientLight(0xffffff, 0.7))
    const key = new THREE.PointLight(0x38bdf8, 60); key.position.set(6, 6, 6); scene.add(key)
    const fill = new THREE.PointLight(0xa855f7, 45); fill.position.set(-7, -3, 4); scene.add(fill)

    const group = new THREE.Group(); scene.add(group)

    // Central wireframe sphere + solid core
    const sphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.15, 2),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, wireframe: true, transparent: true, opacity: 0.75 }))
    group.add(sphere)
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.25, 1),
      new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.25, metalness: 0.55, flatShading: true }))
    group.add(core)

    // Orbit rings
    const rings = []
    ;[[3.1, 0x22d3ee, 1.15], [3.55, 0xa855f7, 0.55], [3.95, 0x3b82f6, 1.75]].forEach(([r, c, tilt]) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 12, 140),
        new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85 }))
      ring.rotation.x = tilt; group.add(ring); rings.push(ring)
    })

    // Orbiting student nodes
    const nodes = []
    for (let i = 0; i < 14; i++) {
      const n = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16),
        new THREE.MeshStandardMaterial({ color: [0x22d3ee, 0xa855f7, 0x34d399, 0xfbbf24][i % 4],
          emissive: [0x0891b2, 0x7e22ce, 0x059669, 0xd97706][i % 4], emissiveIntensity: 0.7 }))
      n.userData = { angle: (i / 14) * Math.PI * 2, radius: 3.35 + (i % 3) * 0.35, speed: 0.25 + (i % 4) * 0.05 }
      group.add(n); nodes.push(n)
    }

    // Floating 3D performance bars
    const bars = []
    ;[-4.6, -3.9, 3.9, 4.6].forEach((x, i) => {
      const h = [1.4, 2.3, 2.0, 2.9][i]
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, h, 0.42),
        new THREE.MeshStandardMaterial({ color: [0x2563eb, 0x7c3aed, 0x06b6d4, 0x10b981][i],
          roughness: 0.3, metalness: 0.35, transparent: true, opacity: 0.92 }))
      bar.position.set(x, -1.7 + h / 2, -0.6); bar.userData = { baseY: bar.position.y, phase: i * 1.3 }
      group.add(bar); bars.push(bar)
    })

    // Particles
    const pGeo = new THREE.BufferGeometry()
    const pos = new Float32Array(420 * 3)
    for (let i = 0; i < pos.length; i++) pos[i] = (Math.random() - 0.5) * 17
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const particles = new THREE.Points(pGeo,
      new THREE.PointsMaterial({ color: 0x93c5fd, size: 0.045, transparent: true, opacity: 0.8 }))
    scene.add(particles)

    let mx = 0, my = 0
    const onMove = e => {
      mx = (e.clientX / innerWidth - 0.5) * 0.7
      my = (e.clientY / innerHeight - 0.5) * 0.45
    }
    addEventListener('mousemove', onMove)
    const onResize = () => {
      camera.aspect = el.clientWidth / height; camera.updateProjectionMatrix()
      renderer.setSize(el.clientWidth, height)
    }
    addEventListener('resize', onResize)

    const clock = new THREE.Clock(); let raf
    const animate = () => {
      raf = requestAnimationFrame(animate)
      const t = clock.getElapsedTime()
      sphere.rotation.y = t * 0.22; sphere.rotation.x = Math.sin(t * 0.3) * 0.18
      core.rotation.y = -t * 0.35; core.rotation.z = t * 0.12
      core.position.y = Math.sin(t * 1.1) * 0.14
      rings.forEach((r, i) => { r.rotation.z = t * (0.12 + i * 0.05); r.rotation.y = t * 0.08 })
      nodes.forEach(n => {
        const a = n.userData.angle + t * n.userData.speed
        n.position.set(Math.cos(a) * n.userData.radius, Math.sin(a * 1.6) * 0.85, Math.sin(a) * n.userData.radius * 0.55)
      })
      bars.forEach(b => { b.position.y = b.userData.baseY + Math.sin(t * 1.4 + b.userData.phase) * 0.16
                          b.rotation.y = Math.sin(t * 0.7 + b.userData.phase) * 0.35 })
      particles.rotation.y = t * 0.025
      group.rotation.y += (mx - group.rotation.y) * 0.045
      group.rotation.x += (my - group.rotation.x) * 0.045
      group.position.y = Math.sin(t * 0.8) * 0.1
      renderer.render(scene, camera)
    }
    animate()
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('mousemove', onMove); removeEventListener('resize', onResize)
      renderer.dispose(); el.removeChild(renderer.domElement)
      scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.() })
    }
  }, [height])

  return <div ref={mount} style={{ height }} className="w-full [&>canvas]:block" aria-hidden="true" />
}
