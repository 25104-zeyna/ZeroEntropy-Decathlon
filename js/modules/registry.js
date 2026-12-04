/**
 * Module registry. To add a module: create the file, import it here.
 * Order in this list does NOT decide the page order — the engine does.
 */
import hero from './hero.js';
import dnaBar from './dnaBar.js';
import packPicker from './packPicker.js';
import sizeGuide from './sizeGuide.js';
import materials from './materials.js';
import geometryFit from './geometryFit.js';
import specSheet from './specSheet.js';
import terrain from './terrain.js';
import secondLife from './secondLife.js';
import accessories from './accessories.js';
import smartDescription from './smartDescription.js';
import reviews from './reviews.js';

export const MODULES = [hero, dnaBar, packPicker, sizeGuide, materials, geometryFit, specSheet, terrain, secondLife, accessories, smartDescription, reviews];

export const registry = new Map(MODULES.map((m) => [m.id, m]));
