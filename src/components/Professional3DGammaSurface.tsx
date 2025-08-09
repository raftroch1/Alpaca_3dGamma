'use client';

import React, { useRef, useEffect, useMemo, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Text, Html } from '@react-three/drei';
import * as THREE from 'three';
import { GammaSurfacePoint } from '../types';

interface Professional3DGammaSurfaceProps {
  points: GammaSurfacePoint[];
  spotPrice: number;
  symbol: string;
}

// Color interpolation function based on the reference code
function getColorFromGamma(gamma: number, minGamma: number, maxGamma: number): THREE.Color {
  // Normalize gamma to 0-1 range
  const normalized = Math.max(0, Math.min(1, (gamma - minGamma) / (maxGamma - minGamma)));
  
  // Define color stops: Blue → Green → Yellow → Red
  const colors = [
    { pos: 0.0, color: new THREE.Color(0x1f77b4) }, // Blue
    { pos: 0.3, color: new THREE.Color(0x2ca02c) }, // Green
    { pos: 0.6, color: new THREE.Color(0xffff00) }, // Yellow
    { pos: 1.0, color: new THREE.Color(0xd62728) }  // Red
  ];
  
  // Find the two colors to interpolate between
  let lowerColor = colors[0];
  let upperColor = colors[colors.length - 1];
  
  for (let i = 0; i < colors.length - 1; i++) {
    if (normalized >= colors[i].pos && normalized <= colors[i + 1].pos) {
      lowerColor = colors[i];
      upperColor = colors[i + 1];
      break;
    }
  }
  
  // Interpolate between the two colors
  const t = (normalized - lowerColor.pos) / (upperColor.pos - lowerColor.pos);
  const result = new THREE.Color();
  result.lerpColors(lowerColor.color, upperColor.color, Math.max(0, Math.min(1, t)));
  
  return result;
}

// Grid labels component
function GridLabels({ points }: { points: GammaSurfacePoint[] }) {
  const uniqueStrikes = [...new Set(points.map(p => p.strike))].sort((a, b) => a - b);
  const uniqueDtes = [...new Set(points.map(p => p.dte))].sort((a, b) => a - b);
  
  return (
    <>
      {/* Strike price labels (X-axis) */}
      {uniqueStrikes.map((strike, index) => {
        const u = index / (uniqueStrikes.length - 1);
        const x = (u - 0.5) * 20;
        return (
          <Text
            key={`strike-${strike}`}
            position={[x, -12, 0]}
            fontSize={1.2}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
            rotation={[-Math.PI / 2, 0, 0]}
          >
            ${strike.toFixed(0)}
          </Text>
        );
      })}
      
      {/* DTE labels (Y-axis) */}
      {uniqueDtes.map((dte, index) => {
        const v = index / (uniqueDtes.length - 1);
        const y = (v - 0.5) * 20;
        return (
          <Text
            key={`dte-${dte}`}
            position={[-12, y, 0]}
            fontSize={1.2}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
            rotation={[0, 0, Math.PI / 2]}
          >
            {dte}D
          </Text>
        );
      })}
    </>
  );
}

// Gamma value labels component - simplified and more readable
function GammaValueLabels({ points }: { points: GammaSurfacePoint[] }) {
  const gammaValues = points.map(p => p.gamma);
  const minGamma = Math.min(...gammaValues);
  const maxGamma = Math.max(...gammaValues);
  
  // Find top 3 peak gamma points only
  const sortedPoints = [...points].sort((a, b) => b.gamma - a.gamma);
  const peakPoints = sortedPoints.slice(0, 3);
  
  return (
    <>
      {peakPoints.map((point, index) => {
        // Map point to 3D position (same scaling as surface)
        const uniqueStrikes = [...new Set(points.map(p => p.strike))].sort((a, b) => a - b);
        const uniqueDtes = [...new Set(points.map(p => p.dte))].sort((a, b) => a - b);
        
        const strikeIdx = uniqueStrikes.indexOf(point.strike);
        const dteIdx = uniqueDtes.indexOf(point.dte);
        
        const u = strikeIdx / (uniqueStrikes.length - 1);
        const v = dteIdx / (uniqueDtes.length - 1);
        
        const x = (u - 0.5) * 20;
        const y = (v - 0.5) * 20;
        const z = (point.gamma - minGamma) / (maxGamma - minGamma) * 10 + 3; // Higher above surface
        
        return (
          <group key={index} position={[x, y, z]}>
            {/* Background plane for better readability */}
            <mesh position={[0, 0, -0.1]}>
              <planeGeometry args={[3, 1.5]} />
              <meshBasicMaterial 
                color="#000000" 
                transparent 
                opacity={0.7} 
              />
            </mesh>
            
            {/* Value label - larger and clearer */}
            <Text
              fontSize={1.0}
              color={index === 0 ? "#ff6666" : "#ffff66"}
              anchorX="center"
              anchorY="middle"
            >
              {point.gamma.toFixed(4)}
            </Text>
            
            {/* Strike/DTE info below */}
            <Text
              position={[0, 0, -0.8]}
              fontSize={0.7}
              color="#cccccc"
              anchorX="center"
              anchorY="middle"
            >
              ${point.strike} • {point.dte}D
            </Text>
            
            {/* Peak indicator sphere */}
            <mesh position={[0, 0, -1.5]}>
              <sphereGeometry args={[0.3]} />
              <meshBasicMaterial 
                color={index === 0 ? "#ff4444" : "#ffaa44"} 
                transparent 
                opacity={0.9} 
              />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

// Professional gamma surface mesh component
function GammaSurfaceMesh({ points }: { points: GammaSurfacePoint[] }) {
  const meshRef = useRef<THREE.Mesh>(null);
  
  const { geometry, material } = useMemo(() => {
    if (!points || points.length === 0) {
      return { geometry: new THREE.PlaneGeometry(1, 1), material: new THREE.MeshBasicMaterial() };
    }
    
    // Get unique values and sort them
    const uniqueStrikes = [...new Set(points.map(p => p.strike))].sort((a, b) => a - b);
    const uniqueDtes = [...new Set(points.map(p => p.dte))].sort((a, b) => a - b);
    
    const strikeCount = uniqueStrikes.length;
    const dteCount = uniqueDtes.length;
    
    console.log(`Creating surface: ${strikeCount} strikes x ${dteCount} DTEs`);
    console.log('Strikes:', uniqueStrikes);
    console.log('DTEs:', uniqueDtes);
    
    // Create lookup grid for gamma values
    const gammaGrid: number[][] = [];
    for (let i = 0; i < strikeCount; i++) {
      gammaGrid[i] = [];
      for (let j = 0; j < dteCount; j++) {
        const strike = uniqueStrikes[i];
        const dte = uniqueDtes[j];
        const point = points.find(p => 
          Math.abs(p.strike - strike) < 0.1 && Math.abs(p.dte - dte) < 0.1
        );
        gammaGrid[i][j] = point ? point.gamma : 0;
      }
    }
    
    // Find gamma range for scaling and coloring
    const gammaValues = points.map(p => p.gamma);
    const minGamma = Math.min(...gammaValues);
    const maxGamma = Math.max(...gammaValues);
    const gammaRange = maxGamma - minGamma;
    
    console.log(`Gamma range: ${minGamma.toFixed(6)} to ${maxGamma.toFixed(6)}`);
    
    // Create high-resolution surface geometry
    const segments = 32; // Higher resolution for smoother surface
    const geometry = new THREE.BufferGeometry();
    const vertices: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    
    // Generate vertices with proper gamma height mapping
    for (let j = 0; j <= segments; j++) {
      for (let i = 0; i <= segments; i++) {
        // Map to strike/dte space
        const u = i / segments;
        const v = j / segments;
        
        const strikeIdx = u * (strikeCount - 1);
        const dteIdx = v * (dteCount - 1);
        
        // Bilinear interpolation for smooth surface
        const x1 = Math.floor(strikeIdx);
        const x2 = Math.min(x1 + 1, strikeCount - 1);
        const y1 = Math.floor(dteIdx);
        const y2 = Math.min(y1 + 1, dteCount - 1);
        
        const fx = strikeIdx - x1;
        const fy = dteIdx - y1;
        
        const g11 = gammaGrid[x1]?.[y1] || 0;
        const g12 = gammaGrid[x1]?.[y2] || 0;
        const g21 = gammaGrid[x2]?.[y1] || 0;
        const g22 = gammaGrid[x2]?.[y2] || 0;
        
        // Interpolated gamma value
        const gamma1 = g11 * (1 - fx) + g21 * fx;
        const gamma2 = g12 * (1 - fx) + g22 * fx;
        const gamma = gamma1 * (1 - fy) + gamma2 * fy;
        
        // Position: properly scaled for grid visualization
        const x = (u - 0.5) * 20; // Strike axis (-10 to +10)
        const y = (v - 0.5) * 20; // DTE axis (-10 to +10)
        const z = (gamma - minGamma) / gammaRange * 10; // Gamma height (0 to 10 units)
        
        vertices.push(x, y, z);
        
        // Color based on gamma value
        const color = getColorFromGamma(gamma, minGamma, maxGamma);
        colors.push(color.r, color.g, color.b);
      }
    }
    
    // Generate indices for triangular mesh
    for (let j = 0; j < segments; j++) {
      for (let i = 0; i < segments; i++) {
        const a = i + (segments + 1) * j;
        const b = i + (segments + 1) * (j + 1);
        const c = (i + 1) + (segments + 1) * (j + 1);
        const d = (i + 1) + (segments + 1) * j;
        
        // Two triangles per quad
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
    
    // Set geometry attributes
    geometry.setIndex(indices);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    
    console.log(`Created surface with ${vertices.length / 3} vertices, ${indices.length / 3} triangles`);
    
    // Create material with proper lighting
    const material = new THREE.MeshPhongMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: false,
      opacity: 1.0,
      wireframe: false,
      shininess: 30,
      specular: 0x111111
    });
    
    return { geometry, material };
  }, [points]);
  
  return <mesh ref={meshRef} geometry={geometry} material={material} />;
}

// Axes helper component
function AxesHelper() {
  const axesRef = useRef<THREE.Group>(null);
  
  // Create axes using Three.js primitives
  const xAxisGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array([-10, -10, 0, 10, -10, 0]);
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geometry;
  }, []);
  
  const yAxisGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array([-10, -10, 0, -10, 10, 0]);
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geometry;
  }, []);
  
  const zAxisGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array([-10, -10, 0, -10, -10, 20]);
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geometry;
  }, []);
  
  return (
    <group ref={axesRef}>
      {/* X-axis (DTE) */}
      <line geometry={xAxisGeometry}>
        <lineBasicMaterial color={0x888888} />
      </line>
      
      {/* Y-axis (Strike) */}
      <line geometry={yAxisGeometry}>
        <lineBasicMaterial color={0x888888} />
      </line>
      
      {/* Z-axis (Gamma) */}
      <line geometry={zAxisGeometry}>
        <lineBasicMaterial color={0x888888} />
      </line>
      
      {/* Axis labels */}
      <Text
        position={[0, -12, 0]}
        fontSize={1}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        Days to Expiration
      </Text>
      
      <Text
        position={[-12, 0, 0]}
        fontSize={1}
        color="white"
        anchorX="center"
        anchorY="middle"
        rotation={[0, 0, Math.PI / 2]}
      >
        Strike Price
      </Text>
      
      <Text
        position={[-12, -12, 10]}
        fontSize={1}
        color="white"
        anchorX="center"
        anchorY="middle"
        rotation={[0, Math.PI / 2, 0]}
      >
        Gamma
      </Text>
    </group>
  );
}

// Camera controller component
function CameraController() {
  const { camera } = useThree();
  const controlsRef = useRef<any>();
  
  useFrame(() => {
    if (controlsRef.current) {
      controlsRef.current.update();
    }
  });
  
  useEffect(() => {
    // Set optimal initial camera position
    camera.position.set(20, 20, 25);
    camera.lookAt(0, 0, 0);
    
    if (controlsRef.current) {
      controlsRef.current.update();
    }
  }, [camera]);
  
  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.05}
      minDistance={5}
      maxDistance={100}
      maxPolarAngle={Math.PI * 0.8}
      enablePan
      panSpeed={0.8}
      rotateSpeed={0.6}
      zoomSpeed={1.2}
    />
  );
}

// Main component
export default function Professional3DGammaSurface({ 
  points, 
  spotPrice, 
  symbol 
}: Professional3DGammaSurfaceProps) {
  const [showWireframe, setShowWireframe] = useState(false);
  const [cameraReset, setCameraReset] = useState(0);
  
  if (!points || points.length === 0) {
    return (
      <div className="h-[700px] flex items-center justify-center bg-gray-900 rounded-lg">
        <div className="text-white text-lg">No gamma surface data available</div>
      </div>
    );
  }
  
  const gammaValues = points.map(p => p.gamma);
  const minGamma = Math.min(...gammaValues);
  const maxGamma = Math.max(...gammaValues);
  const uniqueStrikes = [...new Set(points.map(p => p.strike))];
  const uniqueDtes = [...new Set(points.map(p => p.dte))];
  
  const resetCamera = () => {
    setCameraReset(prev => prev + 1);
  };
  
  const toggleWireframe = () => {
    setShowWireframe(prev => !prev);
  };
  
  return (
    <div className="w-full h-[700px] bg-gray-900 rounded-lg relative border border-gray-700">
      {/* Instructions */}
      <div className="absolute top-4 left-4 z-10 bg-black/70 backdrop-blur-sm rounded-lg p-3 border-l-4 border-green-500">
        <h3 className="text-white font-bold text-lg mb-2">
          Professional 3D Gamma Exposure Surface
        </h3>
        <div className="text-sm text-gray-300">
          <div><strong>Usage:</strong> Mouse to rotate • Scroll to zoom • Right-click + drag to pan</div>
          <div><strong>Data:</strong> {points.length} real options contracts from Alpaca</div>
        </div>
      </div>
      
      {/* Info Panel */}
      <div className="absolute top-4 right-4 z-10 bg-black/70 backdrop-blur-sm rounded-lg p-3">
        <div className="text-white text-sm space-y-2">
          <div className="font-semibold">Gamma Exposure Surface</div>
          <div>Symbol: <span className="text-yellow-400">{symbol}</span></div>
          <div>Current Price: <span className="text-yellow-400">${spotPrice.toFixed(2)}</span></div>
          <div>Data Points: <span className="text-blue-400">{points.length}</span></div>
          <div>Strike Range: <span className="text-green-400">{Math.min(...uniqueStrikes).toFixed(0)} - {Math.max(...uniqueStrikes).toFixed(0)}</span></div>
          <div>DTE Range: <span className="text-purple-400">{Math.min(...uniqueDtes)} - {Math.max(...uniqueDtes)} days</span></div>
        </div>
      </div>
      
      {/* Controls */}
      <div className="absolute bottom-4 left-4 z-10 bg-black/70 backdrop-blur-sm rounded-lg p-3">
        <div className="flex items-center space-x-4">
          <button 
            onClick={resetCamera}
            className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm"
          >
            Reset View
          </button>
          <button 
            onClick={toggleWireframe}
            className="px-3 py-1 bg-gray-600 hover:bg-gray-700 text-white rounded text-sm"
          >
            {showWireframe ? 'Surface' : 'Wireframe'}
          </button>
        </div>
      </div>
      
      {/* Enhanced Color Scale Legend */}
      <div className="absolute bottom-4 right-4 z-10 bg-black/80 backdrop-blur-sm rounded-lg p-4 border border-gray-600">
        <div className="text-white text-sm">
          <div className="mb-3 font-bold text-base">Gamma Scale</div>
          <div className="flex items-center space-x-3 mb-3">
            <span style={{ color: '#1f77b4', fontSize: '16px' }}>■</span>
            <span className="text-xs text-gray-300">Low →</span>
            <span style={{ color: '#2ca02c', fontSize: '16px' }}>■</span>
            <span className="text-xs text-gray-300">→</span>
            <span style={{ color: '#ffff00', fontSize: '16px' }}>■</span>
            <span className="text-xs text-gray-300">→</span>
            <span style={{ color: '#d62728', fontSize: '16px' }}>■</span>
            <span className="text-xs text-gray-300">High</span>
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-400">Min:</span>
              <span className="text-blue-400 font-mono">{minGamma.toFixed(6)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Max:</span>
              <span className="text-red-400 font-mono">{maxGamma.toFixed(6)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Range:</span>
              <span className="text-yellow-400 font-mono">{(maxGamma - minGamma).toFixed(6)}</span>
            </div>
          </div>
        </div>
      </div>
      
      {/* 3D Canvas */}
      <Canvas
        camera={{ position: [20, 20, 25], fov: 75 }}
        style={{ background: '#141414' }}
        key={cameraReset} // Force camera reset
      >
        {/* Lighting */}
        <ambientLight intensity={0.6} />
        <directionalLight 
          position={[50, 50, 50]} 
          intensity={0.8}
          castShadow
        />
        <pointLight position={[-20, -20, 20]} intensity={0.4} />
        
        {/* Camera Controls */}
        <CameraController />
        
        {/* Gamma Surface */}
        <GammaSurfaceMesh points={points} />
        
        {/* Grid Labels - show strike prices and DTE values */}
        <GridLabels points={points} />
        
        {/* Axes and Labels */}
        <AxesHelper />
        
        {/* Grid Helper - scaled to match surface */}
        <gridHelper 
          args={[20, 20]} 
          position={[0, 0, 0]} 
          material-color="#444444" 
          material-opacity={0.3} 
        />
        
        {/* Additional reference grid at base */}
        <gridHelper 
          args={[40, 40]} 
          position={[0, 0, -1]} 
          material-color="#222222" 
          material-opacity={0.2} 
        />
      </Canvas>
    </div>
  );
}
