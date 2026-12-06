// ============================================================
// Build — matter.js
// Matter.js is a UMD bundle (no ES export). It is loaded first
// as a classic <script> in index.html, which sets window.Matter.
// This module re-exports it for the ES-module codebase.
// ============================================================
const Matter = window.Matter;
if (!Matter) throw new Error('Matter.js failed to load (window.Matter missing)');
export default Matter;
export const Engine = Matter.Engine;
export const World = Matter.World;
export const Bodies = Matter.Bodies;
export const Body = Matter.Body;
export const Composite = Matter.Composite;
export const Events = Matter.Events;
export const Vector = Matter.Vector;
export const Sleeping = Matter.Sleeping;
export const Vertices = Matter.Vertices;