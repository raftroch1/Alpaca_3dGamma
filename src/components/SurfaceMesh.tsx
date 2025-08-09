
/**
 * 3D Gamma Surface Mesh Component
 * Optimized for performance with memoization and efficient geometry updates
 */

'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Mesh, BufferGeometry, Color, BufferAttribute, MeshPhongMaterial, DoubleSide } from 'three';
import { scaleSequential } from 'd3-scale';
import { interpolateRdYlGn } from 'd3-scale-chromatic';
import { SurfaceMeshProps } from '@/types';

export function SurfaceMesh({ surface }: SurfaceMeshProps) {
  const meshRef = useRef<Mesh>(null);

  // Create geometry and materials with memoization for performance
  const { geometry, material } = useMemo(() => {
    const points = surface.points;
    
    if (points.length === 0) {
      return { geometry: null, material: null };
    }

    // Create a grid-based geometry for the surface
    const strikeSet = Array.from(new Set(points.map(p => p.strike))).sort((a, b) => a - b);
    const dteSet = Array.from(new Set(points.map(p => p.dte))).sort((a, b) => a - b);
    
    const width = strikeSet.length;
    const height = dteSet.length;

    // Create position and color arrays
    const positions = new Float32Array(width * height * 3);
    const colors = new Float32Array(width * height * 3);
    const indices: number[] = [];

    // Create color scale for gamma values
    const gammaValues = points.map(p => p.gamma);
    const minGamma = Math.min(...gammaValues);
    const maxGamma = Math.max(...gammaValues);
    
    // Use a symmetric scale around zero if data crosses zero
    const absMax = Math.max(Math.abs(minGamma), Math.abs(maxGamma));
    const colorScale = scaleSequential(interpolateRdYlGn)
      .domain([-absMax, absMax]);

    // Create a lookup map for efficient access
    const pointLookup = new Map<string, number>();
    points.forEach((point) => {
      const key = `${point.strike}_${point.dte}`;
      pointLookup.set(key, point.gamma);
    });

    // Fill position and color arrays
    for (let i = 0; i < height; i++) {
      for (let j = 0; j < width; j++) {
        const index = i * width + j;
        const strike = strikeSet[j];
        const dte = dteSet[i];
        const key = `${strike}_${dte}`;
        
        const gamma = pointLookup.get(key) || 0;
        
        // Position: X = strike, Y = gamma (scaled), Z = dte
        positions[index * 3] = strike;
        positions[index * 3 + 1] = gamma * 100; // Scale gamma for visibility
        positions[index * 3 + 2] = dte;

        // Color based on gamma value
        const color = new Color(colorScale(gamma));
        colors[index * 3] = color.r;
        colors[index * 3 + 1] = color.g;
        colors[index * 3 + 2] = color.b;

        // Create triangular faces for the mesh
        if (i < height - 1 && j < width - 1) {
          const topLeft = index;
          const topRight = index + 1;
          const bottomLeft = index + width;
          const bottomRight = index + width + 1;

          // First triangle
          indices.push(topLeft, bottomLeft, topRight);
          // Second triangle
          indices.push(topRight, bottomLeft, bottomRight);
        }
      }
    }

    // Create geometry
    const geom = new BufferGeometry();
    geom.setAttribute('position', new BufferAttribute(positions, 3));
    geom.setAttribute('color', new BufferAttribute(colors, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    // Create material
    const mat = new MeshPhongMaterial({
      vertexColors: true,
      side: DoubleSide,
      transparent: true,
      opacity: 0.8,
      shininess: 30,
    });

    return { geometry: geom, material: mat };
  }, [surface]);

  // Animation frame for any dynamic updates
  useFrame(() => {
    if (meshRef.current) {
      // Subtle rotation for better visualization
      // meshRef.current.rotation.y += 0.001;
    }
  });

  if (!geometry || !material) {
    return null;
  }

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      material={material}
      castShadow
      receiveShadow
    />
  );
}
