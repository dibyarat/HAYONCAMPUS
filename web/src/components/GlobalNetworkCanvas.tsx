import { useEffect, useRef } from 'react'
import * as THREE from 'three'

type GlobalNetworkCanvasProps = {
  variant?: 'hero' | 'globe'
  className?: string
}

/**
 * Lightweight, theme-aware Three.js 3D animation representing borderless
 * verified student connections across the world.
 * - Transparent WebGL canvas (no background gradients)
 * - Adapts Electric Blue / Vibrant Pink / Deep Teal tones to light & dark theme
 * - Reacts smoothly to pointer movement
 * - Respects prefers-reduced-motion and disposes all GPU resources on unmount
 */
export function GlobalNetworkCanvas({
  variant = 'globe',
  className = '',
}: GlobalNetworkCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch {
      return
    }

    const scene = new THREE.Scene()
    const width = container.clientWidth || 320
    const height = container.clientHeight || 320

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100)
    camera.position.z = variant === 'hero' ? 7.5 : 4.4

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.setClearColor(0x000000, 0)
    container.appendChild(renderer.domElement)

    const isDark = () => {
      const explicit = document.documentElement.dataset.theme
      if (explicit === 'dark') return true
      if (explicit === 'light') return false
      return window.matchMedia('(prefers-color-scheme: dark)').matches
    }

    const palette = () =>
      isDark()
        ? {
            primary: 0xc6ff33, // Acid Lime #C6FF33
            secondary: 0x7d39eb, // Brand Violet #7D39EB
            tertiary: 0xffffff, // Crisp White #FFFFFF
            wire: 0x3f3f4a,
          }
        : {
            primary: 0x7d39eb, // Brand Violet #7D39EB
            secondary: 0x000000, // Jet Black #000000
            tertiary: 0x84cc16, // Grounded Lime
            wire: 0xb4b4c2,
          }

    const group = new THREE.Group()
    scene.add(group)

    const disposables: Array<{ dispose: () => void }> = []
    let wireMat: THREE.MeshBasicMaterial | null = null
    let ringMat1: THREE.MeshBasicMaterial | null = null
    let ringMat2: THREE.MeshBasicMaterial | null = null
    let lineMat: THREE.LineBasicMaterial | null = null

    if (variant === 'globe') {
      const colors = palette()

      // Geodesic wireframe globe
      const icoGeo = new THREE.IcosahedronGeometry(1.45, 2)
      wireMat = new THREE.MeshBasicMaterial({
        color: colors.wire,
        wireframe: true,
        transparent: true,
        opacity: isDark() ? 0.35 : 0.28,
      })
      const globe = new THREE.Mesh(icoGeo, wireMat)
      group.add(globe)
      disposables.push(icoGeo, wireMat)

      // Orbital ring 1 (Electric Blue)
      const ringGeo1 = new THREE.TorusGeometry(1.88, 0.008, 8, 96)
      ringMat1 = new THREE.MeshBasicMaterial({
        color: colors.primary,
        transparent: true,
        opacity: 0.55,
      })
      const ring1 = new THREE.Mesh(ringGeo1, ringMat1)
      ring1.rotation.x = Math.PI * 0.38
      ring1.rotation.y = Math.PI * 0.14
      group.add(ring1)
      disposables.push(ringGeo1, ringMat1)

      // Orbital ring 2 (Deep Teal)
      const ringGeo2 = new THREE.TorusGeometry(2.12, 0.007, 8, 96)
      ringMat2 = new THREE.MeshBasicMaterial({
        color: colors.tertiary,
        transparent: true,
        opacity: 0.45,
      })
      const ring2 = new THREE.Mesh(ringGeo2, ringMat2)
      ring2.rotation.x = -Math.PI * 0.3
      ring2.rotation.y = Math.PI * 0.42
      group.add(ring2)
      disposables.push(ringGeo2, ringMat2)

      // Verified student nodes distributed on the sphere (Fibonacci sphere!)
      const nodeCount = 42
      const positions = new Float32Array(nodeCount * 3)
      const nodeColors = new Float32Array(nodeCount * 3)
      const cPrimary = new THREE.Color(colors.primary)
      const cSecondary = new THREE.Color(colors.secondary)
      const cTertiary = new THREE.Color(colors.tertiary)
      const goldenAngle = Math.PI * (3 - Math.sqrt(5))

      for (let i = 0; i < nodeCount; i++) {
        const y = 1 - (i / (nodeCount - 1)) * 2
        const r = Math.sqrt(1 - y * y)
        const theta = goldenAngle * i
        const radius = 1.48
        positions[i * 3] = Math.cos(theta) * r * radius
        positions[i * 3 + 1] = y * radius
        positions[i * 3 + 2] = Math.sin(theta) * r * radius

        const c = i % 5 === 0 ? cSecondary : i % 3 === 0 ? cTertiary : cPrimary
        nodeColors[i * 3] = c.r
        nodeColors[i * 3 + 1] = c.g
        nodeColors[i * 3 + 2] = c.b
      }

      const ptsGeo = new THREE.BufferGeometry()
      ptsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      ptsGeo.setAttribute('color', new THREE.BufferAttribute(nodeColors, 3))
      const ptsMat = new THREE.PointsMaterial({
        size: 0.085,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
      })
      const points = new THREE.Points(ptsGeo, ptsMat)
      group.add(points)
      disposables.push(ptsGeo, ptsMat)
    } else {
      // Hero variant: subtle floating 3D constellation network
      const colors = palette()
      const count = 48
      const pts: THREE.Vector3[] = []
      const positions = new Float32Array(count * 3)
      const nodeColors = new Float32Array(count * 3)
      const cPrimary = new THREE.Color(colors.primary)
      const cSecondary = new THREE.Color(colors.secondary)
      const cTertiary = new THREE.Color(colors.tertiary)

      // Deterministic pseudo-random distribution for clean hydration
      let seed = 42
      const nextRand = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296
        return seed / 4294967296
      }

      for (let i = 0; i < count; i++) {
        const x = (nextRand() - 0.5) * 11
        const y = (nextRand() - 0.5) * 5.2
        const z = (nextRand() - 0.5) * 3.5
        pts.push(new THREE.Vector3(x, y, z))
        positions[i * 3] = x
        positions[i * 3 + 1] = y
        positions[i * 3 + 2] = z

        const c = i % 6 === 0 ? cSecondary : i % 3 === 0 ? cTertiary : cPrimary
        nodeColors[i * 3] = c.r
        nodeColors[i * 3 + 1] = c.g
        nodeColors[i * 3 + 2] = c.b
      }

      const ptsGeo = new THREE.BufferGeometry()
      ptsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      ptsGeo.setAttribute('color', new THREE.BufferAttribute(nodeColors, 3))
      const ptsMat = new THREE.PointsMaterial({
        size: 0.08,
        vertexColors: true,
        transparent: true,
        opacity: 0.72,
      })
      group.add(new THREE.Points(ptsGeo, ptsMat))
      disposables.push(ptsGeo, ptsMat)

      // Connect nearby student nodes with crisp hairline segments
      const lineVerts: number[] = []
      for (let i = 0; i < count; i++) {
        for (let j = i + 1; j < count; j++) {
          if (pts[i].distanceTo(pts[j]) < 2.2) {
            lineVerts.push(pts[i].x, pts[i].y, pts[i].z, pts[j].x, pts[j].y, pts[j].z)
          }
        }
      }
      const lineGeo = new THREE.BufferGeometry()
      lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3))
      lineMat = new THREE.LineBasicMaterial({
        color: colors.wire,
        transparent: true,
        opacity: isDark() ? 0.28 : 0.2,
      })
      group.add(new THREE.LineSegments(lineGeo, lineMat))
      disposables.push(lineGeo, lineMat)
    }

    // Smooth pointer parallax
    let targetRotX = 0
    let targetRotY = 0
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2
      const ny = (e.clientY / window.innerHeight - 0.5) * 2
      targetRotY = nx * 0.25
      targetRotX = ny * 0.18
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })

    // Live theme sync when user toggles Day/Night mode
    const themeObserver = new MutationObserver(() => {
      const c = palette()
      if (wireMat) {
        wireMat.color.setHex(c.wire)
        wireMat.opacity = isDark() ? 0.35 : 0.28
      }
      if (ringMat1) ringMat1.color.setHex(c.primary)
      if (ringMat2) ringMat2.color.setHex(c.tertiary)
      if (lineMat) {
        lineMat.color.setHex(c.wire)
        lineMat.opacity = isDark() ? 0.28 : 0.2
      }
    })
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })

    // Responsive resize
    const ro = new ResizeObserver(() => {
      if (!container) return
      const w = container.clientWidth
      const h = container.clientHeight
      if (w === 0 || h === 0) return
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    ro.observe(container)

    let rafId = 0
    const clock = new THREE.Clock()

    const animate = () => {
      const t = clock.getElapsedTime()
      if (!reducedMotion) {
        if (variant === 'globe') {
          group.rotation.y = t * 0.18 + targetRotY
          group.rotation.x += (targetRotX - group.rotation.x) * 0.05
        } else {
          group.rotation.y = Math.sin(t * 0.12) * 0.12 + targetRotY * 0.4
          group.rotation.x += (targetRotX * 0.35 - group.rotation.x) * 0.04
          group.position.y = Math.sin(t * 0.35) * 0.12
        }
      }
      renderer.render(scene, camera)
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(animate)
      }
    }
    animate()

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('pointermove', onPointerMove)
      themeObserver.disconnect()
      ro.disconnect()
      disposables.forEach((d) => d.dispose())
      renderer.dispose()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [variant])

  return <div ref={containerRef} className={className} aria-hidden="true" />
}
