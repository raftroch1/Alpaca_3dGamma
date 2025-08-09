
/**
 * Main 3D scene component using React Three Fiber
 */

'use client';

import { Suspense, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, Grid } from '@react-three/drei';
import { SceneProps } from '@/types';
import { SurfaceMesh } from './SurfaceMesh';
import { LoadingSpinner } from './LoadingSpinner';

export function Scene({ gammaSurface, isLoading }: SceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  return (
    <div className="w-full h-full relative bg-gray-900">
      {isLoading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black bg-opacity-50">
          <LoadingSpinner />
        </div>
      )}
      
      <Canvas
        ref={canvasRef}
        camera={{ 
          position: [50, 30, 50], 
          fov: 60,
          near: 0.1,
          far: 1000 
        }}
        dpr={[1, 2]}
        performance={{ min: 0.5 }}
        className="w-full h-full"
      >
        <Suspense fallback={null}>
          {/* Lighting setup */}
          <ambientLight intensity={0.4} />
          <directionalLight
            position={[10, 10, 5]}
            intensity={1}
            castShadow
            shadow-mapSize={1024}
          />
          <pointLight position={[-10, -10, -10]} intensity={0.5} />

          {/* Environment */}
          <Environment preset="city" />

          {/* Grid helper */}
          <Grid 
            args={[100, 100]} 
            position={[0, -5, 0]}
            cellSize={2}
            cellThickness={0.5}
            cellColor="#404040"
            sectionSize={10}
            sectionThickness={1}
            sectionColor="#606060"
            fadeDistance={100}
            fadeStrength={1}
          />

          {/* Render gamma surface */}
          {gammaSurface && <SurfaceMesh surface={gammaSurface} />}

          {/* Camera controls */}
          <OrbitControls
            enablePan={true}
            enableZoom={true}
            enableRotate={true}
            minDistance={10}
            maxDistance={200}
            maxPolarAngle={Math.PI / 2.1} // Prevent camera from going below ground
            target={[
              gammaSurface ? (gammaSurface.metadata.minStrike + gammaSurface.metadata.maxStrike) / 2 : 0,
              0,
              gammaSurface ? (gammaSurface.metadata.minDTE + gammaSurface.metadata.maxDTE) / 2 : 0
            ]}
          />
        </Suspense>
      </Canvas>

      {/* Legend/Scale */}
      {gammaSurface && (
        <div className="absolute bottom-4 left-4 bg-black bg-opacity-70 text-white p-4 rounded-lg text-sm">
          <div className="font-bold mb-2">Gamma Surface</div>
          <div>Symbol: {gammaSurface.metadata.underlying}</div>
          <div>Spot: ${gammaSurface.metadata.spotPrice.toFixed(2)}</div>
          <div>Points: {gammaSurface.metadata.totalPoints.toLocaleString()}</div>
          <div className="mt-2">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-green-500"></div>
              <span>Positive Gamma</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-red-500"></div>
              <span>Negative Gamma</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
