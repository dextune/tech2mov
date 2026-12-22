/**
 * Re-export adapter for shared _shared/engine/pixelShader.js (keeps legacy 3-arg constructor compatibility)
 */
import * as THREE from '../node_modules/three/build/three.module.js';
import { PixelPostPipeline as SharedPixelPostPipeline } from '../../../../_shared/engine/pixelShader.js';

export class PixelPostPipeline extends SharedPixelPostPipeline {
  constructor(renderer, width = 270, height = 480, options = {}) {
    super(renderer, width, height, THREE, options);
  }
}
