// One body: the Sun, a planet, the Moon or the space station. A click selects it.
//
// refs.current[id] is the body and refs.current[id + 'Spin'] the part that turns. Scene.jsx moves both.
// Facts: config/planets.json. Look: config/solar/look.json.
import { Component, Suspense, useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import { useLoader } from '@react-three/fiber'
import { AdditiveBlending, BackSide, Box3, DoubleSide, LoadingManager, SRGBColorSpace, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import wasm from 'three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url'
import wrapper from 'three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url'
import look from '../../../config/solar/look.json'
import { degreesToRadians } from '../../../physics/formulas'
import Earth from './Earth'
import glowVertex from './shaders/glow.vert.glsl?raw'
import glowFragment from './shaders/glow.frag.glsl?raw'
import ringsVertex from './shaders/rings.vert.glsl?raw'
import ringsFragment from './shaders/rings.frag.glsl?raw'

const CLICK_MOVES_LESS_THAN_PX = 5 // a longer move is a drag of the camera
const publicUrl = path => import.meta.env.BASE_URL + path.slice(1)

// The model of the station is packed. Its unpacker is served from this site and not from another server.
const manager = new LoadingManager()
manager.setURLModifier(url => url.endsWith('.wasm') ? wasm : wrapper)
const unpacker = new DRACOLoader(manager)
const useUnpacker = loader => loader.setDRACOLoader(unpacker)

/** Shows the fallback when a picture or a model cannot be loaded. */
class LoadGuard extends Component {
  state = { hasFailed: false }
  static getDerivedStateFromError() { return { hasFailed: true } }
  render() {
    const { fallback, children } = this.props
    return this.state.hasFailed ? fallback : <Suspense fallback={fallback}>{children}</Suspense>
  }
}

function Station({ body }) {
  const { scene } = useLoader(GLTFLoader, publicUrl(body.model), useUnpacker)
  const { scale, center } = useMemo(() => {
    const box = new Box3().setFromObject(scene)
    const scale = 2 * body.sceneRadius / Math.max(...box.getSize(new Vector3()).toArray())
    return { scale, center: box.getCenter(new Vector3()).multiplyScalar(-scale) }
  }, [scene, body])
  return <group scale={scale} position={center}><primitive object={scene}/></group>
}

function Surface({ id, body, brightness }) {
  const texture = useTexture(publicUrl(body.texture))
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = look.surface.sharpness
  if (id === 'earth') return <Earth texture={texture} brightness={brightness}/>
  if (body.type === 'star') return <meshBasicMaterial map={texture} color={look.surface.sunColor}/>
  return <meshStandardMaterial map={texture} roughness={look.surface.roughness}/>
}

/** kind: 'star' or 'air', see glow in look.json. */
function Glow({ radius, kind }) {
  const { size, color, strength, width, fade, onlyDaySide } = look.glow[kind]
  const uniforms = useMemo(() => ({
    color: { value: color }, strength: { value: strength }, width: { value: width }, fade: { value: fade }, onlyDaySide: { value: onlyDaySide }
  }), [color, strength, width, fade, onlyDaySide])
  return <mesh scale={radius * size} raycast={() => null}>
    <sphereGeometry args={[1, ...look.sphere]}/>
    <shaderMaterial transparent depthWrite={false} side={BackSide} blending={AdditiveBlending}
      uniforms={uniforms} vertexShader={glowVertex} fragmentShader={glowFragment}/>
  </mesh>
}

function Rings({ radius }) {
  const { innerRadii, outerRadii, segments, color } = look.rings
  const uniforms = useMemo(() => ({ radius: { value: radius }, color: { value: color } }), [radius, color])
  return <mesh rotation-x={Math.PI / 2}>
    <ringGeometry args={[radius * innerRadii, radius * outerRadii, ...segments]}/>
    <shaderMaterial transparent side={DoubleSide} depthWrite={false}
      uniforms={uniforms} vertexShader={ringsVertex} fragmentShader={ringsFragment}/>
  </mesh>
}

export default function CelestialBody({ id, body, refs, select, tooltip, brightness }) {
  const radius = body.sceneRadius
  const plainColor = <meshStandardMaterial color={body.color}/>
  const ball = <mesh>
    <sphereGeometry args={[radius, ...look.sphere]}/>
    {body.texture
      ? <LoadGuard fallback={plainColor}><Surface {...{ id, body, brightness }}/></LoadGuard>
      : plainColor}
  </mesh>

  function onHover(event) {
    event.stopPropagation()
    if (event.pointerType !== 'touch') tooltip.current?.show(id, event.clientX, event.clientY)
  }
  function onClick(event) {
    event.stopPropagation()
    if (event.delta < CLICK_MOVES_LESS_THAN_PX) select(id)
  }

  return <group ref={node => { refs.current[id] = node }}
    onClick={onClick} onPointerOver={onHover} onPointerMove={onHover} onPointerOut={() => tooltip.current?.hide()}>
    <group rotation-z={degreesToRadians(body.tilt ?? 0)}>
      <group ref={node => { refs.current[id + 'Spin'] = node }}>
        {body.model ? <LoadGuard fallback={ball}><Station body={body}/></LoadGuard> : ball}
      </group>
      {body.hasRings && <Rings radius={radius}/>}
    </group>
    {body.glow && <Glow radius={radius} kind={body.glow}/>}
  </group>
}
